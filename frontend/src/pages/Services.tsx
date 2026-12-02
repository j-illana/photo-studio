import { useEffect, useState } from 'react'
import { Notice, PageHeading, ServiceCard } from '../components/Common'
import { api } from '../services/api'
import type { Service } from '../services/types'

// Página encargada de mostrar el catálogo de servicios fotográficos.
export default function Services() {
    const [services, setServices] = useState<Service[] | null>(null)
    const [error, setError] = useState('')

    // Consulta los servicios activos al cargar la página.
    useEffect(() => {
        api<Service[]>('/services')
            .then(setServices)
            .catch(error => setError(error.message))
    }, [])

    return (
        <>
            <PageHeading
                label="Catálogo"
                title="Servicios fotográficos"
                description="Selecciona la sesión que deseas contratar. Después, podrás elegir el producto y personalizarlo."
            />

            {/* Muestra los estados de carga y error. */}
            <Notice
                loading={!services && !error}
                error={error}
            />

            {/* Mensaje cuando no existen servicios activos. */}
            {services?.length === 0 && (
                <p className="notice">
                    No hay servicios activos por el momento.
                </p>
            )}

            {/* Genera una tarjeta por cada servicio disponible. */}
            <div className="cards">
                {services?.map(service => (
                    <ServiceCard
                        key={service.id}
                        service={service}
                    />
                ))}
            </div>
        </>
    )
}