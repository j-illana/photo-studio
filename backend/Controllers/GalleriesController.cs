using backend.Data;
using backend.DTOs;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

// Controlador encargado de gestionar las galerías y la selección de fotografías.
[Authorize(Roles = "Admin,Client"), ApiController, Route("api/galleries")]
public class GalleriesController(
    StudioContext db,
    UserManager<AppUser> users,
    PrivateStorage storage
) : ControllerBase
{
    // Permite al administrador consultar todas las galerías.
    // Los clientes únicamente pueden consultar sus propias galerías.
    private IQueryable<Gallery> Accessible =>
        User.IsInRole("Admin")
            ? db.Galleries
            : db.Galleries.Where(gallery =>
                gallery.Job.ClientId == users.GetUserId(User));

    // Incluye el trabajo, las fotografías y sus selecciones.
    private IQueryable<Gallery> Details => Accessible
        .Include(gallery => gallery.Job)
        .Include(gallery => gallery.Photos)
        .ThenInclude(photo => photo.Selection);

    // Crea una galería para un trabajo confirmado.
    [Authorize(Roles = "Admin"), HttpPost("{id:int}")]
    public async Task<IActionResult> Create(int id)
    {
        var job = await db.Jobs
            .Include(job => job.Gallery)
            .SingleOrDefaultAsync(job => job.Id == id);

        if (job is null)
            return NotFound();

        // Verifica que el trabajo esté confirmado y no tenga una galería.
        if (job.Status != JobStatus.Confirmed || job.Gallery is not null)
            return Conflict(new
            {
                message = "La galería se crea una sola vez para un trabajo confirmado."
            });

        // Crea la galería y la asocia al trabajo.
        var gallery = new Gallery
        {
            JobId = id,
            Job = job
        };

        db.Galleries.Add(gallery);

        // Actualiza la revisión del trabajo para controlar cambios concurrentes.
        job.Revision++;

        await db.SaveChangesAsync();

        return StatusCode(201, View(gallery));
    }

    // Consulta la información de una galería.
    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var gallery = await Details
            .AsNoTracking()
            .SingleOrDefaultAsync(gallery => gallery.JobId == id);

        return gallery is null
            ? NotFound()
            : Ok(View(gallery));
    }

    // Recupera una fotografía de una galería.
    [HttpGet("{id:int}/photos/{photoId:int}")]
    public async Task<IActionResult> ReadPhoto(int id, int photoId)
    {
        // Busca la fotografía dentro de las galerías accesibles para el usuario.
        var photo = await Accessible
            .AsNoTracking()
            .Where(gallery => gallery.JobId == id)
            .SelectMany(gallery => gallery.Photos)
            .SingleOrDefaultAsync(photo => photo.Id == photoId);

        if (photo is null)
            return NotFound();

        // Obtiene la ubicación física de la fotografía.
        var path = storage.Resolve(photo.RelativePath);

        // Devuelve el archivo únicamente si existe en el servidor.
        return System.IO.File.Exists(path)
            ? PhysicalFile(path, photo.ContentType)
            : NotFound();
    }

    // Carga fotografías en una galería.
    [Authorize(Roles = "Admin"), HttpPost("{id:int}/photos")]
    [RequestSizeLimit(86_000_000)]
    [RequestFormLimits(MultipartBodyLengthLimit = PrivateStorage.MaxPhotoBytes + 1024)]
    public async Task<IActionResult> Upload(
        int id,
        [FromForm] List<IFormFile> files,
        CancellationToken cancellationToken
    )
    {
        var gallery = await Details
            .SingleOrDefaultAsync(
                gallery => gallery.JobId == id,
                cancellationToken
            );

        if (gallery is null)
            return NotFound();

        // Verifica que todavía no se haya habilitado la selección.
        if (gallery.Job.Status != JobStatus.Confirmed)
            return Conflict(new
            {
                message = "La carga se realiza antes de habilitar la selección."
            });

        // Valida la cantidad de fotografías recibidas.
        if (files.Count is < 1 or > PrivateStorage.MaxBatch)
            return BadRequest(new
            {
                message = "Selecciona entre 1 y 10 fotografías por carga."
            });

        // Conserva las fotografías almacenadas durante la operación.
        var saved = new List<Photo>();
        var writingDatabase = false;

        try
        {
            // Almacena cada fotografía en el sistema de archivos.
            foreach (var file in files)
                saved.Add(await storage.SavePhotoAsync(file, cancellationToken));

            // Agrega los registros de las fotografías a la galería.
            gallery.Photos.AddRange(saved);

            gallery.Job.Revision++;

            // Guarda los metadatos de las fotografías en PostgreSQL.
            // Permite completar el guardado aunque se cancele la solicitud.
            writingDatabase = true;
            await db.SaveChangesAsync(CancellationToken.None);

            return Ok(View(gallery));
        }
        catch (InvalidDataException exception)
        {
            // Elimina los archivos almacenados si alguna fotografía no es válida.
            foreach (var photo in saved)
                storage.Delete(photo.RelativePath);

            return BadRequest(new { message = exception.Message });
        }
        catch (Exception exception) when (
            !writingDatabase || exception is DbUpdateConcurrencyException
        )
        {
            // Elimina los archivos si falla la carga o existe un conflicto de concurrencia.
            foreach (var photo in saved)
                storage.Delete(photo.RelativePath);

            throw;
        }
    }

    // Habilita o reabre la selección de fotografías.
    [Authorize(Roles = "Admin"), HttpPost("{id:int}/open-selection")]
    public async Task<IActionResult> Open(int id)
    {
        var gallery = await Details
            .SingleOrDefaultAsync(gallery => gallery.JobId == id);

        if (gallery is null)
            return NotFound();

        var job = gallery.Job;

        // Verifica el estado del trabajo y la disponibilidad de fotografías.
        if (job.Status is not (JobStatus.Confirmed or JobStatus.InPreparation)
            || gallery.Photos.Count < job.Quantity)
            return Conflict(new
            {
                message = "Se requiere un trabajo confirmado o en preparación y suficientes fotografías."
            });

        // Invalida el producto final generado anteriormente.
        var oldPath = job.FinalPath;
        job.FinalPath = null;

        // Conserva la selección anterior, pero elimina su confirmación.
        gallery.SelectionConfirmedAt = null;

        // Cambia el estado del trabajo para permitir la selección.
        job.Status = JobStatus.PhotoSelection;
        job.Revision++;

        await db.SaveChangesAsync();

        // Elimina el ZIP anterior después de guardar los cambios.
        if (oldPath is not null)
            storage.Delete(oldPath);

        return Ok(View(gallery));
    }

    // Confirma las fotografías seleccionadas por el cliente.
    [Authorize(Roles = "Client"), HttpPut("{id:int}/selection")]
    public async Task<IActionResult> Confirm(int id, SelectionInput input)
    {
        var gallery = await Details
            .SingleOrDefaultAsync(gallery => gallery.JobId == id);

        if (gallery is null)
            return NotFound();

        var job = gallery.Job;

        // Verifica que la selección se encuentre habilitada.
        if (job.Status != JobStatus.PhotoSelection
            || gallery.SelectionConfirmedAt is not null)
            return Conflict(new
            {
                message = "La selección no está habilitada."
            });

        // Obtiene los identificadores sin elementos duplicados.
        var ids = input.PhotoIds.ToHashSet();

        // Verifica la cantidad, la ausencia de duplicados y la pertenencia a la galería.
        if (input.PhotoIds.Length != job.Quantity
            || ids.Count != job.Quantity
            || !ids.IsSubsetOf(gallery.Photos.Select(photo => photo.Id)))
            return BadRequest(new
            {
                message = $"Selecciona exactamente {job.Quantity} fotografías distintas de esta galería."
            });

        // Actualiza los registros de las fotografías seleccionadas.
        foreach (var photo in gallery.Photos)
        {
            if (ids.Contains(photo.Id))
            {
                // Registra la selección si todavía no existe.
                photo.Selection ??= new PhotoSelection
                {
                    PhotoId = photo.Id
                };
            }
            else if (photo.Selection is not null)
            {
                // Elimina las selecciones que ya no forman parte del producto.
                db.PhotoSelections.Remove(photo.Selection);
                photo.Selection = null;
            }
        }

        // Registra la fecha de confirmación y cambia el estado del trabajo.
        gallery.SelectionConfirmedAt = DateTime.UtcNow;
        job.Status = JobStatus.InPreparation;
        job.Revision++;

        await db.SaveChangesAsync();

        return Ok(View(gallery));
    }

    // Construye la respuesta con la información de la galería.
    private static object View(Gallery gallery) =>
        new
        {
            Id = gallery.JobId,
            gallery.Job.ServiceName,
            gallery.Job.Quantity,
            Status = gallery.Job.Status.ToString(),
            gallery.SelectionConfirmedAt,

            // Indica si el cliente puede seleccionar fotografías.
            CanSelect = gallery.Job.Status == JobStatus.PhotoSelection
                && gallery.SelectionConfirmedAt is null,

            // Incluye los datos y la URL de acceso de cada fotografía.
            Photos = gallery.Photos
                .OrderBy(photo => photo.Id)
                .Select(photo => new
                {
                    photo.Id,
                    photo.Name,
                    Selected = photo.Selection is not null,
                    Url = $"/api/galleries/{gallery.JobId}/photos/{photo.Id}"
                })
        };
}