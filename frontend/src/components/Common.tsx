import { Link } from 'react-router'
import { useAuth } from '../context/auth'
import { statusLabels } from '../services/types'
import type { Job, JobStatus, Service } from '../services/types'
import { date, money } from '../services/format'

// Componente reutilizable para mostrar mensajes de error, éxito y carga.
export function Notice({
    error,
    success,
    loading
}: {
    error?: string
    success?: string
    loading?: boolean
}) {
    return (
        <>
            {error && (
                <p className="notice notice--error" role="alert">
                    {error}
                </p>
            )}

            {success && (
                <p className="notice notice--success" role="status">
                    {success}
                </p>
            )}

            {loading && (
                <p className="notice" role="status">
                    Cargando…
                </p>
            )}
        </>
    )
}

// Componente reutilizable para los encabezados de las páginas.
export function PageHeading({
    label,
    title,
    description
}: {
    label: string
    title: string
    description: string
}) {
    return (
        <div className="page-heading">
            <p className="eyebrow">
                {label}
            </p>

            <h1 className="page-heading__title">
                {title}
            </h1>

            <p className="muted">
                {description}
            </p>
        </div>
    )
}

// Muestra el estado de un trabajo mediante una etiqueta visual.
export function StatusBadge({ status }: { status: JobStatus }) {
    return (
        <span className={`badge badge--${status.toLowerCase()}`}>
            {statusLabels[status]}
        </span>
    )
}

// Componente reutilizable para mostrar la información de un servicio.
export function ServiceCard({ service }: { service: Service }) {
    const { user } = useAuth()

    // Construye la ruta para solicitar el servicio.
    const target = `/request?service=${service.id}`

    return (
        <article className="card service-card">
            {/* Muestra la imagen del servicio si está disponible. */}
            {service.imageUrl && (
                <img
                    className="service-card__image"
                    src={service.imageUrl}
                    alt={`Ilustración de ${service.name.toLowerCase()}`}
                    loading="lazy"
                />
            )}

            {/* Información general del servicio */}
            <div className="service-card__body">
                <h2 className="card__title">
                    {service.name}
                </h2>

                <p className="muted">
                    {service.description}
                </p>

                {/* Muestra el precio con formato monetario. */}
                <p className="price">
                    {money(service.price)}
                </p>

                {/* Oculta la opción de solicitar servicios para administradores. */}
                {user?.role !== 'Admin' && (
                    <Link
                        className="button button--secondary"
                        to={user ? target : `/login?service=${service.id}`}
                    >
                        Solicitar servicio
                    </Link>
                )}
            </div>
        </article>
    )
}

// Componente reutilizable para mostrar los detalles de un trabajo.
export function JobDetails({ job }: { job: Job }) {
    return (
        <dl className="details">
            <div>
                <dt className="details__label">
                    Producto
                </dt>

                <dd>{job.productName}</dd>
            </div>

            <div>
                <dt className="details__label">
                    Cantidad
                </dt>

                <dd>{job.quantity} fotografías</dd>
            </div>

            <div>
                <dt className="details__label">
                    Tamaño
                </dt>

                <dd>{job.size || 'No aplica'}</dd>
            </div>

            {/* Muestra la fecha de solicitud con el formato establecido. */}
            <div>
                <dt className="details__label">
                    Fecha de solicitud
                </dt>

                <dd>{date(job.requestedAt)}</dd>
            </div>

            {/* Muestra el importe total acordado al registrar el trabajo. */}
            <div>
                <dt className="details__label">
                    Total acordado
                </dt>

                <dd className="price">
                    {money(job.totalPrice)}
                </dd>
            </div>

            {/* Muestra las observaciones proporcionadas por el cliente. */}
            <div>
                <dt className="details__label">
                    Observaciones
                </dt>

                <dd className="details__notes">
                    {job.notes || 'Sin observaciones'}
                </dd>
            </div>
        </dl>
    )
}