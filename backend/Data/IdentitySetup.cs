using backend.Models;
using Microsoft.AspNetCore.Identity;

namespace backend.Data;

// Inicializa los roles y la cuenta administrativa del sistema.
public static class IdentitySetup
{
    public static async Task InitializeAsync(
        IServiceProvider services,
        IConfiguration configuration
    )
    {
        // Recupera las credenciales administrativas desde la configuración.
        var email = configuration["Admin:Email"]?.Trim();
        var password = configuration["Admin:Password"];

        // Verifica que las credenciales administrativas estén configuradas.
        if (string.IsNullOrWhiteSpace(email)
            || string.IsNullOrWhiteSpace(password))
            throw new InvalidOperationException(
                "Configura Admin:Email y Admin:Password antes de iniciar PhotoStudio."
            );

        // Crea un ámbito para acceder a los servicios de Identity.
        await using var scope = services.CreateAsyncScope();

        var roles = scope.ServiceProvider
            .GetRequiredService<RoleManager<IdentityRole>>();

        var users = scope.ServiceProvider
            .GetRequiredService<UserManager<AppUser>>();

        // Crea los roles Client y Admin si todavía no existen.
        foreach (var role in new[] { "Client", "Admin" })
            if (!await roles.RoleExistsAsync(role))
                EnsureSuccess(await roles.CreateAsync(new IdentityRole(role)));

        // Comprueba si la cuenta administrativa ya existe.
        var admin = await users.FindByEmailAsync(email);

        if (admin is not null)
        {
            // Verifica que la cuenta existente tenga el rol Admin.
            if (!await users.IsInRoleAsync(admin, "Admin"))
                throw new InvalidOperationException(
                    "El correo administrativo ya pertenece a otra cuenta. Configura un correo distinto."
                );

            return;
        }

        // Inicia una transacción para crear la cuenta y asignar su rol.
        var db = scope.ServiceProvider.GetRequiredService<StudioContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();

        // Establece los datos de la cuenta administrativa.
        admin = new AppUser
        {
            FullName = "Administración",
            UserName = email,
            Email = email
        };

        // Registra al administrador mediante ASP.NET Core Identity.
        EnsureSuccess(await users.CreateAsync(admin, password));

        // Asigna el rol Admin a la cuenta registrada.
        EnsureSuccess(await users.AddToRoleAsync(admin, "Admin"));

        // Confirma la transacción después de completar el registro.
        await transaction.CommitAsync();
    }

    // Verifica el resultado de las operaciones realizadas mediante Identity.
    private static void EnsureSuccess(IdentityResult result)
    {
        if (!result.Succeeded)
            throw new InvalidOperationException(
                string.Join(" ", result.Errors.Select(error => error.Description))
            );
    }
}

// Personaliza los mensajes de error de Identity en español.
public class SpanishIdentityErrors : IdentityErrorDescriber
{
    // Mensajes relacionados con el correo y el nombre de usuario.
    public override IdentityError DuplicateEmail(string email) =>
        Error(nameof(DuplicateEmail), "Ya existe una cuenta con ese correo.");

    public override IdentityError DuplicateUserName(string userName) =>
        Error(nameof(DuplicateUserName), "Ya existe una cuenta con ese correo.");

    public override IdentityError InvalidUserName(string? userName) =>
        Error(nameof(InvalidUserName), "El correo contiene caracteres no permitidos.");

    public override IdentityError InvalidEmail(string? email) =>
        Error(nameof(InvalidEmail), "El correo no es válido.");

    // Mensajes relacionados con los requisitos de las contraseñas.
    public override IdentityError PasswordTooShort(int length) =>
        Error(
            nameof(PasswordTooShort),
            $"La contraseña debe tener al menos {length} caracteres."
        );

    public override IdentityError PasswordRequiresDigit() =>
        Error(nameof(PasswordRequiresDigit), "La contraseña debe incluir un número.");

    public override IdentityError PasswordRequiresLower() =>
        Error(nameof(PasswordRequiresLower), "La contraseña debe incluir una minúscula.");

    public override IdentityError PasswordRequiresUpper() =>
        Error(nameof(PasswordRequiresUpper), "La contraseña debe incluir una mayúscula.");

    public override IdentityError PasswordRequiresNonAlphanumeric() =>
        Error(nameof(PasswordRequiresNonAlphanumeric), "La contraseña debe incluir un símbolo.");

    // Construye un objeto de error con su código y descripción.
    private static IdentityError Error(string code, string description) =>
        new()
        {
            Code = code,
            Description = description
        };
}