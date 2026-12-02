// Token CSRF almacenado temporalmente en memoria.
let csrfToken: string | undefined

// Evento utilizado para notificar que la sesión ha expirado.
const expiredEvent = 'photostudio:expired'
export { expiredEvent }

// Error personalizado que incluye el código de estado HTTP.
export class ApiError extends Error {
    readonly status: number

    constructor(message: string, status: number) {
        super(message)
        this.status = status
    }
}

// Solicita un token CSRF al backend.
async function getToken() {
    const response = await fetch('/api/auth/csrf', {
        credentials: 'same-origin',
        cache: 'no-store',
    })

    // Comprueba que la solicitud se haya realizado correctamente.
    if (!response.ok) {
        throw new ApiError(
            'No se pudo verificar la seguridad del formulario.',
            response.status,
        )
    }

    // Recupera el token de la respuesta JSON.
    const result: { token: string } = await response.json()

    return result.token
}

// Elimina el token almacenado para solicitar uno nuevo.
export function resetCsrf() {
    csrfToken = undefined
}

// Función genérica que centraliza las peticiones HTTP al backend.
export async function api<T = void>(
    path: string,
    method = 'GET',
    data?: object,
): Promise<T> {
    const headers = new Headers()

    try {
        // Obtiene y agrega el token CSRF en las peticiones distintas de GET.
        if (method !== 'GET') {
            csrfToken ??= await getToken()
            headers.set('X-CSRF-TOKEN', csrfToken)
        }

        // Identifica si se están enviando archivos mediante FormData.
        const multipart = data instanceof FormData

        // Establece el tipo de contenido cuando se envían datos JSON.
        if (data !== undefined && !multipart) {
            headers.set('Content-Type', 'application/json')
        }

        // Realiza la petición HTTP al backend.
        // Incluye las cookies de autenticación y sesión del mismo origen.
        const response = await fetch(`/api${path}`, {
            method,
            credentials: 'same-origin',
            headers,
            body: multipart ? data : JSON.stringify(data),
        })

        // Procesa las respuestas HTTP que indican un error.
        if (!response.ok) {
            const result = await response.json().catch(() => null)

            // Notifica que la sesión ha expirado.
            // Excluye las consultas de autenticación indicadas.
            if (
                response.status === 401 &&
                path !== '/auth/login' &&
                path !== '/auth/me'
            ) {
                resetCsrf()
                window.dispatchEvent(new Event(expiredEvent))
            }

            // Elimina el token ante una solicitud incorrecta.
            if (response.status === 400) {
                resetCsrf()
            }

            // Mensajes predeterminados según el código de estado HTTP.
            const fallback: Record<number, string> = {
                400: 'La solicitud no es válida. Revisa los datos o intenta enviar el formulario de nuevo.',
                401: 'La sesión terminó. Inicia sesión de nuevo.',
                403: 'No tienes permiso para realizar esta operación.',
                404: 'No se encontró el recurso solicitado.',
                413: 'Los archivos superan el límite de carga.',
            }

            // Agrupa los mensajes de validación recibidos del backend.
            const errors = Array.isArray(result?.errors)
                ? result.errors.join(' ')
                : ''

            // Genera un error con el mensaje disponible y el estado HTTP.
            throw new ApiError(
                errors ||
                    result?.message ||
                    fallback[response.status] ||
                    result?.title ||
                    'No se pudo completar la operación.',
                response.status,
            )
        }

        // El estado 204 indica una respuesta exitosa sin contenido.
        if (response.status === 204) {
            return undefined as T
        }

        // Convierte la respuesta JSON al tipo de dato esperado.
        return (await response.json()) as T
    } catch (error) {
        // Conserva los errores HTTP procesados anteriormente.
        if (error instanceof ApiError) {
            throw error
        }

        // Notifica otros errores, como fallos de conexión con el servidor.
        throw new Error(
            'No se pudo comunicar con PhotoStudio. Verifica que el servidor esté iniciado.',
            { cause: error },
        )
    }
}