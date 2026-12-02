using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace backend.Services;

// Filtro encargado de proteger las solicitudes contra ataques CSRF.
public class CsrfFilter(
    IAntiforgery antiforgery
) : IAsyncAuthorizationFilter
{
    // Valida la solicitud antes de ejecutar el método del controlador.
    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var request = context.HttpContext.Request;

        // Excluye los métodos HTTP que no deben modificar información.
        if (HttpMethods.IsGet(request.Method)
            || HttpMethods.IsHead(request.Method)
            || HttpMethods.IsOptions(request.Method)
            || HttpMethods.IsTrace(request.Method))
            return;

        // Comprueba la existencia y validez del token CSRF antes de procesar el formulario.
        // Esta validación también se aplica a las solicitudes de carga de archivos.
        if (!request.Headers.ContainsKey("X-CSRF-TOKEN")
            || !await antiforgery.IsRequestValidAsync(context.HttpContext))
        {
            // Rechaza la solicitud si el token no existe o no es válido.
            context.Result = new BadRequestObjectResult(new
            {
                message = "No se pudo validar el formulario. Inténtalo de nuevo."
            });
        }
    }
}