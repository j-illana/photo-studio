import { useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import { JobDetails, Notice, PageHeading, StatusBadge } from '../components/Common'
import { api } from '../services/api'
import type { Client, Job } from '../services/types'

// Página de administración de clientes.
export default function AdminClients() {
    const [clients, setClients] = useState<Client[] | null>(null)
    const [search, setSearch] = useState('')
    const [editing, setEditing] = useState<Client | null>(null)
    const [jobs, setJobs] = useState<Job[] | null>(null)

    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [busy, setBusy] = useState(false)

    // Consulta los clientes cada vez que cambia el término de búsqueda.
    useEffect(() => {
        let active = true

        api<Client[]>(`/clients?search=${encodeURIComponent(search)}`)
            .then(data => {
                if (active)
                    setClients(data)
            })
            .catch(error => {
                if (active)
                    setError(error.message)
            })

        // Evita actualizar el estado con resultados de consultas anteriores.
        return () => {
            active = false
        }
    }, [search])

    // Abre la ficha de un cliente y consulta sus trabajos asociados.
    async function open(client: Client) {
        setBusy(true)
        setError('')
        setSuccess('')
        setEditing(client)
        setJobs(null)

        try {
            setJobs(await api<Job[]>(`/clients/${client.id}/jobs`))
        } catch (error) {
            setError((error as Error).message)
        } finally {
            setBusy(false)
        }
    }

    // Actualiza los datos de contacto del cliente seleccionado.
    async function save(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()

        if (!editing)
            return

        setBusy(true)
        setError('')
        setSuccess('')

        try {
            // Envía los datos actualizados al backend mediante PUT.
            const updated = await api<Client>(
                `/clients/${editing.id}`,
                'PUT',
                editing
            )

            // Comprueba si el cliente actualizado sigue coincidiendo con la búsqueda.
            const term = search.trim().toUpperCase()

            const matches =
                updated.email.toUpperCase().includes(term)
                || updated.fullName.toUpperCase().includes(term)

            // Actualiza la lista local o retira el cliente si ya no coincide.
            setClients(items =>
                items?.flatMap(item =>
                    item.id === updated.id
                        ? (matches ? [updated] : [])
                        : [item]
                ) ?? null
            )

            // Actualiza los datos de la ficha del cliente.
            setEditing(updated)
            setSuccess('Los datos del cliente se actualizaron.')
        } catch (error) {
            setError((error as Error).message)
        } finally {
            setBusy(false)
        }
    }

    return (
        <>
            <PageHeading
                label="Administración"
                title="Clientes"
                description="Busca clientes registrados, edita sus datos de contacto y consulta sus trabajos."
            />

            {/* Campo de búsqueda de clientes */}
            <label className="field field--filter">
                Buscar por nombre o correo

                <input
                    className="input"
                    type="search"
                    value={search}
                    onChange={event => {
                        setError('')
                        setSearch(event.target.value)
                    }}
                    maxLength={100}
                />
            </label>

            {/* Muestra los estados de carga, error y éxito. */}
            <Notice
                error={error}
                success={success}
                loading={!clients && !error}
            />

            {/* Tabla de clientes registrados */}
            {clients && (
                <div
                    className="table-wrap"
                    tabIndex={0}
                    role="region"
                    aria-label="Tabla de clientes"
                >
                    <table className="table">
                        <thead>
                            <tr>
                                <th className="table__head" scope="col">
                                    Nombre
                                </th>

                                <th className="table__head" scope="col">
                                    Correo
                                </th>

                                <th className="table__head" scope="col">
                                    Teléfono
                                </th>

                                <th className="table__head" scope="col">
                                    Acción
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {/* Genera una fila por cada cliente encontrado. */}
                            {clients.map(client => (
                                <tr key={client.id}>
                                    <td className="table__cell">
                                        {client.fullName}
                                    </td>

                                    <td className="table__cell">
                                        {client.email}
                                    </td>

                                    <td className="table__cell">
                                        {client.phone}
                                    </td>

                                    <td className="table__cell">
                                        <button
                                            className="button button--secondary"
                                            disabled={busy}
                                            onClick={() => open(client)}
                                        >
                                            Abrir
                                            <span className="sr-only">
                                                {' '}ficha de {client.fullName}
                                            </span>
                                        </button>
                                    </td>
                                </tr>
                            ))}

                            {/* Mensaje cuando la búsqueda no devuelve resultados. */}
                            {!clients.length && (
                                <tr>
                                    <td className="table__cell" colSpan={4}>
                                        No se encontraron clientes.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Muestra la ficha del cliente seleccionado. */}
            {editing && (
                <section
                    className="section split"
                    aria-label="Ficha del cliente"
                >
                    {/* Formulario de edición de datos de contacto */}
                    <form className="card form" onSubmit={save}>
                        <h2 className="card__title">
                            Datos del cliente
                        </h2>

                        <label className="field">
                            Nombre

                            <input
                                className="input"
                                required
                                maxLength={100}
                                value={editing.fullName}
                                onChange={event => setEditing({
                                    ...editing,
                                    fullName: event.target.value
                                })}
                            />
                        </label>

                        <label className="field">
                            Correo

                            <input
                                className="input"
                                required
                                type="email"
                                maxLength={254}
                                value={editing.email}
                                onChange={event => setEditing({
                                    ...editing,
                                    email: event.target.value
                                })}
                            />
                        </label>

                        <label className="field">
                            Teléfono

                            <input
                                className="input"
                                required
                                type="tel"
                                minLength={7}
                                maxLength={24}
                                value={editing.phone}
                                onChange={event => setEditing({
                                    ...editing,
                                    phone: event.target.value
                                })}
                            />
                        </label>

                        <button className="button" disabled={busy}>
                            Guardar cambios
                        </button>
                    </form>

                    {/* Historial de trabajos asociados al cliente */}
                    <div className="stack">
                        <h2 className="card__title">
                            Trabajos asociados
                        </h2>

                        {/* Muestra un aviso mientras se consultan los trabajos. */}
                        {!jobs && busy && <Notice loading />}

                        {jobs?.length === 0 && (
                            <p className="muted">
                                Este cliente no tiene trabajos registrados.
                            </p>
                        )}

                        {/* Muestra los detalles y el estado de cada trabajo. */}
                        {jobs?.map(job => (
                            <article className="card" key={job.id}>
                                <div className="card__heading">
                                    <h3 className="card__title">
                                        #{job.id} · {job.serviceName}
                                    </h3>

                                    <StatusBadge status={job.status} />
                                </div>

                                <JobDetails job={job} />
                            </article>
                        ))}
                    </div>
                </section>
            )}
        </>
    )
}