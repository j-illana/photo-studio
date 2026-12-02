using backend.Data;
using backend.DTOs;
using backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

// Controlador encargado de gestionar los clientes del estudio.
// Únicamente permite el acceso a usuarios con el rol Admin.
[Authorize(Roles = "Admin"), ApiController, Route("api/clients")]
public class ClientsController(
    StudioContext db,
    UserManager<AppUser> users
) : ControllerBase
{
    // Consulta los usuarios que tienen asignado el rol Client.
    private IQueryable<AppUser> Clients =>
        from user in db.Users
        join userRole in db.UserRoles on user.Id equals userRole.UserId
        join role in db.Roles on userRole.RoleId equals role.Id
        where role.Name == "Client"
        select user;

    // Obtiene la lista de clientes registrados.
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? search)
    {
        // Realiza la consulta sin rastrear cambios en las entidades.
        var query = Clients.AsNoTracking();

        // Filtra los clientes por nombre o correo electrónico.
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToUpperInvariant();

            query = query.Where(user =>
                user.FullName.ToUpper().Contains(term) ||
                user.NormalizedEmail!.Contains(term)
            );
        }

        // Ordena los clientes por nombre y devuelve sus datos básicos.
        return Ok(await query
            .OrderBy(user => user.FullName)
            .Select(user => new
            {
                user.Id,
                user.FullName,
                user.Email,
                Phone = user.PhoneNumber
            })
            .ToListAsync());
    }

    // Consulta los trabajos asociados a un cliente.
    [HttpGet("{id}/jobs")]
    public async Task<IActionResult> Jobs(string id)
    {
        // Verifica que el cliente exista.
        if (!await Clients.AnyAsync(user => user.Id == id))
            return NotFound();

        // Obtiene los trabajos del cliente junto con sus galerías.
        var jobs = await db.Jobs
            .AsNoTracking()
            .Include(job => job.Gallery)
            .Include(job => job.Client)
            .Where(job => job.ClientId == id)
            .OrderByDescending(job => job.RequestedAt)
            .ToListAsync();

        // Convierte los trabajos a DTOs y devuelve el resultado.
        return Ok(jobs.Select(JobDto.From));
    }

    // Actualiza la información de un cliente.
    [HttpPut("{id}")]
    public async Task<IActionResult> Update(string id, ClientInput input)
    {
        // Busca al cliente mediante su identificador.
        var user = await Clients.SingleOrDefaultAsync(user => user.Id == id);

        if (user is null)
            return NotFound();

        var email = input.Email.Trim();
        var phone = input.Phone.Trim();

        // Restablece la confirmación si cambia el correo o el teléfono.
        if (!string.Equals(user.Email, email, StringComparison.OrdinalIgnoreCase))
            user.EmailConfirmed = false;

        if (user.PhoneNumber != phone)
            user.PhoneNumberConfirmed = false;

        // Actualiza los datos del cliente.
        user.FullName = input.FullName.Trim();
        user.Email = email;
        user.UserName = email;
        user.PhoneNumber = phone;

        // Guarda los cambios mediante ASP.NET Core Identity.
        var result = await users.UpdateAsync(user);

        // Devuelve los errores si no se pudo actualizar el cliente.
        if (!result.Succeeded)
            return BadRequest(new
            {
                errors = result.Errors
                    .Select(error => error.Description)
                    .Distinct()
            });

        // Devuelve la información actualizada del cliente.
        return Ok(new
        {
            user.Id,
            user.FullName,
            user.Email,
            Phone = user.PhoneNumber
        });
    }
}