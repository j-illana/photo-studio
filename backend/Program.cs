using backend.Data;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

// Inicializa la configuración de la aplicación.
var builder = WebApplication.CreateBuilder(args);

const string sessionCookieName = ".PhotoStudio.Session";

// Recupera la cadena de conexión y configura PostgreSQL mediante Npgsql.
var connection = builder.Configuration.GetConnectionString("DefaultConnection");

builder.Services.AddDbContext<StudioContext>(
    options => options.UseNpgsql(connection)
);

// Configuración de ASP.NET Core Identity.
builder.Services.AddIdentity<AppUser, IdentityRole>(options =>
{
    // Requiere un correo electrónico único para cada usuario.
    options.User.RequireUniqueEmail = true;

    // Establece la longitud mínima de las contraseñas.
    options.Password.RequiredLength = 8;
})
.AddEntityFrameworkStores<StudioContext>()
.AddErrorDescriber<SpanishIdentityErrors>();

// Configuración de la cookie de autenticación.
builder.Services.ConfigureApplicationCookie(options =>
{
    ConfigureCookie(options.Cookie, ".PhotoStudio.Auth");

    // Establece una vigencia de dos horas sin renovación automática.
    options.ExpireTimeSpan = TimeSpan.FromHours(2);
    options.SlidingExpiration = false;

    // Devuelve HTTP 401 cuando el usuario no está autenticado.
    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = 401;
        return Task.CompletedTask;
    };

    // Devuelve HTTP 403 cuando el usuario no tiene permisos suficientes.
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = 403;
        return Task.CompletedTask;
    };
});

// Configuración del almacenamiento de sesiones en memoria.
builder.Services.AddDistributedMemoryCache();

builder.Services.AddSession(options =>
{
    ConfigureCookie(options.Cookie, sessionCookieName);

    // Establece un tiempo de expiración de 30 minutos de inactividad.
    options.IdleTimeout = TimeSpan.FromMinutes(30);
    options.Cookie.IsEssential = true;
});

// Configuración de la protección contra ataques CSRF.
builder.Services.AddAntiforgery(options =>
{
    ConfigureCookie(options.Cookie, ".PhotoStudio.Csrf");

    // Define el encabezado utilizado para enviar el token antifalsificación.
    options.HeaderName = "X-CSRF-TOKEN";
});

// Registra los controladores y aplica el filtro CSRF de manera global.
builder.Services.AddControllers(options =>
    options.Filters.Add<CsrfFilter>()
)
.ConfigureApiBehaviorOptions(options =>
    options.InvalidModelStateResponseFactory = context =>
    {
        // Recupera los errores de validación de los datos recibidos.
        var errors = context.ModelState.Values
            .SelectMany(value => value.Errors)
            .Select(error =>
                error.Exception is null && error.ErrorMessage.Length > 0
                    ? error.ErrorMessage
                    : "El formato de los datos no es válido."
            )
            .Distinct();

        // Devuelve los errores de validación mediante HTTP 400.
        return new BadRequestObjectResult(new
        {
            message = "Revisa los datos del formulario.",
            errors
        });
    }
);

// Registra una instancia compartida del servicio de almacenamiento privado.
builder.Services.AddSingleton<PrivateStorage>();

// Construye la aplicación.
var app = builder.Build();

// Habilita la redirección a HTTPS fuera del entorno de desarrollo.
if (!app.Environment.IsDevelopment())
    app.UseHttpsRedirection();

// Configuración de los encabezados de seguridad.
app.Use(async (context, next) =>
{
    // Evita almacenar las respuestas de la API en caché.
    context.Response.Headers.CacheControl = "no-store";

    // Evita que el navegador interprete un archivo con un tipo MIME diferente.
    context.Response.Headers.XContentTypeOptions = "nosniff";

    await next();
});

// Manejo global de excepciones.
app.UseExceptionHandler(error => error.Run(async context =>
{
    // Recupera la excepción generada durante la solicitud.
    var exception = context.Features.Get<IExceptionHandlerFeature>()?.Error;

    // Identifica conflictos de concurrencia, registros duplicados
    // y errores de serialización de transacciones.
    var conflict = exception is DbUpdateConcurrencyException
        or DbUpdateException
        {
            InnerException: PostgresException
            {
                SqlState: PostgresErrorCodes.UniqueViolation
                    or PostgresErrorCodes.SerializationFailure
            }
        }
        or PostgresException
        {
            SqlState: PostgresErrorCodes.SerializationFailure
        };

    // Devuelve HTTP 409 para conflictos y HTTP 500 para otros errores.
    context.Response.StatusCode = conflict ? 409 : 500;

    // Devuelve un mensaje sin exponer los detalles internos de la excepción.
    await context.Response.WriteAsJsonAsync(new
    {
        message = conflict
            ? "Hubo un cambio simultáneo o el registro ya existe. Actualiza los datos e inténtalo de nuevo."
            : "No se pudo completar la operación."
    });
}));

// Crea los semáforos utilizados para controlar el acceso concurrente a las sesiones.
var sessionLocks = Enumerable.Range(0, 128)
    .Select(_ => new SemaphoreSlim(1))
    .ToArray();

// Controla las solicitudes concurrentes que afectan al borrador de una sesión.
app.Use(async (context, next) =>
{
    var path = context.Request.Path.Value?.TrimEnd('/');

    // Identifica las solicitudes que consultan o modifican
    // los datos temporales almacenados en la sesión.
    var usesDraft =
        string.Equals(
            path,
            "/api/jobs/draft",
            StringComparison.OrdinalIgnoreCase
        )
        || (HttpMethods.IsPost(context.Request.Method) && (
            string.Equals(
                path,
                "/api/jobs",
                StringComparison.OrdinalIgnoreCase
            )
            || string.Equals(
                path,
                "/api/auth/login",
                StringComparison.OrdinalIgnoreCase
            )
            || string.Equals(
                path,
                "/api/auth/logout",
                StringComparison.OrdinalIgnoreCase
            )
        ));

    // Continúa sin bloqueo si la solicitud no utiliza el borrador
    // o todavía no existe una cookie de sesión.
    if (!usesDraft
        || context.Request.Cookies[sessionCookieName] is not { } cookie)
    {
        await next();
        return;
    }

    // Selecciona un semáforo a partir del identificador de la sesión.
    var gate = sessionLocks[
        (uint)StringComparer.Ordinal.GetHashCode(cookie)
        % (uint)sessionLocks.Length
    ];

    // Espera hasta que se pueda acceder a la sesión.
    await gate.WaitAsync(context.RequestAborted);

    try
    {
        // Procesa la solicitud manteniendo el bloqueo de la sesión.
        await next();
    }
    finally
    {
        // Libera el semáforo después de completar la solicitud.
        gate.Release();
    }
});

// Habilita el manejo de sesiones.
app.UseSession();

// Habilita la identificación de los usuarios autenticados.
app.UseAuthentication();

// Habilita la validación de roles y permisos.
app.UseAuthorization();

// Habilita las rutas definidas en los controladores.
app.MapControllers();

// Verifica que la cadena de conexión se encuentre configurada.
if (string.IsNullOrWhiteSpace(connection))
    throw new InvalidOperationException(
        "Configura ConnectionStrings:DefaultConnection antes de iniciar PhotoStudio."
    );

// Inicializa los roles y la cuenta administrativa.
// El esquema de la base de datos se crea previamente mediante EF Core.
await IdentitySetup.InitializeAsync(app.Services, app.Configuration);

// Inicia el servidor y comienza a recibir solicitudes HTTP.
app.Run();

// Establece las propiedades de seguridad comunes de las cookies.
static void ConfigureCookie(CookieBuilder cookie, string name)
{
    cookie.Name = name;

    // Impide el acceso a la cookie mediante JavaScript.
    cookie.HttpOnly = true;

    // Restringe el envío de la cookie desde otros sitios web.
    cookie.SameSite = SameSiteMode.Strict;

    // Establece el atributo Secure cuando se utiliza HTTPS.
    cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
}