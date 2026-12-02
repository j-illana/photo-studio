// Roles disponibles para los usuarios del sistema.
export type Role = 'Client' | 'Admin'

// Información del usuario autenticado.
export interface User {
    id: string
    fullName: string
    email: string
    role: Role
}

// Información personal de un cliente.
export interface Client {
    id: string
    fullName: string
    email: string
    phone: string
}

// Propiedades comunes de los servicios y productos del catálogo.
export interface CatalogItem {
    id: number
    name: string
    description: string
    price: number
    isActive: boolean
}

// Servicio fotográfico con una imagen representativa opcional.
export interface Service extends CatalogItem {
    imageUrl: string | null
}

// Producto con sus tamaños disponibles.
export interface Product extends CatalogItem {
    sizes: string[]
}

// Traducción de los estados recibidos del backend.
export const statusLabels = {
    Pending: 'Pendiente',
    Confirmed: 'Confirmado',
    PhotoSelection: 'Selección de fotografías',
    InPreparation: 'En preparación',
    Delivered: 'Entregado',
    Cancelled: 'Cancelado',
}

// Define los estados válidos a partir de las claves de statusLabels.
export type JobStatus = keyof typeof statusLabels

// Información de un trabajo registrado en el sistema.
export interface Job {
    id: number
    serviceName: string
    productName: string
    size: string | null
    quantity: number
    notes: string | null
    totalPrice: number
    requestedAt: string
    status: JobStatus

    // Información de la galería y del producto final.
    galleryId: number | null
    hasFinal: boolean
    canDownload: boolean

    clientName: string
}

// Datos enviados al backend para guardar el borrador de una solicitud.
export interface DraftInput {
    serviceId: number
    productId: number
    size: string
    quantity: number
    notes: string
}

// Información del borrador recuperado desde el backend.
export interface Draft {
    id: string

    // Reutiliza DraftInput y permite valores nulos en size y notes.
    input: Omit<DraftInput, 'size' | 'notes'> & {
        size: string | null
        notes: string | null
    }

    serviceName: string
    productName: string
    totalPrice: number
}

// Información de una fotografía perteneciente a una galería.
export interface Photo {
    id: number
    name: string
    selected: boolean
    url: string
}

// Información de una galería y del estado de selección de fotografías.
export interface GalleryData {
    id: number
    serviceName: string
    quantity: number
    status: JobStatus

    // Fecha de confirmación y disponibilidad de la selección.
    selectionConfirmedAt: string | null
    canSelect: boolean

    // Fotografías disponibles en la galería.
    photos: Photo[]
}