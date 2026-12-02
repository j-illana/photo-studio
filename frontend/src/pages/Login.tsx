import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Notice, PageHeading } from '../components/Common'
import { portal, useAuth } from '../context/auth'

// Página encargada de la autenticación de usuarios.
export default function Login() {
    const { user, login, loading } = useAuth()

    // Recupera el identificador del servicio desde los parámetros de la URL.
    const [search] = useSearchParams()
    const service = Number(search.get('service'))

    // Determina la página de destino después de iniciar sesión.
    // Si el cliente había seleccionado un servicio, continúa con su solicitud.
    const destination = (role: 'Admin' | 'Client') =>
        role === 'Client' && Number.isSafeInteger(service) && service > 0
            ? `/request?service=${service}`
            : portal(role)

    const navigate = useNavigate()

    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)

    // Procesa el formulario de inicio de sesión.
    async function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()

        // Recupera los datos ingresados en el formulario.
        const fields = new FormData(event.currentTarget)

        setBusy(true)
        setError('')

        try {
            // Solicita la autenticación mediante el contexto de usuario.
            const profile = await login(
                String(fields.get('email')),
                String(fields.get('password'))
            )

            // Redirige al usuario según su rol y el servicio seleccionado.
            navigate(destination(profile.role), { replace: true })
        } catch (error) {
            setError((error as Error).message)
        } finally {
            setBusy(false)
        }
    }

    // Muestra un aviso mientras se comprueba la sesión.
    if (loading)
        return <Notice loading />

    // Redirige al usuario si ya se encuentra autenticado.
    if (user)
        return <Navigate replace to={destination(user.role)} />

    return (
        <section className="auth-page">
            <PageHeading
                label="Acceso"
                title="Iniciar sesión"
                description="Ingresa con el correo electrónico de tu cuenta de PhotoStudio."
            />

            {/* Muestra los errores de autenticación. */}
            <Notice error={error} />

            {/* Formulario de inicio de sesión */}
            <form className="card form" onSubmit={submit}>
                <label className="field">
                    Correo electrónico

                    <input
                        className="input"
                        name="email"
                        type="email"
                        required
                        maxLength={254}
                        autoComplete="username"
                    />
                </label>

                <label className="field">
                    Contraseña

                    <input
                        className="input"
                        name="password"
                        type="password"
                        required
                        maxLength={128}
                        autoComplete="current-password"
                    />
                </label>

                {/* Deshabilita el botón mientras se procesa la autenticación. */}
                <button className="button" disabled={busy}>
                    Ingresar
                </button>
            </form>

            {/* Enlace a la página de registro de clientes. */}
            <Link className="text-link" to="/register">
                Crear una cuenta
            </Link>
        </section>
    )
}