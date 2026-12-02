import { useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Notice, PageHeading } from '../components/Common'
import { money } from '../services/format'
import { api } from '../services/api'
import type { Draft, DraftInput, Product, Service } from '../services/types'

// Página encargada de registrar solicitudes de servicios fotográficos.
export default function Request() {
    // Recupera el identificador del servicio seleccionado desde la URL.
    const [search] = useSearchParams()
    const serviceId = Number(search.get('service')) || 0

    const navigate = useNavigate()

    const [services, setServices] = useState<Service[]>([])
    const [products, setProducts] = useState<Product[]>([])

    // Almacena los valores ingresados en el formulario.
    const [values, setValues] = useState<DraftInput>({
        serviceId,
        productId: 0,
        size: '',
        quantity: 1,
        notes: ''
    })

    const [draft, setDraft] = useState<Draft | null>(null)

    const [error, setError] = useState('')
    const [loading, setLoading] = useState(true)
    const [busy, setBusy] = useState(false)

    // Consulta los servicios, productos y el borrador guardado en la sesión.
    useEffect(() => {
        let active = true

        // Ejecuta las tres consultas de manera concurrente.
        Promise.all([
            api<Service[]>('/services'),
            api<Product[]>('/products'),
            api<Draft | null>('/jobs/draft')
        ])
            .then(([serviceList, productList, saved]) => {
                if (!active)
                    return

                setServices(serviceList)
                setProducts(productList)

                // Comprueba que el servicio y el producto del borrador sigan disponibles.
                const available =
                    saved
                    && serviceList.some(item => item.id === saved.input.serviceId)
                    && productList.some(item => item.id === saved.input.productId)

                // Comprueba que el servicio recibido desde la URL esté disponible.
                const selected = serviceList.some(item => item.id === serviceId)
                    ? serviceId
                    : 0

                // Recupera el borrador si sigue siendo válido y coincide con el servicio.
                if (available && (!selected || selected === saved.input.serviceId)) {
                    setDraft(saved)

                    setValues({
                        ...saved.input,
                        size: saved.input.size ?? '',
                        notes: saved.input.notes ?? ''
                    })
                } else {
                    // Inicializa el formulario cuando no se puede recuperar el borrador.
                    setDraft(null)

                    setValues({
                        serviceId: selected,
                        productId: 0,
                        size: '',
                        quantity: 1,
                        notes: ''
                    })
                }
            })
            .catch(error => {
                if (active)
                    setError(error.message)
            })
            .finally(() => {
                if (active)
                    setLoading(false)
            })

        // Evita actualizar el estado con resultados de consultas anteriores.
        return () => {
            active = false
        }
    }, [serviceId])

    // Actualiza los campos del formulario e invalida el resumen anterior.
    function change(fields: Partial<DraftInput>) {
        setValues({
            ...values,
            ...fields
        })

        setDraft(null)
    }

    // Solicita al backend la generación del resumen de la solicitud.
    async function summarize(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()

        setError('')
        setBusy(true)

        try {
            // Guarda temporalmente el borrador en la sesión del servidor.
            setDraft(
                await api<Draft>(
                    '/jobs/draft',
                    'PUT',
                    values
                )
            )
        } catch (error) {
            setError((error as Error).message)
        } finally {
            setBusy(false)
        }
    }

    // Confirma el borrador y registra definitivamente el trabajo.
    async function confirm() {
        if (!draft)
            return

        setError('')
        setBusy(true)

        try {
            // Envía el identificador del borrador al backend.
            await api('/jobs', 'POST', {
                draftId: draft.id
            })

            // Redirige al historial de trabajos e indica que se creó una solicitud.
            navigate('/jobs', {
                state: { created: true }
            })
        } catch (error) {
            setError((error as Error).message)
        } finally {
            setBusy(false)
        }
    }

    // Obtiene los tamaños disponibles para el producto seleccionado.
    const sizes = products.find(
        product => product.id === values.productId
    )?.sizes ?? []

    return (
        <>
            <PageHeading
                label="Portal de clientes"
                title="Solicitar un servicio"
                description="Elige tu servicio y producto. El resumen se guarda temporalmente en la sesión hasta que confirmes."
            />

            {/* Muestra los estados de carga y error. */}
            <Notice error={error} loading={loading} />

            {/* Muestra el formulario si existen servicios y productos disponibles. */}
            {!loading && services.length > 0 && products.length > 0 && (
                <div className="split">
                    {/* Formulario de solicitud de servicio */}
                    <form className="card form" onSubmit={summarize}>
                        {/* Selección del servicio */}
                        <label className="field">
                            Servicio

                            <select
                                className="input"
                                value={values.serviceId || ''}
                                onChange={event => change({
                                    serviceId: Number(event.target.value)
                                })}
                                required
                            >
                                <option value="">
                                    Seleccionar servicio
                                </option>

                                {services.map(service => (
                                    <option
                                        key={service.id}
                                        value={service.id}
                                    >
                                        {service.name} · {money(service.price)}
                                    </option>
                                ))}
                            </select>
                        </label>

                        {/* Selección del producto */}
                        <label className="field">
                            Producto

                            <select
                                className="input"
                                value={values.productId || ''}
                                onChange={event => change({
                                    productId: Number(event.target.value),
                                    size: ''
                                })}
                                required
                            >
                                <option value="">
                                    Seleccionar producto
                                </option>

                                {products.map(product => (
                                    <option
                                        key={product.id}
                                        value={product.id}
                                    >
                                        {product.name} · {money(product.price)}
                                    </option>
                                ))}
                            </select>
                        </label>

                        {/* Muestra el campo de tamaño si el producto dispone de opciones. */}
                        {sizes.length > 0 && (
                            <label className="field">
                                Tamaño

                                <select
                                    className="input"
                                    value={values.size}
                                    required
                                    onChange={event => change({
                                        size: event.target.value
                                    })}
                                >
                                    <option value="">
                                        Seleccionar tamaño
                                    </option>

                                    {sizes.map(size => (
                                        <option key={size}>
                                            {size}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}

                        {/* Cantidad de fotografías solicitadas */}
                        <label className="field">
                            Cantidad de fotografías

                            <input
                                className="input"
                                type="number"
                                min={1}
                                max={100}
                                required
                                value={values.quantity || ''}
                                onChange={event => change({
                                    quantity: Number(event.target.value)
                                })}
                            />
                        </label>

                        {/* Observaciones adicionales del cliente */}
                        <label className="field">
                            Observaciones (opcional)

                            <textarea
                                className="input input--textarea"
                                maxLength={800}
                                value={values.notes}
                                onChange={event => change({
                                    notes: event.target.value
                                })}
                            />
                        </label>

                        {/* Solicita la generación del resumen. */}
                        <button
                            className="button button--secondary"
                            disabled={busy}
                        >
                            Revisar solicitud
                        </button>
                    </form>

                    {/* Resumen de la solicitud generado por el backend */}
                    <aside className="card">
                        <h2 className="card__title">
                            Resumen
                        </h2>

                        {draft ? (
                            <>
                                <dl className="details">
                                    <div>
                                        <dt className="details__label">
                                            Servicio
                                        </dt>

                                        <dd>{draft.serviceName}</dd>
                                    </div>

                                    <div>
                                        <dt className="details__label">
                                            Producto
                                        </dt>

                                        <dd>{draft.productName}</dd>
                                    </div>

                                    <div>
                                        <dt className="details__label">
                                            Tamaño
                                        </dt>

                                        <dd>
                                            {draft.input.size || 'No aplica'}
                                        </dd>
                                    </div>

                                    <div>
                                        <dt className="details__label">
                                            Cantidad
                                        </dt>

                                        <dd>
                                            {draft.input.quantity} fotografías
                                        </dd>
                                    </div>

                                    <div>
                                        <dt className="details__label">
                                            Observaciones
                                        </dt>

                                        <dd className="details__notes">
                                            {draft.input.notes || 'Sin observaciones'}
                                        </dd>
                                    </div>

                                    {/* Muestra el importe total calculado por el backend. */}
                                    <div>
                                        <dt className="details__label">
                                            Total
                                        </dt>

                                        <dd className="price">
                                            {money(draft.totalPrice)}
                                        </dd>
                                    </div>
                                </dl>

                                {/* Confirma la solicitud y registra el trabajo. */}
                                <button
                                    className="button"
                                    disabled={busy}
                                    onClick={confirm}
                                >
                                    Confirmar solicitud
                                </button>
                            </>
                        ) : (
                            <p className="muted">
                                Completa el formulario para consultar el importe
                                antes de confirmar.
                            </p>
                        )}
                    </aside>
                </div>
            )}

            {/* Mensaje cuando no existen servicios o productos activos. */}
            {!loading && !error && (!services.length || !products.length) && (
                <p className="notice">
                    No hay servicios y productos activos para completar la solicitud.
                </p>
            )}
        </>
    )
}