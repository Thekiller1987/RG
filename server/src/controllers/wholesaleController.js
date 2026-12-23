const db = require('../config/db');

// =========================================================================
// HELPERS DE VALIDACIÓN (AISLAMIENTO ESTRICTO DEL PRECIO NORMAL)
// =========================================================================

const parseNullablePositivePrice = (val) => {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num)) return NaN;
  return Number(num.toFixed(2));
};

const hasCompleteABCPrices = (a, b, c) => {
  const pa = Number(a);
  const pb = Number(b);
  const pc = Number(c);
  return Number.isFinite(pa) && pa > 0 &&
    Number.isFinite(pb) && pb > 0 &&
    Number.isFinite(pc) && pc > 0;
};

// =========================================================================
// 1. ACCESS CONTROL — PIN PRIVADO MAYORISTA (configurable en .env, default 1987)
// =========================================================================

const validatePin = async (req, res) => {
  const pin = String(req.body?.pin ?? '').trim();
  const expectedPin = String(process.env.WHOLESALE_PIN || '1987').trim();

  if (!pin) {
    return res.status(400).json({ success: false, message: 'Ingresa el PIN de acceso mayorista.' });
  }

  if (pin === expectedPin) {
    return res.json({ success: true, message: 'Acceso mayorista concedido.' });
  }

  return res.status(401).json({ success: false, message: 'PIN incorrecto.' });
};

// =========================================================================
// 2. GESTOR DE PRODUCTOS Y PRECIOS MAYORISTAS A / B / C (NUNCA TOCA `venta`)
// =========================================================================

const getWholesaleProducts = async (_req, res) => {
  try {
    // REGLA DE ORO: Solo lectura de campos compartidos (`codigo`, `nombre`, `descripcion`,
    // `id_categoria`, `costo`, `existencia`) + campos exclusivos mayoristas (A, B, C, `catalogo_mayorista`).
    // JAMÁS se selecciona ni modifica `productos.venta`.
    const [rows] = await db.query(`
      SELECT
        p.id_producto,
        p.codigo,
        p.nombre,
        p.descripcion,
        p.id_categoria,
        c.nombre AS nombre_categoria,
        p.costo,
        p.existencia,
        p.catalogo_mayorista,
        p.precio_mayorista_a,
        p.precio_mayorista_b,
        p.precio_mayorista_c
      FROM productos p
      LEFT JOIN categorias c ON p.id_categoria = c.id_categoria
      ORDER BY p.nombre ASC
    `);

    const formatted = rows.map(r => {
      const a = r.precio_mayorista_a !== null && r.precio_mayorista_a !== undefined ? Number(r.precio_mayorista_a) : null;
      const b = r.precio_mayorista_b !== null && r.precio_mayorista_b !== undefined ? Number(r.precio_mayorista_b) : null;
      const c = r.precio_mayorista_c !== null && r.precio_mayorista_c !== undefined ? Number(r.precio_mayorista_c) : null;
      const completo = hasCompleteABCPrices(a, b, c);
      return {
        id_producto: r.id_producto,
        codigo: r.codigo || '',
        nombre: r.nombre || '',
        descripcion: r.descripcion || '',
        id_categoria: r.id_categoria,
        nombre_categoria: r.nombre_categoria || 'Sin Categoría',
        costo: Number(r.costo || 0),
        existencia: Number(r.existencia || 0),
        catalogo_mayorista: completo && Number(r.catalogo_mayorista) === 1 ? 1 : 0,
        precio_mayorista_a: a,
        precio_mayorista_b: b,
        precio_mayorista_c: c,
        precios_completos: completo
      };
    });

    res.json(formatted);
  } catch (error) {
    console.error('[Wholesale] Error en getWholesaleProducts:', error);
    res.status(500).json({ message: 'Error al obtener los productos del módulo mayorista.' });
  }
};

const getWholesaleCategories = async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT id_categoria, nombre FROM categorias ORDER BY nombre ASC');
    res.json(rows);
  } catch (error) {
    console.error('[Wholesale] Error en getWholesaleCategories:', error);
    res.status(500).json({ message: 'Error al obtener categorías.' });
  }
};

const updateWholesaleProductPricing = async (req, res) => {
  const { id } = req.params;
  const { precio_mayorista_a, precio_mayorista_b, precio_mayorista_c, catalogo_mayorista } = req.body;

  const pa = parseNullablePositivePrice(precio_mayorista_a);
  const pb = parseNullablePositivePrice(precio_mayorista_b);
  const pc = parseNullablePositivePrice(precio_mayorista_c);

  if (Number.isNaN(pa) || Number.isNaN(pb) || Number.isNaN(pc)) {
    return res.status(400).json({ message: 'Los precios A, B y C deben ser números válidos.' });
  }

  if ((pa !== null && pa < 0) || (pb !== null && pb < 0) || (pc !== null && pc < 0)) {
    return res.status(400).json({ message: 'Los precios mayoristas no pueden ser negativos.' });
  }

  try {
    const [rows] = await db.query(
      'SELECT id_producto, nombre, costo, catalogo_mayorista FROM productos WHERE id_producto = ?',
      [id]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Producto no encontrado.' });
    }

    const current = rows[0];
    const wantsActive = catalogo_mayorista !== undefined
      ? (catalogo_mayorista === true || Number(catalogo_mayorista) === 1)
      : Number(current.catalogo_mayorista) === 1;

    const complete = hasCompleteABCPrices(pa, pb, pc);

    if (wantsActive && !complete) {
      return res.status(400).json({
        code: 'INCOMPLETE_ABC_PRICES',
        message: 'No se puede activar en el catálogo mayorista: debes definir los 3 precios (Precio A, Precio B y Precio C) mayores a 0.'
      });
    }

    const finalActive = complete && wantsActive ? 1 : 0;

    // REGLA DE ORO: Solo actualiza columnas mayoristas; `venta` y `costo` son intocables.
    await db.query(
      `UPDATE productos
       SET precio_mayorista_a = ?,
           precio_mayorista_b = ?,
           precio_mayorista_c = ?,
           catalogo_mayorista = ?
       WHERE id_producto = ?`,
      [pa, pb, pc, finalActive, id]
    );

    const io = req.app.get('io');
    if (io) {
      io.emit('wholesale_update', { action: 'pricing', id: Number(id) });
    }

    res.json({
      success: true,
      id_producto: Number(id),
      precio_mayorista_a: pa,
      precio_mayorista_b: pb,
      precio_mayorista_c: pc,
      catalogo_mayorista: finalActive,
      precios_completos: complete,
      message: 'Precios mayoristas actualizados correctamente.'
    });
  } catch (error) {
    console.error('[Wholesale] Error en updateWholesaleProductPricing:', error);
    res.status(500).json({ message: 'Error al guardar precios mayoristas.' });
  }
};

const toggleWholesaleProduct = async (req, res) => {
  const { id } = req.params;
  const active = req.body?.active === true || Number(req.body?.active) === 1 || Number(req.body?.catalogo_mayorista) === 1;

  try {
    const [rows] = await db.query(
      `SELECT id_producto, codigo, nombre, precio_mayorista_a, precio_mayorista_b, precio_mayorista_c
       FROM productos WHERE id_producto = ?`,
      [id]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Producto no encontrado.' });
    }

    const p = rows[0];
    if (active && !hasCompleteABCPrices(p.precio_mayorista_a, p.precio_mayorista_b, p.precio_mayorista_c)) {
      return res.status(400).json({
        code: 'INCOMPLETE_ABC_PRICES',
        message: `No se puede habilitar "${p.nombre}" (${p.codigo || 'S/C'}): faltan precios A, B o C mayores a 0.`
      });
    }

    await db.query(
      'UPDATE productos SET catalogo_mayorista = ? WHERE id_producto = ?',
      [active ? 1 : 0, id]
    );

    const io = req.app.get('io');
    if (io) {
      io.emit('wholesale_update', { action: 'toggle', id: Number(id), active: active ? 1 : 0 });
    }

    res.json({
      success: true,
      id_producto: Number(id),
      catalogo_mayorista: active ? 1 : 0,
      message: active ? 'Producto habilitado en catálogo mayorista.' : 'Producto deshabilitado del catálogo mayorista.'
    });
  } catch (error) {
    console.error('[Wholesale] Error en toggleWholesaleProduct:', error);
    res.status(500).json({ message: 'Error al cambiar estado del producto.' });
  }
};

const bulkToggleWholesaleProducts = async (req, res) => {
  const { productIds, active } = req.body;
  const targetActive = active === true || Number(active) === 1;

  if (!Array.isArray(productIds) || productIds.length === 0) {
    return res.status(400).json({ message: 'Selecciona al menos un producto.' });
  }

  const cleanIds = [...new Set(productIds.map(Number).filter(n => Number.isInteger(n) && n > 0))];
  if (!cleanIds.length) {
    return res.status(400).json({ message: 'Lista de productos inválida.' });
  }

  try {
    const placeholders = cleanIds.map(() => '?').join(',');
    const [rows] = await db.query(
      `SELECT id_producto, codigo, nombre, precio_mayorista_a, precio_mayorista_b, precio_mayorista_c
       FROM productos WHERE id_producto IN (${placeholders})`,
      cleanIds
    );

    let eligibleIds = [];
    const skippedItems = [];

    if (targetActive) {
      for (const r of rows) {
        if (hasCompleteABCPrices(r.precio_mayorista_a, r.precio_mayorista_b, r.precio_mayorista_c)) {
          eligibleIds.push(r.id_producto);
        } else {
          skippedItems.push({ id_producto: r.id_producto, codigo: r.codigo || 'S/C', nombre: r.nombre });
        }
      }
    } else {
      eligibleIds = rows.map(r => r.id_producto);
    }

    if (eligibleIds.length > 0) {
      const updPlaceholders = eligibleIds.map(() => '?').join(',');
      await db.query(
        `UPDATE productos SET catalogo_mayorista = ? WHERE id_producto IN (${updPlaceholders})`,
        [targetActive ? 1 : 0, ...eligibleIds]
      );
    }

    const io = req.app.get('io');
    if (io && eligibleIds.length > 0) {
      io.emit('wholesale_update', { action: 'bulk_toggle', count: eligibleIds.length });
    }

    res.json({
      success: true,
      updatedCount: eligibleIds.length,
      skippedCount: skippedItems.length,
      skippedItems: skippedItems.slice(0, 20),
      message: targetActive
        ? `Habilitados ${eligibleIds.length} producto(s).${skippedItems.length > 0 ? ` ${skippedItems.length} omitido(s) por no tener Precios A, B y C completos.` : ''}`
        : `Deshabilitados ${eligibleIds.length} producto(s) del catálogo mayorista.`
    });
  } catch (error) {
    console.error('[Wholesale] Error en bulkToggleWholesaleProducts:', error);
    res.status(500).json({ message: 'Error al actualizar productos en lote.' });
  }
};

// =========================================================================
// 3. RUTAS MAYORISTAS (CRUD)
// =========================================================================

const getWholesaleRoutes = async (_req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        r.*,
        COUNT(cm.id_cliente_mayorista) AS total_clientes
      FROM rutas_mayoristas r
      LEFT JOIN clientes_mayoristas cm ON cm.id_ruta = r.id_ruta AND cm.activo = 1
      GROUP BY r.id_ruta
      ORDER BY r.nombre ASC
    `);
    res.json(rows.map(r => ({
      ...r,
      activa: Number(r.activa) === 1 ? 1 : 0,
      total_clientes: Number(r.total_clientes || 0)
    })));
  } catch (error) {
    console.error('[Wholesale] Error en getWholesaleRoutes:', error);
    res.status(500).json({ message: 'Error al obtener rutas mayoristas.' });
  }
};

const createWholesaleRoute = async (req, res) => {
  const nombre = String(req.body?.nombre || '').trim();
  const zona = String(req.body?.zona || '').trim() || null;
  const dias_visita = String(req.body?.dias_visita || '').trim() || null;
  const encargado = String(req.body?.encargado || '').trim() || null;

  if (!nombre) {
    return res.status(400).json({ message: 'El nombre de la ruta es obligatorio.' });
  }

  try {
    const [dup] = await db.query('SELECT id_ruta FROM rutas_mayoristas WHERE LOWER(nombre) = LOWER(?)', [nombre]);
    if (dup.length) {
      return res.status(400).json({ message: `Ya existe una ruta llamada "${nombre}".` });
    }

    const [result] = await db.query(
      'INSERT INTO rutas_mayoristas (nombre, zona, dias_visita, encargado, activa) VALUES (?, ?, ?, ?, 1)',
      [nombre, zona, dias_visita, encargado]
    );

    res.status(201).json({
      id_ruta: result.insertId,
      nombre,
      zona,
      dias_visita,
      encargado,
      activa: 1,
      total_clientes: 0,
      message: 'Ruta mayorista creada correctamente.'
    });
  } catch (error) {
    console.error('[Wholesale] Error en createWholesaleRoute:', error);
    res.status(500).json({ message: 'Error al crear la ruta mayorista.' });
  }
};

const updateWholesaleRoute = async (req, res) => {
  const { id } = req.params;
  const nombre = String(req.body?.nombre || '').trim();
  const zona = String(req.body?.zona || '').trim() || null;
  const dias_visita = String(req.body?.dias_visita || '').trim() || null;
  const encargado = String(req.body?.encargado || '').trim() || null;
  const activa = req.body?.activa === undefined ? 1 : (req.body.activa ? 1 : 0);

  if (!nombre) {
    return res.status(400).json({ message: 'El nombre de la ruta es obligatorio.' });
  }

  try {
    const [dup] = await db.query(
      'SELECT id_ruta FROM rutas_mayoristas WHERE LOWER(nombre) = LOWER(?) AND id_ruta != ?',
      [nombre, id]
    );
    if (dup.length) {
      return res.status(400).json({ message: `Ya existe otra ruta llamada "${nombre}".` });
    }

    const [result] = await db.query(
      'UPDATE rutas_mayoristas SET nombre = ?, zona = ?, dias_visita = ?, encargado = ?, activa = ? WHERE id_ruta = ?',
      [nombre, zona, dias_visita, encargado, activa, id]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Ruta no encontrada.' });
    }

    res.json({
      id_ruta: Number(id),
      nombre,
      zona,
      dias_visita,
      encargado,
      activa,
      message: 'Ruta actualizada correctamente.'
    });
  } catch (error) {
    console.error('[Wholesale] Error en updateWholesaleRoute:', error);
    res.status(500).json({ message: 'Error al actualizar la ruta.' });
  }
};

const deleteWholesaleRoute = async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await db.query('DELETE FROM rutas_mayoristas WHERE id_ruta = ?', [id]);
    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Ruta no encontrada.' });
    }
    res.json({ success: true, message: 'Ruta eliminada correctamente.' });
  } catch (error) {
    console.error('[Wholesale] Error en deleteWholesaleRoute:', error);
    res.status(500).json({ message: 'Error al eliminar la ruta.' });
  }
};

// =========================================================================
// 4. CLIENTES MAYORISTAS + NIVEL A/B/C + HISTORIAL DE COMPRAS
// =========================================================================

const VALID_TIERS = new Set(['A', 'B', 'C']);

const getWholesaleClients = async (_req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        cm.*,
        r.nombre AS nombre_ruta,
        r.zona AS zona_ruta,
        COALESCE(stats.total_historico, 0) AS total_historico,
        COALESCE(stats.total_mes, 0) AS total_mes,
        COALESCE(stats.total_facturas, 0) AS total_facturas,
        COALESCE(stats.total_proformas, 0) AS total_proformas,
        stats.ultima_compra
      FROM clientes_mayoristas cm
      LEFT JOIN rutas_mayoristas r ON r.id_ruta = cm.id_ruta
      LEFT JOIN (
        SELECT
          id_cliente_mayorista,
          SUM(CASE WHEN tipo_documento = 'FACTURA' AND estado = 'CONFIRMADA' THEN total ELSE 0 END) AS total_historico,
          SUM(CASE WHEN tipo_documento = 'FACTURA' AND estado = 'CONFIRMADA'
                   AND YEAR(fecha) = YEAR(CURDATE()) AND MONTH(fecha) = MONTH(CURDATE())
                   THEN total ELSE 0 END) AS total_mes,
          SUM(CASE WHEN tipo_documento = 'FACTURA' AND estado = 'CONFIRMADA' THEN 1 ELSE 0 END) AS total_facturas,
          SUM(CASE WHEN tipo_documento = 'PROFORMA' THEN 1 ELSE 0 END) AS total_proformas,
          MAX(CASE WHEN tipo_documento = 'FACTURA' AND estado = 'CONFIRMADA' THEN fecha ELSE NULL END) AS ultima_compra
        FROM ventas_mayoristas
        GROUP BY id_cliente_mayorista
      ) stats ON stats.id_cliente_mayorista = cm.id_cliente_mayorista
      WHERE cm.activo = 1
      ORDER BY cm.nombre_negocio ASC
    `);

    res.json(rows.map(c => ({
      ...c,
      total_historico: Number(c.total_historico || 0),
      total_mes: Number(c.total_mes || 0),
      total_facturas: Number(c.total_facturas || 0),
      total_proformas: Number(c.total_proformas || 0)
    })));
  } catch (error) {
    console.error('[Wholesale] Error en getWholesaleClients:', error);
    res.status(500).json({ message: 'Error al obtener clientes mayoristas.' });
  }
};

const createWholesaleClient = async (req, res) => {
  const nombre_negocio = String(req.body?.nombre_negocio || '').trim();
  const contacto = String(req.body?.contacto || '').trim() || null;
  const telefono = String(req.body?.telefono || '').trim() || null;
  const direccion = String(req.body?.direccion || '').trim() || null;
  const ruc_cedula = String(req.body?.ruc_cedula || '').trim() || null;
  const id_ruta = req.body?.id_ruta ? Number(req.body.id_ruta) : null;
  const nivel_precio = String(req.body?.nivel_precio || 'C').toUpperCase();
  const notas = String(req.body?.notas || '').trim() || null;

  if (!nombre_negocio) {
    return res.status(400).json({ message: 'El nombre del cliente o negocio es obligatorio.' });
  }
  if (!VALID_TIERS.has(nivel_precio)) {
    return res.status(400).json({ message: 'El nivel de precio debe ser A, B o C.' });
  }

  try {
    const [result] = await db.query(
      `INSERT INTO clientes_mayoristas
       (nombre_negocio, contacto, telefono, direccion, ruc_cedula, id_ruta, nivel_precio, notas, activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [nombre_negocio, contacto, telefono, direccion, ruc_cedula, id_ruta, nivel_precio, notas]
    );

    res.status(201).json({
      id_cliente_mayorista: result.insertId,
      nombre_negocio,
      contacto,
      telefono,
      direccion,
      ruc_cedula,
      id_ruta,
      nivel_precio,
      notas,
      activo: 1,
      message: 'Cliente mayorista creado correctamente.'
    });
  } catch (error) {
    console.error('[Wholesale] Error en createWholesaleClient:', error);
    res.status(500).json({ message: 'Error al crear cliente mayorista.' });
  }
};

const updateWholesaleClient = async (req, res) => {
  const { id } = req.params;
  const nombre_negocio = String(req.body?.nombre_negocio || '').trim();
  const contacto = String(req.body?.contacto || '').trim() || null;
  const telefono = String(req.body?.telefono || '').trim() || null;
  const direccion = String(req.body?.direccion || '').trim() || null;
  const ruc_cedula = String(req.body?.ruc_cedula || '').trim() || null;
  const id_ruta = req.body?.id_ruta ? Number(req.body.id_ruta) : null;
  const nivel_precio = String(req.body?.nivel_precio || 'C').toUpperCase();
  const notas = String(req.body?.notas || '').trim() || null;

  if (!nombre_negocio) {
    return res.status(400).json({ message: 'El nombre del cliente o negocio es obligatorio.' });
  }
  if (!VALID_TIERS.has(nivel_precio)) {
    return res.status(400).json({ message: 'El nivel de precio debe ser A, B o C.' });
  }

  try {
    const [result] = await db.query(
      `UPDATE clientes_mayoristas
       SET nombre_negocio = ?, contacto = ?, telefono = ?, direccion = ?, ruc_cedula = ?,
           id_ruta = ?, nivel_precio = ?, notas = ?
       WHERE id_cliente_mayorista = ?`,
      [nombre_negocio, contacto, telefono, direccion, ruc_cedula, id_ruta, nivel_precio, notas, id]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Cliente mayorista no encontrado.' });
    }

    res.json({
      id_cliente_mayorista: Number(id),
      nombre_negocio,
      contacto,
      telefono,
      direccion,
      ruc_cedula,
      id_ruta,
      nivel_precio,
      notas,
      message: 'Cliente mayorista actualizado correctamente.'
    });
  } catch (error) {
    console.error('[Wholesale] Error en updateWholesaleClient:', error);
    res.status(500).json({ message: 'Error al actualizar cliente mayorista.' });
  }
};

const updateWholesaleClientTier = async (req, res) => {
  const { id } = req.params;
  const nivel_precio = String(req.body?.nivel_precio || '').toUpperCase();

  if (!VALID_TIERS.has(nivel_precio)) {
    return res.status(400).json({ message: 'Nivel de precio inválido (usa A, B o C).' });
  }

  try {
    const [result] = await db.query(
      'UPDATE clientes_mayoristas SET nivel_precio = ? WHERE id_cliente_mayorista = ?',
      [nivel_precio, id]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Cliente mayorista no encontrado.' });
    }
    res.json({
      success: true,
      id_cliente_mayorista: Number(id),
      nivel_precio,
      message: `Nivel de tarifa actualizado a Nivel ${nivel_precio}.`
    });
  } catch (error) {
    console.error('[Wholesale] Error en updateWholesaleClientTier:', error);
    res.status(500).json({ message: 'Error al actualizar nivel del cliente.' });
  }
};

const deleteWholesaleClient = async (req, res) => {
  const { id } = req.params;
  try {
    const [sales] = await db.query(
      'SELECT COUNT(*) AS cnt FROM ventas_mayoristas WHERE id_cliente_mayorista = ?',
      [id]
    );
    if (Number(sales[0]?.cnt || 0) > 0) {
      // Soft-delete para preservar integridad del historial comercial
      await db.query('UPDATE clientes_mayoristas SET activo = 0 WHERE id_cliente_mayorista = ?', [id]);
      return res.json({ success: true, archived: true, message: 'Cliente archivado (tiene historial de compras registrado).' });
    }

    const [result] = await db.query('DELETE FROM clientes_mayoristas WHERE id_cliente_mayorista = ?', [id]);
    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Cliente mayorista no encontrado.' });
    }
    res.json({ success: true, archived: false, message: 'Cliente mayorista eliminado correctamente.' });
  } catch (error) {
    console.error('[Wholesale] Error en deleteWholesaleClient:', error);
    res.status(500).json({ message: 'Error al eliminar cliente mayorista.' });
  }
};

const getWholesaleClientHistory = async (req, res) => {
  const { id } = req.params;
  try {
    const [clientRows] = await db.query(
      `SELECT cm.*, r.nombre AS nombre_ruta, r.zona AS zona_ruta
       FROM clientes_mayoristas cm
       LEFT JOIN rutas_mayoristas r ON r.id_ruta = cm.id_ruta
       WHERE cm.id_cliente_mayorista = ?`,
      [id]
    );
    if (!clientRows.length) {
      return res.status(404).json({ message: 'Cliente mayorista no encontrado.' });
    }

    const [docs] = await db.query(
      `SELECT
         vm.*,
         r.nombre AS nombre_ruta,
         (SELECT COUNT(*) FROM venta_mayorista_detalle d WHERE d.id_venta_mayorista = vm.id_venta_mayorista) AS total_items
       FROM ventas_mayoristas vm
       LEFT JOIN rutas_mayoristas r ON r.id_ruta = vm.id_ruta
       WHERE vm.id_cliente_mayorista = ?
       ORDER BY vm.fecha DESC`,
      [id]
    );

    const [topProducts] = await db.query(
      `SELECT
         d.id_producto,
         d.codigo_producto,
         d.nombre_producto,
         SUM(d.cantidad) AS total_unidades,
         SUM(d.subtotal) AS total_comprado,
         COUNT(DISTINCT d.id_venta_mayorista) AS veces_comprado
       FROM venta_mayorista_detalle d
       INNER JOIN ventas_mayoristas vm ON vm.id_venta_mayorista = d.id_venta_mayorista
       WHERE vm.id_cliente_mayorista = ?
         AND vm.tipo_documento = 'FACTURA'
         AND vm.estado = 'CONFIRMADA'
       GROUP BY d.id_producto, d.codigo_producto, d.nombre_producto
       ORDER BY total_comprado DESC
       LIMIT 15`,
      [id]
    );

    const now = new Date();
    let total_historico = 0;
    let total_mes = 0;
    let total_facturas = 0;
    let total_proformas = 0;

    for (const d of docs) {
      const amount = Number(d.total || 0);
      if (d.tipo_documento === 'FACTURA' && d.estado === 'CONFIRMADA') {
        total_historico += amount;
        total_facturas += 1;
        const dt = new Date(d.fecha);
        if (dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth()) {
          total_mes += amount;
        }
      } else if (d.tipo_documento === 'PROFORMA') {
        total_proformas += 1;
      }
    }

    const ticket_promedio = total_facturas > 0 ? total_historico / total_facturas : 0;

    res.json({
      cliente: clientRows[0],
      resumen: {
        total_historico: Number(total_historico.toFixed(2)),
        total_mes: Number(total_mes.toFixed(2)),
        total_facturas,
        total_proformas,
        ticket_promedio: Number(ticket_promedio.toFixed(2))
      },
      documentos: docs.map(d => ({
        ...d,
        subtotal: Number(d.subtotal || 0),
        descuento: Number(d.descuento || 0),
        total: Number(d.total || 0),
        total_items: Number(d.total_items || 0)
      })),
      productos_frecuentes: topProducts.map(tp => ({
        ...tp,
        total_unidades: Number(tp.total_unidades || 0),
        total_comprado: Number(tp.total_comprado || 0),
        veces_comprado: Number(tp.veces_comprado || 0)
      }))
    });
  } catch (error) {
    console.error('[Wholesale] Error en getWholesaleClientHistory:', error);
    res.status(500).json({ message: 'Error al obtener historial del cliente mayorista.' });
  }
};

// =========================================================================
// 5. FACTURACIÓN MAYORISTA, PROFORMAS, CONVERSIÓN Y ANULACIÓN (ATÓMICO)
//    REGLA DE ORO: NUNCA consulta ni modifica `productos.venta`.
// =========================================================================

const VALID_PAY_METHODS = new Set(['EFECTIVO', 'TRANSFERENCIA', 'TARJETA', 'CREDITO']);

const getTierColumnPrice = (productRow, tier) => {
  if (tier === 'A') return Number(productRow.precio_mayorista_a || 0);
  if (tier === 'B') return Number(productRow.precio_mayorista_b || 0);
  return Number(productRow.precio_mayorista_c || 0);
};

const generateDocCode = async (connection, tipoDocumento) => {
  const prefix = tipoDocumento === 'PROFORMA' ? 'PM' : 'FM';
  const [rows] = await connection.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING(codigo_doc, 4) AS UNSIGNED)), 0) AS max_num
     FROM ventas_mayoristas
     WHERE tipo_documento = ? AND codigo_doc LIKE ?
     FOR UPDATE`,
    [tipoDocumento, `${prefix}-%`]
  );
  const nextNum = Number(rows[0]?.max_num || 0) + 1;
  return `${prefix}-${String(nextNum).padStart(6, '0')}`;
};

const fetchFullWholesaleSale = async (executor, id) => {
  const [hdrRows] = await executor.query(
    `SELECT
       vm.*,
       cm.nombre_negocio,
       cm.contacto AS cliente_contacto,
       cm.telefono AS cliente_telefono,
       cm.direccion AS cliente_direccion,
       cm.ruc_cedula AS cliente_ruc,
       r.nombre AS nombre_ruta,
       r.zona AS zona_ruta,
       u.nombre_usuario AS nombre_usuario
     FROM ventas_mayoristas vm
     INNER JOIN clientes_mayoristas cm ON cm.id_cliente_mayorista = vm.id_cliente_mayorista
     LEFT JOIN rutas_mayoristas r ON r.id_ruta = vm.id_ruta
     LEFT JOIN usuarios u ON u.id_usuario = vm.id_usuario
     WHERE vm.id_venta_mayorista = ?`,
    [id]
  );
  if (!hdrRows.length) return null;

  const [items] = await executor.query(
    `SELECT
       id_detalle, id_venta_mayorista, id_producto, codigo_producto,
       nombre_producto, cantidad, precio_unitario, costo_unitario, subtotal
     FROM venta_mayorista_detalle
     WHERE id_venta_mayorista = ?
     ORDER BY id_detalle ASC`,
    [id]
  );

  const hdr = hdrRows[0];
  return {
    ...hdr,
    subtotal: Number(hdr.subtotal || 0),
    descuento: Number(hdr.descuento || 0),
    total: Number(hdr.total || 0),
    costo_total: Number(hdr.costo_total || 0),
    ganancia_total: Number(hdr.ganancia_total || 0),
    items: items.map(it => ({
      ...it,
      cantidad: Number(it.cantidad || 0),
      precio_unitario: Number(it.precio_unitario || 0),
      costo_unitario: Number(it.costo_unitario || 0),
      subtotal: Number(it.subtotal || 0)
    }))
  };
};

const getWholesaleSales = async (req, res) => {
  try {
    const { from, to, id_cliente_mayorista, id_ruta, tipo_documento, estado } = req.query;
    const where = ['1 = 1'];
    const params = [];

    if (from) {
      where.push('DATE(vm.fecha) >= ?');
      params.push(from);
    }
    if (to) {
      where.push('DATE(vm.fecha) <= ?');
      params.push(to);
    }
    if (id_cliente_mayorista) {
      where.push('vm.id_cliente_mayorista = ?');
      params.push(Number(id_cliente_mayorista));
    }
    if (id_ruta) {
      where.push('vm.id_ruta = ?');
      params.push(Number(id_ruta));
    }
    if (tipo_documento && (tipo_documento === 'FACTURA' || tipo_documento === 'PROFORMA')) {
      where.push('vm.tipo_documento = ?');
      params.push(tipo_documento);
    }
    if (estado && ['PENDIENTE', 'CONFIRMADA', 'CONVERTIDA', 'ANULADA'].includes(estado)) {
      where.push('vm.estado = ?');
      params.push(estado);
    }

    const [rows] = await db.query(
      `SELECT
         vm.*,
         cm.nombre_negocio,
         cm.telefono AS cliente_telefono,
         r.nombre AS nombre_ruta,
         (SELECT COUNT(*) FROM venta_mayorista_detalle d WHERE d.id_venta_mayorista = vm.id_venta_mayorista) AS total_items,
         (SELECT COALESCE(SUM(d.cantidad), 0) FROM venta_mayorista_detalle d WHERE d.id_venta_mayorista = vm.id_venta_mayorista) AS total_unidades
       FROM ventas_mayoristas vm
       INNER JOIN clientes_mayoristas cm ON cm.id_cliente_mayorista = vm.id_cliente_mayorista
       LEFT JOIN rutas_mayoristas r ON r.id_ruta = vm.id_ruta
       WHERE ${where.join(' AND ')}
       ORDER BY vm.fecha DESC, vm.id_venta_mayorista DESC
       LIMIT 300`,
      params
    );

    res.json(rows.map(r => ({
      ...r,
      subtotal: Number(r.subtotal || 0),
      descuento: Number(r.descuento || 0),
      total: Number(r.total || 0),
      costo_total: Number(r.costo_total || 0),
      ganancia_total: Number(r.ganancia_total || 0),
      total_items: Number(r.total_items || 0),
      total_unidades: Number(r.total_unidades || 0)
    })));
  } catch (error) {
    console.error('[Wholesale] Error en getWholesaleSales:', error);
    res.status(500).json({ message: 'Error al obtener ventas y proformas mayoristas.' });
  }
};

const getWholesaleSaleById = async (req, res) => {
  const { id } = req.params;
  try {
    const sale = await fetchFullWholesaleSale(db, id);
    if (!sale) {
      return res.status(404).json({ message: 'Documento mayorista no encontrado.' });
    }
    res.json(sale);
  } catch (error) {
    console.error('[Wholesale] Error en getWholesaleSaleById:', error);
    res.status(500).json({ message: 'Error al obtener el detalle del documento.' });
  }
};

const createWholesaleSale = async (req, res) => {
  const {
    id_cliente_mayorista,
    tipo_documento = 'FACTURA',
    metodo_pago = 'EFECTIVO',
    descuento = 0,
    notas = null,
    items = []
  } = req.body;

  const docType = String(tipo_documento).toUpperCase() === 'PROFORMA' ? 'PROFORMA' : 'FACTURA';
  const payMethod = VALID_PAY_METHODS.has(String(metodo_pago).toUpperCase())
    ? String(metodo_pago).toUpperCase()
    : 'EFECTIVO';
  const discountNum = Math.max(0, Number(descuento || 0));
  const id_usuario = req.user?.id_usuario || req.user?.id || null;

  if (!id_cliente_mayorista) {
    return res.status(400).json({ message: 'Debes seleccionar un cliente mayorista.' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Agrega al menos un producto al carrito mayorista.' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [clientRows] = await connection.query(
      'SELECT id_cliente_mayorista, nombre_negocio, id_ruta, nivel_precio FROM clientes_mayoristas WHERE id_cliente_mayorista = ? AND activo = 1',
      [Number(id_cliente_mayorista)]
    );
    if (!clientRows.length) {
      throw Object.assign(new Error('Cliente mayorista no encontrado o inactivo.'), { status: 404 });
    }
    const client = clientRows[0];
    const tier = VALID_TIERS.has(client.nivel_precio) ? client.nivel_precio : 'C';

    // Consolidar cantidades por id_producto para evitar duplicados en el mismo documento
    const qtyByProduct = new Map();
    for (const rawItem of items) {
      const pid = Number(rawItem.id_producto);
      const qty = parseInt(rawItem.cantidad, 10);
      if (!Number.isInteger(pid) || pid <= 0 || !Number.isInteger(qty) || qty <= 0) {
        throw Object.assign(new Error('Todos los artículos deben tener un producto y cantidad válida (> 0).'), { status: 400 });
      }
      qtyByProduct.set(pid, (qtyByProduct.get(pid) || 0) + qty);
    }

    const codigoDoc = await generateDocCode(connection, docType);
    const preparedLines = [];
    let subtotal = 0;
    let costoTotal = 0;

    for (const [pid, qty] of qtyByProduct.entries()) {
      // REGLA DE ORO: Solo consulta columnas compartidas + precios A/B/C (NUNCA `venta`)
      const lockClause = docType === 'FACTURA' ? ' FOR UPDATE' : '';
      const [prodRows] = await connection.query(
        `SELECT id_producto, codigo, nombre, costo, existencia, catalogo_mayorista,
                precio_mayorista_a, precio_mayorista_b, precio_mayorista_c
         FROM productos
         WHERE id_producto = ?${lockClause}`,
        [pid]
      );

      if (!prodRows.length) {
        throw Object.assign(new Error(`Producto ID ${pid} no encontrado.`), { status: 404 });
      }
      const p = prodRows[0];
      if (Number(p.catalogo_mayorista) !== 1) {
        throw Object.assign(
          new Error(`"${p.nombre}" no está habilitado en el catálogo mayorista.`),
          { status: 400 }
        );
      }

      const unitPrice = getTierColumnPrice(p, tier);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        throw Object.assign(
          new Error(`"${p.nombre}" no tiene un Precio Nivel ${tier} válido.`),
          { status: 400 }
        );
      }

      if (docType === 'FACTURA') {
        const stockActual = Number(p.existencia || 0);
        if (stockActual < qty) {
          throw Object.assign(
            new Error(`Stock insuficiente para "${p.nombre}" (${p.codigo || 'S/C'}): disponible ${stockActual}, solicitado ${qty}.`),
            { status: 400 }
          );
        }
      }

      const unitCost = Number(p.costo || 0);
      const lineSub = Number((unitPrice * qty).toFixed(2));
      subtotal += lineSub;
      costoTotal += Number((unitCost * qty).toFixed(2));

      preparedLines.push({
        id_producto: p.id_producto,
        codigo_producto: p.codigo || '',
        nombre_producto: p.nombre,
        cantidad: qty,
        precio_unitario: Number(unitPrice.toFixed(2)),
        costo_unitario: Number(unitCost.toFixed(2)),
        subtotal: lineSub
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    const safeDiscount = Math.min(subtotal, Number(discountNum.toFixed(2)));
    const total = Number((subtotal - safeDiscount).toFixed(2));
    costoTotal = Number(costoTotal.toFixed(2));
    const gananciaTotal = Number((total - costoTotal).toFixed(2));
    const initialState = docType === 'PROFORMA' ? 'PENDIENTE' : 'CONFIRMADA';

    const [insRes] = await connection.query(
      `INSERT INTO ventas_mayoristas
       (codigo_doc, tipo_documento, estado, id_cliente_mayorista, id_ruta, nivel_precio,
        metodo_pago, subtotal, descuento, total, costo_total, ganancia_total, notas, id_usuario)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        codigoDoc, docType, initialState, client.id_cliente_mayorista, client.id_ruta || null,
        tier, payMethod, subtotal, safeDiscount, total, costoTotal, gananciaTotal,
        notas ? String(notas).trim() : null, id_usuario
      ]
    );
    const idVentaMayorista = insRes.insertId;

    for (const line of preparedLines) {
      await connection.query(
        `INSERT INTO venta_mayorista_detalle
         (id_venta_mayorista, id_producto, codigo_producto, nombre_producto, cantidad, precio_unitario, costo_unitario, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          idVentaMayorista, line.id_producto, line.codigo_producto, line.nombre_producto,
          line.cantidad, line.precio_unitario, line.costo_unitario, line.subtotal
        ]
      );

      // Si es FACTURA: descuenta stock compartido y registra movimiento en historial de inventario
      if (docType === 'FACTURA') {
        await connection.query(
          'UPDATE productos SET existencia = existencia - ? WHERE id_producto = ?',
          [line.cantidad, line.id_producto]
        );
        await connection.query(
          'INSERT INTO movimientos_inventario (id_producto, tipo_movimiento, detalles, id_usuario) VALUES (?, ?, ?, ?)',
          [
            line.id_producto,
            'VENTA_MAYORISTA',
            `Factura Mayorista ${codigoDoc} (-${line.cantidad} uds) - ${client.nombre_negocio}`.slice(0, 255),
            id_usuario
          ]
        );
      }
    }

    const fullDoc = await fetchFullWholesaleSale(connection, idVentaMayorista);
    await connection.commit();

    const io = req.app.get('io');
    if (io) {
      io.emit('wholesale_update', { action: 'sale_created', id: idVentaMayorista, tipo_documento: docType });
      if (docType === 'FACTURA') {
        io.emit('inventory_update', { action: 'wholesale_sale', id: idVentaMayorista });
        io.emit('products:update', { action: 'wholesale_sale', id: idVentaMayorista });
      }
    }

    res.status(201).json({
      success: true,
      message: docType === 'PROFORMA'
        ? `Proforma ${codigoDoc} guardada correctamente (no descuenta stock).`
        : `Factura Mayorista ${codigoDoc} confirmada y stock descontado.`,
      sale: fullDoc
    });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('[Wholesale] Error en createWholesaleSale:', error);
    res.status(error.status || 500).json({ message: error.message || 'Error al registrar operación mayorista.' });
  } finally {
    if (connection) connection.release();
  }
};

const convertWholesaleProforma = async (req, res) => {
  const { id } = req.params;
  const metodo_pago = VALID_PAY_METHODS.has(String(req.body?.metodo_pago || '').toUpperCase())
    ? String(req.body.metodo_pago).toUpperCase()
    : null;
  const id_usuario = req.user?.id_usuario || req.user?.id || null;

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [profRows] = await connection.query(
      `SELECT vm.*, cm.nombre_negocio
       FROM ventas_mayoristas vm
       INNER JOIN clientes_mayoristas cm ON cm.id_cliente_mayorista = vm.id_cliente_mayorista
       WHERE vm.id_venta_mayorista = ?
       FOR UPDATE`,
      [Number(id)]
    );
    if (!profRows.length) {
      throw Object.assign(new Error('Proforma no encontrada.'), { status: 404 });
    }
    const proforma = profRows[0];

    if (proforma.tipo_documento !== 'PROFORMA') {
      throw Object.assign(new Error('Este documento ya es una factura.'), { status: 400 });
    }
    if (proforma.estado !== 'PENDIENTE') {
      throw Object.assign(new Error(`Esta proforma no se puede convertir porque su estado es ${proforma.estado}.`), { status: 400 });
    }

    const [detalles] = await connection.query(
      'SELECT * FROM venta_mayorista_detalle WHERE id_venta_mayorista = ? ORDER BY id_detalle ASC',
      [proforma.id_venta_mayorista]
    );
    if (!detalles.length) {
      throw Object.assign(new Error('La proforma no tiene productos.'), { status: 400 });
    }

    // Validar stock real en transacción atómica con FOR UPDATE
    let costoTotal = 0;
    const lockedLines = [];
    for (const d of detalles) {
      const [prodRows] = await connection.query(
        'SELECT id_producto, codigo, nombre, costo, existencia FROM productos WHERE id_producto = ? FOR UPDATE',
        [d.id_producto]
      );
      if (!prodRows.length) {
        throw Object.assign(new Error(`Producto "${d.nombre_producto}" ya no existe en inventario.`), { status: 404 });
      }
      const p = prodRows[0];
      const stockActual = Number(p.existencia || 0);
      const qty = Number(d.cantidad || 0);
      if (stockActual < qty) {
        throw Object.assign(
          new Error(`Stock insuficiente para convertir: "${p.nombre}" (${p.codigo || 'S/C'}) tiene ${stockActual} uds disponibles y la proforma pide ${qty}.`),
          { status: 400 }
        );
      }
      const unitCost = Number(p.costo || d.costo_unitario || 0);
      costoTotal += Number((unitCost * qty).toFixed(2));
      lockedLines.push({ ...d, costo_unitario: unitCost });
    }

    const codigoFactura = await generateDocCode(connection, 'FACTURA');
    const finalTotal = Number(proforma.total || 0);
    costoTotal = Number(costoTotal.toFixed(2));
    const gananciaTotal = Number((finalTotal - costoTotal).toFixed(2));

    const [insFact] = await connection.query(
      `INSERT INTO ventas_mayoristas
       (codigo_doc, tipo_documento, estado, id_cliente_mayorista, id_ruta, nivel_precio,
        metodo_pago, subtotal, descuento, total, costo_total, ganancia_total, notas, id_proforma_origen, id_usuario)
       VALUES (?, 'FACTURA', 'CONFIRMADA', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        codigoFactura,
        proforma.id_cliente_mayorista,
        proforma.id_ruta || null,
        proforma.nivel_precio,
        metodo_pago || proforma.metodo_pago || 'EFECTIVO',
        proforma.subtotal,
        proforma.descuento,
        finalTotal,
        costoTotal,
        gananciaTotal,
        proforma.notas,
        proforma.id_venta_mayorista,
        id_usuario
      ]
    );
    const idFactura = insFact.insertId;

    for (const line of lockedLines) {
      await connection.query(
        `INSERT INTO venta_mayorista_detalle
         (id_venta_mayorista, id_producto, codigo_producto, nombre_producto, cantidad, precio_unitario, costo_unitario, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          idFactura, line.id_producto, line.codigo_producto, line.nombre_producto,
          line.cantidad, line.precio_unitario, line.costo_unitario, line.subtotal
        ]
      );

      await connection.query(
        'UPDATE productos SET existencia = existencia - ? WHERE id_producto = ?',
        [line.cantidad, line.id_producto]
      );

      await connection.query(
        'INSERT INTO movimientos_inventario (id_producto, tipo_movimiento, detalles, id_usuario) VALUES (?, ?, ?, ?)',
        [
          line.id_producto,
          'VENTA_MAYORISTA',
          `Factura ${codigoFactura} (desde ${proforma.codigo_doc}, -${line.cantidad} uds) - ${proforma.nombre_negocio}`.slice(0, 255),
          id_usuario
        ]
      );
    }

    await connection.query(
      "UPDATE ventas_mayoristas SET estado = 'CONVERTIDA' WHERE id_venta_mayorista = ?",
      [proforma.id_venta_mayorista]
    );

    const fullInvoice = await fetchFullWholesaleSale(connection, idFactura);
    await connection.commit();

    const io = req.app.get('io');
    if (io) {
      io.emit('wholesale_update', { action: 'proforma_converted', id: idFactura, proformaId: proforma.id_venta_mayorista });
      io.emit('inventory_update', { action: 'wholesale_sale', id: idFactura });
      io.emit('products:update', { action: 'wholesale_sale', id: idFactura });
    }

    res.status(201).json({
      success: true,
      message: `Proforma ${proforma.codigo_doc} convertida a Factura ${codigoFactura} y stock descontado.`,
      sale: fullInvoice
    });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('[Wholesale] Error en convertWholesaleProforma:', error);
    res.status(error.status || 500).json({ message: error.message || 'Error al convertir la proforma.' });
  } finally {
    if (connection) connection.release();
  }
};

const cancelWholesaleSale = async (req, res) => {
  const { id } = req.params;
  const motivo = String(req.body?.motivo || '').trim();
  const id_usuario = req.user?.id_usuario || req.user?.id || null;

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [docRows] = await connection.query(
      `SELECT vm.*, cm.nombre_negocio
       FROM ventas_mayoristas vm
       INNER JOIN clientes_mayoristas cm ON cm.id_cliente_mayorista = vm.id_cliente_mayorista
       WHERE vm.id_venta_mayorista = ?
       FOR UPDATE`,
      [Number(id)]
    );
    if (!docRows.length) {
      throw Object.assign(new Error('Documento mayorista no encontrado.'), { status: 404 });
    }
    const doc = docRows[0];

    if (doc.estado === 'ANULADA') {
      throw Object.assign(new Error('Este documento ya se encuentra anulado.'), { status: 400 });
    }
    if (doc.tipo_documento === 'PROFORMA' && doc.estado === 'CONVERTIDA') {
      throw Object.assign(new Error('Esta proforma ya fue convertida en factura; anula la factura correspondiente.'), { status: 400 });
    }

    let restoredStock = false;
    if (doc.tipo_documento === 'FACTURA' && doc.estado === 'CONFIRMADA') {
      const [detalles] = await connection.query(
        'SELECT id_producto, cantidad, nombre_producto FROM venta_mayorista_detalle WHERE id_venta_mayorista = ?',
        [doc.id_venta_mayorista]
      );

      for (const d of detalles) {
        const qty = Number(d.cantidad || 0);
        if (qty <= 0) continue;

        await connection.query(
          'UPDATE productos SET existencia = existencia + ? WHERE id_producto = ?',
          [qty, d.id_producto]
        );
        await connection.query(
          'INSERT INTO movimientos_inventario (id_producto, tipo_movimiento, detalles, id_usuario) VALUES (?, ?, ?, ?)',
          [
            d.id_producto,
            'ANULACION_MAYORISTA',
            `Anulación Factura ${doc.codigo_doc} (+${qty} uds)${motivo ? ` - ${motivo}` : ''}`.slice(0, 255),
            id_usuario
          ]
        );
      }
      restoredStock = true;
    }

    const updatedNotes = motivo
      ? `${doc.notas ? `${doc.notas} | ` : ''}ANULADA: ${motivo}`
      : doc.notas;

    await connection.query(
      "UPDATE ventas_mayoristas SET estado = 'ANULADA', notas = ? WHERE id_venta_mayorista = ?",
      [updatedNotes, doc.id_venta_mayorista]
    );

    await connection.commit();

    const io = req.app.get('io');
    if (io) {
      io.emit('wholesale_update', { action: 'sale_cancelled', id: doc.id_venta_mayorista });
      if (restoredStock) {
        io.emit('inventory_update', { action: 'wholesale_cancel', id: doc.id_venta_mayorista });
        io.emit('products:update', { action: 'wholesale_cancel', id: doc.id_venta_mayorista });
      }
    }

    res.json({
      success: true,
      restoredStock,
      message: restoredStock
        ? `Factura ${doc.codigo_doc} anulada y stock devuelto al inventario.`
        : `Proforma ${doc.codigo_doc} anulada correctamente.`
    });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('[Wholesale] Error en cancelWholesaleSale:', error);
    res.status(error.status || 500).json({ message: error.message || 'Error al anular el documento.' });
  } finally {
    if (connection) connection.release();
  }
};

// =========================================================================
// 6. PROMOTIONS (existente — intacto)
// =========================================================================

const getPromotions = async (_req, res) => {
  try {
    const [promos] = await db.query(`
      SELECT pm.*, p.nombre AS nombre_producto, c.nombre AS nombre_categoria
      FROM promociones_mayorista pm
      LEFT JOIN productos p ON pm.id_producto = p.id_producto
      LEFT JOIN categorias c ON pm.id_categoria = c.id_categoria
      ORDER BY pm.fecha_inicio DESC
    `);
    res.json(promos);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error obteniendo promociones.' });
  }
};

const createPromotion = async (req, res) => {
  const {
    nombre, tipo, valor, cantidad_minima,
    id_producto, id_categoria, tipo_cliente, fecha_inicio, fecha_fin
  } = req.body;

  try {
    const [result] = await db.query(`
      INSERT INTO promociones_mayorista
      (nombre, tipo, valor, cantidad_minima, id_producto, id_categoria, tipo_cliente, fecha_inicio, fecha_fin, activa)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `, [nombre, tipo, valor, cantidad_minima || 1, id_producto || null, id_categoria || null, tipo_cliente || null, fecha_inicio, fecha_fin]);

    res.status(201).json({ id: result.insertId, message: 'Promoción creada exitosamente.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error creando promoción.' });
  }
};

const updatePromotion = async (req, res) => {
  const { id } = req.params;
  const {
    nombre, tipo, valor, cantidad_minima,
    id_producto, id_categoria, tipo_cliente, fecha_inicio, fecha_fin
  } = req.body;

  try {
    await db.query(`
      UPDATE promociones_mayorista
      SET nombre=?, tipo=?, valor=?, cantidad_minima=?, id_producto=?, id_categoria=?, tipo_cliente=?, fecha_inicio=?, fecha_fin=?
      WHERE id_promocion=?
    `, [nombre, tipo, valor, cantidad_minima, id_producto, id_categoria, tipo_cliente, fecha_inicio, fecha_fin, id]);

    res.json({ message: 'Promoción actualizada.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error actualizando promoción.' });
  }
};

const togglePromotionStatus = async (req, res) => {
  const { id } = req.params;
  const { activa } = req.body;

  try {
    await db.query('UPDATE promociones_mayorista SET activa = ? WHERE id_promocion = ?', [activa ? 1 : 0, id]);
    res.json({ message: `Promoción ${activa ? 'activada' : 'desactivada'}.` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error cambiando estado de promoción.' });
  }
};

const deletePromotion = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM promociones_mayorista WHERE id_promocion = ?', [id]);
    res.json({ message: 'Promoción eliminada.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error eliminando promoción.' });
  }
};

// =========================================================================
// 6. DASHBOARD EJECUTIVO Y REPORTES DE RENTABILIDAD MAYORISTA
//    (100% aislado: NUNCA consulta ni modifica productos.venta)
// =========================================================================

const getWholesaleDashboard = async (req, res) => {
  try {
    const [[monthKpi]] = await db.query(`
      SELECT
        COALESCE(SUM(CASE WHEN tipo_documento = 'FACTURA' AND estado = 'CONFIRMADA' THEN total ELSE 0 END), 0) AS ventas_mes,
        COALESCE(SUM(CASE WHEN tipo_documento = 'FACTURA' AND estado = 'CONFIRMADA' THEN costo_total ELSE 0 END), 0) AS costo_mes,
        COALESCE(SUM(CASE WHEN tipo_documento = 'FACTURA' AND estado = 'CONFIRMADA' THEN ganancia_total ELSE 0 END), 0) AS ganancia_mes,
        COALESCE(SUM(CASE WHEN tipo_documento = 'FACTURA' AND estado = 'CONFIRMADA' THEN 1 ELSE 0 END), 0) AS facturas_mes,
        COALESCE(SUM(CASE WHEN tipo_documento = 'PROFORMA' AND estado = 'PENDIENTE' THEN 1 ELSE 0 END), 0) AS proformas_pendientes_mes
      FROM ventas_mayoristas
      WHERE YEAR(fecha) = YEAR(CURDATE()) AND MONTH(fecha) = MONTH(CURDATE())
    `);

    const [[pendingProformas]] = await db.query(`
      SELECT
        COUNT(*) AS total_proformas_pendientes,
        COALESCE(SUM(total), 0) AS monto_proformas_pendientes
      FROM ventas_mayoristas
      WHERE tipo_documento = 'PROFORMA' AND estado = 'PENDIENTE'
    `);

    const [[catalogStats]] = await db.query(`
      SELECT
        COUNT(*) AS total_productos,
        SUM(CASE WHEN catalogo_mayorista = 1 THEN 1 ELSE 0 END) AS productos_activos,
        SUM(CASE WHEN catalogo_mayorista = 1 AND existencia > 0 THEN 1 ELSE 0 END) AS productos_activos_con_stock
      FROM productos
    `);

    const [[clientStats]] = await db.query(`
      SELECT
        COUNT(*) AS total_clientes,
        SUM(CASE WHEN activo = 1 THEN 1 ELSE 0 END) AS clientes_activos,
        SUM(CASE WHEN activo = 1 AND nivel_precio = 'A' THEN 1 ELSE 0 END) AS clientes_a,
        SUM(CASE WHEN activo = 1 AND nivel_precio = 'B' THEN 1 ELSE 0 END) AS clientes_b,
        SUM(CASE WHEN activo = 1 AND nivel_precio = 'C' THEN 1 ELSE 0 END) AS clientes_c
      FROM clientes_mayoristas
    `);

    const [[routeStats]] = await db.query(`
      SELECT COUNT(*) AS total_rutas, SUM(CASE WHEN activa = 1 THEN 1 ELSE 0 END) AS rutas_activas
      FROM rutas_mayoristas
    `);

    const [topClients] = await db.query(`
      SELECT
        c.id_cliente_mayorista,
        c.nombre_negocio,
        c.contacto,
        c.nivel_precio,
        r.nombre AS ruta_nombre,
        COUNT(v.id_venta_mayorista) AS total_facturas,
        COALESCE(SUM(v.total), 0) AS total_comprado,
        COALESCE(SUM(v.ganancia_total), 0) AS ganancia_generada
      FROM clientes_mayoristas c
      LEFT JOIN rutas_mayoristas r ON r.id_ruta = c.id_ruta
      LEFT JOIN ventas_mayoristas v
        ON v.id_cliente_mayorista = c.id_cliente_mayorista
        AND v.tipo_documento = 'FACTURA'
        AND v.estado = 'CONFIRMADA'
      GROUP BY c.id_cliente_mayorista, c.nombre_negocio, c.contacto, c.nivel_precio, r.nombre
      ORDER BY total_comprado DESC, c.nombre_negocio ASC
      LIMIT 5
    `);

    const [topRoutes] = await db.query(`
      SELECT
        r.id_ruta,
        r.nombre,
        r.zona,
        r.dias_visita,
        r.encargado,
        r.activa,
        (SELECT COUNT(*) FROM clientes_mayoristas cm WHERE cm.id_ruta = r.id_ruta AND cm.activo = 1) AS total_clientes,
        COALESCE(SUM(CASE WHEN v.tipo_documento = 'FACTURA' AND v.estado = 'CONFIRMADA' THEN v.total ELSE 0 END), 0) AS total_vendido,
        COALESCE(SUM(CASE WHEN v.tipo_documento = 'FACTURA' AND v.estado = 'CONFIRMADA' THEN v.ganancia_total ELSE 0 END), 0) AS ganancia_ruta,
        COALESCE(SUM(CASE WHEN v.tipo_documento = 'FACTURA' AND v.estado = 'CONFIRMADA' THEN 1 ELSE 0 END), 0) AS facturas_ruta
      FROM rutas_mayoristas r
      LEFT JOIN ventas_mayoristas v ON v.id_ruta = r.id_ruta
      GROUP BY r.id_ruta, r.nombre, r.zona, r.dias_visita, r.encargado, r.activa
      ORDER BY total_vendido DESC, r.nombre ASC
    `);

    const [recentSales] = await db.query(`
      SELECT
        v.id_venta_mayorista,
        v.codigo_doc,
        v.tipo_documento,
        v.estado,
        v.nivel_precio,
        v.total,
        v.ganancia_total,
        v.fecha,
        c.nombre_negocio AS cliente_nombre,
        r.nombre AS ruta_nombre
      FROM ventas_mayoristas v
      INNER JOIN clientes_mayoristas c ON c.id_cliente_mayorista = v.id_cliente_mayorista
      LEFT JOIN rutas_mayoristas r ON r.id_ruta = v.id_ruta
      ORDER BY v.fecha DESC
      LIMIT 8
    `);

    const ventasMes = Number(monthKpi?.ventas_mes || 0);
    const gananciaMes = Number(monthKpi?.ganancia_mes || 0);
    const margenMes = ventasMes > 0 ? Number(((gananciaMes / ventasMes) * 100).toFixed(2)) : 0;

    res.json({
      kpis: {
        ventas_mes: ventasMes,
        costo_mes: Number(monthKpi?.costo_mes || 0),
        ganancia_mes: gananciaMes,
        margen_mes: margenMes,
        facturas_mes: Number(monthKpi?.facturas_mes || 0),
        proformas_pendientes: Number(pendingProformas?.total_proformas_pendientes || 0),
        monto_proformas_pendientes: Number(pendingProformas?.monto_proformas_pendientes || 0),
        productos_activos: Number(catalogStats?.productos_activos || 0),
        productos_activos_con_stock: Number(catalogStats?.productos_activos_con_stock || 0),
        total_productos: Number(catalogStats?.total_productos || 0),
        clientes_activos: Number(clientStats?.clientes_activos || 0),
        total_clientes: Number(clientStats?.total_clientes || 0),
        clientes_a: Number(clientStats?.clientes_a || 0),
        clientes_b: Number(clientStats?.clientes_b || 0),
        clientes_c: Number(clientStats?.clientes_c || 0),
        rutas_activas: Number(routeStats?.rutas_activas || 0),
        total_rutas: Number(routeStats?.total_rutas || 0)
      },
      topClients: topClients.map((c) => ({
        ...c,
        total_facturas: Number(c.total_facturas || 0),
        total_comprado: Number(c.total_comprado || 0),
        ganancia_generada: Number(c.ganancia_generada || 0)
      })),
      topRoutes: topRoutes.map((r) => ({
        ...r,
        total_clientes: Number(r.total_clientes || 0),
        total_vendido: Number(r.total_vendido || 0),
        ganancia_ruta: Number(r.ganancia_ruta || 0),
        facturas_ruta: Number(r.facturas_ruta || 0)
      })),
      recentSales: recentSales.map((s) => ({
        ...s,
        total: Number(s.total || 0),
        ganancia_total: Number(s.ganancia_total || 0)
      }))
    });
  } catch (error) {
    console.error('[Wholesale] Error en getWholesaleDashboard:', error);
    res.status(500).json({ message: 'Error obteniendo resumen del dashboard mayorista.' });
  }
};

const getWholesaleReports = async (req, res) => {
  try {
    const { from, to, id_ruta, id_cliente, nivel_precio } = req.query;
    const where = ["v.tipo_documento = 'FACTURA'", "v.estado = 'CONFIRMADA'"];
    const params = [];

    if (from) {
      where.push('DATE(v.fecha) >= ?');
      params.push(from);
    }
    if (to) {
      where.push('DATE(v.fecha) <= ?');
      params.push(to);
    }
    if (id_ruta) {
      where.push('v.id_ruta = ?');
      params.push(Number(id_ruta));
    }
    if (id_cliente) {
      where.push('v.id_cliente_mayorista = ?');
      params.push(Number(id_cliente));
    }
    if (nivel_precio && ['A', 'B', 'C'].includes(String(nivel_precio).toUpperCase())) {
      where.push('v.nivel_precio = ?');
      params.push(String(nivel_precio).toUpperCase());
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;

    const [[summary]] = await db.query(`
      SELECT
        COUNT(*) AS total_facturas,
        COALESCE(SUM(v.subtotal), 0) AS subtotal_total,
        COALESCE(SUM(v.descuento), 0) AS descuento_total,
        COALESCE(SUM(v.total), 0) AS ingresos_totales,
        COALESCE(SUM(v.costo_total), 0) AS costo_total,
        COALESCE(SUM(v.ganancia_total), 0) AS ganancia_total
      FROM ventas_mayoristas v
      ${whereSql}
    `, params);

    const [byTier] = await db.query(`
      SELECT
        v.nivel_precio,
        COUNT(*) AS facturas,
        COALESCE(SUM(v.total), 0) AS ingresos,
        COALESCE(SUM(v.costo_total), 0) AS costo,
        COALESCE(SUM(v.ganancia_total), 0) AS ganancia
      FROM ventas_mayoristas v
      ${whereSql}
      GROUP BY v.nivel_precio
      ORDER BY v.nivel_precio ASC
    `, params);

    const [byRoute] = await db.query(`
      SELECT
        COALESCE(r.id_ruta, 0) AS id_ruta,
        COALESCE(r.nombre, 'Sin ruta asignada') AS ruta_nombre,
        COALESCE(r.zona, '') AS zona,
        COALESCE(r.encargado, '') AS encargado,
        COUNT(*) AS facturas,
        COALESCE(SUM(v.total), 0) AS ingresos,
        COALESCE(SUM(v.costo_total), 0) AS costo,
        COALESCE(SUM(v.ganancia_total), 0) AS ganancia
      FROM ventas_mayoristas v
      LEFT JOIN rutas_mayoristas r ON r.id_ruta = v.id_ruta
      ${whereSql}
      GROUP BY COALESCE(r.id_ruta, 0), COALESCE(r.nombre, 'Sin ruta asignada'), COALESCE(r.zona, ''), COALESCE(r.encargado, '')
      ORDER BY ingresos DESC
    `, params);

    const [byClient] = await db.query(`
      SELECT
        c.id_cliente_mayorista,
        c.nombre_negocio,
        c.nivel_precio,
        COALESCE(r.nombre, 'Sin ruta') AS ruta_nombre,
        COUNT(*) AS facturas,
        COALESCE(SUM(v.total), 0) AS ingresos,
        COALESCE(SUM(v.costo_total), 0) AS costo,
        COALESCE(SUM(v.ganancia_total), 0) AS ganancia
      FROM ventas_mayoristas v
      INNER JOIN clientes_mayoristas c ON c.id_cliente_mayorista = v.id_cliente_mayorista
      LEFT JOIN rutas_mayoristas r ON r.id_ruta = v.id_ruta
      ${whereSql}
      GROUP BY c.id_cliente_mayorista, c.nombre_negocio, c.nivel_precio, COALESCE(r.nombre, 'Sin ruta')
      ORDER BY ingresos DESC
      LIMIT 30
    `, params);

    const [sales] = await db.query(`
      SELECT
        v.id_venta_mayorista,
        v.codigo_doc,
        v.fecha,
        v.nivel_precio,
        v.metodo_pago,
        v.subtotal,
        v.descuento,
        v.total,
        v.costo_total,
        v.ganancia_total,
        c.nombre_negocio AS cliente_nombre,
        COALESCE(r.nombre, 'Sin ruta') AS ruta_nombre
      FROM ventas_mayoristas v
      INNER JOIN clientes_mayoristas c ON c.id_cliente_mayorista = v.id_cliente_mayorista
      LEFT JOIN rutas_mayoristas r ON r.id_ruta = v.id_ruta
      ${whereSql}
      ORDER BY v.fecha DESC
      LIMIT 150
    `, params);

    const ingresos = Number(summary?.ingresos_totales || 0);
    const ganancia = Number(summary?.ganancia_total || 0);
    const totalFacturas = Number(summary?.total_facturas || 0);

    res.json({
      summary: {
        total_facturas: totalFacturas,
        subtotal_total: Number(summary?.subtotal_total || 0),
        descuento_total: Number(summary?.descuento_total || 0),
        ingresos_totales: ingresos,
        costo_total: Number(summary?.costo_total || 0),
        ganancia_total: ganancia,
        margen_pct: ingresos > 0 ? Number(((ganancia / ingresos) * 100).toFixed(2)) : 0,
        ticket_promedio: totalFacturas > 0 ? Number((ingresos / totalFacturas).toFixed(2)) : 0
      },
      byTier: byTier.map((t) => ({
        ...t,
        facturas: Number(t.facturas || 0),
        ingresos: Number(t.ingresos || 0),
        costo: Number(t.costo || 0),
        ganancia: Number(t.ganancia || 0),
        margen_pct: Number(t.ingresos || 0) > 0 ? Number(((Number(t.ganancia || 0) / Number(t.ingresos || 0)) * 100).toFixed(2)) : 0
      })),
      byRoute: byRoute.map((r) => ({
        ...r,
        facturas: Number(r.facturas || 0),
        ingresos: Number(r.ingresos || 0),
        costo: Number(r.costo || 0),
        ganancia: Number(r.ganancia || 0),
        margen_pct: Number(r.ingresos || 0) > 0 ? Number(((Number(r.ganancia || 0) / Number(r.ingresos || 0)) * 100).toFixed(2)) : 0
      })),
      byClient: byClient.map((c) => ({
        ...c,
        facturas: Number(c.facturas || 0),
        ingresos: Number(c.ingresos || 0),
        costo: Number(c.costo || 0),
        ganancia: Number(c.ganancia || 0),
        margen_pct: Number(c.ingresos || 0) > 0 ? Number(((Number(c.ganancia || 0) / Number(c.ingresos || 0)) * 100).toFixed(2)) : 0
      })),
      sales: sales.map((s) => ({
        ...s,
        subtotal: Number(s.subtotal || 0),
        descuento: Number(s.descuento || 0),
        total: Number(s.total || 0),
        costo_total: Number(s.costo_total || 0),
        ganancia_total: Number(s.ganancia_total || 0)
      }))
    });
  } catch (error) {
    console.error('[Wholesale] Error en getWholesaleReports:', error);
    res.status(500).json({ message: 'Error generando reporte de rentabilidad mayorista.' });
  }
};

module.exports = {
  validatePin,
  getWholesaleDashboard,
  getWholesaleReports,
  getWholesaleProducts,
  getWholesaleCategories,
  updateWholesaleProductPricing,
  toggleWholesaleProduct,
  bulkToggleWholesaleProducts,
  getWholesaleRoutes,
  createWholesaleRoute,
  updateWholesaleRoute,
  deleteWholesaleRoute,
  getWholesaleClients,
  createWholesaleClient,
  updateWholesaleClient,
  updateWholesaleClientTier,
  deleteWholesaleClient,
  getWholesaleClientHistory,
  getWholesaleSales,
  getWholesaleSaleById,
  createWholesaleSale,
  convertWholesaleProforma,
  cancelWholesaleSale,
  getPromotions,
  createPromotion,
  updatePromotion,
  togglePromotionStatus,
  deletePromotion
};
