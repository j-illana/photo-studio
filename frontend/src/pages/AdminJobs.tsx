import { useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import { JobDetails, Notice, PageHeading, StatusBadge } from '../components/Common'
import { api } from '../services/api'
import { statusLabels } from '../services/types'
import type { GalleryData, Job, JobStatus } from '../services/types'

// Página de administración de trabajos.
export default function AdminJobs() {
    const [jobs, setJobs] = useState<Job[] | null>(null)
    const [filter, setFilter] = useState('')
    const [job, setJob] = useState<Job | null>(null)
    const [error, setError] = useState('')

    // Consulta los trabajos cada vez que cambia el filtro de estado.
    useEffect(() => {
        let active = true

        api<Job[]>(`/jobs/admin${filter ? `?status=${filter}` : ''}`)
            .then(data => {
                if (active)
                    setJobs(data)
            })
            .catch(error => {
                if (active)
                    setError(error.message)
            })

        // Evita actualizar el estado con resultados de consultas anteriores.
        return () => {
            active = false
        }
    }, [filter])

    // Actualiza el trabajo seleccionado y la lista de trabajos.
    function update(updated: Job) {
        setJob(updated)

        // Retira el trabajo de la lista si ya no coincide con el filtro.
        setJobs(items =>
            items
                ? items.flatMap(item =>
                    item.id !== updated.id
                        ? [item]
                        : !filter || updated.status === filter
                            ? [updated]
                            : []
                )
                : null
        )
    }

    return (
        <>
            <PageHeading
                label="Administración"
                title="Trabajos"
                description="Confirma solicitudes, prepara galerías y entrega el producto final."
            />

            {/* Filtro de trabajos por estado */}
            <label className="field field--filter">
                Filtrar por estado

                <select
                    className="input"
                    value={filter}
                    onChange={event => {
                        setError('')
                        setFilter(event.target.value)
                    }}
                >
                    <option value="">Todos los estados</option>

                    {Object.entries(statusLabels).map(([status, label]) => (
                        <option key={status} value={status}>
                            {label}
                        </option>
                    ))}
                </select>
            </label>

            <Notice error={error} loading={!jobs && !error} />

            {/* Tabla de trabajos registrados */}
            {jobs && (
                <div
                    className="table-wrap"
                    tabIndex={0}
                    role="region"
                    aria-label="Tabla de trabajos"
                >
                    <table className="table">
                        <thead>
                            <tr>
                                <th className="table__head" scope="col">
                                    Trabajo
                                </th>

                                <th className="table__head" scope="col">
                                    Cliente
                                </th>

                                <th className="table__head" scope="col">
                                    Estado
                                </th>

                                <th className="table__head" scope="col">
                                    Acción
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {/* Genera una fila por cada trabajo encontrado. */}
                            {jobs.map(item => (
                                <tr key={item.id}>
                                    <td className="table__cell">
                                        #{item.id} · {item.serviceName}
                                    </td>

                                    <td className="table__cell">
                                        {item.clientName}
                                    </td>

                                    <td className="table__cell">
                                        <StatusBadge status={item.status} />
                                    </td>

                                    <td className="table__cell">
                                        <button
                                            className="button button--secondary"
                                            onClick={() => setJob(item)}
                                        >
                                            Gestionar
                                            <span className="sr-only">
                                                {' '}trabajo #{item.id}
                                            </span>
                                        </button>
                                    </td>
                                </tr>
                            ))}

                            {!jobs.length && (
                                <tr>
                                    <td className="table__cell" colSpan={4}>
                                        No hay trabajos con este filtro.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Abre el panel de gestión del trabajo seleccionado. */}
            {job && (
                <JobPanel
                    key={job.id}
                    job={job}
                    update={update}
                />
            )}
        </>
    )
}

// Componente encargado de gestionar un trabajo y su galería.
function JobPanel({
    job,
    update
}: {
    job: Job
    update: (job: Job) => void
}) {
    const [gallery, setGallery] = useState<GalleryData | null>(null)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [busy, setBusy] = useState(false)

    const id = job.id
    const galleryId = job.galleryId

    // Consulta la galería asociada al trabajo.
    useEffect(() => {
        if (!galleryId)
            return

        let active = true

        api<GalleryData>(`/galleries/${galleryId}`)
            .then(data => {
                if (active)
                    setGallery(data)
            })
            .catch(error => {
                if (active)
                    setError(error.message)
            })

        return () => {
            active = false
        }
    }, [galleryId])

    // Ejecuta una operación asíncrona y controla sus estados.
    async function run(action: () => Promise<void>, message: string) {
        setError('')
        setSuccess('')
        setBusy(true)

        try {
            await action()
            setSuccess(message)
        } catch (error) {
            setError((error as Error).message)
        } finally {
            setBusy(false)
        }
    }

    // Solicita al backend un cambio de estado del trabajo.
    function status(target: JobStatus) {
        return run(async () => {
            update(
                await api<Job>(
                    `/jobs/${id}/status`,
                    'PUT',
                    { status: target }
                )
            )
        }, 'Se actualizó el estado del trabajo.')
    }

    // Envía las fotografías seleccionadas al backend.
    function upload(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()

        const form = event.currentTarget
        const data = new FormData(form)
        const files = data.getAll('files') as File[]

        // Valida la cantidad y el tamaño de las fotografías.
        if (!files.length
            || files.length > 10
            || files.some(file => file.size > 8 * 1024 * 1024))
        {
            setError(
                'Selecciona entre 1 y 10 fotografías de hasta 8 MB cada una.'
            )

            return
        }

        // Envía los archivos mediante FormData y actualiza la galería.
        return run(async () => {
            setGallery(
                await api<GalleryData>(
                    `/galleries/${id}/photos`,
                    'POST',
                    data
                )
            )

            form.reset()
        }, 'Se cargaron las fotografías.')
    }

    // Considera el estado de la galería si el cliente ya confirmó su selección.
    const state =
        gallery
        && (job.status === 'Confirmed' || job.status === 'PhotoSelection')
        && gallery.status === 'InPreparation'
            ? gallery.status
            : job.status

    // Comprueba si se puede habilitar o reabrir la selección de fotografías.
    const canOpen =
        gallery
        && (state === 'Confirmed' || state === 'InPreparation')
        && gallery.photos.length >= job.quantity

    return (
        <section
            className="section stack"
            aria-label={`Gestión del trabajo ${id}`}
        >
            <Notice error={error} success={success} />

            <div className="split">
                {/* Información general del trabajo */}
                <article className="card">
                    <div className="card__heading">
                        <h2 className="card__title">
                            #{id} · {job.serviceName}
                        </h2>

                        <StatusBadge status={state} />
                    </div>

                    <p className="muted">
                        Cliente: {job.clientName}
                    </p>

                    <JobDetails job={job} />

                    {/* Acciones disponibles según el estado del trabajo */}
                    <div className="actions">
                        {state === 'Pending' && (
                            <button
                                className="button"
                                disabled={busy}
                                onClick={() => status('Confirmed')}
                            >
                                Confirmar trabajo
                            </button>
                        )}

                        {state !== 'Delivered' && state !== 'Cancelled' && (
                            <button
                                className="button button--secondary"
                                disabled={busy}
                                onClick={() => {
                                    if (window.confirm('¿Cancelar este trabajo?'))
                                        void status('Cancelled')
                                }}
                            >
                                Cancelar trabajo
                            </button>
                        )}
                    </div>
                </article>

                {/* Administración de la galería y del producto final */}
                <article className="card">
                    <h2 className="card__title">
                        Galería y entrega
                    </h2>

                    {/* Permite crear una galería para un trabajo confirmado. */}
                    {!galleryId && state === 'Confirmed' && (
                        <button
                            className="button"
                            disabled={busy}
                            onClick={() => run(async () => {
                                setGallery(
                                    await api<GalleryData>(
                                        `/galleries/${id}`,
                                        'POST'
                                    )
                                )

                                update({
                                    ...job,
                                    galleryId: id
                                })
                            }, 'Se creó la galería.')}
                        >
                            Crear galería
                        </button>
                    )}

                    {!galleryId && state !== 'Confirmed' && (
                        <p className="muted">
                            No hay galería asociada.
                        </p>
                    )}

                    {/* Opciones disponibles cuando existe una galería. */}
                    {gallery && (
                        <>
                            <p>
                                {gallery.photos.length} fotografías cargadas
                                {' · '}
                                {job.quantity} solicitadas
                            </p>

                            {/* Consulta nuevamente la información de la galería. */}
                            <button
                                className="button button--secondary"
                                disabled={busy}
                                onClick={() => run(async () => {
                                    const fresh = await api<GalleryData>(
                                        `/galleries/${id}`
                                    )

                                    setGallery(fresh)

                                    update({
                                        ...job,
                                        status: fresh.status
                                    })
                                }, 'Se actualizó la información de la galería.')}
                            >
                                Actualizar galería
                            </button>

                            {/* Permite cargar fotografías en un trabajo confirmado. */}
                            {state === 'Confirmed' && (
                                <form className="form" onSubmit={upload}>
                                    <label className="field">
                                        Fotografías JPEG, PNG o WebP

                                        <input
                                            className="input"
                                            name="files"
                                            type="file"
                                            required
                                            multiple
                                            accept=".jpg,.jpeg,.png,.webp"
                                        />

                                        <span className="muted">
                                            Hasta 10 archivos por carga y 8 MB por fotografía.
                                        </span>
                                    </label>

                                    <button
                                        className="button button--secondary"
                                        disabled={busy}
                                    >
                                        Cargar fotografías
                                    </button>
                                </form>
                            )}

                            {/* Habilita o reabre la selección de fotografías del cliente. */}
                            {canOpen && (
                                <button
                                    className="button"
                                    disabled={busy}
                                    onClick={() => run(async () => {
                                        setGallery(
                                            await api<GalleryData>(
                                                `/galleries/${id}/open-selection`,
                                                'POST'
                                            )
                                        )

                                        update({
                                            ...job,
                                            status: 'PhotoSelection',
                                            hasFinal: false
                                        })
                                    }, 'El cliente ya puede realizar su selección.')}
                                >
                                    {state === 'InPreparation'
                                        ? 'Reabrir selección'
                                        : 'Habilitar selección'}
                                </button>
                            )}

                            {/* Indica que el cliente todavía debe confirmar su selección. */}
                            {state === 'PhotoSelection' && (
                                <p className="muted">
                                    Se espera la confirmación del cliente.
                                </p>
                            )}

                            {/* Generación y entrega del producto final */}
                            {state === 'InPreparation' && (
                                <div className="actions">
                                    {/* Solicita la generación del ZIP con las fotografías seleccionadas. */}
                                    <button
                                        className="button button--secondary"
                                        disabled={busy}
                                        onClick={() => run(async () => {
                                            update(
                                                await api<Job>(
                                                    `/jobs/${id}/final`,
                                                    'POST'
                                                )
                                            )
                                        }, 'El producto final está disponible.')}
                                    >
                                        {job.hasFinal
                                            ? 'Regenerar ZIP'
                                            : 'Generar ZIP'}
                                    </button>

                                    {/* Permite finalizar el trabajo si existe un producto final. */}
                                    <button
                                        className="button"
                                        disabled={busy || !job.hasFinal}
                                        onClick={() => status('Delivered')}
                                    >
                                        Marcar como entregado
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </article>
            </div>

            {/* Visualización de las fotografías almacenadas en la galería */}
            {gallery && gallery.photos.length > 0 && (
                <div className="stack">
                    <h3 className="card__title">
                        Fotografías de la galería
                    </h3>

                    <p className="muted">
                        {gallery.selectionConfirmedAt
                            ? 'La selección confirmada se identifica debajo de cada fotografía.'
                            : 'Aún no hay una selección confirmada.'}
                    </p>

                    <div className="photo-grid">
                        {gallery.photos.map(photo => (
                            <article className="photo" key={photo.id}>
                                {/* Permite abrir la fotografía en una nueva pestaña. */}
                                <a
                                    href={photo.url}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <img
                                        className="photo__image"
                                        src={photo.url}
                                        alt={photo.name}
                                        loading="lazy"
                                    />
                                </a>

                                {/* Identifica las fotografías seleccionadas por el cliente. */}
                                <p className="photo__description">
                                    {photo.name}

                                    {photo.selected
                                        && gallery.selectionConfirmedAt
                                        && ' · Seleccionada'}
                                </p>
                            </article>
                        ))}
                    </div>
                </div>
            )}
        </section>
    )
}