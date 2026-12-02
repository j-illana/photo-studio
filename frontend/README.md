# Frontend de PhotoStudio

## 1. Tecnologías utilizadas

- **React:** permite construir la interfaz mediante componentes reutilizables.
- **TypeScript:** permite definir los tipos de los datos utilizados en la aplicación.
- **TSX:** permite escribir la estructura de la interfaz junto con la lógica de TypeScript.
- **Vite:** permite ejecutar el frontend durante el desarrollo y generar su versión compilada.
- **React Router:** permite navegar entre las páginas sin recargar todo el sitio.
- **CSS:** define el diseño oscuro y responsivo utilizando clases, variables, Flexbox y Grid.
- **pnpm:** administra las dependencias del proyecto.

## 2. Organización del frontend

| Archivo o directorio | Función |
|---|---|
| `App.tsx` | Define las rutas, la navegación y la estructura general. |
| `pages/` | Contiene las diez páginas del sistema. |
| `components/Common.tsx` | Contiene componentes reutilizables. |
| `context/auth.ts` | Define el contexto y el hook de autenticación. |
| `context/AuthProvider.tsx` | Administra el estado de autenticación. |
| **`services/api.ts`** | **Centraliza las peticiones HTTP al backend.** |
| `services/types.ts` | Define los tipos de datos utilizados por el frontend. |
| `services/format.ts` | Da formato a precios y fechas. |
| `vite.config.ts` | Configura Vite y el proxy de desarrollo. |
| Hoja de estilos CSS | Define la presentación visual de las páginas. |

## 3. Comunicación con el backend (parte principal)

El frontend no se conecta directamente a PostgreSQL. Se comunica con los controladores de ASP.NET Core mediante peticiones HTTP.

```mermaid
flowchart LR
    U[Cliente o administrador] --> F[React y TypeScript]
    F <-->|HTTP y JSON| V[Proxy de Vite]
    V <-->|API REST| B[ASP.NET Core]
    B <-->|EF Core y Npgsql| D[(PostgreSQL)]
    B <--> A[Fotografías y ZIP]
    B <--> S[Sesión]
```

### services/api.ts

Es el archivo principal para la comunicación con el backend. Las páginas utilizan la función `api()` para solicitar o enviar información sin tener que repetir la lógica de las peticiones HTTP.

Por ejemplo, en `Services.tsx`:

```tsx
api<Service[]>('/services')
    .then(setServices)
    .catch(error => setError(error.message))
```

1. Se solicita el catálogo mediante `GET /api/services`.
2. El controlador de ASP.NET Core consulta los servicios activos en PostgreSQL.
3. El backend devuelve los datos en formato JSON.
4. Se guardan los datos en el estado `services` y React actualiza la interfaz.
5. Si ocurre un error, se muestra el mensaje correspondiente.

El tipo `Service[]` indica que se espera un arreglo de servicios. TypeScript ayuda a trabajar con esa estructura, aunque no valida por sí solo el JSON recibido durante la ejecución.

Otro ejemplo, al confirmar una solicitud en `Request.tsx`:

```tsx
await api('/jobs', 'POST', { draftId: draft.id })
```

Se envía el identificador del borrador al backend, donde se valida la información y se registra el trabajo en la base de datos.

### vite.config.ts

Durante el desarrollo se utilizan dos servidores:

| Servidor | Dirección |
|---|---|
| Frontend (Vite) | `http://localhost:5173` |
| Backend (ASP.NET Core) | `http://localhost:5222` |

El proxy de Vite reenvía las solicitudes que comienzan con `/api` al backend.

Por ejemplo:

- El navegador solicita `http://localhost:5173/api/services`.
- Vite reenvía la petición a `http://localhost:5222/api/services`.
- ASP.NET Core devuelve la respuesta al navegador.

El proxy no sustituye las verificaciones de autenticación y permisos del backend.

### Métodos HTTP utilizados

| Método | Función | Ejemplo |
|---|---|---|
| GET | Consultar información. | `/api/services` |
| POST | Crear registros o ejecutar acciones. | `/api/auth/login` |
| PUT | Actualizar información. | `/api/jobs/draft` |

Los datos de formularios se envían normalmente como JSON. Para cargar fotografías se utiliza `FormData`. La visualización de imágenes y la descarga del ZIP utilizan directamente sus rutas de la API.

## 4. App.tsx

Es el componente que organiza la aplicación.

- `Header`: muestra la navegación según el rol del usuario.
- `ProtectedRoute`: comprueba si existe un usuario autenticado y si tiene el rol necesario para acceder a una página.
- `App`: contiene el encabezado, las rutas, el proveedor de autenticación y el pie de página.

Se utiliza React Router en modo declarativo, mediante `BrowserRouter`, `Routes` y `Route`.

### Rutas del sistema

| Ruta | Página | Acceso |
|---|---|---|
| `/` | Inicio | Público |
| `/register` | Registro | Público |
| `/login` | Inicio de sesión | Público |
| `/services` | Catálogo de servicios | Público |
| `/request` | Nueva solicitud | Cliente |
| `/jobs` | Mis trabajos | Cliente |
| `/gallery/:id` | Galería privada | Cliente |
| `/admin/clients` | Gestión de clientes | Administrador |
| `/admin/catalog` | Gestión del catálogo | Administrador |
| `/admin/jobs` | Gestión de trabajos | Administrador |

La protección en React controla la navegación. El backend es el encargado de verificar realmente los permisos y la propiedad de los recursos.

## 5. Páginas

Todas las rutas HTTP de las siguientes tablas corresponden al backend y comienzan con `/api`.

### Home.tsx y Services.tsx

La página de inicio muestra una presentación del estudio y hasta tres servicios destacados. La página de servicios muestra el catálogo completo de servicios activos.

| Petición | Función |
|---|---|
| GET `/api/services` | Obtener los servicios disponibles. |

### Register.tsx y Login.tsx

Permiten registrar clientes e iniciar sesión mediante formularios. Se utiliza `FormData` para obtener los valores de los campos. El registro comprueba que las contraseñas coincidan; el inicio de sesión utiliza la función `login()` del contexto.

| Petición | Función |
|---|---|
| POST `/api/auth/register` | Registrar una cuenta de cliente. |
| POST `/api/auth/login` | Autenticar al usuario. |

### Request.tsx

Permite seleccionar el servicio, el producto, el tamaño, la cantidad de fotografías y las observaciones.

Se recupera el borrador guardado en la sesión, se muestra el resumen calculado por el backend y, posteriormente, se confirma la solicitud.

| Petición | Función |
|---|---|
| GET `/api/services` | Consultar servicios activos. |
| GET `/api/products` | Consultar productos activos. |
| GET `/api/jobs/draft` | Recuperar el borrador. |
| PUT `/api/jobs/draft` | Guardar el borrador y obtener el resumen. |
| POST `/api/jobs` | Confirmar y registrar la solicitud. |

### Jobs.tsx

Muestra los trabajos del cliente, su estado, los detalles de la solicitud y los enlaces a la galería y al producto final.

| Petición | Función |
|---|---|
| GET `/api/jobs` | Consultar los trabajos del cliente. |
| GET `/api/jobs/{id}/download` | Descargar el ZIP cuando el trabajo se ha entregado. |

### Gallery.tsx

Permite consultar una galería privada, ampliar las fotografías y seleccionar la cantidad solicitada. La selección se mantiene temporalmente en el estado de React hasta que se confirma.

| Petición | Función |
|---|---|
| GET `/api/galleries/{id}` | Obtener los datos de la galería. |
| GET `/api/galleries/{id}/photos/{photoId}` | Visualizar una fotografía. |
| PUT `/api/galleries/{id}/selection` | Confirmar las fotografías seleccionadas. |

### AdminClients.tsx

Permite buscar clientes por nombre o correo, editar sus datos y consultar sus trabajos.

| Petición | Función |
|---|---|
| GET `/api/clients?search=...` | Consultar o buscar clientes. |
| GET `/api/clients/{id}/jobs` | Consultar los trabajos de un cliente. |
| PUT `/api/clients/{id}` | Actualizar sus datos. |

### AdminCatalog.tsx

Permite gestionar servicios y productos mediante tablas y formularios. Los registros se pueden activar o desactivar sin eliminarlos de la base de datos.

| Petición | Función |
|---|---|
| GET `/api/services/admin` | Consultar todos los servicios. |
| POST `/api/services` | Crear un servicio. |
| PUT `/api/services/{id}` | Actualizar un servicio. |
| GET `/api/products/admin` | Consultar todos los productos. |
| POST `/api/products` | Crear un producto. |
| PUT `/api/products/{id}` | Actualizar un producto. |

### AdminJobs.tsx

Permite consultar trabajos, filtrarlos por estado, confirmar solicitudes, crear galerías, cargar fotografías, habilitar la selección, revisar las fotografías elegidas y generar el ZIP.

La compresión de los archivos se realiza en el backend, no en React.

| Petición | Función |
|---|---|
| GET `/api/jobs/admin?status=...` | Consultar o filtrar trabajos. |
| PUT `/api/jobs/{id}/status` | Cambiar el estado del trabajo. |
| GET `/api/galleries/{id}` | Consultar o actualizar la vista de la galería. |
| POST `/api/galleries/{id}` | Crear una galería. |
| POST `/api/galleries/{id}/photos` | Cargar fotografías. |
| POST `/api/galleries/{id}/open-selection` | Habilitar o reabrir la selección. |
| GET `/api/galleries/{id}/photos/{photoId}` | Visualizar fotografías. |
| POST `/api/jobs/{id}/final` | Generar el ZIP final. |

## 6. Autenticación, sesión y CSRF

### context/auth.ts

Define el contexto de autenticación y el hook personalizado `useAuth()`. Este permite consultar el usuario actual y utilizar las funciones de inicio y cierre de sesión desde distintos componentes.

### context/AuthProvider.tsx

Administra el usuario autenticado mediante `useState`. Al cargar la aplicación, se consulta el perfil para comprobar si existe una sesión activa.

| Petición | Función |
|---|---|
| GET `/api/auth/me` | Recuperar el perfil del usuario autenticado. |
| POST `/api/auth/login` | Iniciar sesión. |
| POST `/api/auth/logout` | Cerrar sesión. |
| GET `/api/auth/csrf` | Obtener el token de protección CSRF mediante la capa de API. |

La autenticación se conserva mediante una cookie administrada por ASP.NET Core Identity. React guarda el perfil en su contexto, pero no necesita guardar la contraseña ni la cookie de autenticación en localStorage.

El token CSRF protege las peticiones que modifican información. Se envía mediante el encabezado `X-CSRF-TOKEN` y se valida en el backend. Al iniciar o cerrar sesión, `resetCsrf()` invalida el token anterior almacenado en el frontend.

El borrador de una solicitud se guarda en la sesión del servidor y es independiente de la cookie de autenticación.

```mermaid
sequenceDiagram
    participant R as React
    participant A as ASP.NET Core
    R->>A: GET /api/auth/csrf
    A-->>R: Token CSRF y cookie
    R->>A: POST /api/auth/login + token CSRF
    A-->>R: Perfil y cookie de autenticación
    Note over R: Se guarda el perfil en AuthContext
    R->>A: GET /api/auth/csrf
    A-->>R: Token para el usuario autenticado
    R->>A: PUT /api/jobs/draft + token CSRF
    A-->>R: Resumen de solicitud
```

## 7. Componentes reutilizables

El archivo `components/Common.tsx` evita repetir estructuras en las diferentes páginas.

| Componente | Función |
|---|---|
| Notice | Muestra mensajes de error, éxito o carga. |
| PageHeading | Muestra el encabezado de una página. |
| StatusBadge | Representa el estado de un trabajo con una etiqueta de color. |
| ServiceCard | Muestra la imagen, descripción y precio de un servicio. |
| JobDetails | Muestra los datos de un trabajo. |

## 8. Hooks utilizados

Un hook permite utilizar funcionalidades de React dentro de un componente funcional.

| Hook | Función en el proyecto |
|---|---|
| `useState` | Guarda datos, formularios, errores y estados de carga. |
| `useEffect` | Ejecuta consultas al backend al cargar una página o cambiar un filtro. |
| `useContext` | Permite acceder al contexto de autenticación. |
| `useRef` | Permite acceder al diálogo que amplía las fotografías. |
| `useNavigate` | Permite cambiar de página desde una función. |
| `useParams` | Obtiene parámetros de la ruta, como el ID de una galería. |
| `useSearchParams` | Obtiene parámetros de consulta, como el servicio seleccionado. |
| `useLocation` | Permite consultar datos de navegación, como la confirmación de una solicitud. |

Los cuatro últimos pertenecen a React Router. `useAuth()` es un hook personalizado del proyecto.

## 9. Diseño y formularios

Se utiliza CSS puro, sin bibliotecas de componentes o estilos.

- Las variables de `:root` centralizan los colores y las medidas.
- Flexbox organiza la navegación, los formularios y las acciones.
- Grid organiza las tarjetas, las galerías y las secciones de varias columnas.
- Las media queries adaptan las páginas a pantallas pequeñas.
- Los formularios utilizan atributos como `required`, `min`, `max` y `maxLength` para validar los datos antes de enviarlos. Las validaciones definitivas se realizan en el backend.
