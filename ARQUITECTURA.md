# Arquitectura de PhotoStudio

## 1. Arquitectura general

PhotoStudio es un sistema web que permite solicitar servicios fotográficos, seleccionar fotografías y entregar el producto final. El sistema cuenta con dos tipos de usuario: cliente y administrador.

Se divide en un frontend desarrollado con React y un backend desarrollado con ASP.NET Core. PostgreSQL se utiliza para almacenar la información del sistema.

```mermaid
flowchart LR
    U[Cliente o administrador] --> F[React y TypeScript]
    F <-->|HTTP y JSON| V[Proxy de Vite]
    V <-->|API REST| B[ASP.NET Core]
    B <-->|EF Core y Npgsql| D[(PostgreSQL)]
    B <--> A[Fotografías y ZIP]
    B <--> S[Sesión]
```

Durante el desarrollo, el frontend se ejecuta en el puerto 5173 y el backend en el puerto 5222. El proxy de Vite reenvía las solicitudes que comienzan con `/api` al backend.

## 2. Frontend

Se utiliza React con TypeScript y TSX para construir las interfaces, y CSS puro para definir los estilos.

| Tecnología | Función |
|---|---|
| React | Creación de interfaces mediante componentes reutilizables. |
| TypeScript | Definición de tipos para los datos y componentes. |
| TSX | Permite escribir componentes con sintaxis similar a HTML dentro de TypeScript. |
| Vite | Ejecución y compilación del frontend. |
| React Router | Navegación entre las diez páginas del sistema. |
| Fetch API | Comunicación con el backend mediante solicitudes HTTP. |
| CSS | Estilos, diseño responsivo, Flexbox y Grid. |

Se utiliza React Router en modo declarativo mediante `BrowserRouter`, `Routes` y `Route`.

Los hooks permiten gestionar el estado de los componentes. Por ejemplo, `useState` conserva los valores de los formularios y las fotografías seleccionadas. El contexto de React permite compartir la información del usuario autenticado entre las páginas.

## 3. Backend

Se utiliza ASP.NET Core Web API para recibir solicitudes, validar la información y ejecutar las operaciones del sistema.

El backend se organiza de la siguiente manera:

| Directorio | Función |
|---|---|
| `Controllers/` | Recibe las solicitudes HTTP y ejecuta las operaciones correspondientes. |
| `Models/` | Define las entidades del sistema. |
| `DTOs/` | Define los datos que se reciben y envían mediante la API. |
| `Data/` | Configura la conexión y las relaciones de la base de datos. |
| `Services/` | Contiene la lógica de almacenamiento de fotografías y generación del ZIP. |
| `Migrations/` | Contiene los archivos generados por Entity Framework Core para administrar el esquema de la base de datos. |

Se utiliza Entity Framework Core (ORM) para consultar y modificar los registros de PostgreSQL mediante clases y operaciones de C#. Npgsql permite establecer la comunicación con PostgreSQL.

## 4. Base de datos

La base de datos almacena los usuarios, servicios, productos, trabajos, galerías y selecciones.

```mermaid
erDiagram
    AspNetUsers ||--o{ Jobs : solicita
    Services ||--o{ Jobs : contratado
    Products ||--o{ Jobs : elegido
    Jobs ||--o| Galleries : tiene
    Galleries ||--o{ Photos : contiene
    Photos ||--o| PhotoSelections : seleccionada
```

| Entidad | Información |
|---|---|
| AspNetUsers | Datos de los usuarios y autenticación. |
| Services | Servicios fotográficos disponibles. |
| Products | Productos que ofrece el estudio. |
| Jobs | Solicitudes, personalización, precio y estado. |
| Galleries | Galería asociada a cada trabajo. |
| Photos | Ubicación y metadatos de las fotografías. |
| PhotoSelections | Fotografías seleccionadas por el cliente. |

El precio de un trabajo se calcula en el backend sumando el precio del servicio y el del producto. La cantidad de fotografías determina cuántas se pueden seleccionar, pero no multiplica el precio.

Al confirmar una solicitud, se verifica que el catálogo siga disponible y que el precio no haya cambiado. Se conserva el importe acordado en el trabajo.

### Inicialización y migraciones

- `init.sql`: crea el usuario y la base de datos.
- `schema.sql`: script SQL generado por Entity Framework Core a partir de las migraciones. Contiene las instrucciones para crear las tablas, relaciones, restricciones e índices de la base de datos.
- `seed.sql`: inserta los servicios y productos iniciales.

Las migraciones de Entity Framework Core permiten generar y actualizar la estructura de la base de datos a partir de los modelos de C# y la configuración establecida en `StudioContext.cs`, sin necesidad de escribir manualmente las instrucciones SQL.

## 5. Autenticación y autorización

Se utiliza ASP.NET Core Identity para gestionar el registro, las contraseñas y los roles.

- **Client:** puede solicitar servicios, consultar sus trabajos y seleccionar fotografías.
- **Admin:** puede administrar clientes, servicios, productos, trabajos y galerías.

Las contraseñas se almacenan mediante el mecanismo de hash de Identity. No se almacenan como texto plano.

Al iniciar sesión, el backend genera una cookie de autenticación. El navegador la envía en las solicitudes posteriores y el backend verifica la identidad y los permisos del usuario.

```mermaid
sequenceDiagram
    participant C as Cliente
    participant A as ASP.NET Core
    participant D as PostgreSQL
    C->>A: Correo y contraseña
    A->>D: Consultar usuario
    D-->>A: Datos del usuario y hash
    A->>A: Verificar contraseña
    A-->>C: Cookie de autenticación
    C->>A: Solicitud con cookie
    A->>A: Verificar identidad y permisos
    A-->>C: Respuesta
```

El frontend controla la navegación según el rol. El backend verifica nuevamente los permisos y la propiedad de los trabajos y galerías.

## 6. Manejo de sesiones y seguridad

### Cookies y sesiones

Se utilizan dos mecanismos diferentes:

| Mecanismo | Función | Duración |
|---|---|---|
| Cookie de autenticación | Identifica al usuario autenticado. | Dos horas de vigencia configurada. |
| ASP.NET Core Session | Conserva temporalmente el borrador de la solicitud. | 30 minutos de inactividad. |

Por ejemplo, al seleccionar un servicio y personalizar un producto, se guarda el borrador en la sesión del servidor. Esto permite recuperar la información si se recarga la página.

Al confirmar la solicitud, se registra el trabajo en PostgreSQL y se elimina el borrador. También se elimina al cerrar sesión. Se procesan de forma serial las operaciones de un mismo borrador para evitar conflictos entre pestañas.

El borrador se mantiene en memoria y se pierde al reiniciar el backend. Los trabajos confirmados permanecen en la base de datos.

### Protección CSRF

CSRF es un ataque que intenta realizar operaciones aprovechando la sesión activa de un usuario sin su consentimiento.

Para prevenirlo, el backend genera un token antifalsificación. El frontend lo envía en las solicitudes que modifican información y el servidor verifica su validez antes de ejecutar la operación.

Las cookies también cuentan con las siguientes propiedades:

- `HttpOnly`: impide que JavaScript acceda directamente a la cookie.
- `SameSite=Strict`: restringe el envío de cookies desde otros sitios.
- `SecurePolicy=SameAsRequest`: establece el atributo Secure cuando se utiliza HTTPS.

HTTP se utiliza únicamente para la demostración local. Para un entorno de producción se requiere HTTPS.

## 7. Flujo de trabajo

```mermaid
flowchart TD
    A[Cliente solicita un servicio] --> B[Personaliza y confirma el producto]
    B --> C[Estudio confirma el trabajo]
    C --> D[Estudio crea galería y carga fotografías]
    D --> E[Cliente selecciona y confirma fotografías]
    E --> F[Estudio revisa la selección]
    F --> G[Generación del ZIP]
    G --> H[Trabajo entregado]
    H --> I[Cliente descarga el producto final]
```

Los trabajos utilizan los siguientes estados:

| Estado | Descripción |
|---|---|
| Pending | Solicitud registrada por el cliente. |
| Confirmed | Solicitud aprobada por el estudio. |
| PhotoSelection | Galería disponible para seleccionar fotografías. |
| InPreparation | Selección confirmada y producto en preparación. |
| Delivered | Producto final entregado. |
| Cancelled | Trabajo cancelado. |

El administrador puede reabrir una selección confirmada. En ese caso, el ZIP anterior pierde su validez. Los trabajos no entregados pueden cancelarse.

## 8. Almacenamiento y producto final

Las fotografías no se almacenan directamente en PostgreSQL. Se guardan en el sistema de archivos del servidor y la base de datos conserva sus rutas y metadatos.

| Directorio | Contenido |
|---|---|
| `backend/Storage/photos/` | Fotografías de las galerías. |
| `backend/Storage/products/` | Archivos ZIP generados. |

Se permite cargar hasta diez fotografías por solicitud de carga, con un máximo de ocho MB por imagen. Se aceptan JPEG, PNG y WebP, y se comprueba el formato mediante el contenido del archivo.

Los directorios son privados. Para consultar o descargar un archivo, se realiza una solicitud al backend, que comprueba los permisos.

### Generación del ZIP

Se utiliza `System.IO.Compression`, una herramienta incluida en .NET.

```mermaid
flowchart TD
    A[Consultar selección confirmada] --> B[Verificar fotografías y permisos]
    B --> C[Crear archivo ZIP]
    C --> D[Agregar únicamente las fotografías seleccionadas]
    D --> E[Guardar ZIP y registrar su ruta]
    E --> F[Entregar trabajo]
    F --> G[Descarga por el cliente]
```

Se verifica que el cliente seleccione exactamente la cantidad de fotografías solicitada y que todas pertenezcan a su galería.

Al generar el ZIP, se utilizan identificadores para evitar nombres duplicados. Si se genera nuevamente, se conserva el archivo anterior hasta que el nuevo se haya guardado correctamente.

El cliente puede descargar el archivo únicamente después de que el trabajo se marque como entregado.