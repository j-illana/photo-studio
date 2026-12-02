// Configura el formato monetario para pesos mexicanos.
const currency = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
})

// Convierte un valor numérico a una cadena con formato monetario.
export const money = (value: number) =>
    `${currency.format(value)} MXN`

// Convierte una cadena de fecha al formato regional de México.
export const date = (value: string) =>
    new Intl.DateTimeFormat('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value))