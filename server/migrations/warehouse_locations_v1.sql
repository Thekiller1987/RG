-- =====================================================================
-- Migración Idempotente — Sistema de Ubicación en Bodega v1.0
-- Base de datos: multirepuestosrg
-- Garantía: NO modifica precios, stock ni lógica de caja/POS
-- =====================================================================

CREATE TABLE IF NOT EXISTS bodega_secciones (
  id_seccion INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE,
  descripcion VARCHAR(255) NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bodega_estantes (
  id_estante INT AUTO_INCREMENT PRIMARY KEY,
  id_seccion INT NOT NULL,
  nombre VARCHAR(100) NOT NULL,
  descripcion VARCHAR(255) NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_be_seccion FOREIGN KEY (id_seccion) REFERENCES bodega_secciones(id_seccion) ON DELETE CASCADE,
  UNIQUE KEY uq_be_seccion_nombre (id_seccion, nombre),
  INDEX idx_be_seccion (id_seccion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- En ejecución automática, ensureLocationSchema.js verifica INFORMATION_SCHEMA antes de cada ALTER
ALTER TABLE productos
  ADD COLUMN id_seccion INT NULL,
  ADD COLUMN id_estante INT NULL,
  ADD COLUMN ubicacion_nota VARCHAR(150) NULL,
  ADD INDEX idx_prod_seccion (id_seccion),
  ADD INDEX idx_prod_estante (id_estante),
  ADD CONSTRAINT fk_prod_bodega_seccion FOREIGN KEY (id_seccion) REFERENCES bodega_secciones(id_seccion) ON DELETE SET NULL,
  ADD CONSTRAINT fk_prod_bodega_estante FOREIGN KEY (id_estante) REFERENCES bodega_estantes(id_estante) ON DELETE SET NULL;
