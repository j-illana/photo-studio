import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Notice, ServiceCard } from '../components/Common'
import { api } from '../services/api'
import type { Service } from '../services/types'

export default function Home() {
    const [services, setServices] = useState<Service[] | null>(null)
    const [error, setError] = useState('')

    // Consulta los servicios disponibles al cargar la página.
    useEffect(() => {
        api<Service[]>('/services')
            .then(setServices)
            .catch(error => setError(error.message))
    }, [])

    return (
        <>
            {/* Presentación del estudio fotográfico */}
            <section className="hero">
                <div className="hero__content">
                    <p className="eyebrow">
                        PhotoStudio / Estudio fotográfico
                    </p>

                    <h1 className="hero__title">
                        Retratos y recuerdos que duran.
                    </h1>

                    <p className="hero__intro">
                        Fotografía de estudio y de eventos. Elige tu sesión,
                        revisa las imágenes en una galería privada y recibe
                        tus fotografías favoritas.
                    </p>

                    <div className="actions">
                        <Link className="button" to="/services">
                            Consultar servicios
                        </Link>
                    </div>
                </div>

                <figure className="hero__figure">
                    <img
                        className="hero__image"
                        src="/images/portrait.svg"
                        alt="Ilustración de un retrato de perfil iluminado en estudio"
                    />

                    <figcaption className="hero__caption">
                        01 / Retrato de estudio
                    </figcaption>
                </figure>
            </section>

            {/* Servicios destacados del catálogo */}
            <section className="section">
                <div className="section-heading">
                    <div>
                        <p className="eyebrow">Catálogo</p>

                        <h2 className="section-heading__title">
                            Servicios destacados
                        </h2>
                    </div>

                    <Link className="text-link" to="/services">
                        Ver catálogo completo
                    </Link>
                </div>

                {/* Muestra el estado de carga o los errores de la consulta. */}
                <Notice loading={!services && !error} error={error} />

                {services?.length === 0 && (
                    <p className="notice">
                        No hay servicios disponibles por el momento.
                    </p>
                )}

                {/* Muestra los primeros tres servicios del catálogo. */}
                <div className="cards">
                    {services?.slice(0, 3).map(service => (
                        <ServiceCard
                            key={service.id}
                            service={service}
                        />
                    ))}
                </div>
            </section>
        </>
    )
}