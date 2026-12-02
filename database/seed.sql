-- ========================================
-- DATOS INICIALES DE PHOTOSTUDIO
-- ========================================

-- Ejecutar en la base de datos photo_studio
-- después de aplicar el esquema de Entity Framework Core.


-- ========================================
-- SERVICIOS FOTOGRÁFICOS
-- ========================================

-- Registra los servicios iniciales del estudio.
INSERT INTO "Services" (
    "Name",
    "Description",
    "Price",
    "ImageUrl",
    "IsActive"
)
VALUES
    (
        'Sesión de retrato',
        'Retratos individuales con iluminación de estudio y una dirección sencilla y natural.',
        900.00,
        '/images/portrait.svg',
        TRUE
    ),
    (
        'Fotografía de graduación',
        'Un retrato para conservar el recuerdo de un logro académico.',
        1100.00,
        '/images/portrait.svg',
        TRUE
    ),
    (
        'Fotografía de boda',
        'Cobertura fotográfica de la ceremonia y los momentos más importantes del día.',
        5500.00,
        '/images/ceremony.svg',
        TRUE
    ),
    (
        'Fotografía familiar',
        'Sesión familiar con retratos grupales e individuales.',
        1500.00,
        '/images/family.svg',
        TRUE
    )
-- Evita insertar servicios con nombres que ya existen.
ON CONFLICT ("Name") DO NOTHING;


-- ========================================
-- PRODUCTOS FOTOGRÁFICOS
-- ========================================

-- Registra los productos iniciales del estudio.
-- Los tamaños disponibles se almacenan separados por comas.
INSERT INTO "Products" (
    "Name",
    "Description",
    "Price",
    "IsActive",
    "Sizes"
)
VALUES
    (
        'Álbum fotográfico',
        'Álbum impreso con las fotografías elegidas.',
        650.00,
        TRUE,
        '20 × 20 cm,30 × 30 cm'
    ),
    (
        'Fotografías impresas',
        'Juego de impresiones en papel fotográfico.',
        250.00,
        TRUE,
        '10 × 15 cm,15 × 20 cm'
    ),
    (
        'Paquete digital',
        'Entrega digital de las fotografías seleccionadas.',
        150.00,
        TRUE,
        NULL
    ),
    (
        'Fotografía enmarcada',
        'Impresión fotográfica con marco.',
        450.00,
        TRUE,
        '20 × 25 cm,30 × 40 cm'
    )
-- Evita insertar productos con nombres que ya existen.
ON CONFLICT ("Name") DO NOTHING;