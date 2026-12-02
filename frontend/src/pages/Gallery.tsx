import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Notice, PageHeading, StatusBadge } from '../components/Common'
import { api } from '../services/api'
import type { GalleryData, Photo } from '../services/types'

// Página de acceso a la galería privada del cliente.
export default function Gallery() {
    // Obtiene el identificador de la galería desde la URL.
    const { id } = useParams()

    return <GalleryContent key={id} id={Number(id)} />
}

// Componente encargado de visualizar y seleccionar fotografías.
function GalleryContent({ id }: { id: number }) {
    const [gallery, setGallery] = useState<GalleryData | null>(null)
    const [selected, setSelected] = useState<number[]>([])
    const [preview, setPreview] = useState<Photo | null>(null)

    // Referencia al elemento utilizado para ampliar las fotografías.
    const dialog = useRef<HTMLDialogElement>(null)

    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [busy, setBusy] = useState(false)

    // Consulta la información de la galería al cargar el componente.
    useEffect(() => {
        // Comprueba que el identificador sea válido.
        if (!Number.isInteger(id) || id < 1)
            return

        let active = true

        api<GalleryData>(`/galleries/${id}`)
            .then(data => {
                if (active) {
                    setGallery(data)

                    // Recupera los identificadores de las fotografías seleccionadas.
                    setSelected(
                        data.photos
                            .filter(photo => photo.selected)
                            .map(photo => photo.id)
                    )
                }
            })
            .catch(error => {
                if (active)
                    setError(error.message)
            })

        // Evita actualizar el estado si el componente se desmonta.
        return () => {
            active = false
        }
    }, [id])

    // Confirma la selección de fotografías del cliente.
    async function confirm() {
        // Verifica que se haya seleccionado la cantidad solicitada.
        if (!gallery || selected.length !== gallery.quantity)
            return

        setBusy(true)
        setError('')

        try {
            // Envía los identificadores de las fotografías seleccionadas.
            setGallery(
                await api<GalleryData>(
                    `/galleries/${id}/selection`,
                    'PUT',
                    { photoIds: selected }
                )
            )

            setSuccess(
                'La selección quedó guardada. El estudio ya puede preparar tu producto.'
            )
        } catch (error) {
            setError((error as Error).message)
        } finally {
            setBusy(false)
        }
    }

    // Determina si el identificador recibido es inválido.
    const invalid = !Number.isInteger(id) || id < 1

    return (
        <>
            {/* Enlace para regresar al historial de trabajos. */}
            <Link className="text-link" to="/jobs">
                ← Mis trabajos
            </Link>

            <PageHeading
                label="Galería privada"
                title={gallery?.serviceName ?? 'Galería fotográfica'}
                description="Abre una fotografía para verla en mayor tamaño."
            />

            {/* Muestra los estados de carga, error y éxito. */}
            <Notice
                loading={!gallery && !error && !invalid}
                error={invalid ? 'La galería solicitada no es válida.' : error}
                success={success}
            />

            {gallery && (
                <>
                    {/* Información general y acciones de la galería */}
                    <div className="card gallery-toolbar">
                        <StatusBadge status={gallery.status} />

                        {/* Indica la cantidad de fotografías seleccionadas. */}
                        <p aria-live="polite">
                            {selected.length} de {gallery.quantity} fotografías seleccionadas
                        </p>

                        {/* Permite confirmar la selección si está habilitada. */}
                        {gallery.canSelect ? (
                            <button
                                className="button"
                                disabled={busy || selected.length !== gallery.quantity}
                                onClick={confirm}
                            >
                                Confirmar selección
                            </button>
                        ) : (
                            <p className="muted">
                                {gallery.selectionConfirmedAt
                                    ? 'Selección confirmada'
                                    : 'Selección no disponible'}
                            </p>
                        )}
                    </div>

                    {/* Mensaje para una galería sin fotografías. */}
                    {gallery.photos.length === 0 && (
                        <p className="notice">
                            La galería aún no contiene fotografías.
                        </p>
                    )}

                    {/* Cuadrícula de fotografías disponibles */}
                    <div className="photo-grid">
                        {gallery.photos.map(photo => {
                            // Comprueba si la fotografía está seleccionada.
                            const checked = selected.includes(photo.id)

                            return (
                                <article className="photo" key={photo.id}>
                                    {/* Abre una vista ampliada de la fotografía. */}
                                    <button
                                        className="photo__preview"
                                        type="button"
                                        aria-label={`Ampliar ${photo.name}`}
                                        onClick={() => {
                                            setPreview(photo)
                                            dialog.current?.showModal()
                                        }}
                                    >
                                        <img
                                            className="photo__image"
                                            src={photo.url}
                                            alt={photo.name}
                                            loading="lazy"
                                        />
                                    </button>

                                    <div className="photo__description">
                                        {gallery.canSelect ? (
                                            // Permite seleccionar o deseleccionar la fotografía.
                                            <label className="check">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    disabled={
                                                        busy
                                                        || (!checked && selected.length >= gallery.quantity)
                                                    }
                                                    onChange={() =>
                                                        setSelected(current =>
                                                            checked
                                                                ? current.filter(id => id !== photo.id)
                                                                : [...current, photo.id]
                                                        )
                                                    }
                                                />

                                                {photo.name}
                                            </label>
                                        ) : (
                                            // Muestra el nombre y el estado de selección.
                                            <p>
                                                {photo.name}
                                                {checked && ' · Seleccionada'}
                                            </p>
                                        )}
                                    </div>
                                </article>
                            )
                        })}
                    </div>
                </>
            )}

            {/* Ventana modal para visualizar una fotografía en mayor tamaño. */}
            <dialog
                className="dialog"
                ref={dialog}
                aria-label="Vista ampliada de la fotografía"
                onClose={() => setPreview(null)}
            >
                {/* Cierra la ventana mediante el comportamiento nativo de dialog. */}
                <form className="dialog__actions" method="dialog">
                    <button className="button button--secondary">
                        Cerrar vista
                    </button>
                </form>

                {/* Muestra la fotografía seleccionada para la vista ampliada. */}
                {preview && (
                    <img
                        className="dialog__image"
                        src={preview.url}
                        alt={preview.name}
                    />
                )}
            </dialog>
        </>
    )
}