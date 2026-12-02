# Instalación de PhotoStudio

## 1. Requisitos

Se requiere .NET 10, Node.js, pnpm y PostgreSQL.

## 2. Instalación de dependencias

Desde el directorio raíz del proyecto, se accede al backend y se restauran sus dependencias:

```bash
cd backend
dotnet restore
```

Después, se accede al frontend y se instalan sus dependencias:

```bash
cd ../frontend
pnpm install
```

## 3. Inicialización de PostgreSQL

Primero, se crea una conexión PostgreSQL con los siguientes parámetros:

| Campo | Valor |
|---|---|
| Name | PostgreSQL Local (Admin) |
| Host | localhost |
| Port | 5432 |
| Database | postgres |
| User | postgres |
| Password | Contraseña del administrador de PostgreSQL |

Se selecciona **Test Connection** y, si la conexión es correcta, se guarda.

Se abre una consola SQL de esta conexión y se selecciona el modo **Tx:Auto**. Se ejecutan por separado las dos instrucciones de [database/init.sql](database/init.sql), sustituyendo el marcador de contraseña por la contraseña elegida para el usuario de la aplicación.

Después, se crea otra conexión:

| Campo | Valor |
|---|---|
| Name | PhotoStudio |
| Host | localhost |
| Port | 5432 |
| Database | photo_studio |
| User | photo_studio_app |
| Password | Contraseña establecida en init.sql |

Se verifica la conexión mediante **Test Connection** y se guarda.

Desde la conexión PhotoStudio, se ejecutan los siguientes archivos en orden:

1. [database/schema.sql](database/schema.sql): crea las tablas y sus relaciones.
2. [database/seed.sql](database/seed.sql): registra los servicios y productos iniciales.

Este procedimiento se realiza únicamente durante la instalación inicial. No es necesario volver a ejecutar estos archivos cada vez que se inicia el proyecto.

## 4. Configuración del backend

Desde el directorio `backend/`, se configura la conexión a PostgreSQL:

```bash
dotnet user-secrets set 'ConnectionStrings:DefaultConnection' 'Host=localhost;Port=5432;Database=photo_studio;Username=photo_studio_app;Password=TU_CONTRASEÑA'
```

Se sustituye `TU_CONTRASEÑA` por la contraseña del usuario de PostgreSQL.

Después, se configuran las credenciales de la cuenta administrativa:

```bash
dotnet user-secrets set 'Admin:Email' 'admin@photostudio.test'
dotnet user-secrets set 'Admin:Password' 'TU_CONTRASEÑA_ADMIN'
```

Se establece una contraseña de al menos ocho caracteres, con mayúscula, minúscula, número y símbolo. La cuenta se crea automáticamente al iniciar el backend por primera vez.

## 5. Ejecución del proyecto

Se abren dos terminales desde el directorio raíz.

**Terminal 1 — Backend**

```bash
cd backend
dotnet run --launch-profile http
```

**Terminal 2 — Frontend**

```bash
cd frontend
pnpm dev
```

| Componente | Dirección |
|---|---|
| Backend | http://localhost:5222 |
| Frontend | http://localhost:5173 |

Finalmente, se accede a http://localhost:5173 desde el navegador.

Para iniciar nuevamente el proyecto, únicamente se verifica que PostgreSQL esté en ejecución y se repiten los comandos de esta sección.

## 6. Comprobación del funcionamiento

1. Se registra una cuenta de cliente y se inicia sesión.
2. Se selecciona un servicio, se personaliza un producto y se confirma la solicitud.
3. En una ventana de incógnito, se inicia sesión con la cuenta administrativa.
4. Se confirma el trabajo, se crea una galería y se cargan fotografías.
5. Se habilita la selección y, desde la cuenta del cliente, se seleccionan y confirman las fotografías.
6. Desde la cuenta administrativa, se genera el archivo ZIP y se marca el trabajo como entregado.
7. Desde la cuenta del cliente, se descarga el ZIP y se comprueba que contiene las fotografías seleccionadas.