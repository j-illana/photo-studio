using System.IO.Compression;
using backend.Models;

namespace backend.Services;

// Servicio encargado del almacenamiento de fotografías y productos finales.
public class PrivateStorage(
    IWebHostEnvironment environment,
    IConfiguration configuration,
    ILogger<PrivateStorage> logger
)
{
    // Límites establecidos para la carga de fotografías.
    public const long MaxPhotoBytes = 8 * 1024 * 1024;
    public const int MaxBatch = 10;

    // Obtiene la ruta absoluta del directorio de almacenamiento privado.
    private readonly string root = Path.GetFullPath(
        configuration["Storage:Root"] ?? "Storage",
        environment.ContentRootPath
    );

    // Convierte una ruta relativa interna en una ruta física del servidor.
    public string Resolve(string relativePath)
    {
        var parts = relativePath.Split('/');

        // Verifica que la ruta pertenezca a un directorio permitido
        // y que no contenga caracteres o segmentos no autorizados.
        if (parts.Length != 2
            || parts[0] is not ("photos" or "products")
            || parts[1].Length == 0
            || parts[1].Any(character =>
                !char.IsAsciiLetterOrDigit(character)
                && character is not ('-' or '.'))
            || parts[1] is "." or "..")
        {
            throw new InvalidOperationException(
                "La ruta interna no es válida."
            );
        }

        return Path.Combine(root, parts[0], parts[1]);
    }

    // Valida y almacena una fotografía en el sistema de archivos.
    public async Task<Photo> SavePhotoAsync(
        IFormFile file,
        CancellationToken cancellationToken
    )
    {
        // Comprueba que el archivo no esté vacío ni supere los 8 MB.
        if (file.Length is <= 0 or > MaxPhotoBytes)
        {
            throw new InvalidDataException(
                "Cada fotografía debe pesar entre 1 byte y 8 MB."
            );
        }

        // Obtiene el nombre y la extensión del archivo.
        var suppliedName = Path.GetFileName(
            file.FileName.Replace('\\', '/')
        );

        var extension = Path.GetExtension(suppliedName).ToLowerInvariant();

        // Comprueba que la extensión corresponda a un formato permitido.
        if (extension is not (".jpg" or ".jpeg" or ".png" or ".webp"))
        {
            throw new InvalidDataException(
                "Solo se permiten archivos JPEG, PNG o WebP."
            );
        }

        // Utiliza una extensión común para los archivos JPEG.
        if (extension == ".jpeg")
        {
            extension = ".jpg";
        }

        // Determina el tipo MIME a partir de la extensión.
        var contentType = extension switch
        {
            ".jpg" => "image/jpeg",
            ".png" => "image/png",
            _ => "image/webp"
        };

        // Genera un nombre único para almacenar la fotografía.
        var relative = $"photos/{Guid.NewGuid():N}{extension}";
        var path = Resolve(relative);

        // Crea el directorio si todavía no existe.
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);

        try
        {
            // Crea el archivo sin sobrescribir fotografías existentes.
            await using var destination = new FileStream(
                path,
                FileMode.CreateNew,
                FileAccess.Write,
                FileShare.None,
                65536,
                true
            );

            // Copia el contenido directamente al sistema de archivos.
            await file.CopyToAsync(destination, cancellationToken);
        }
        catch
        {
            // Elimina el archivo incompleto si ocurre un error.
            Delete(relative);
            throw;
        }

        // Elimina los caracteres de control del nombre original.
        var name = string.Concat(
            suppliedName.Where(character => !char.IsControl(character))
        ).Trim();

        // Devuelve los metadatos que se almacenarán en PostgreSQL.
        return new Photo
        {
            Name = name.Length <= 150 ? name : name[..145] + extension,
            RelativePath = relative,
            ContentType = contentType,
            Size = file.Length
        };
    }

    // Genera un archivo ZIP con las fotografías seleccionadas.
    public async Task<string> GenerateZipAsync(
        int jobId,
        IReadOnlyList<Photo> photos,
        CancellationToken cancellationToken
    )
    {
        // Comprueba que exista una selección y que sus archivos estén disponibles.
        if (photos.Count == 0
            || photos.Any(photo => !File.Exists(Resolve(photo.RelativePath))))
        {
            throw new InvalidDataException(
                "No se encontraron todos los archivos de la selección."
            );
        }

        // Genera una ruta única para el producto final.
        var relative = $"products/photostudio-job-{jobId}-{Guid.NewGuid():N}.zip";
        var path = Resolve(relative);

        // Crea el directorio de productos si todavía no existe.
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);

        try
        {
            // Crea un nuevo archivo sin sobrescribir el producto anterior.
            await using var destination = new FileStream(
                path,
                FileMode.CreateNew,
                FileAccess.Write,
                FileShare.None,
                65536,
                true
            );

            // Inicializa el archivo ZIP mediante System.IO.Compression.
            using var zip = new ZipArchive(
                destination,
                ZipArchiveMode.Create,
                leaveOpen: true
            );

            // Agrega cada fotografía seleccionada al archivo ZIP.
            foreach (var photo in photos)
            {
                // Utiliza el identificador para evitar nombres duplicados.
                // No aplica compresión adicional a las imágenes.
                var entry = zip.CreateEntry(
                    $"foto-{photo.Id}{Path.GetExtension(photo.RelativePath)}",
                    CompressionLevel.NoCompression
                );

                // Abre la fotografía original y su entrada dentro del ZIP.
                await using var input = File.OpenRead(
                    Resolve(photo.RelativePath)
                );

                await using var output = entry.Open();

                // Copia el contenido de la fotografía al ZIP.
                await input.CopyToAsync(output, cancellationToken);
            }

            // Devuelve la ruta relativa del producto generado.
            return relative;
        }
        catch
        {
            // Elimina el ZIP incompleto si ocurre un error.
            Delete(relative);
            throw;
        }
    }

    // Elimina un archivo del almacenamiento privado.
    public void Delete(string relativePath)
    {
        try
        {
            File.Delete(Resolve(relativePath));
        }
        catch (IOException exception)
        {
            // Registra una advertencia si ocurre un error de entrada o salida.
            logger.LogWarning(
                exception,
                "No se pudo eliminar un archivo interno."
            );
        }
        catch (UnauthorizedAccessException exception)
        {
            // Registra una advertencia si no existen permisos suficientes.
            logger.LogWarning(
                exception,
                "No se pudo eliminar un archivo interno."
            );
        }
    }
}