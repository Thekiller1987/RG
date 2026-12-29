/**
 * @file locationController.js
 * @description CRUD de Secciones y Estantes de Bodega (/api/locations).
 */

const db = require('../config/db');

const getAllLocations = async (_req, res) => {
  try {
    const [sections] = await db.query(`
      SELECT
        s.id_seccion,
        s.nombre,
        s.descripcion,
        s.activo,
        s.created_at,
        COUNT(DISTINCT p.id_producto) AS total_productos
      FROM bodega_secciones s
      LEFT JOIN productos p ON p.id_seccion = s.id_seccion
      GROUP BY s.id_seccion, s.nombre, s.descripcion, s.activo, s.created_at
      ORDER BY s.nombre ASC
    `);

    const [shelves] = await db.query(`
      SELECT
        e.id_estante,
        e.id_seccion,
        e.nombre,
        e.descripcion,
        e.activo,
        e.created_at,
        COUNT(DISTINCT p.id_producto) AS total_productos
      FROM bodega_estantes e
      LEFT JOIN productos p ON p.id_estante = e.id_estante
      GROUP BY e.id_estante, e.id_seccion, e.nombre, e.descripcion, e.activo, e.created_at
      ORDER BY e.nombre ASC
    `);

    const shelvesBySection = new Map();
    shelves.forEach((sh) => {
      const sid = sh.id_seccion;
      if (!shelvesBySection.has(sid)) shelvesBySection.set(sid, []);
      shelvesBySection.get(sid).push({
        ...sh,
        total_productos: Number(sh.total_productos || 0),
      });
    });

    const result = sections.map((sec) => ({
      ...sec,
      total_productos: Number(sec.total_productos || 0),
      estantes: shelvesBySection.get(sec.id_seccion) || [],
    }));

    res.json(result);
  } catch (error) {
    console.error('[Locations] Error en getAllLocations:', error);
    res.status(500).json({ msg: 'Error al obtener las ubicaciones de bodega.' });
  }
};

const createSection = async (req, res) => {
  const nombre = String(req.body?.nombre || '').trim();
  const descripcion = req.body?.descripcion ? String(req.body.descripcion).trim() : null;

  if (!nombre) {
    return res.status(400).json({ msg: 'El nombre de la sección es obligatorio.' });
  }

  try {
    const [result] = await db.query(
      'INSERT INTO bodega_secciones (nombre, descripcion, activo) VALUES (?, ?, 1)',
      [nombre, descripcion]
    );
    const created = {
      id_seccion: result.insertId,
      nombre,
      descripcion,
      activo: 1,
      total_productos: 0,
      estantes: [],
    };
    const io = req.app.get('io');
    if (io) io.emit('locations:update', { action: 'create_section', id_seccion: result.insertId });

    res.status(201).json(created);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ msg: `Ya existe una sección llamada "${nombre}".` });
    }
    console.error('[Locations] Error en createSection:', error);
    res.status(500).json({ msg: 'Error al crear la sección.' });
  }
};

const updateSection = async (req, res) => {
  const { id } = req.params;
  const nombre = String(req.body?.nombre || '').trim();
  const descripcion = req.body?.descripcion !== undefined
    ? (req.body.descripcion ? String(req.body.descripcion).trim() : null)
    : undefined;
  const activo = req.body?.activo !== undefined ? (req.body.activo ? 1 : 0) : undefined;

  if (!nombre) {
    return res.status(400).json({ msg: 'El nombre de la sección es obligatorio.' });
  }

  try {
    const updates = { nombre };
    if (descripcion !== undefined) updates.descripcion = descripcion;
    if (activo !== undefined) updates.activo = activo;

    const [result] = await db.query('UPDATE bodega_secciones SET ? WHERE id_seccion = ?', [updates, id]);
    if (!result.affectedRows) {
      return res.status(404).json({ msg: 'Sección no encontrada.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('locations:update', { action: 'update_section', id_seccion: Number(id) });
      io.emit('products:update', { action: 'location_rename' });
    }

    res.json({ id_seccion: Number(id), ...updates, msg: 'Sección actualizada correctamente.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ msg: `Ya existe otra sección llamada "${nombre}".` });
    }
    console.error('[Locations] Error en updateSection:', error);
    res.status(500).json({ msg: 'Error al actualizar la sección.' });
  }
};

const deleteSection = async (req, res) => {
  const { id } = req.params;
  try {
    const [[prodCount]] = await db.query(
      'SELECT COUNT(*) AS cnt FROM productos WHERE id_seccion = ?',
      [id]
    );
    const force = req.query.force === '1' || req.query.force === 'true';

    if (Number(prodCount?.cnt || 0) > 0 && !force) {
      return res.status(409).json({
        code: 'SECTION_IN_USE',
        count: Number(prodCount.cnt),
        msg: `Esta sección tiene ${prodCount.cnt} producto(s) asignado(s). Reasígnalos o confirma para eliminarla (los productos quedarán sin ubicación).`,
      });
    }

    const [result] = await db.query('DELETE FROM bodega_secciones WHERE id_seccion = ?', [id]);
    if (!result.affectedRows) {
      return res.status(404).json({ msg: 'Sección no encontrada.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('locations:update', { action: 'delete_section', id_seccion: Number(id) });
      io.emit('products:update', { action: 'location_deleted' });
    }

    res.json({ msg: 'Sección eliminada correctamente.' });
  } catch (error) {
    console.error('[Locations] Error en deleteSection:', error);
    res.status(500).json({ msg: 'Error al eliminar la sección.' });
  }
};

const createShelf = async (req, res) => {
  const id_seccion = Number(req.body?.id_seccion);
  const nombre = String(req.body?.nombre || '').trim();
  const descripcion = req.body?.descripcion ? String(req.body.descripcion).trim() : null;

  if (!id_seccion || !Number.isFinite(id_seccion)) {
    return res.status(400).json({ msg: 'Debes seleccionar una sección válida para el estante.' });
  }
  if (!nombre) {
    return res.status(400).json({ msg: 'El nombre del estante / ubicación es obligatorio.' });
  }

  try {
    const [sec] = await db.query('SELECT id_seccion FROM bodega_secciones WHERE id_seccion = ?', [id_seccion]);
    if (!sec.length) {
      return res.status(404).json({ msg: 'La sección seleccionada no existe.' });
    }

    const [result] = await db.query(
      'INSERT INTO bodega_estantes (id_seccion, nombre, descripcion, activo) VALUES (?, ?, ?, 1)',
      [id_seccion, nombre, descripcion]
    );
    const created = {
      id_estante: result.insertId,
      id_seccion,
      nombre,
      descripcion,
      activo: 1,
      total_productos: 0,
    };

    const io = req.app.get('io');
    if (io) io.emit('locations:update', { action: 'create_shelf', id_estante: result.insertId });

    res.status(201).json(created);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ msg: `Ya existe el estante "${nombre}" dentro de esta sección.` });
    }
    console.error('[Locations] Error en createShelf:', error);
    res.status(500).json({ msg: 'Error al crear el estante.' });
  }
};

const updateShelf = async (req, res) => {
  const { id } = req.params;
  const nombre = String(req.body?.nombre || '').trim();
  const descripcion = req.body?.descripcion !== undefined
    ? (req.body.descripcion ? String(req.body.descripcion).trim() : null)
    : undefined;
  const id_seccion = req.body?.id_seccion ? Number(req.body.id_seccion) : undefined;
  const activo = req.body?.activo !== undefined ? (req.body.activo ? 1 : 0) : undefined;

  if (!nombre) {
    return res.status(400).json({ msg: 'El nombre del estante es obligatorio.' });
  }

  try {
    const updates = { nombre };
    if (descripcion !== undefined) updates.descripcion = descripcion;
    if (id_seccion !== undefined && Number.isFinite(id_seccion)) updates.id_seccion = id_seccion;
    if (activo !== undefined) updates.activo = activo;

    const [result] = await db.query('UPDATE bodega_estantes SET ? WHERE id_estante = ?', [updates, id]);
    if (!result.affectedRows) {
      return res.status(404).json({ msg: 'Estante no encontrado.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('locations:update', { action: 'update_shelf', id_estante: Number(id) });
      io.emit('products:update', { action: 'location_rename' });
    }

    res.json({ id_estante: Number(id), ...updates, msg: 'Estante actualizado correctamente.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ msg: `Ya existe otro estante llamado "${nombre}" en esa sección.` });
    }
    console.error('[Locations] Error en updateShelf:', error);
    res.status(500).json({ msg: 'Error al actualizar el estante.' });
  }
};

const deleteShelf = async (req, res) => {
  const { id } = req.params;
  try {
    const [[prodCount]] = await db.query(
      'SELECT COUNT(*) AS cnt FROM productos WHERE id_estante = ?',
      [id]
    );
    const force = req.query.force === '1' || req.query.force === 'true';

    if (Number(prodCount?.cnt || 0) > 0 && !force) {
      return res.status(409).json({
        code: 'SHELF_IN_USE',
        count: Number(prodCount.cnt),
        msg: `Este estante tiene ${prodCount.cnt} producto(s) asignado(s). Confirma si deseas eliminarlo (los productos conservarán su sección pero sin estante).`,
      });
    }

    const [result] = await db.query('DELETE FROM bodega_estantes WHERE id_estante = ?', [id]);
    if (!result.affectedRows) {
      return res.status(404).json({ msg: 'Estante no encontrado.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('locations:update', { action: 'delete_shelf', id_estante: Number(id) });
      io.emit('products:update', { action: 'location_deleted' });
    }

    res.json({ msg: 'Estante eliminado correctamente.' });
  } catch (error) {
    console.error('[Locations] Error en deleteShelf:', error);
    res.status(500).json({ msg: 'Error al eliminar el estante.' });
  }
};

module.exports = {
  getAllLocations,
  createSection,
  updateSection,
  deleteSection,
  createShelf,
  updateShelf,
  deleteShelf,
};
