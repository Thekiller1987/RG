import axios from 'axios';

// ===================================================================
// === MODIFICACIÓN OBLIGATORIA: CONEXIÓN DIRECTA A DIGITALOCEAN ===
// RAW_BASE DEBE TERMINAR SIN SLASH PARA UNIÓN LIMPIA
// RAW_BASE DEBE TERMINAR SIN SLASH PARA UNIÓN LIMPIA
const RAW_BASE = import.meta.env.VITE_API_URL || 'https://sistema.multirepuestosrg.com/api';
// ===================================================================

const API_URL = RAW_BASE; // Simplificado
export { API_URL };

// ===================================================================
// === GESTIÓN CENTRALIZADA DE CACHÉ DE IMÁGENES ===
// Permite invalidar imágenes específicas cuando el servidor emite un update.
// ===================================================================
const imageCache = new Map(); // id_producto -> base64 | 'loading' | 'none'

export const getCachedImage = (id) => imageCache.get(id);
export const setCachedImage = (id, val) => imageCache.set(id, val);
export const clearCachedImage = (id) => {
    if (id) {
        imageCache.delete(id);
        // console.log(`[Cache] Imagen invalidada para ID: ${id}`);
    } else {
        imageCache.clear();
    }
};

const REQUEST_TIMEOUT = 45000; // Aumentado a 45s para redes rurales muy lentas
const MAX_RETRIES = 3; // Hasta 3 reintentos automáticos para GETs

// Handler global para errores de autorización (token vencido/inválido)
let unauthorizedHandler = null;

/**
 * Registra un callback que se ejecutará cuando el servidor devuelva 401 o 403.
 * Esto permite que el AuthContext maneje el logout de forma centralizada.
 */
export const setUnauthorizedHandler = (handler) => {
    unauthorizedHandler = handler;
};

const request = async (method, path, token = null, data = null, config = {}) => {
    const headers = { 'Content-Type': 'application/json', ...(config.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;

    const fullUrl = `${RAW_BASE}${path}`;
    const normalizedMethod = String(method || 'get').toLowerCase();
    const isGet = normalizedMethod === 'get';
    const retries = isGet ? MAX_RETRIES : 0; // Solo reintentar GETs (evita duplicar ventas/pagos)

    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            const requestConfig = {
                url: fullUrl,
                method: normalizedMethod,
                headers,
                timeout: config.timeout || REQUEST_TIMEOUT,
                withCredentials: !!config.withCredentials,
                ...config,
            };

            if (data !== null && normalizedMethod !== 'get') {
                requestConfig.data = data;
            }

            if (config.params && normalizedMethod === 'get') {
                requestConfig.params = config.params;
            }

            const res = await axios.request(requestConfig);
            return res.data;

        } catch (err) {
            // Error de servidor (respuesta con código de error) — no reintentar
            if (err.response) {
                const status = err.response.status;
                
                // Si el token falló o expiró (401)
                if (status === 401 && unauthorizedHandler) {
                    console.error(`🚫 Sesión inválida o expirada para: ${method.toUpperCase()} ${path}. Redirigiendo al login...`);
                    unauthorizedHandler();
                }

                const msg = err.response.data?.message || err.response.data?.msg || JSON.stringify(err.response.data);
                const error = new Error(msg || `HTTP ${status}`);
                error.status = status;
                throw error;
            }

            // Error de red/timeout — reintentar si quedan intentos
            const isLastAttempt = attempt >= retries;
            if (isLastAttempt) {
                const networkError = new Error(
                    err.code === 'ECONNABORTED'
                        ? 'Tiempo de espera agotado. El internet está muy lento, por favor espera.'
                        : (err.message || 'Error de conexión con el servidor.')
                );
                networkError.isNetworkError = true;
                networkError.status = 503; // Force 503 instead of letting frontend interpret Network Error as a critical failure
                throw networkError;
            }

            // Espera exponencial antes de reintentar (500ms, 1500ms)
            const delay = 500 * Math.pow(2, attempt);
            console.warn(`⚠️ Reintentando ${path} (intento ${attempt + 2}/${retries + 1}) en ${delay}ms...`);
            await new Promise(r => setTimeout(r, delay));
        }
    }
};

export const login = async (credentials) => {
    const { username, nombre_usuario, password } = credentials;
    const body = { nombre_usuario: nombre_usuario ?? username, password };
    return await request('post', '/auth/login', null, body);
};

export const fetchMe = async (token) => {
    if (!token) throw new Error('fetchMe requires token');
    return await request('get', '/auth/me', token);
};
export const fetchUsers = async (token) => {
    return await request('get', '/users', token);
};

// --- Manejo de Productos ---
export const fetchProducts = async (token) => {
    const data = await request('get', '/products', token);
    const list = Array.isArray(data) ? data : [];
    return list.map(p => ({
        id: p.id_producto ?? p.id ?? p._id,
        id_producto: p.id_producto ?? p.id ?? p._id, // Duplicado por compatibilidad
        codigo: p.codigo ?? p.code ?? '',
        nombre: p.nombre ?? p.nombre_producto ?? p.name ?? 'Sin nombre',
        precio: Number(p.venta ?? p.precio ?? p.price ?? 0),
        precio_venta: Number(p.venta ?? p.precio ?? p.price ?? 0),
        existencia: Number(p.existencia ?? p.stock ?? 0),
        imagen: p.imagen || null,
        descripcion: p.descripcion || '',
        categoria: p.nombre_categoria || '',
        costo: Number(p.costo || 0),
        mayoreo: Number(p.mayoreo || 0),
        distribuidor: Number(p.distribuidor || 0),
        taller: Number(p.taller || 0),
        mayorista: Number(p.mayorista || 0),
        venta: Number(p.venta ?? p.precio ?? p.price ?? 0),
        id_seccion: p.id_seccion ?? null,
        seccion_nombre: p.seccion_nombre ?? null,
        id_estante: p.id_estante ?? null,
        estante_nombre: p.estante_nombre ?? null,
        ubicacion_nota: p.ubicacion_nota ?? null,
        raw: p,
    }));
};

export const fetchProductImage = async (productId, token) => {
    return await request('get', `/products/${productId}/image`, token);
};

export const createProduct = async (productData, token) => {
    return await request('post', '/products', token, productData);
};

export const updateProduct = async (productId, productData, token) => {
    return await request('put', `/products/${productId}`, token, productData);
};

export const deleteProduct = async (productId, token) => {
    return await request('delete', `/products/${productId}`, token);
};

export const archiveProduct = async (productId, token) => {
    return await request('patch', `/products/${productId}/archive`, token, {});
};

export const updateStock = async (productId, stockData, token) => {
    // stockData = { cantidad, razon }
    return await request('patch', `/products/${productId}/stock`, token, stockData);
};

// ===================================================================
// =================== SECCIÓN DE EMPLEADOS ==========================
// ===================================================================

export const getEmpleados = async (token) => {
    return await request('get', '/employees', token);
};

export const createEmpleado = async (data, token) => {
    return await request('post', '/employees', token, data);
};

export const updateEmpleado = async (id, data, token) => {
    return await request('put', `/employees/${id}`, token, data);
};

export const deleteEmpleado = async (id, token) => {
    return await request('delete', `/employees/${id}`, token);
};

// ===================================================================
// =================== SECCIÓN DE CLIENTES ===========================
// ===================================================================

export const fetchClients = async (token) => {
    const data = await request('get', '/clients', token);
    const list = Array.isArray(data) ? data : [];

    const contado = list.find(c => (c.nombre || '').toLowerCase().includes('contado'));
    const others = list.filter(c => contado ? c.id_cliente !== contado.id_cliente : true);

    return contado ? [contado, ...others] : list;
};

export const fetchCategories = async (token) => {
    return await request('get', '/categories', token);
};

export const fetchProviders = async (token) => {
    return await request('get', '/providers', token);
};

export const fetchClientStatement = async (clientId, token) => {
    return await request('get', `/clients/${clientId}/statement`, token);
};

export const fetchClientPurchaseAnalytics = async (clientId, token, params = null) => {
    const config = params ? { params } : {};
    return await request('get', `/clients/${clientId}/analytics`, token, null, config);
};

// ===================================================================
// ==================== TERMINA SECCIÓN CLIENTES =====================
// ===================================================================


// --- Funciones para Ventas ---
/**
 * Obtiene ventas, opcionalmente filtradas por fecha o id de cliente.
 * @param {string} token 
 * @param {string|object} params - Fecha en formato 'YYYY-MM-DD' o un objeto con query params (p. ej. { date, clientId }).
 * @returns {Promise<Array>}
 */
export const fetchSales = async (token, params = null) => {
    const config = {};
    if (params) {
        if (typeof params === 'string') {
            config.params = { date: params };
        } else {
            config.params = params;
        }
    }
    return await request('get', '/sales', token, null, config);
};

export const createSale = async (saleData, token) => {
    return await request('post', '/sales', token, saleData);
};

// ↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓
// === AQUÍ ESTABA EL ERROR: FALTABA ESTA FUNCIÓN ===
export const addPaymentToSale = async (paymentData, token) => {
    // paymentData = { saleId, amount, method, userId }
    return await request('post', '/sales/payment', token, paymentData);
};
// ↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑

// ==================== DEVOLUCIONES (AJUSTADO) ====================
export const returnItem = async (returnData, token) => {
    // Ahora apunta al endpoint correcto del servidor
    return await request('post', '/sales/returns', token, returnData);
};
export const createReturn = returnItem;
// ================================================================

export const cancelSale = async (saleId, token) => {
    return await request('delete', `/sales/${saleId}`, token);
};


// ===================================================================
// --- SECCIÓN DE PEDIDOS Y APARTADOS ---
// ===================================================================

export const fetchOrders = async (token) => {
    return await request('GET', '/orders', token);
};

export const fetchOrderDetails = async (orderId, token) => {
    return await request('GET', `/orders/${orderId}`, token);
};

export const createOrder = async (orderData, token) => {
    return await request('POST', '/orders', token, orderData);
};

// ===================================================================
// === NUEVAS FUNCIONES PARA MANEJO DE PEDIDOS ===
// ===================================================================

/**
 * Actualiza un pedido existente
 * @param {number} orderId - ID del pedido
 * @param {object} updateData - Datos a actualizar
 * @param {string} token - Token de autenticación
 */
export const updateOrder = async (orderId, updateData, token) => {
    return await request('PUT', `/orders/${orderId}`, token, updateData);
};

/**
 * Elimina un pedido
 * @param {number} orderId - ID del pedido
 * @param {string} token - Token de autenticación
 */
export const deleteOrder = async (orderId, token) => {
    return await request('DELETE', `/orders/${orderId}`, token);
};

/**
 * Marca un pedido como completado (liquidado desde POS)
 * @param {number} orderId - ID del pedido
 * @param {object} paymentData - Datos del pago
 * @param {string} token - Token de autenticación
 */
export const completeOrder = async (orderId, paymentData, token) => {
    return await request('POST', `/orders/${orderId}/complete`, token, paymentData);
};

/**
 * Obtiene los pedidos pendientes (para el modal del POS)
 * @param {string} token - Token de autenticación
 */
export const fetchPendingOrders = async (token) => {
    return await request('GET', '/orders/pending', token);
};

/**
 * Agrega un abono parcial a un pedido
 * @param {number} orderId - ID del pedido
 * @param {object} abonoData - Datos del abono {amount, method, notes}
 * @param {string} token - Token de autenticación
 */
export const addAbonoToOrder = async (orderId, abonoData, token) => {
    return await request('POST', `/orders/${orderId}/abono`, token, abonoData);
};

/**
 * Líquida completamente un pedido
 * @param {number} orderId - ID del pedido
 * @param {object} paymentData - Datos del pago completo
 * @param {string} token - Token de autenticación
 */
export const liquidateOrder = async (orderId, paymentData, token) => {
    return await request('POST', `/orders/${orderId}/liquidar`, token, paymentData);
};

/**
 * Cancela un pedido (marca como cancelado)
 * @param {number} orderId - ID del pedido
 * @param {string} token - Token de autenticación
 */
export const cancelOrder = async (orderId, token) => {
    return await request('DELETE', `/orders/${orderId}`, token);
};

// --- FUNCIONES PARA CLIENTES Y CRÉDITOS ---
export const fetchAllClientsWithCredit = (token) => request('GET', '/clients', token);
export const createClient = (clientData, token) => request('POST', '/clients', token, clientData);
export const updateClient = (clientId, clientData, token) => request('PUT', `/clients/${clientId}`, token, clientData);
export const deleteClient = (clientId, token) => request('DELETE', `/clients/${clientId}`, token);
export const addCreditPayment = (clientId, paymentData, token) => {
    return request('POST', `/clients/${clientId}/abono`, token, paymentData);
};
export const getCreditosByClient = (clientId, token) => {
    return request('GET', `/clients/${clientId}/creditos`, token);
};
export const getAbonosByClient = (clientId, token) => {
    return request('GET', `/clients/${clientId}/abonos`, token);
};
// NUEVO: Créditos pendientes con saldo por ticket
export const getCreditosPendientes = (clientId, token) => {
    return request('GET', `/clients/${clientId}/creditos-pendientes`, token);
};
export const cancelCreditPayment = (clientId, abonoId, token) => {
    return request('DELETE', `/clients/${clientId}/abonos/${abonoId}`, token);
};


// ===================================================================
// --- SECCIÓN DE REPORTES (NUEVO) ---
// ===================================================================

export const fetchSalesSummaryReport = (token, params) => {
    return request('get', '/reports/sales-summary', token, null, { params });
};

export const fetchInventoryValueReport = (token) => {
    return request('get', '/reports/inventory-value', token);
};

export const fetchSalesByUserReport = (token, params) => {
    return request('get', '/reports/sales-by-user', token, null, { params });
};

export const fetchTopProductsReport = (token, params) => {
    return request('get', '/reports/top-products', token, null, { params });
};

export const fetchProviderPaymentsReport = (token, params) => {
    return request('get', '/reports/provider-payments', token, null, { params });
};

export const fetchSalesChartReport = (token, params) => {
    return request('get', '/reports/sales-chart', token, null, { params });
};

export const fetchBiMetricsReport = (token, params = null) => {
    return request('get', '/reports/bi-metrics', token, null, params ? { params } : {});
};

// ===================================================================
// --- SECCIÓN DE CARGA MASIVA ---
// ===================================================================
export const bulkUploadInventory = async (items, token) => {
    return await request('post', '/upload/inventory', token, { items });
};

// ===================================================================
// =================== SECCIÓN DE CAJA (ACTUALIZADO) =================
// ===================================================================

// Nota: getCajaSession acepta token opcional. Si no se pasa, lo toma de localStorage
export const getCajaSession = async (userId, token) => {
    const t = token || localStorage.getItem('token');
    return await request('get', '/caja/session', t, null, {
        params: { userId }
    });
};

export const openCajaSession = async (sessionData, token) => {
    return await request('post', '/caja/session/open', token, sessionData);
};

export const addCajaTx = async (txData, token) => {
    return await request('post', '/caja/session/tx', token, txData);
};

export const closeCajaSession = async (closeData, token) => {
    return await request('post', '/caja/session/close', token, closeData);
};

export const dedupCajaSession = async (userId, token) => {
    return await request('post', '/caja/session/dedup', token, { userId });
};


/**
 * NUEVO: Obtiene el reporte de cierres de caja para una fecha específica.
 * Asume el endpoint usado en CashReport.jsx.
 * @param {string} date - Fecha en formato 'YYYY-MM-DD'.
 * @param {string} token - Token de autenticación.
 */
export const fetchClosedCajaReport = async (date, token) => {
    return await request('get', '/caja/reporte', token, null, { params: { date } });
};

/**
 * NUEVO: Obtiene todas las sesiones de caja actualmente abiertas.
 * Asume el endpoint usado en CashReport.jsx.
 * @param {string} token - Token de autenticación.
 */
export const fetchActiveCajaSessions = async (token) => {
    return await request('get', '/caja/abiertas/activas', token);
};

/**
 * NUEVO: Permite obtener el reporte individual (PDF/HTML) por ID.
 * @param {string} sessionId - ID de la sesión (puede ser 'caja-X-TIMESTAMP').
 * @param {string} token - Token de autenticación.
 */
export const fetchCajaReportById = async (sessionId, token) => {
    // Si tu backend retorna un PDF o HTML, este endpoint solo necesita ser llamado.
    // La forma en que lo usamos en el frontend es navegar a la URL directamente.
    return await request('get', `/caja/reporte/${sessionId}`, token);
};

// --- FACTURAS PROVEEDORES ---
export const fetchProviderInvoices = async (token, params) => {
    return await request('get', '/facturas-proveedores', token, null, { params });
};

export const createProviderInvoice = async (invoiceData, token) => {
    return await request('post', '/facturas-proveedores', token, invoiceData);
};

export const updateProviderInvoice = async (invoiceId, invoiceData, token) => {
    return await request('put', `/facturas-proveedores/${invoiceId}`, token, invoiceData);
};

export const payProviderInvoice = async (invoiceId, paymentData, token) => {
    return await request('post', `/facturas-proveedores/${invoiceId}/pagar`, token, paymentData);
};
export const fetchProviderInvoicePayments = async (invoiceId, token) => {
    return await request('get', `/facturas-proveedores/${invoiceId}/abonos`, token);
};
export const deleteProviderInvoice = async (invoiceId, token) => {
    return await request('delete', `/facturas-proveedores/${invoiceId}`, token);
};

export const deleteProviderPayment = async (abonoId, token) => {
    return await request('delete', `/facturas-proveedores/abonos/${abonoId}`, token);
};

export const updateProviderPayment = async (abonoId, paymentData, token) => {
    return await request('put', `/facturas-proveedores/abonos/${abonoId}`, token, paymentData);
};

// ===================================================================
// === FUNCIONES PARA EL FLUJO COMPLETO PEDIDOS → POS ===
// ===================================================================

/**
 * Carga un pedido al POS (actualiza estado y devuelve datos)
 * @param {number} orderId - ID del pedido
 * @param {object} posData - Datos del POS
 * @param {string} token - Token de autenticación
 */
export const loadOrderToPOS = async (orderId, posData, token) => {
    return await request('POST', `/orders/${orderId}/load-to-pos`, token, posData);
};

/**
 * Verifica si un pedido ya fue facturado en el POS
 * @param {number} orderId - ID del pedido
 * @param {string} token - Token de autenticación
 */
export const checkOrderStatus = async (orderId, token) => {
    return await request('GET', `/orders/${orderId}/status`, token);
};

/**
 * Obtiene pedidos por estado específico
 * @param {string} estado - Estado del pedido (PENDIENTE, COMPLETADO, etc)
 * @param {string} token - Token de autenticación
 */
export const fetchOrdersByStatus = async (estado, token) => {
    return await request('GET', `/orders/status/${estado}`, token);
};

/**
 * Sincroniza pedidos con ventas (para cuando se factura en POS)
 * @param {object} syncData - Datos de sincronización {orderId, saleId, amount}
 * @param {string} token - Token de autenticación
 */
export const syncOrderWithSale = async (syncData, token) => {
    return await request('POST', '/orders/sync-sale', token, syncData);
};

// ===================================================================
// === FUNCIONES ESPECÍFICAS PARA EL MODAL DE PENDIENTES ===
// ===================================================================

/**
 * Obtiene todos los tickets pendientes de pago
 * @param {string} token - Token de autenticación
 */
export const fetchPendingTickets = async (token) => {
    return await request('GET', '/tickets/pending', token);
};

/**
 * Obtiene la deuda total de pedidos pendientes
 * @param {string} token - Token de autenticación
 */
export const fetchTotalDebt = async (token) => {
    return await request('GET', '/orders/debt/total', token);
};

/**
 * Obtiene pedidos con saldo pendiente (para cobro parcial)
 * @param {string} token - Token de autenticación
 */
export const fetchOrdersWithBalance = async (token) => {
    return await request('GET', '/orders/with-balance', token);
};




// ===================================================================
// === SECCIÓN DE CARRITO PERSISTENTE ===
// ===================================================================

export const getCart = async (userId, token) => {
    return await request('get', '/caja/cart', token, null, { params: { userId } });
};

export const saveCart = async (userId, carts, token) => {
    return await request('post', '/caja/cart', token, { userId, carts });
};

// ===================================================================
// === SECCIÓN DE SOLICITUDES (NUEVO) ===
// ===================================================================

export const fetchRequests = async (token) => {
    return await request('get', '/requests', token);
};

export const createRequest = async (data, token) => {
    return await request('post', '/requests', token, data);
};

export const toggleRequestStatus = async (id, completed, token) => {
    return await request('put', `/requests/${id}/toggle`, token, { completed });
};

export const updateRequest = async (id, descripcion, token) => {
    return await request('put', `/requests/${id}`, token, { descripcion });
};

export const deleteRequest = async (id, token) => {
    return await request('delete', `/requests/${id}`, token);
};

// ===================================================================
// === SECCIÓN DE TRASLADOS / SALIDAS ===
// ===================================================================

export const createOutflow = async (data, token) => {
    return await request('post', '/outflow', token, data);
};

export const fetchOutflowHistory = async (token) => {
    return await request('get', '/outflow/history', token);
};

// ===================================================================
// === SECCIÓN DE MAYORISTA ===
// ===================================================================

export const validateWholesalePin = async (pin, token) => {
    return await request('post', '/wholesale/validate-pin', token, { pin });
};

export const fetchWholesaleDashboard = async (token) => {
    return await request('get', '/wholesale/dashboard', token);
};

export const fetchWholesaleReports = async (params = {}, token) => {
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return await request('get', `/wholesale/reports${suffix}`, token);
};

export const fetchWholesaleProducts = async (token) => {
    return await request('get', '/wholesale/products', token);
};

export const fetchWholesaleCategories = async (token) => {
    return await request('get', '/wholesale/categories', token);
};

export const updateWholesalePricing = async (id, data, token) => {
    return await request('patch', `/wholesale/products/${id}/pricing`, token, data);
};

export const toggleWholesaleProduct = async (id, active, token) => {
    return await request('patch', `/wholesale/products/${id}/toggle`, token, { active });
};

export const bulkToggleWholesaleProducts = async (productIds, active, token) => {
    return await request('patch', '/wholesale/products/bulk-toggle', token, { productIds, active });
};

export const fetchWholesaleRoutes = async (token) => {
    return await request('get', '/wholesale/routes', token);
};

export const createWholesaleRoute = async (data, token) => {
    return await request('post', '/wholesale/routes', token, data);
};

export const updateWholesaleRoute = async (id, data, token) => {
    return await request('put', `/wholesale/routes/${id}`, token, data);
};

export const deleteWholesaleRoute = async (id, token) => {
    return await request('delete', `/wholesale/routes/${id}`, token);
};

export const fetchWholesaleClients = async (token) => {
    return await request('get', '/wholesale/clients', token);
};

export const createWholesaleClient = async (data, token) => {
    return await request('post', '/wholesale/clients', token, data);
};

export const updateWholesaleClient = async (id, data, token) => {
    return await request('put', `/wholesale/clients/${id}`, token, data);
};

export const updateWholesaleClientTier = async (id, nivel_precio, token) => {
    return await request('patch', `/wholesale/clients/${id}/tier`, token, { nivel_precio });
};

export const deleteWholesaleClient = async (id, token) => {
    return await request('delete', `/wholesale/clients/${id}`, token);
};

export const fetchWholesaleClientHistory = async (id, token) => {
    return await request('get', `/wholesale/clients/${id}/history`, token);
};

export const fetchWholesaleSales = async (params = {}, token) => {
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return await request('get', `/wholesale/sales${suffix}`, token);
};

export const fetchWholesaleSaleById = async (id, token) => {
    return await request('get', `/wholesale/sales/${id}`, token);
};

export const createWholesaleSale = async (data, token) => {
    return await request('post', '/wholesale/sales', token, data);
};

export const convertWholesaleProforma = async (id, data = {}, token) => {
    return await request('post', `/wholesale/sales/${id}/convert`, token, data);
};

export const cancelWholesaleSale = async (id, data = {}, token) => {
    return await request('post', `/wholesale/sales/${id}/cancel`, token, data);
};

export const getPromotions = async (token) => {
    return await request('get', '/wholesale/promotions', token);
};

export const createPromotion = async (data, token) => {
    return await request('post', '/wholesale/promotions', token, data);
};

export const updatePromotion = async (id, data, token) => {
    return await request('put', `/wholesale/promotions/${id}`, token, data);
};

export const togglePromotionStatus = async (id, token) => {
    return await request('put', `/wholesale/promotions/${id}/toggle`, token);
};

export const deletePromotion = async (id, token) => {
    return await request('delete', `/wholesale/promotions/${id}`, token);
};

// ===================================================================
// --- SECCIÓN DE INTELIGENCIA ARTIFICIAL (IA RG) ---
// ===================================================================
export const askAI = async (question, history = [], token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('post', '/ai/ask', t, { question, history });
};

export const getAIStatus = async (token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('get', '/ai/status', t);
};

export const saveAIConfig = async (config, token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('post', '/ai/config', t, config);
};

// ===================================================================
// === SECCIÓN DE UBICACIONES EN BODEGA (SECCIONES Y ESTANTES) ===
// ===================================================================
export const fetchLocations = async (token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('get', '/locations', t);
};

export const createLocationSection = async (data, token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('post', '/locations/sections', t, data);
};

export const updateLocationSection = async (id, data, token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('put', `/locations/sections/${id}`, t, data);
};

export const deleteLocationSection = async (id, force = false, token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('delete', `/locations/sections/${id}${force ? '?force=1' : ''}`, t);
};

export const createLocationShelf = async (data, token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('post', '/locations/shelves', t, data);
};

export const updateLocationShelf = async (id, data, token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('put', `/locations/shelves/${id}`, t, data);
};

export const deleteLocationShelf = async (id, force = false, token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('delete', `/locations/shelves/${id}${force ? '?force=1' : ''}`, t);
};

export const updateProductLocation = async (productId, data, token = null) => {
    const t = token || localStorage.getItem('token');
    return await request('patch', `/products/${productId}/location`, t, data);
};