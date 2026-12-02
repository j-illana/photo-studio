using System.Data;
using backend.Data;
using backend.DTOs;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

// Controlador encargado de gestionar las solicitudes, trabajos y productos finales.
[ApiController, Route("api/jobs")]
public class JobsController(
    StudioContext db,
    UserManager<AppUser> users,
    PrivateStorage storage
) : ControllerBase
{
    // Clave utilizada para almacenar el borrador en la sesión.
    private const string DraftKey = "JobDraft";

    // Obtiene el identificador del usuario autenticado.
    private string ClientId => users.GetUserId(User)!;

    // Consulta los trabajos junto con sus clientes y galerías.
    private IQueryable<Job> Jobs => db.Jobs
        .Include(job => job.Client)
        .Include(job => job.Gallery);

    // Representa el borrador almacenado en la sesión y su propietario.
    private record SessionDraft(string ClientId, DraftDto Draft);

    // Recupera el borrador de la solicitud del cliente.
    [Authorize(Roles = "Client"), HttpGet("draft")]
    public async Task<IActionResult> Draft() =>
        Ok(await ReadDraft());

    // Guarda temporalmente la configuración de la solicitud.
    [Authorize(Roles = "Client"), HttpPut("draft")]
    public async Task<IActionResult> SaveDraft(DraftInput input)
    {
        // Verifica los datos del catálogo y calcula el precio.
        var quote = await Quote(input);

        if (quote is null)
            return BadRequest(new
            {
                message = "El servicio, producto o tamaño seleccionado ya no está disponible."
            });

        // Carga la sesión y almacena el borrador en formato JSON.
        await HttpContext.Session.LoadAsync();

        HttpContext.Session.SetString(
            DraftKey,
            System.Text.Json.JsonSerializer.Serialize(
                new SessionDraft(ClientId, quote)
            )
        );

        return Ok(quote);
    }

    // Confirma la solicitud y registra un nuevo trabajo.
    [Authorize(Roles = "Client"), HttpPost]
    public async Task<IActionResult> Create(ConfirmDraftInput input)
    {
        // Verifica que el borrador exista y corresponda a la solicitud.
        var draft = await ReadDraft();

        if (draft is null || draft.Id != input.DraftId)
            return Conflict(new
            {
                message = "El borrador cambió o expiró. Revisa el resumen y vuelve a confirmar."
            });

        // Inicia una transacción para mantener una lectura consistente del catálogo.
        await using var transaction = await db.Database
            .BeginTransactionAsync(IsolationLevel.RepeatableRead);

        // Comprueba que el catálogo y el precio acordado no hayan cambiado.
        var current = await Quote(draft.Input);

        if (current is null
            || current.TotalPrice != draft.TotalPrice
            || current.ServiceName != draft.ServiceName
            || current.ProductName != draft.ProductName)
            return Conflict(new
            {
                message = "El catálogo cambió. Genera un resumen nuevo antes de confirmar."
            });

        // Crea el trabajo con los datos confirmados por el cliente.
        var job = new Job
        {
            RequestId = draft.Id,
            ClientId = ClientId,
            ServiceId = draft.Input.ServiceId,
            ProductId = draft.Input.ProductId,
            ServiceName = draft.ServiceName,
            ProductName = draft.ProductName,
            Size = draft.Input.Size,
            Quantity = draft.Input.Quantity,
            Notes = draft.Input.Notes,
            TotalPrice = draft.TotalPrice
        };

        // Registra el trabajo en PostgreSQL y confirma la transacción.
        db.Jobs.Add(job);

        await db.SaveChangesAsync();
        await transaction.CommitAsync();

        // Elimina el borrador después de registrar el trabajo.
        HttpContext.Session.Remove(DraftKey);

        return StatusCode(201, new { job.Id });
    }

    // Consulta los trabajos del cliente autenticado.
    [Authorize(Roles = "Client"), HttpGet]
    public async Task<IActionResult> Mine() =>
        Ok((await Jobs
            .AsNoTracking()
            .Where(job => job.ClientId == ClientId)
            .OrderByDescending(job => job.RequestedAt)
            .ToListAsync())
            .Select(JobDto.From));

    // Consulta todos los trabajos desde el panel administrativo.
    [Authorize(Roles = "Admin"), HttpGet("admin")]
    public async Task<IActionResult> List([FromQuery] string? status)
    {
        var query = Jobs.AsNoTracking();

        // Filtra los trabajos por estado si se proporciona uno.
        if (!string.IsNullOrEmpty(status))
        {
            if (!TryStatus(status, out var value))
                return BadRequest(new
                {
                    message = "El estado no es válido."
                });

            query = query.Where(job => job.Status == value);
        }

        // Ordena los trabajos desde el más reciente.
        return Ok((await query
            .OrderByDescending(job => job.RequestedAt)
            .ToListAsync())
            .Select(JobDto.From));
    }

    // Modifica el estado de un trabajo.
    [Authorize(Roles = "Admin"), HttpPut("{id:int}/status")]
    public async Task<IActionResult> SetStatus(int id, StatusInput input)
    {
        // Verifica que el estado solicitado sea válido.
        if (!TryStatus(input.Status, out var target))
            return BadRequest(new
            {
                message = "El estado no es válido."
            });

        var job = await Jobs.SingleOrDefaultAsync(job => job.Id == id);

        if (job is null)
            return NotFound();

        // Define las transiciones permitidas entre los estados del trabajo.
        var allowed = (job.Status, target) switch
        {
            // Permite confirmar un trabajo pendiente.
            (JobStatus.Pending, JobStatus.Confirmed) => true,

            // Permite cancelar un trabajo que todavía no se ha entregado.
            (JobStatus.Pending or JobStatus.Confirmed
                or JobStatus.PhotoSelection or JobStatus.InPreparation,
                JobStatus.Cancelled) => true,

            // Permite entregar un trabajo únicamente si existe su archivo ZIP.
            (JobStatus.InPreparation, JobStatus.Delivered) =>
                job.FinalPath is not null
                && System.IO.File.Exists(storage.Resolve(job.FinalPath)),

            // Rechaza cualquier otra transición.
            _ => false
        };

        if (!allowed)
            return Conflict(new
            {
                message = "No se puede aplicar ese cambio de estado. Para entregar, primero se debe generar el ZIP."
            });

        // Actualiza el estado y la revisión del trabajo.
        job.Status = target;
        job.Revision++;

        await db.SaveChangesAsync();

        return Ok(JobDto.From(job));
    }

    // Genera el producto final en formato ZIP.
    [Authorize(Roles = "Admin"), HttpPost("{id:int}/final")]
    public async Task<IActionResult> Generate(
        int id,
        CancellationToken cancellationToken
    )
    {
        // Recupera el trabajo junto con su galería, fotografías y selecciones.
        var job = await Jobs
            .Include(job => job.Gallery!.Photos)
            .ThenInclude(photo => photo.Selection)
            .SingleOrDefaultAsync(job => job.Id == id, cancellationToken);

        if (job is null)
            return NotFound();

        // Verifica que el cliente haya confirmado la selección.
        if (job.Status != JobStatus.InPreparation
            || job.Gallery?.SelectionConfirmedAt is null)
            return Conflict(new
            {
                message = "Se requiere una selección confirmada y un trabajo en preparación."
            });

        // Obtiene únicamente las fotografías seleccionadas de la galería.
        var photos = job.Gallery.Photos
            .Where(photo =>
                photo.GalleryId == job.Id
                && photo.Selection is not null)
            .OrderBy(photo => photo.Id)
            .ToList();

        // Comprueba que la selección coincida con la cantidad solicitada.
        if (photos.Count != job.Quantity)
            return Conflict(new
            {
                message = "La selección no coincide con la cantidad solicitada."
            });

        string newPath;

        // Genera el archivo ZIP mediante el servicio de almacenamiento.
        try
        {
            newPath = await storage.GenerateZipAsync(
                job.Id,
                photos,
                cancellationToken
            );
        }
        catch (InvalidDataException exception)
        {
            return Conflict(new { message = exception.Message });
        }

        // Conserva la ubicación del producto anterior, si existe.
        var oldPath = job.FinalPath;

        try
        {
            // Registra la ubicación del nuevo ZIP en PostgreSQL.
            job.FinalPath = newPath;
            job.Revision++;

            await db.SaveChangesAsync(CancellationToken.None);
        }
        catch (DbUpdateConcurrencyException)
        {
            // Elimina el nuevo archivo si existe un conflicto de concurrencia.
            storage.Delete(newPath);

            throw;
        }

        // Elimina el producto anterior después de guardar los cambios.
        if (oldPath is not null)
            storage.Delete(oldPath);

        return Ok(JobDto.From(job));
    }

    // Permite al cliente descargar el producto final.
    [Authorize(Roles = "Client"), HttpGet("{id:int}/download")]
    public async Task<IActionResult> Download(int id)
    {
        // Verifica que el trabajo pertenezca al cliente autenticado.
        var job = await db.Jobs
            .AsNoTracking()
            .SingleOrDefaultAsync(job =>
                job.Id == id && job.ClientId == ClientId);

        // Comprueba que el producto final esté entregado y disponible.
        if (job?.Status != JobStatus.Delivered || job.FinalPath is null)
            return NotFound();

        // Obtiene la ubicación física del archivo ZIP.
        var path = storage.Resolve(job.FinalPath);

        // Devuelve el archivo como una descarga.
        return System.IO.File.Exists(path)
            ? PhysicalFile(
                path,
                "application/zip",
                $"photostudio-job-{id}.zip"
            )
            : NotFound();
    }

    // Recupera el borrador almacenado en la sesión.
    private async Task<DraftDto?> ReadDraft()
    {
        await HttpContext.Session.LoadAsync();

        // Recupera y deserializa el contenido JSON.
        var json = HttpContext.Session.GetString(DraftKey);

        var entry = json is null
            ? null
            : System.Text.Json.JsonSerializer.Deserialize<SessionDraft>(json);

        // Verifica que el borrador pertenezca al cliente autenticado.
        return entry?.ClientId == ClientId
            ? entry.Draft
            : null;
    }

    // Valida la configuración de la solicitud y calcula su importe.
    private async Task<DraftDto?> Quote(DraftInput input)
    {
        // Consulta el servicio y el producto seleccionados.
        var service = await db.Services
            .AsNoTracking()
            .SingleOrDefaultAsync(item =>
                item.Id == input.ServiceId && item.IsActive);

        var product = await db.Products
            .AsNoTracking()
            .SingleOrDefaultAsync(item =>
                item.Id == input.ProductId && item.IsActive);

        if (service is null || product is null)
            return null;

        // Obtiene los tamaños disponibles y normaliza el tamaño seleccionado.
        var sizes = ProductDto.ParseSizes(product.Sizes);

        var size = string.IsNullOrWhiteSpace(input.Size)
            ? null
            : input.Size.Trim();

        // Comprueba que el tamaño seleccionado sea válido para el producto.
        if (sizes.Length == 0 ? size is not null : !sizes.Contains(size))
            return null;

        // Normaliza los campos opcionales de la solicitud.
        var normalized = input with
        {
            Size = size,
            Notes = string.IsNullOrWhiteSpace(input.Notes)
                ? null
                : input.Notes.Trim()
        };

        // Genera un identificador para el borrador y calcula el precio total.
        return new DraftDto(
            Guid.NewGuid(),
            normalized,
            service.Name,
            product.Name,
            service.Price + product.Price
        );
    }

    // Convierte una cadena al estado correspondiente y verifica su validez.
    private static bool TryStatus(string? raw, out JobStatus status) =>
        Enum.TryParse(raw, out status) && raw == status.ToString();
}