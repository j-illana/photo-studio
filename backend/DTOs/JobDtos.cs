using System.ComponentModel.DataAnnotations;
using backend.Models;

namespace backend.DTOs;

// Define los datos necesarios para configurar una solicitud de servicio.
public record DraftInput(
    [Range(1, int.MaxValue, ErrorMessage = "Selecciona un servicio.")]
    int ServiceId,

    [Range(1, int.MaxValue, ErrorMessage = "Selecciona un producto.")]
    int ProductId,

    [StringLength(40, ErrorMessage = "El tamaño admite hasta 40 caracteres.")]
    string? Size,

    [Range(1, 100, ErrorMessage = "La cantidad debe estar entre 1 y 100.")]
    int Quantity,

    [StringLength(800, ErrorMessage = "Las observaciones admiten hasta 800 caracteres.")]
    string? Notes
);

// Representa el borrador de la solicitud junto con su precio total.
public record DraftDto(
    Guid Id,
    DraftInput Input,
    string ServiceName,
    string ProductName,
    decimal TotalPrice
);

// Contiene el identificador del borrador que se desea confirmar.
public record ConfirmDraftInput(Guid DraftId);

// Define el nuevo estado de un trabajo.
public record StatusInput(string? Status);

// Contiene los identificadores de las fotografías seleccionadas.
public record SelectionInput(
    [Required(ErrorMessage = "Selecciona las fotografías."),
    MaxLength(100, ErrorMessage = "La selección supera 100 fotografías.")]
    int[] PhotoIds
);

// Representa la información de un trabajo que se envía al frontend.
public record JobDto(
    int Id,
    string ServiceName,
    string ProductName,
    string? Size,
    int Quantity,
    string? Notes,
    decimal TotalPrice,
    DateTime RequestedAt,
    string Status,
    int? GalleryId,
    bool HasFinal,
    bool CanDownload,
    string ClientName
)
{
    // Convierte una entidad Job en un DTO.
    public static JobDto From(Job job) =>
        new(
            job.Id,
            job.ServiceName,
            job.ProductName,
            job.Size,
            job.Quantity,
            job.Notes,
            job.TotalPrice,
            job.RequestedAt,
            job.Status.ToString(),
            job.Gallery?.JobId,

            // Indica si se ha generado el producto final.
            job.FinalPath is not null,

            // Permite la descarga del producto únicamente después de su entrega.
            job.Status == JobStatus.Delivered && job.FinalPath is not null,

            job.Client.FullName
        );
}