# Backend de PhotoStudio

## 1. Funcionamiento general

Se utiliza ASP.NET Core Web API con .NET 10 para recibir las solicitudes del frontend, validar los datos, administrar los permisos y realizar operaciones sobre PostgreSQL y el sistema de archivos.

```mermaid
flowchart LR
    A[React] -->|HTTP / JSON| B[Controladores]
    B --> C[Entity Framework Core]
    C --> D[Npgsql]
    D --> E[(PostgreSQL)]
    B --> F[PrivateStorage]
    F --> G[Fotografías y ZIP]
```

- **Entity Framework Core:** ORM que permite realizar operaciones sobre la base de datos mediante objetos de C#.
- **Npgsql:** permite la comunicación con PostgreSQL.
- **Identity:** administra usuarios, contraseñas, roles y autenticación.
- **Session:** conserva temporalmente el borrador de la solicitud de un cliente.

## 2. Controllers

Los controladores definen los endpoints de la API. Se reciben solicitudes HTTP y se devuelven respuestas, generalmente en formato JSON.

### AuthController.cs

Administra el registro, inicio y cierre de sesión de los usuarios.

| Método | Endpoint | Función |
|---|---|---|
| GET | /api/auth/csrf | Genera el token antifalsificación. |
| GET | /api/auth/me | Consulta el perfil del usuario autenticado. |
| POST | /api/auth/register | Registra una cuenta con el rol Client. |
| POST | /api/auth/login | Verifica las credenciales y establece la cookie de autenticación. |
| POST | /api/auth/logout | Elimina los datos de sesión y finaliza la autenticación. |

Se utiliza `UserManager` para administrar usuarios y `SignInManager` para iniciar y cerrar sesión. Identity genera y verifica el hash de las contraseñas.

El registro utiliza una transacción para crear la cuenta y asignar el rol como una sola operación.

### ClientsController.cs

Permite al administrador consultar y actualizar la información de los clientes.

| Método | Endpoint | Función |
|---|---|---|
| GET | /api/clients | Consulta los clientes y permite buscar por nombre o correo. |
| GET | /api/clients/{id}/jobs | Consulta los trabajos de un cliente. |
| PUT | /api/clients/{id} | Actualiza los datos personales del cliente. |

Se utiliza LINQ para consultar los usuarios que tienen asignado el rol Client. Las actualizaciones se realizan mediante Identity.

### ServicesController.cs

Administra los servicios fotográficos.

| Método | Endpoint | Acceso | Función |
|---|---|---|---|
| GET | /api/services | Público | Consulta los servicios activos. |
| GET | /api/services/admin | Admin | Consulta todos los servicios. |
| POST | /api/services | Admin | Registra un servicio. |
| PUT | /api/services/{id} | Admin | Actualiza un servicio. |

El método privado `Save()` concentra las validaciones y el registro o actualización. Se verifica el precio, el nombre y el formato de la ruta de la imagen.

### ProductsController.cs

Administra los productos que ofrece el estudio.

| Método | Endpoint | Acceso | Función |
|---|---|---|---|
| GET | /api/products | Público | Consulta los productos activos. |
| GET | /api/products/admin | Admin | Consulta todos los productos. |
| POST | /api/products | Admin | Registra un producto. |
| PUT | /api/products/{id} | Admin | Actualiza un producto. |

Al igual que en ServicesController, se utiliza un método `Save()`. Se validan el precio, el nombre y los tamaños disponibles.

Los servicios y productos se desactivan mediante `IsActive` en lugar de eliminarse, de manera que se conserven las referencias de los trabajos existentes.

### JobsController.cs

Administra las solicitudes de servicio desde su configuración hasta la entrega del producto final.

| Método | Endpoint | Rol | Función |
|---|---|---|---|
| GET | /api/jobs/draft | Client | Recupera el borrador de la sesión. |
| PUT | /api/jobs/draft | Client | Valida y guarda temporalmente la solicitud. |
| POST | /api/jobs | Client | Confirma el borrador y registra el trabajo. |
| GET | /api/jobs | Client | Consulta los trabajos propios. |
| GET | /api/jobs/admin | Admin | Consulta todos los trabajos y permite filtrarlos. |
| PUT | /api/jobs/{id}/status | Admin | Actualiza el estado del trabajo. |
| POST | /api/jobs/{id}/final | Admin | Genera el archivo ZIP. |
| GET | /api/jobs/{id}/download | Client | Descarga el ZIP de un trabajo propio entregado. |

El método `Quote()` valida el catálogo y calcula el precio sumando el servicio y el producto. El borrador se serializa a JSON y se guarda en Session.

Al confirmar, se verifica nuevamente el catálogo mediante una transacción con aislamiento RepeatableRead y se conserva el precio acordado. Después de guardar el trabajo, se elimina el borrador.

El ZIP se genera mediante PrivateStorage a partir de las fotografías confirmadas.

### GalleriesController.cs

Administra las galerías, la carga de fotografías y la selección del cliente.

| Método | Endpoint | Rol | Función |
|---|---|---|---|
| POST | /api/galleries/{id} | Admin | Crea una galería para un trabajo confirmado. |
| GET | /api/galleries/{id} | Ambos | Consulta la galería. |
| GET | /api/galleries/{id}/photos/{photoId} | Ambos | Recupera una fotografía. |
| POST | /api/galleries/{id}/photos | Admin | Carga fotografías. |
| POST | /api/galleries/{id}/open-selection | Admin | Habilita o reabre la selección. |
| PUT | /api/galleries/{id}/selection | Client | Confirma las fotografías seleccionadas. |

El identificador de la galería corresponde al del trabajo. El administrador puede consultar todas las galerías y el cliente únicamente las propias.

Se comprueba que la selección contenga exactamente la cantidad solicitada, que no existan duplicados y que las fotografías pertenezcan a la galería. Al confirmarse, el trabajo pasa a InPreparation.

## 3. Models

Los modelos representan las entidades que se almacenan en PostgreSQL.

| Clase | Función |
|---|---|
| AppUser | Usuario de Identity con nombre completo. |
| PhotoService | Servicio fotográfico y su precio. |
| Product | Producto, precio y tamaños disponibles. |
| Job | Trabajo solicitado, datos acordados y estado. |
| Gallery | Galería asociada al trabajo. |
| Photo | Nombre, ruta, tipo y tamaño del archivo. |
| PhotoSelection | Registro de una fotografía seleccionada. |
| JobStatus | Enumeración de los estados posibles del trabajo. |

Un cliente puede solicitar varios trabajos; cada trabajo tiene un servicio, un producto y como máximo una galería. Una galería puede contener varias fotografías y cada fotografía puede tener una selección.

## 4. DTOs

DTO (Data Transfer Object) es un objeto utilizado para intercambiar información entre el frontend y el backend, sin exponer las entidades completas.

Se utilizan tres grupos de DTOs:

| Grupo | Clases | Función |
|---|---|---|
| Autenticación y clientes | ClientInput, RegisterInput, LoginInput | Reciben los datos personales y las credenciales. |
| Catálogo | CatalogInput, ServiceDto, ProductDto | Reciben y devuelven los datos del catálogo. |
| Trabajos y galerías | DraftInput, DraftDto, ConfirmDraftInput, StatusInput, SelectionInput, JobDto | Reciben y devuelven los datos de solicitudes, estados y selecciones. |

Mediante Data Annotations se establecen campos obligatorios, longitudes, rangos y formatos. ASP.NET Core valida estos datos antes de ejecutar el controlador.

## 5. Data

### StudioContext.cs

Es el contexto de Entity Framework Core. Define los DbSet utilizados para acceder a las tablas y configura sus relaciones, claves foráneas y restricciones. Hereda de IdentityDbContext para integrar las tablas de autenticación.

### StudioContextFactory.cs

Permite utilizar las herramientas de EF Core sin iniciar la API. Recupera la cadena de conexión y configura Npgsql para crear el contexto durante la generación o aplicación de migraciones.

### IdentitySetup.cs

Inicializa los roles Client y Admin si todavía no existen. Recupera las credenciales de la configuración y crea la cuenta administrativa mediante una transacción. Si ya existe, verifica su rol.

La clase SpanishIdentityErrors personaliza los mensajes de validación de Identity en español.

### Migrations/

Contiene los archivos generados por Entity Framework Core a partir de los modelos y StudioContext. Permite crear y actualizar el esquema de PostgreSQL.

El archivo schema.sql se genera a partir de estas migraciones. No se requiere crear las tablas manualmente.

## 6. Services

### CsrfFilter.cs

CSRF es un ataque que intenta aprovechar la sesión activa de un usuario para realizar operaciones sin su consentimiento.

El filtro comprueba que las solicitudes que modifican información incluyan un token válido en el encabezado X-CSRF-TOKEN. Si la validación falla, se devuelve HTTP 400.

Los métodos de consulta, como GET, no requieren el token.

### PrivateStorage.cs

Administra los archivos privados del servidor.

| Método | Función |
|---|---|
| Resolve() | Valida una ruta interna y obtiene su ubicación física. |
| SavePhotoAsync() | Valida y almacena una fotografía con un nombre único. |
| DetectFormat() | Comprueba la firma y estructura de JPEG, PNG o WebP. |
| GenerateZipAsync() | Crea un ZIP con las fotografías seleccionadas mediante System.IO.Compression. |
| Delete() | Elimina un archivo del almacenamiento privado. |

Se permiten hasta 10 fotografías por carga y 8 MB por fotografía. No se almacenan sus datos binarios en PostgreSQL, únicamente sus rutas y metadatos.

## 7. Program.cs

Es el punto de entrada del backend. Se encarga de configurar los servicios y el procesamiento de las solicitudes.

- Configura PostgreSQL, Entity Framework Core e Identity.
- Configura las cookies y Session.
- Registra el filtro CSRF y los controladores.
- Configura el manejo global de excepciones y los mensajes de validación.
- Utiliza semáforos para evitar conflictos entre solicitudes simultáneas que modifican la misma sesión.
- Inicializa los roles y la cuenta administrativa.
- Inicia el servidor.

### Cookies y sesiones

| Mecanismo | Función | Duración |
|---|---|---|
| Cookie de autenticación | Identifica al usuario autenticado. | Dos horas. |
| Session | Almacena temporalmente el borrador. | 30 minutos de inactividad. |

La sesión se almacena en memoria. Al reiniciar el backend se pierde el borrador, pero los trabajos confirmados permanecen en PostgreSQL.

Se utiliza HttpOnly para impedir que JavaScript lea las cookies, SameSite=Strict para restringir su envío desde otros sitios y Secure cuando se utiliza HTTPS.