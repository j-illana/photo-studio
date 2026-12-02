using backend.Data;
using backend.DTOs;
using backend.Models;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

// Controlador encargado del registro, autenticación y manejo de sesiones.
[ApiController, Route("api/auth")]
public class AuthController(
    UserManager<AppUser> users,
    SignInManager<AppUser> signIn,
    StudioContext db
) : ControllerBase
{
    // Genera un token para proteger las solicitudes contra ataques CSRF.
    [HttpGet("csrf")]
    public IActionResult Csrf([FromServices] IAntiforgery antiforgery) =>
        Ok(new { token = antiforgery.GetAndStoreTokens(HttpContext).RequestToken });

    // Consulta la información del usuario autenticado.
    [Authorize, HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var user = await users.GetUserAsync(User);

        // Devuelve el perfil del usuario junto con su rol.
        return user is null
            ? Unauthorized()
            : Ok(Profile(user, User.IsInRole("Admin") ? "Admin" : "Client"));
    }

    // Registra una nueva cuenta de cliente.
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterInput input)
    {
        // Verifica que no exista una sesión activa.
        if (User.Identity?.IsAuthenticated == true)
            return Conflict(new { message = "Cierra la sesión antes de registrarte." });

        // Comprueba que las contraseñas coincidan.
        if (input.Password != input.ConfirmPassword)
            return BadRequest(new { message = "Las contraseñas no coinciden." });

        // Obtiene los datos del cliente.
        var email = input.Client.Email.Trim();

        var user = new AppUser
        {
            FullName = input.Client.FullName.Trim(),
            Email = email,
            UserName = email,
            PhoneNumber = input.Client.Phone.Trim()
        };

        // Inicia una transacción para registrar al usuario y asignar su rol.
        await using var transaction = await db.Database.BeginTransactionAsync();

        // Registra al usuario mediante Identity y almacena el hash de su contraseña.
        var result = await users.CreateAsync(user, input.Password);

        if (!result.Succeeded)
            return BadRequest(new
            {
                errors = result.Errors.Select(error => error.Description).Distinct()
            });

        // Asigna el rol de cliente al usuario registrado.
        result = await users.AddToRoleAsync(user, "Client");

        if (!result.Succeeded)
            return Problem(title: "No se pudo registrar el cliente.");

        // Confirma la transacción después de completar el registro.
        await transaction.CommitAsync();

        return StatusCode(201, new
        {
            message = "La cuenta se creó correctamente. Ya puedes iniciar sesión."
        });
    }

    // Autentica al usuario mediante su correo y contraseña.
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginInput input)
    {
        // Evita iniciar otra sesión mientras exista una activa.
        if (User.Identity?.IsAuthenticated == true)
            return Conflict(new { message = "Ya existe una sesión activa." });

        // Busca al usuario mediante su correo electrónico.
        var user = await users.FindByEmailAsync(input.Email.Trim());

        // Verifica las credenciales y establece la cookie de autenticación.
        var result = user is null
            ? null
            : await signIn.PasswordSignInAsync(
                user,
                input.Password,
                false,
                lockoutOnFailure: true
            );

        // Rechaza el acceso si las credenciales no son válidas.
        if (user is null || result?.Succeeded != true)
            return Unauthorized(new
            {
                message = "No se pudo iniciar sesión. Verifica las credenciales o inténtalo más tarde."
            });

        // Elimina los datos temporales de la sesión anterior.
        await HttpContext.Session.LoadAsync();
        HttpContext.Session.Clear();

        // Devuelve la información del usuario autenticado y su rol.
        return Ok(Profile(
            user,
            await users.IsInRoleAsync(user, "Admin") ? "Admin" : "Client"
        ));
    }

    // Cierra la sesión del usuario autenticado.
    [Authorize, HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        // Elimina la información almacenada temporalmente en la sesión.
        await HttpContext.Session.LoadAsync();
        HttpContext.Session.Clear();

        // Finaliza la autenticación mediante Identity.
        await signIn.SignOutAsync();

        return NoContent();
    }

    // Construye el perfil del usuario sin incluir información sensible.
    private static object Profile(AppUser user, string role) =>
        new
        {
            user.Id,
            user.FullName,
            user.Email,
            Role = role
        };
}