/**
 * @file ensureLocationSchema.js
 * @description Migración idempotente al arranque del servidor para el Sistema de Ubicación en Bodega.
 * Verifica INFORMATION_SCHEMA antes de agregar columnas/índices/FKs en `productos`.
 * NO modifica precios, stock ni lógica de caja.
 */

const db = require('./db');

async function ensureLocationSchema() {
  try {
    // 1. Tabla bodega_secciones
    await db.query(`
      CREATE TABLE IF NOT EXISTS bodega_secciones (
        id_seccion INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL UNIQUE,
        descripcion VARCHAR(255) NULL,
        activo TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 2. Tabla bodega_estantes
    await db.query(`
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 3. Columnas en `productos` verificando INFORMATION_SCHEMA
    const [cols] = await db.query(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'productos'
         AND COLUMN_NAME IN ('id_seccion', 'id_estante', 'ubicacion_nota')`
    );
    const existingCols = new Set(cols.map((c) => c.COLUMN_NAME));

    if (!existingCols.has('id_seccion')) {
      await db.query('ALTER TABLE productos ADD COLUMN id_seccion INT NULL');
      console.log('[LocationSchema] Columna productos.id_seccion agregada.');
    }
    if (!existingCols.has('id_estante')) {
      await db.query('ALTER TABLE productos ADD COLUMN id_estante INT NULL');
      console.log('[LocationSchema] Columna productos.id_estante agregada.');
    }
    if (!existingCols.has('ubicacion_nota')) {
      await db.query('ALTER TABLE productos ADD COLUMN ubicacion_nota VARCHAR(150) NULL');
      console.log('[LocationSchema] Columna productos.ubicacion_nota agregada.');
    }

    // 4. Índices en `productos`
    const [idxs] = await db.query(
      `SELECT DISTINCT INDEX_NAME
       FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'productos'
         AND INDEX_NAME IN ('idx_prod_seccion', 'idx_prod_estante')`
    );
    const existingIdxs = new Set(idxs.map((i) => i.INDEX_NAME));

    if (!existingIdxs.has('idx_prod_seccion')) {
      await db.query('ALTER TABLE productos ADD INDEX idx_prod_seccion (id_seccion)');
    }
    if (!existingIdxs.has('idx_prod_estante')) {
      await db.query('ALTER TABLE productos ADD INDEX idx_prod_estante (id_estante)');
    }

    // 5. Foreign keys en `productos`
    const [fks] = await db.query(
      `SELECT CONSTRAINT_NAME
       FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'productos'
         AND CONSTRAINT_TYPE = 'FOREIGN KEY'
         AND CONSTRAINT_NAME IN ('fk_prod_bodega_seccion', 'fk_prod_bodega_estante')`
    );
    const existingFks = new Set(fks.map((f) => f.CONSTRAINT_NAME));

    if (!existingFks.has('fk_prod_bodega_seccion')) {
      await db.query(
        'ALTER TABLE productos ADD CONSTRAINT fk_prod_bodega_seccion FOREIGN KEY (id_seccion) REFERENCES bodega_secciones(id_seccion) ON DELETE SET NULL'
      );
    }
    if (!existingFks.has('fk_prod_bodega_estante')) {
      await db.query(
        'ALTER TABLE productos ADD CONSTRAINT fk_prod_bodega_estante FOREIGN KEY (id_estante) REFERENCES bodega_estantes(id_estante) ON DELETE SET NULL'
      );
    }

    console.log('✅ [LocationSchema] Esquema de Ubicación en Bodega verificado correctamente.');
  } catch (error) {
    console.error('❌ [LocationSchema] Error verificando esquema de ubicaciones:', error.message);
  }
}

module.exports = { ensureLocationSchema };
