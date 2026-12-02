import { useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Notice, PageHeading } from '../components/Common'
import { money } from '../services/format'
import { api } from '../services/api'
import type { Product, Service } from '../services/types'

// Tipos de catálogo disponibles.
type Catalog = 'services' | 'products'

// Valores iniciales del formulario.
const blank = {
    name: '',
    description: '',
    price: '',
    isActive: true,
    imageUrl: '',
    sizes: ''
}

// Página de administración del catálogo.
export default function AdminCatalog() {
    const [catalog, setCatalog] = useState<Catalog>('services')

    return (
        <>
            <PageHeading
                label="Administración"
                title="Catálogo"
                description="Gestiona los servicios fotográficos y los productos que se ofrecen al cliente."
            />

            {/* Permite alternar entre el catálogo de servicios y productos. */}
            <div
                className="actions"
                role="group"
                aria-label="Secciones del catálogo"
            >
                <button
                    className={`button ${catalog !== 'services' ? 'button--secondary' : ''}`}
                    aria-pressed={catalog === 'services'}
                    onClick={() => setCatalog('services')}
                >
                    Servicios
                </button>

                <button
                    className={`button ${catalog !== 'products' ? 'button--secondary' : ''}`}
                    aria-pressed={catalog === 'products'}
                    onClick={() => setCatalog('products')}
                >
                    Productos
                </button>
            </div>

            {/* Carga la sección correspondiente al catálogo seleccionado. */}
            <CatalogSection key={catalog} catalog={catalog} />
        </>
    )
}

// Componente reutilizable para administrar servicios y productos.
function CatalogSection({ catalog }: { catalog: Catalog }) {
    const [items, setItems] = useState<(Service | Product)[] | null>(null)
    const [id, setId] = useState<number | null>(null)
    const [form, setForm] = useState(blank)

    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [busy, setBusy] = useState(false)

    const isService = catalog === 'services'

    // Consulta los registros del catálogo seleccionado.
    useEffect(() => {
        let active = true

        api<(Service | Product)[]>(`/${catalog}/admin`)
            .then(data => {
                if (active)
                    setItems(data)
            })
            .catch(error => {
                if (active)
                    setError(error.message)
            })

        // Evita actualizar el estado si el componente se desmonta.
        return () => {
            active = false
        }
    }, [catalog])

    // Carga los datos de un registro para editarlo o restablece el formulario.
    function edit(item?: Service | Product) {
        setId(item?.id ?? null)
        setError('')
        setSuccess('')

        setForm(
            item
                ? {
                    ...item,
                    price: String(item.price),
                    imageUrl: 'imageUrl' in item
                        ? item.imageUrl ?? ''
                        : '',
                    sizes: 'sizes' in item
                        ? item.sizes.join(', ')
                        : ''
                }
                : blank
        )
    }

    // Envía los datos del formulario al backend.
    async function save(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()

        setError('')
        setSuccess('')
        setBusy(true)

        try {
            // Utiliza PUT para actualizar un registro o POST para crear uno.
            const saved = await api<Service | Product>(
                `/${catalog}${id ? `/${id}` : ''}`,
                id ? 'PUT' : 'POST',
                {
                    ...form,
                    price: Number(form.price)
                }
            )

            // Actualiza la lista local con el registro devuelto por el servidor.
            setItems(current =>
                id
                    ? current?.map(item =>
                        item.id === id ? saved : item
                    ) ?? [saved]
                    : [...(current ?? []), saved]
            )

            // Restablece el formulario después de guardar.
            edit()

            setSuccess(
                id
                    ? 'Se guardaron los cambios.'
                    : 'Se agregó el registro al catálogo.'
            )
        } catch (error) {
            setError((error as Error).message)
        } finally {
            setBusy(false)
        }
    }

    return (
        <section className="section">
            {/* Muestra los estados de carga, error y éxito. */}
            <Notice
                error={error}
                success={success}
                loading={!items && !error}
            />

            <div className="split">
                {/* Tabla de registros del catálogo */}
                <div
                    className="table-wrap"
                    tabIndex={0}
                    role="region"
                    aria-label={isService ? 'Tabla de servicios' : 'Tabla de productos'}
                >
                    <table className="table">
                        <thead>
                            <tr>
                                <th className="table__head" scope="col">
                                    Nombre
                                </th>

                                <th className="table__head" scope="col">
                                    Precio
                                </th>

                                <th className="table__head" scope="col">
                                    Disponibilidad
                                </th>

                                <th className="table__head" scope="col">
                                    Acción
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {/* Genera una fila por cada registro. */}
                            {items?.map(item => (
                                <tr key={item.id}>
                                    <td className="table__cell">
                                        {item.name}
                                    </td>

                                    <td className="table__cell">
                                        {money(item.price)}
                                    </td>

                                    <td className="table__cell">
                                        {item.isActive ? 'Activo' : 'Inactivo'}
                                    </td>

                                    <td className="table__cell">
                                        <button
                                            className="button button--secondary"
                                            onClick={() => edit(item)}
                                            disabled={busy}
                                        >
                                            Editar
                                            <span className="sr-only">
                                                {' '}{item.name}
                                            </span>
                                        </button>
                                    </td>
                                </tr>
                            ))}

                            {/* Mensaje para un catálogo vacío. */}
                            {items?.length === 0 && (
                                <tr>
                                    <td className="table__cell" colSpan={4}>
                                        No hay registros.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Formulario para crear o editar registros */}
                <form className="card form" onSubmit={save}>
                    <h2 className="card__title">
                        {id ? 'Editar' : 'Nuevo'} {isService ? 'servicio' : 'producto'}
                    </h2>

                    <label className="field">
                        Nombre

                        <input
                            className="input"
                            required
                            maxLength={100}
                            value={form.name}
                            onChange={event => setForm({
                                ...form,
                                name: event.target.value
                            })}
                        />
                    </label>

                    <label className="field">
                        Descripción

                        <textarea
                            className="input input--textarea"
                            required
                            maxLength={600}
                            value={form.description}
                            onChange={event => setForm({
                                ...form,
                                description: event.target.value
                            })}
                        />
                    </label>

                    <label className="field">
                        Precio (MXN)

                        <input
                            className="input"
                            required
                            type="number"
                            min={0}
                            max={99999999.99}
                            step="0.01"
                            value={form.price}
                            onChange={event => setForm({
                                ...form,
                                price: event.target.value
                            })}
                        />
                    </label>

                    {/* Muestra los campos específicos de cada tipo de catálogo. */}
                    {isService ? (
                        <label className="field">
                            Ruta de imagen (opcional)

                            <input
                                className="input"
                                placeholder="/images/portrait.svg"
                                maxLength={250}
                                value={form.imageUrl}
                                onChange={event => setForm({
                                    ...form,
                                    imageUrl: event.target.value
                                })}
                            />
                        </label>
                    ) : (
                        <label className="field">
                            Tamaños separados por comas (opcional)

                            <input
                                className="input"
                                placeholder="20 × 20 cm, 30 × 30 cm"
                                maxLength={150}
                                value={form.sizes}
                                onChange={event => setForm({
                                    ...form,
                                    sizes: event.target.value
                                })}
                            />
                        </label>
                    )}

                    {/* Controla la disponibilidad del registro para los clientes. */}
                    <label className="check">
                        <input
                            type="checkbox"
                            checked={form.isActive}
                            onChange={event => setForm({
                                ...form,
                                isActive: event.target.checked
                            })}
                        />

                        Disponible para clientes
                    </label>

                    {/* Acciones del formulario */}
                    <div className="actions">
                        <button className="button" disabled={busy}>
                            {id ? 'Guardar cambios' : 'Crear registro'}
                        </button>

                        {id && (
                            <button
                                className="button button--secondary"
                                type="button"
                                onClick={() => edit()}
                                disabled={busy}
                            >
                                Cancelar edición
                            </button>
                        )}
                    </div>
                </form>
            </div>
        </section>
    )
}