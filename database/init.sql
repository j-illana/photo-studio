-- Conexión administrativa a postgres
-- Sustituir el marcador antes de ejecutar. No guardar la contraseña real en este archivo.
CREATE ROLE photo_studio_app WITH LOGIN PASSWORD 'constraseña';

-- Ejecutar esta sentencia por separado, fuera de cualquier transacción.
CREATE DATABASE photo_studio OWNER photo_studio_app;