# PhotoStudio

PhotoStudio es un sistema web para un estudio fotográfico. El objetivo es gestionar una solicitud desde la elección del servicio hasta la entrega de las fotografías seleccionadas, sin recurrir a pagos, edición de imágenes ni servicios externos.

- **Cliente:** registro, catálogo, cotización temporal, seguimiento, galería privada y descarga del ZIP.
- **Administrador:** gestión de clientes y catálogo, revisión de trabajos, carga de fotografías y entrega.

## Tecnologías y organización

| Directorio | Contenido |
|---|---|
| `frontend/` | React con TypeScript y TSX, Vite, pnpm, ESLint, Router declarativo, Fetch y CSS puro. |
| `backend/` | ASP.NET Core Web API (.NET 10), C#, controladores, Identity, Session, EF Core 10 y Npgsql. |
| `database/` | Inicialización de PostgreSQL, esquema generado por EF Core y catálogo de demostración. |

La aplicación cuenta con diez páginas: Inicio, Registro, Inicio de sesión, Servicios, Solicitud, Mis trabajos, Galería, Clientes, Catálogo y Gestión de trabajos.

- [Instalación y demostración](INSTALACION.md)
- [Arquitectura y flujo](ARQUITECTURA.md)
