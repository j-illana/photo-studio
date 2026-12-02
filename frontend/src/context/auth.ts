import { createContext, useContext } from 'react'
import type { Role, User } from '../services/types'

// Define los datos y las funciones del contexto de autenticación.
interface AuthState {
    user: User | null
    loading: boolean
    error: string
    login: (email: string, password: string) => Promise<User>
    logout: () => Promise<void>
}

// Crea el contexto que permite compartir el estado de autenticación
// entre los componentes de la aplicación.
export const AuthContext = createContext<AuthState | null>(null)

// Determina la ruta principal según el rol del usuario.
export const portal = (role: Role) =>
    role === 'Admin' ? '/admin/jobs' : '/jobs'

// Hook personalizado para acceder al contexto de autenticación.
export function useAuth() {
    const context = useContext(AuthContext)

    // Verifica que el componente se encuentre dentro de AuthProvider.
    if (!context) {
        throw new Error('AuthProvider no está disponible.')
    }

    return context
}