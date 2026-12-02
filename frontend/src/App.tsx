import { useState } from 'react'
import type { ReactNode } from 'react'
import {
    BrowserRouter,
    Link,
    Navigate,
    NavLink,
    Route,
    Routes,
    useNavigate
} from 'react-router'

import { AuthProvider } from './context/AuthProvider'
import { portal, useAuth } from './context/auth'
import type { Role } from './services/types'
import { Notice } from './components/Common'

import Home from './pages/Home'
import Register from './pages/Register'
import Login from './pages/Login'
import Services from './pages/Services'
import Request from './pages/Request'
import Jobs from './pages/Jobs'
import Gallery from './pages/Gallery'
import AdminClients from './pages/AdminClients'
import AdminCatalog from './pages/AdminCatalog'
import AdminJobs from './pages/AdminJobs'

// Componente encargado de mostrar la barra de navegación.
function Header() {
    const { user, loading, logout } = useAuth()

    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)

    const navigate = useNavigate()

    // Cierra la sesión y redirige a la página de inicio de sesión.
    async function signOut() {
        setBusy(true)
        setError('')

        try {
            await logout()
            navigate('/login', { replace: true })
        } catch (error) {
            setError((error as Error).message)
        } finally {
            setBusy(false)
        }
    }

    return (
        <header className="header">
            <div className="header__content">
                <Link className="brand" to="/">
                    <span className="brand__mark" aria-hidden="true">
                        ◉
                    </span>
                    {' '}PhotoStudio
                </Link>

                <nav className="navigation" aria-label="Navegación principal">
                    {/* Opciones disponibles para todos los usuarios */}
                    <NavLink className="navigation__link" to="/" end>
                        Inicio
                    </NavLink>

                    <NavLink className="navigation__link" to="/services">
                        Servicios
                    </NavLink>

                    {/* Opciones disponibles para los clientes */}
                    {user?.role === 'Client' && (
                        <>
                            <NavLink className="navigation__link" to="/jobs">
                                Mis trabajos
                            </NavLink>

                            <NavLink className="navigation__link" to="/request">
                                Nueva solicitud
                            </NavLink>
                        </>
                    )}

                    {/* Opciones disponibles para el administrador */}
                    {user?.role === 'Admin' && (
                        <>
                            <NavLink className="navigation__link" to="/admin/jobs">
                                Trabajos
                            </NavLink>

                            <NavLink className="navigation__link" to="/admin/clients">
                                Clientes
                            </NavLink>

                            <NavLink className="navigation__link" to="/admin/catalog">
                                Catálogo
                            </NavLink>
                        </>
                    )}

                    {/* Muestra la opción correspondiente al estado de autenticación. */}
                    {user ? (
                        <button
                            className="button button--secondary"
                            disabled={busy}
                            onClick={signOut}
                        >
                            Cerrar sesión
                        </button>
                    ) : (
                        !loading && (
                            <NavLink className="button button--secondary" to="/login">
                                Iniciar sesión
                            </NavLink>
                        )
                    )}
                </nav>
            </div>

            {/* Muestra los errores relacionados con el cierre de sesión. */}
            {error && (
                <div className="page">
                    <Notice error={error} />
                </div>
            )}
        </header>
    )
}

// Componente encargado de restringir la navegación según el rol del usuario.
function ProtectedRoute({
    role,
    children
}: {
    role: Role
    children: ReactNode
}) {
    const { loading, user, error } = useAuth()

    // Muestra el estado de carga o los errores de autenticación.
    if (loading || error)
        return <Notice loading={loading} error={error} />

    // Redirige al inicio de sesión si el usuario no está autenticado.
    if (!user)
        return <Navigate to="/login" replace />

    // Comprueba que el usuario tenga el rol requerido.
    return user.role === role
        ? children
        : <Navigate to={portal(user.role)} replace />
}

// Componente principal de la aplicación.
export default function App() {
    return (
        <BrowserRouter>
            {/* Comparte el estado de autenticación con toda la aplicación. */}
            <AuthProvider>
                <Header />

                <main className="page">
                    <Routes>
                        {/* Rutas públicas */}
                        <Route path="/" element={<Home />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/services" element={<Services />} />

                        {/* Rutas del cliente */}
                        <Route
                            path="/request"
                            element={
                                <ProtectedRoute role="Client">
                                    <Request />
                                </ProtectedRoute>
                            }
                        />

                        <Route
                            path="/jobs"
                            element={
                                <ProtectedRoute role="Client">
                                    <Jobs />
                                </ProtectedRoute>
                            }
                        />

                        <Route
                            path="/gallery/:id"
                            element={
                                <ProtectedRoute role="Client">
                                    <Gallery />
                                </ProtectedRoute>
                            }
                        />

                        {/* Rutas del administrador */}
                        <Route
                            path="/admin/clients"
                            element={
                                <ProtectedRoute role="Admin">
                                    <AdminClients />
                                </ProtectedRoute>
                            }
                        />

                        <Route
                            path="/admin/catalog"
                            element={
                                <ProtectedRoute role="Admin">
                                    <AdminCatalog />
                                </ProtectedRoute>
                            }
                        />

                        <Route
                            path="/admin/jobs"
                            element={
                                <ProtectedRoute role="Admin">
                                    <AdminJobs />
                                </ProtectedRoute>
                            }
                        />
                    </Routes>
                </main>

                {/* Pie de página compartido por todas las páginas. */}
                <footer className="footer">
                    <span>PhotoStudio</span>
                    <span>Estudio fotográfico · México</span>
                </footer>
            </AuthProvider>
        </BrowserRouter>
    )
}