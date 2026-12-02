using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace backend.Models;

// Representa a los usuarios del sistema.
// Extiende el modelo de Identity para almacenar el nombre completo.
public class AppUser : IdentityUser
{
    [MaxLength(100)]
    public required string FullName { get; set; }
}

// Representa los servicios fotográficos ofrecidos por el estudio.
public class PhotoService
{
    public int Id { get; set; }

    [MaxLength(100)]
    public required string Name { get; set; }

    [MaxLength(600)]
    public required string Description { get; set; }

    [Precision(12, 2)]
    public decimal Price { get; set; }

    [MaxLength(250)]
    public string? ImageUrl { get; set; }

    // Indica si el servicio está disponible en el catálogo.
    public bool IsActive { get; set; }
}

// Representa los productos ofrecidos por el estudio.
public class Product
{
    public int Id { get; set; }

    [MaxLength(100)]
    public required string Name { get; set; }

    [MaxLength(600)]
    public required string Description { get; set; }

    [Precision(12, 2)]
    public decimal Price { get; set; }

    public bool IsActive { get; set; }

    // Almacena los tamaños disponibles separados por comas.
    [MaxLength(150)]
    public string? Sizes { get; set; }
}

// Define los posibles estados de un trabajo.
public enum JobStatus
{
    Pending,
    Confirmed,
    PhotoSelection,
    InPreparation,
    Delivered,
    Cancelled
}

// Representa una solicitud de servicio confirmada por un cliente.
public class Job
{
    public int Id { get; set; }

    // Identificador de la solicitud utilizado para evitar registros duplicados.
    public Guid RequestId { get; set; }

    // Relación con el cliente que solicitó el trabajo.
    public required string ClientId { get; set; }
    public AppUser Client { get; set; } = null!;

    // Identificadores del servicio y producto seleccionados.
    public int ServiceId { get; set; }
    public int ProductId { get; set; }

    // Conserva los nombres del servicio y producto al confirmar la solicitud.
    [MaxLength(100)]
    public required string ServiceName { get; set; }

    [MaxLength(100)]
    public required string ProductName { get; set; }

    // Información relacionada con la personalización del producto.
    [MaxLength(40)]
    public string? Size { get; set; }

    public int Quantity { get; set; }

    [MaxLength(800)]
    public string? Notes { get; set; }

    // Conserva el precio acordado al confirmar la solicitud.
    [Precision(12, 2)]
    public decimal TotalPrice { get; set; }

    // Establece la fecha de registro y el estado inicial del trabajo.
    public DateTime RequestedAt { get; set; } = DateTime.UtcNow;
    public JobStatus Status { get; set; } = JobStatus.Pending;

    // Galería fotográfica asociada al trabajo.
    public Gallery? Gallery { get; set; }

    // Ruta relativa del archivo ZIP correspondiente al producto final.
    [MaxLength(100)]
    public string? FinalPath { get; set; }

    // Permite detectar modificaciones concurrentes del trabajo.
    [ConcurrencyCheck]
    public int Revision { get; set; }
}

// Representa la galería fotográfica asociada a un trabajo.
public class Gallery
{
    // Utiliza el identificador del trabajo como clave primaria y foránea.
    [Key]
    public int JobId { get; set; }

    public Job Job { get; set; } = null!;

    // Almacena la fecha en que el cliente confirmó su selección.
    public DateTime? SelectionConfirmedAt { get; set; }

    // Contiene las fotografías pertenecientes a la galería.
    public List<Photo> Photos { get; set; } = [];
}

// Representa una fotografía almacenada en el servidor.
public class Photo
{
    public int Id { get; set; }

    // Relación con la galería a la que pertenece la fotografía.
    public int GalleryId { get; set; }
    public Gallery Gallery { get; set; } = null!;

    // Nombre original de la fotografía.
    [MaxLength(150)]
    public required string Name { get; set; }

    // Ruta relativa del archivo almacenado en el servidor.
    [MaxLength(100)]
    public required string RelativePath { get; set; }

    // Tipo MIME de la imagen.
    [MaxLength(20)]
    public required string ContentType { get; set; }

    // Tamaño del archivo en bytes.
    public long Size { get; set; }

    // Indica si la fotografía forma parte de la selección del cliente.
    public PhotoSelection? Selection { get; set; }
}

// Representa una fotografía seleccionada por el cliente.
public class PhotoSelection
{
    // Utiliza el identificador de la fotografía como clave primaria y foránea.
    [Key]
    public int PhotoId { get; set; }
}