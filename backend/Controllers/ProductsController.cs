using backend.Data;
using backend.DTOs;
using backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

// Controlador encargado de gestionar los productos del estudio.
[ApiController, Route("api/products")]
public class ProductsController(StudioContext db) : ControllerBase
{
    // Consulta los productos activos del catálogo.
    [HttpGet]
    public async Task<IActionResult> List() =>
        Ok((await db.Products
            .AsNoTracking()
            .Where(item => item.IsActive)
            .OrderBy(item => item.Id)
            .ToListAsync())
            .Select(ProductDto.From));

    // Consulta todos los productos, incluyendo los desactivados.
    [Authorize(Roles = "Admin"), HttpGet("admin")]
    public async Task<IActionResult> ListAll() =>
        Ok((await db.Products
            .AsNoTracking()
            .OrderBy(item => item.Id)
            .ToListAsync())
            .Select(ProductDto.From));

    // Registra un nuevo producto.
    [Authorize(Roles = "Admin"), HttpPost]
    public Task<IActionResult> Create(CatalogInput input) =>
        Save(null, input);

    // Actualiza un producto existente.
    [Authorize(Roles = "Admin"), HttpPut("{id:int}")]
    public Task<IActionResult> Update(int id, CatalogInput input) =>
        Save(id, input);

    // Centraliza las operaciones de registro y actualización de productos.
    private async Task<IActionResult> Save(int? id, CatalogInput input)
    {
        // Obtiene y normaliza los datos del producto.
        var name = input.Name.Trim();
        var price = input.Price!.Value;
        var sizes = ProductDto.ParseSizes(input.Sizes);

        // Verifica que el precio no tenga más de dos decimales.
        if (price != decimal.Round(price, 2))
            return BadRequest(new
            {
                message = "El precio admite hasta dos decimales."
            });

        // Valida la longitud de los tamaños disponibles.
        if (sizes.Any(size => size.Length > 40))
            return BadRequest(new
            {
                message = "Cada tamaño admite hasta 40 caracteres."
            });

        // Recupera el producto existente o crea uno nuevo.
        var product = id.HasValue
            ? await db.Products.FindAsync(id.Value)
            : new Product
            {
                Name = name,
                Description = input.Description.Trim()
            };

        if (product is null)
            return NotFound();

        // Verifica que no exista otro producto con el mismo nombre.
        if (await db.Products.AnyAsync(item => item.Name == name && item.Id != id))
            return Conflict(new
            {
                message = "Ya existe un producto con ese nombre."
            });

        // Establece los datos del producto.
        product.Name = name;
        product.Description = input.Description.Trim();
        product.Price = price;
        product.IsActive = input.IsActive;

        // Almacena los tamaños disponibles separados por comas.
        product.Sizes = sizes.Length == 0
            ? null
            : string.Join(',', sizes);

        // Agrega el producto a la base de datos si es un registro nuevo.
        if (!id.HasValue)
            db.Products.Add(product);

        // Guarda los cambios en PostgreSQL.
        await db.SaveChangesAsync();

        // Devuelve el producto registrado o actualizado.
        return StatusCode(id.HasValue ? 200 : 201, ProductDto.From(product));
    }
}