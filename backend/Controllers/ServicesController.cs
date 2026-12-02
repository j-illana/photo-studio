using backend.Data;
using backend.DTOs;
using backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

// Controlador encargado de gestionar los servicios del estudio.
[ApiController, Route("api/services")]
public class ServicesController(StudioContext db) : ControllerBase
{
    // Consulta los servicios activos del catálogo.
    [HttpGet]
    public async Task<IActionResult> List() =>
        Ok((await db.Services
            .AsNoTracking()
            .Where(item => item.IsActive)
            .OrderBy(item => item.Id)
            .ToListAsync())
            .Select(ServiceDto.From));

    // Consulta todos los servicios, incluyendo los desactivados.
    [Authorize(Roles = "Admin"), HttpGet("admin")]
    public async Task<IActionResult> ListAll() =>
        Ok((await db.Services
            .AsNoTracking()
            .OrderBy(item => item.Id)
            .ToListAsync())
            .Select(ServiceDto.From));

    // Registra un nuevo servicio.
    [Authorize(Roles = "Admin"), HttpPost]
    public Task<IActionResult> Create(CatalogInput input) =>
        Save(null, input);

    // Actualiza un servicio existente.
    [Authorize(Roles = "Admin"), HttpPut("{id:int}")]
    public Task<IActionResult> Update(int id, CatalogInput input) =>
        Save(id, input);

    // Centraliza las operaciones de registro y actualización de servicios.
    private async Task<IActionResult> Save(int? id, CatalogInput input)
    {
        // Obtiene y normaliza los datos del servicio.
        var name = input.Name.Trim();
        var price = input.Price!.Value;
        var image = input.ImageUrl?.Trim();

        // Verifica que el precio no tenga más de dos decimales.
        if (price != decimal.Round(price, 2))
            return BadRequest(new
            {
                message = "El precio admite hasta dos decimales."
            });

        // Verifica que la ruta de la imagen corresponda a un recurso local permitido.
        if (!string.IsNullOrEmpty(image)
            && !System.Text.RegularExpressions.Regex.IsMatch(
                image,
                @"\A/images/[a-zA-Z0-9_-]+\.(svg|jpg|jpeg|png|webp)\z"
            ))
            return BadRequest(new
            {
                message = "La imagen debe ser un recurso local dentro de /images/."
            });

        // Recupera el servicio existente o crea uno nuevo.
        var service = id.HasValue
            ? await db.Services.FindAsync(id.Value)
            : new PhotoService
            {
                Name = name,
                Description = input.Description.Trim()
            };

        if (service is null)
            return NotFound();

        // Verifica que no exista otro servicio con el mismo nombre.
        if (await db.Services.AnyAsync(item => item.Name == name && item.Id != id))
            return Conflict(new
            {
                message = "Ya existe un servicio con ese nombre."
            });

        // Establece los datos del servicio.
        service.Name = name;
        service.Description = input.Description.Trim();
        service.Price = price;
        service.ImageUrl = string.IsNullOrEmpty(image) ? null : image;
        service.IsActive = input.IsActive;

        // Agrega el servicio a la base de datos si es un registro nuevo.
        if (!id.HasValue)
            db.Services.Add(service);

        // Guarda los cambios en PostgreSQL.
        await db.SaveChangesAsync();

        // Devuelve el servicio registrado o actualizado.
        return StatusCode(id.HasValue ? 200 : 201, ServiceDto.From(service));
    }
}