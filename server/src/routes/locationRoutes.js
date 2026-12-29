const express = require('express');
const router = express.Router();
const { verifyToken, requirePermission } = require('../middleware/authMiddleware');
const {
  getAllLocations,
  createSection,
  updateSection,
  deleteSection,
  createShelf,
  updateShelf,
  deleteShelf,
} = require('../controllers/locationController');

// Lectura disponible para cualquier usuario autenticado (POS, Proformas, Inventario)
router.get('/', verifyToken, getAllLocations);

// Crear y editar secciones/estantes permitido para Administrador, 'ubicaciones.organizar' o 'inventario.crear'
router.post('/sections', verifyToken, requirePermission(['ubicaciones.organizar', 'inventario.crear']), createSection);
router.put('/sections/:id', verifyToken, requirePermission(['ubicaciones.organizar', 'inventario.crear']), updateSection);
router.delete('/sections/:id', verifyToken, requirePermission('inventario.crear'), deleteSection);

router.post('/shelves', verifyToken, requirePermission(['ubicaciones.organizar', 'inventario.crear']), createShelf);
router.put('/shelves/:id', verifyToken, requirePermission(['ubicaciones.organizar', 'inventario.crear']), updateShelf);
router.delete('/shelves/:id', verifyToken, requirePermission('inventario.crear'), deleteShelf);

module.exports = router;
