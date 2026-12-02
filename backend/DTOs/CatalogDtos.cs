using System.ComponentModel.DataAnnotations;
using backend.Models;

namespace backend.DTOs;

// Define los datos necesarios para registrar o actualizar servicios y productos.
public record CatalogInput(
    [Required(ErrorMessage = "El nombre es obligatorio."),
    StringLength(100, ErrorMessage = "El nombre admite hasta 100 caracteres.")]
    string Name,

    [Required(ErrorMessage = "La descripción es obligatoria."),
    StringLength(600, ErrorMessage = "La descripción admite hasta 600 caracteres.")]
    string Description,

    [Required(ErrorMessage = "El precio es obligatorio."),
    Range(typeof(decimal), "0", "99999999.99", ErrorMessage = "El precio está fuera de rango.")]
    decimal? Price,

    bool IsActive,

    [StringLength(250, ErrorMessage = "La ruta de la imagen es demasiado larga.")]
    string? ImageUrl,

    [StringLength(150, ErrorMessage = "La lista de tamaños es demasiado larga.")]
    string? Sizes
);

// Representa la información de un servicio que se envía al frontend.
public record ServiceDto(
    int Id,
    string Name,
    string Description,
    decimal Price,
    bool IsActive,
    string? ImageUrl
)
{
    // Convierte una entidad PhotoService en un DTO.
    public static ServiceDto From(PhotoService service) =>
        new(
            service.Id,
            service.Name,
            service.Description,
            service.Price,
            service.IsActive,
            service.ImageUrl
        );
}

// Representa la información de un producto que se envía al frontend.
public record ProductDto(
    int Id,
    string Name,
    string Description,
    decimal Price,
    bool IsActive,
    string[] Sizes
)
{
    // Separa los tamaños por comas y elimina espacios, valores vacíos y duplicados.
    public static string[] ParseSizes(string? sizes) =>
        (sizes ?? "")
            .Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
            .Distinct()
            .ToArray();

    // Convierte una entidad Product en un DTO.
    public static ProductDto From(Product product) =>
        new(
            product.Id,
            product.Name,
            product.Description,
            product.Price,
            product.IsActive,
            ParseSizes(product.Sizes)
        );
}