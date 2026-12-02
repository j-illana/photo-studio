import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { api, ApiError, expiredEvent, resetCsrf } from '../services/api'
import type { User } from '../services/types'
import { AuthContext } from './auth'

// Proporciona el estado y las funciones de autenticación a los componentes.
export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    // Comprueba si existe una sesión activa al cargar la aplicación.
    useEffect(() => {
        let active = true

        // Elimina el usuario del contexto cuando expira la sesión.
        const expire = () => setUser(null)
        window.addEventListener(expiredEvent, expire)

        // Solicita al backend los datos del usuario autenticado.
        api<User>('/auth/me')
            .then(profile => {
                if (active) {
                    setUser(profile)
                }
            })
            .catch(error => {
                // El código 401 indica que no existe una sesión activa.
                if (active && !(error instanceof ApiError && error.status === 401)) {
                    setError(error.message)
                }
            })
            .finally(() => {
                if (active) {
                    setLoading(false)
                }
            })

        // Evita actualizar el estado tras desmontar el componente
        // y elimina el listener del evento de expiración.
        return () => {
            active = false
            window.removeEventListener(expiredEvent, expire)
        }
    }, [])

    // Envía las credenciales al backend e inicia sesión.
    async function login(email: string, password: string) {
        const profile = await api<User>('/auth/login', 'POST', {
            email,
            password
        })

        // Invalida el token CSRF anterior tras el cambio de autenticación.
        resetCsrf()

        setError('')
        setUser(profile)

        return profile
    }

    // Cierra la sesión en el backend y elimina el usuario del contexto.
    async function logout() {
        await api('/auth/logout', 'POST')

        resetCsrf()
        setUser(null)
    }

    // Comparte el estado y las funciones de autenticación
    // con los componentes contenidos en AuthProvider.
    return (
        <AuthContext.Provider value={{ user, loading, error, login, logout }}>
            {children}
        </AuthContext.Provider>
    )
}