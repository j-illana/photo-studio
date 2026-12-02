import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { JobDetails, Notice, PageHeading, StatusBadge } from '../components/Common'
import { api } from '../services/api'
import type { Job } from '../services/types'

// Página encargada de mostrar los trabajos del cliente.
export default function Jobs() {
    // Recupera la información enviada durante la navegación.
    const location = useLocation()

    const [jobs, setJobs] = useState<Job[] | null>(null)
    const [error, setError] = useState('')

    // Consulta los trabajos del cliente al cargar la página.
    useEffect(() => {
        api<Job[]>('/jobs')
            .then(setJobs)
            .catch(error => setError(error.message))
    }, [])

    return (
        <>
            <PageHeading
                label="Portal de clientes"
                title="Mis trabajos"
                description="Consulta el avance de tus solicitudes, revisa tus galerías y descarga tus fotografías entregadas."
            />

            {/* Muestra los estados de carga, error y registro exitoso. */}
            <Notice
                error={error}
                loading={!jobs && !error}
                success={
                    location.state?.created
                        ? 'Tu solicitud se registró correctamente.'
                        : undefined
                }
            />

            {/* Mensaje cuando el cliente todavía no tiene trabajos registrados. */}
            {jobs?.length === 0 && (
                <div className="card">
                    <p>Aún no tienes trabajos registrados.</p>

                    <Link className="button" to="/services">
                        Consultar servicios
                    </Link>
                </div>
            )}

            {/* Lista de trabajos registrados por el cliente */}
            <div className="cards">
                {jobs?.map(job => (
                    <article className="card" key={job.id}>
                        {/* Identificador, servicio y estado del trabajo */}
                        <div className="card__heading">
                            <div>
                                <p className="eyebrow">
                                    Trabajo #{job.id}
                                </p>

                                <h2 className="card__title">
                                    {job.serviceName}
                                </h2>
                            </div>

                            <StatusBadge status={job.status} />
                        </div>

                        {/* Muestra los detalles del trabajo. */}
                        <JobDetails job={job} />

                        <div className="actions">
                            {/* Permite acceder a la galería si existe una asociada. */}
                            {job.galleryId && (
                                <Link
                                    className="button button--secondary"
                                    to={`/gallery/${job.galleryId}`}
                                >
                                    Ver galería
                                </Link>
                            )}

                            {/* Permite descargar el ZIP cuando el backend habilita la descarga. */}
                            {job.canDownload && (
                                <a
                                    className="button"
                                    href={`/api/jobs/${job.id}/download`}
                                    download
                                >
                                    Descargar ZIP
                                </a>
                            )}
                        </div>
                    </article>
                ))}
            </div>
        </>
    )
}