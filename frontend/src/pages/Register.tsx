import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { Notice, PageHeading } from '../components/Common'
import { portal, useAuth } from '../context/auth'
import { api } from '../services/api'

// Página encargada del registro de nuevos clientes.
export default function Register() {
    const { user, loading } = useAuth()

    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [busy, setBusy] = useState(false)

    // Procesa el formulario de registro.
    async function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()
        setError('')

        // Recupera los datos ingresados en el formulario.
        const form = new FormData(event.currentTarget)

        const read = (name: string) =>
            String(form.get(name) ?? '')

        // Comprueba que ambas contraseñas coincidan.
        if (read('password') !== read('confirmPassword')) {
            setError('Las contraseñas no coinciden.')
            return
        }

        setBusy(true)

        try {
            // Envía los datos personales y las credenciales al backend.
            const result = await api<{ message: string }>(
                '/auth/register',
                'POST',
                {
                    client: {
                        fullName: read('fullName'),
                        email: read('email'),
                        phone: read('phone')
                    },
                    password: read('password'),
                    confirmPassword: read('confirmPassword')
                }
            )

            // Muestra el mensaje de registro exitoso devuelto por el servidor.
            setSuccess(result.message)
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
        return <Navigate replace to={portal(user.role)} />

    return (
        <section className="auth-page">
            <PageHeading
                label="Portal de clientes"
                title="Crear una cuenta"
                description="Regístrate para solicitar servicios y acceder a tus galerías privadas."
            />

            {/* Muestra los mensajes de error o registro exitoso. */}
            <Notice error={error} success={success} />

            {/* Oculta el formulario cuando el registro se completa correctamente. */}
            {!success && (
                <form className="card form" onSubmit={submit}>
                    {/* Datos personales del cliente */}
                    <label className="field">
                        Nombre completo

                        <input
                            className="input"
                            name="fullName"
                            required
                            maxLength={100}
                            autoComplete="name"
                        />
                    </label>

                    <label className="field">
                        Correo electrónico

                        <input
                            className="input"
                            name="email"
                            required
                            type="email"
                            maxLength={254}
                            autoComplete="email"
                        />
                    </label>

                    <label className="field">
                        Teléfono

                        <input
                            className="input"
                            name="phone"
                            type="tel"
                            required
                            minLength={7}
                            maxLength={24}
                            autoComplete="tel"
                        />
                    </label>

                    {/* Credenciales de acceso */}
                    <label className="field">
                        Contraseña

                        <input
                            className="input"
                            name="password"
                            required
                            type="password"
                            minLength={8}
                            maxLength={128}
                            autoComplete="new-password"
                        />

                        <span className="muted">
                            Al menos 8 caracteres: mayúscula, minúscula,
                            número y símbolo.
                        </span>
                    </label>

                    <label className="field">
                        Confirmar contraseña

                        <input
                            className="input"
                            name="confirmPassword"
                            required
                            type="password"
                            minLength={8}
                            maxLength={128}
                            autoComplete="new-password"
                        />
                    </label>

                    {/* Deshabilita el botón mientras se procesa el registro. */}
                    <button className="button" disabled={busy}>
                        Crear cuenta
                    </button>
                </form>
            )}

            {/* Enlace a la página de inicio de sesión. */}
            <Link className="text-link" to="/login">
                Iniciar sesión
            </Link>
        </section>
    )
}