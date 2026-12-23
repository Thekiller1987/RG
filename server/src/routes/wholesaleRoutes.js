const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/wholesaleController');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

// 1. Validación de PIN privado mayorista (backend .env WHOLESALE_PIN || '1987')
router.post('/validate-pin', verifyToken, validatePin);

// 1b. Dashboard Ejecutivo y Reportes de Rentabilidad Mayorista
router.get('/dashboard', verifyToken, getWholesaleDashboard);
router.get('/reports', verifyToken, getWholesaleReports);

// 2. Gestor aislado de Productos y Precios Mayoristas A / B / C (NUNCA modifica `productos.venta`)
router.get('/products', verifyToken, getWholesaleProducts);
router.get('/categories', verifyToken, getWholesaleCategories);
router.patch('/products/bulk-toggle', verifyToken, bulkToggleWholesaleProducts);
router.patch('/products/:id/pricing', verifyToken, updateWholesaleProductPricing);
router.patch('/products/:id/toggle', verifyToken, toggleWholesaleProduct);

// 3. Rutas Mayoristas
router.get('/routes', verifyToken, getWholesaleRoutes);
router.post('/routes', verifyToken, createWholesaleRoute);
router.put('/routes/:id', verifyToken, updateWholesaleRoute);
router.delete('/routes/:id', verifyToken, deleteWholesaleRoute);

// 4. Clientes Mayoristas, Nivel A/B/C e Historial de Compras
router.get('/clients', verifyToken, getWholesaleClients);
router.post('/clients', verifyToken, createWholesaleClient);
router.put('/clients/:id', verifyToken, updateWholesaleClient);
router.patch('/clients/:id/tier', verifyToken, updateWholesaleClientTier);
router.delete('/clients/:id', verifyToken, deleteWholesaleClient);
router.get('/clients/:id/history', verifyToken, getWholesaleClientHistory);

// 5. Facturación Mayorista, Proformas, Conversión y Anulación (Stock Compartido Atómico)
router.get('/sales', verifyToken, getWholesaleSales);
router.get('/sales/:id', verifyToken, getWholesaleSaleById);
router.post('/sales', verifyToken, createWholesaleSale);
router.post('/sales/:id/convert', verifyToken, convertWholesaleProforma);
router.post('/sales/:id/cancel', verifyToken, cancelWholesaleSale);

// 6. Promociones Mayoristas (existente)
router.get('/promotions', verifyToken, getPromotions);
router.post('/promotions', verifyToken, isAdmin, createPromotion);
router.put('/promotions/:id', verifyToken, isAdmin, updatePromotion);
router.put('/promotions/:id/toggle', verifyToken, isAdmin, togglePromotionStatus);
router.delete('/promotions/:id', verifyToken, isAdmin, deletePromotion);

module.exports = router;
