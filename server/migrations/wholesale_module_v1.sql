-- =====================================================================
-- Migración Idempotente — Módulo Mayorista Completo (Aislado) v1.0
-- Base de datos: multirepuestosrg
-- Garantía: NO modifica `productos.venta` (precio normal) ni tablas POS
-- =====================================================================

-- 1. Columnas de precios mayoristas A, B y C en `productos`
-- (En ejecución automática, ensureWholesaleSchema.js verifica INFORMATION_SCHEMA antes de ejecutar cada ALTER)
ALTER TABLE productos
  ADD COLUMN precio_mayorista_a DECIMAL(10,2) NULL AFTER catalogo_mayorista,
  ADD COLUMN precio_mayorista_b DECIMAL(10,2) NULL AFTER precio_mayorista_a,
  ADD COLUMN precio_mayorista_c DECIMAL(10,2) NULL AFTER precio_mayorista_b;

-- Limpieza inicial: ningún producto puede permanecer activo en el catálogo mayorista
-- si no tiene definidos y válidos los 3 precios (A, B y C > 0)
UPDATE productos
SET catalogo_mayorista = 0
WHERE catalogo_mayorista = 1
  AND (
    precio_mayorista_a IS NULL OR precio_mayorista_a <= 0 OR
    precio_mayorista_b IS NULL OR precio_mayorista_b <= 0 OR
    precio_mayorista_c IS NULL OR precio_mayorista_c <= 0
  );

-- 2. Rutas Mayoristas
CREATE TABLE IF NOT EXISTS rutas_mayoristas (
  id_ruta INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL UNIQUE,
  zona VARCHAR(160) NULL,
  dias_visita VARCHAR(120) NULL,
  encargado VARCHAR(120) NULL,
  activa TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Clientes Mayoristas
CREATE TABLE IF NOT EXISTS clientes_mayoristas (
  id_cliente_mayorista INT AUTO_INCREMENT PRIMARY KEY,
  nombre_negocio VARCHAR(180) NOT NULL,
  contacto VARCHAR(150) NULL,
  telefono VARCHAR(60) NULL,
  direccion VARCHAR(255) NULL,
  ruc_cedula VARCHAR(60) NULL,
  id_ruta INT NULL,
  nivel_precio ENUM('A','B','C') NOT NULL DEFAULT 'C',
  notas TEXT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cm_ruta FOREIGN KEY (id_ruta) REFERENCES rutas_mayoristas(id_ruta) ON DELETE SET NULL,
  INDEX idx_cm_ruta (id_ruta),
  INDEX idx_cm_nivel (nivel_precio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Facturas y Proformas Mayoristas (Aisladas de `ventas` y `cierres_caja`)
CREATE TABLE IF NOT EXISTS ventas_mayoristas (
  id_venta_mayorista INT AUTO_INCREMENT PRIMARY KEY,
  codigo_doc VARCHAR(30) NOT NULL UNIQUE,
  tipo_documento ENUM('FACTURA','PROFORMA') NOT NULL DEFAULT 'FACTURA',
  estado ENUM('PENDIENTE','CONFIRMADA','CONVERTIDA','ANULADA') NOT NULL DEFAULT 'CONFIRMADA',
  id_cliente_mayorista INT NOT NULL,
  id_ruta INT NULL,
  nivel_precio ENUM('A','B','C') NOT NULL,
  metodo_pago ENUM('EFECTIVO','TRANSFERENCIA','TARJETA','CREDITO') NOT NULL DEFAULT 'EFECTIVO',
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  descuento DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  costo_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  ganancia_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  notas TEXT NULL,
  id_proforma_origen INT NULL,
  id_usuario INT NULL,
  fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_vm_cliente FOREIGN KEY (id_cliente_mayorista) REFERENCES clientes_mayoristas(id_cliente_mayorista),
  CONSTRAINT fk_vm_ruta FOREIGN KEY (id_ruta) REFERENCES rutas_mayoristas(id_ruta) ON DELETE SET NULL,
  INDEX idx_vm_cliente_fecha (id_cliente_mayorista, fecha),
  INDEX idx_vm_tipo_estado (tipo_documento, estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Detalle de Facturas y Proformas Mayoristas
CREATE TABLE IF NOT EXISTS venta_mayorista_detalle (
  id_detalle INT AUTO_INCREMENT PRIMARY KEY,
  id_venta_mayorista INT NOT NULL,
  id_producto INT NOT NULL,
  codigo_producto VARCHAR(50) NULL,
  nombre_producto VARCHAR(255) NOT NULL,
  cantidad INT NOT NULL,
  precio_unitario DECIMAL(10,2) NOT NULL,
  costo_unitario DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  subtotal DECIMAL(12,2) NOT NULL,
  CONSTRAINT fk_vmd_venta FOREIGN KEY (id_venta_mayorista) REFERENCES ventas_mayoristas(id_venta_mayorista) ON DELETE CASCADE,
  CONSTRAINT fk_vmd_producto FOREIGN KEY (id_producto) REFERENCES productos(id_producto),
  INDEX idx_vmd_venta (id_venta_mayorista),
  INDEX idx_vmd_producto (id_producto)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
