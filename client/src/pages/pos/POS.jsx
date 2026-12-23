import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { calculateCajaStats } from '../../service/cajaUtils';
import {
  FaArrowLeft, FaShoppingCart, FaPlus, FaMinus, FaTrashAlt, FaLock,
  FaHistory, FaSync, FaKeyboard, FaTimes,
  FaFileInvoice, FaMoneyBillWave, FaArrowDown, FaArrowUp,
  FaPercentage, FaTag, FaEdit, FaPencilAlt
} from 'react-icons/fa';
import { motion, AnimatePresence } from 'framer-motion';

import * as S from './POS.styles.jsx';
import * as api from '../../service/api';
import { useAuth } from '../../context/AuthContext';
import { useCaja } from '../../context/CajaContext';
import { useOrders } from '../../context/OrdersContext';

import ProductPanel from './components/ProductPanel.jsx';
import CajaModal from './components/CajaModal.jsx';
import PaymentModal from './components/PaymentModal.jsx';
import SalesHistoryModal from './components/SalesHistoryModal.jsx';
import ProformaModal from './components/ProformaModal.jsx';
import PromptModal from './components/PromptModal.jsx';
import TicketModal from './components/TicketModal.jsx';
import ConfirmationModal from './components/ConfirmationModal.jsx';
import SecretAdjustModal from './components/SecretAdjustModal.jsx';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const POS = () => {
  // Contextos
  const { user, products: initialProducts, token, refreshProducts, clients, allUsers, globalReservations, hasPermission, requireActionPermission } = useAuth();
  const { isCajaOpen, setIsCajaOpen, cajaSession, setCajaSession, tasaDolar, setTasaDolar, closeCajaSession, refreshSession } = useCaja();
  const {
    orders, activeOrderId, setActiveOrderId, activeOrder,
    handleNewOrder, handleRemoveOrder, updateActiveOrder, loadOrdersFromDB, checkForNewOrders
  } = useOrders();

  const userId = user?.id_usuario || user?.id;
  const currentUser = user;
  const isAdmin = user?.rol === 'admin';

  // Calculate Reserved Stock from other open tickets
  const reservedStock = useMemo(() => {
    const reserved = new Map();
    orders.forEach(order => {
      // Skip the current active order to avoid double counting (ProductPanel handles current cart)
      if (order.id === activeOrder?.id) return;

      order.items.forEach(item => {
        const pid = item.id_producto || item.id;
        const qty = Number(item.cantidad || item.quantity || 0);
        reserved.set(pid, (reserved.get(pid) || 0) + qty);
      });
    });
    return reserved;
  }, [orders, activeOrder]);

  // Helper para calcular stock máximo disponible considerando otros tickets locales y otras cajas
  const getProductMaxAvailable = useCallback((productId, rawStock) => {
    const localOtherTickets = reservedStock?.get(productId) || 0;
    const totalGlobal = Number(globalReservations?.totalByProduct?.[productId] || 0);
    const myGlobal = Number(globalReservations?.userReservations?.[userId]?.[productId] || 0);
    const otherCashiers = Math.max(0, totalGlobal - myGlobal);
    return Math.max(0, Number(rawStock || 0) - localOtherTickets - otherCashiers);
  }, [reservedStock, globalReservations, userId]);

  // Estados Locales
  const [products, setProductsState] = useState(initialProducts || []);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchType, setSearchType] = useState('description');
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [modal, setModal] = useState({ name: null, data: null });
  const [empleados, setEmpleados] = useState([]); // NUEVO: Estado de empleados
  const [ticketData, setTicketData] = useState(null); // State for the ticket to print
  const [shouldAutoTriggerPrint, setShouldAutoTriggerPrint] = useState(false); // Auto-print 80mm on open
  const [alert, setAlert] = useState({ isOpen: false, title: '', message: '' });
  const [confirmation, setConfirmation] = useState({ isOpen: false, title: '', message: '', onConfirm: null });
  const [secretModalOpen, setSecretModalOpen] = useState(false);

  const searchRef = useRef(null);

  // Cerrar carrito móvil suavemente si el usuario presiona atrás nativo en Android
  useEffect(() => {
    if (!isMobileCartOpen) return;
    window.history.pushState({ posMobileCart: true }, '');
    const handlePopState = () => {
      setIsMobileCartOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isMobileCartOpen]);

  // Calculate Current Stats for Secret Modal
  const currentStats = useMemo(() => {
    const stats = calculateCajaStats(cajaSession?.transactions, cajaSession?.initialAmount, tasaDolar);
    return {
      ...stats,
      // Map names to match what SecretAdjustModal expects (legacy compatible)
      netCordobas: stats.efectivoEsperadoCordobas,
      netDolares: stats.efectivoEsperadoDolares
    };
  }, [cajaSession, tasaDolar]);
  const playBeep = useCallback(() => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch (e) {
      // Ignore audio errors (interaction requirement)
    }
  }, []);

  // Sonido de éxito al completar una venta (chime agradable)
  const playSuccessSound = useCallback(() => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const now = ctx.currentTime;

      // Nota 1: Do (C5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.connect(gain1); gain1.connect(ctx.destination);
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523, now);
      gain1.gain.setValueAtTime(0.15, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc1.start(now); osc1.stop(now + 0.4);

      // Nota 2: Mi (E5)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2); gain2.connect(ctx.destination);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(659, now + 0.12);
      gain2.gain.setValueAtTime(0.001, now);
      gain2.gain.setValueAtTime(0.15, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc2.start(now + 0.12); osc2.stop(now + 0.5);

      // Nota 3: Sol (G5)
      const osc3 = ctx.createOscillator();
      const gain3 = ctx.createGain();
      osc3.connect(gain3); gain3.connect(ctx.destination);
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(784, now + 0.24);
      gain3.gain.setValueAtTime(0.001, now);
      gain3.gain.setValueAtTime(0.18, now + 0.24);
      gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc3.start(now + 0.24); osc3.stop(now + 0.7);
    } catch (e) {
      // Ignore audio errors
    }
  }, []);

  // Sonido de eliminación de producto del carrito
  const playDeleteSound = useCallback(() => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch (e) {
      // Ignore audio errors
    }
  }, []);

  // Cálculos del Carrito Activo
  const cart = activeOrder?.items || [];
  const subtotal = cart.reduce((s, i) => s + (i.precio_venta * i.quantity), 0);
  const discountAmount = activeOrder?.discount?.type === 'percentage'
    ? (subtotal * activeOrder.discount.value / 100)
    : (activeOrder?.discount?.value || 0);
  const total = subtotal - discountAmount;

  /* -----------------------------------------------------------------
   * EFECTOS E INICIALIZACIÓN
   * ----------------------------------------------------------------- */
  useEffect(() => {
    if (initialProducts) setProductsState(initialProducts);
  }, [initialProducts]);

  // NUEVO: Fetch Empleados
  const fetchEmpleados = useCallback(async () => {
    try {
      if (!token) return;
      const res = await api.getEmpleados(token);
      if (Array.isArray(res)) setEmpleados(res);
      else if (res && res.data) setEmpleados(res.data);
    } catch (e) {
      console.warn("No se pudieron cargar los empleados.");
    }
  }, [token]);

  useEffect(() => {
    fetchEmpleados();
  }, [fetchEmpleados]);


  useEffect(() => {
    if (userId) {
      // 1. Initial Load: Get everything
      loadOrdersFromDB(userId);

      // 2. Poll for NEW orders safely without overwriting current work
      const intervalId = setInterval(() => {
        if (!document.hidden) {
          checkForNewOrders(userId);
        }
      }, 3000);

      return () => clearInterval(intervalId);
    }
  }, [userId, loadOrdersFromDB, checkForNewOrders]);

  /* -----------------------------------------------------------------
   * ACCIONES Y MANEJADORES
   * ----------------------------------------------------------------- */
  const showAlert = ({ title, message }) => setAlert({ isOpen: true, title, message });
  const closeAlert = () => setAlert({ isOpen: false });

  const showConfirmation = ({ title, message, onConfirm }) => {
    setConfirmation({ isOpen: true, title, message, onConfirm });
  };
  const closeConfirmation = () => setConfirmation({ isOpen: false, title: '', message: '', onConfirm: null });

  const openModal = (name, data = null) => setModal({ name, data });
  const closeModal = () => setModal({ name: null, data: null });

  const refreshData = async () => {
    try {
      await refreshProducts();
      if (userId) await loadOrdersFromDB(userId);
      fetchEmpleados(); // Recargar empleados
    } catch (e) { console.error("Error refreshing data", e); }
  };

  const updateActiveCart = (newCart) => updateActiveOrder('items', newCart);

  const handleSecretTrigger = () => {
    openModal('pinPrompt', {
      action: () => setSecretModalOpen(true)
    });
  };

  const handleSecretAdjust = async (adjustments) => {
    for (const adj of adjustments) {
      const isVentasTotales = adj.target === 'ventas_totales';
      const transaction = {
        type: 'ajuste',
        amount: adj.amount,
        at: new Date().toISOString(),
        userId,
        note: `Ajuste Interno (${adj.target})`,
        pagoDetalles: {
          target: adj.target,
          hidden: true,
          amount: adj.amount,
          efectivo: (!isVentasTotales && adj.target === 'efectivo') ? adj.amount : 0,
          dolares: (!isVentasTotales && adj.target === 'dolares') ? adj.amount : 0,
          credito: (!isVentasTotales && adj.target === 'credito') ? adj.amount : 0,
          tarjeta: (!isVentasTotales && adj.target === 'tarjeta') ? adj.amount : 0,
          transferencia: (!isVentasTotales && adj.target === 'transferencia') ? adj.amount : 0
        },
        id: 'ADJ-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5)
      };

      try {
        await api.addCajaTx({ userId, tx: transaction }, token);
      } catch (e) {
        console.error("Error saving secret adjust:", e);
      }
    }
    await refreshSession();
    showAlert({ title: "Procesado", message: "Ajustes aplicados correctamente." });
  };

  // ... (Calculations)

  // Calculate Current Stats for Secret Modal
  // ... (rest of code)

  // ...

  const handleAddToCart = (product, quantity = 1) => {
    if (window.innerWidth <= 960) setIsMobileCartOpen(true);
    const pid = product.id_producto || product.id;
    const existing = cart.find(i => (i.id_producto || i.id) === pid);
    const newQty = (existing?.quantity || 0) + quantity;
    const maxAvailable = getProductMaxAvailable(pid, product.existencia);

    if (newQty > maxAvailable) {
      showAlert({
        title: "Stock Insuficiente / Reservado",
        message: `Solo hay ${maxAvailable} unidades disponibles para este ticket (${product.existencia} en inventario total menos unidades en otros tickets/cajas).`
      });
      return;
    }

    // Play Sound
    playBeep();

    const price = existing?.precio_venta || product.venta || product.precio || 0;
    const newItem = { ...product, id: pid, id_producto: pid, quantity: newQty, precio_venta: price };

    const newCart = existing
      ? cart.map(i => (i.id_producto || i.id) === pid ? newItem : i)
      : [...cart, newItem];

    updateActiveCart(newCart);
  };

  const handleUpdateCartQuantity = (id, qty) => {
    const pid = id;
    const pRef = products.find(p => (p.id_producto || p.id) === pid) || cart.find(c => (c.id_producto || c.id) === pid);
    if (!pRef) return;

    let q = parseInt(qty, 10) || 0;
    if (q <= 0) {
      playDeleteSound();
      updateActiveCart(cart.filter(i => (i.id_producto || i.id) !== pid));
      return;
    }

    const maxAvailable = getProductMaxAvailable(pid, pRef.existencia);
    if (q > maxAvailable) {
      q = maxAvailable;
      showAlert({
        title: "Límite de Stock",
        message: `Solo puedes agregar hasta ${maxAvailable} unidades debido a reservas en otros tickets o cajas.`
      });
    }

    // Sound on manual increase too?
    if (q > (cart.find(c => (c.id_producto || c.id) === pid)?.quantity || 0)) {
      playBeep();
    }

    updateActiveCart(cart.map(i => (i.id_producto || i.id) === pid ? { ...i, quantity: q } : i));
  };

  const handleFinishSale = async (pagoDetalles) => {
    const orderToCloseId = activeOrderId;
    const currentOrder = orders.find(o => o.id === orderToCloseId);

    if (cart.length === 0) {
      showAlert({ title: "Carrito Vacío", message: "No hay productos para facturar." });
      return false;
    }

    // GUARD: Verificar si hay suficiente efectivo en caja para dar cambio
    const cambioRequerido = Number(pagoDetalles.cambio || 0);
    if (cambioRequerido > 0.01 && isCajaOpen && cajaSession) {
      const cajaDisponible = currentStats.efectivoEsperadoCordobas || 0;
      if (cambioRequerido > cajaDisponible) {
        showAlert({
          title: "⚠️ Efectivo Insuficiente",
          message: `No hay suficiente efectivo en caja para dar cambio.\n\nCambio requerido: C$${cambioRequerido.toFixed(2)}\nEfectivo disponible: C$${cajaDisponible.toFixed(2)}\n\nPida al cliente un monto exacto o use otro método de pago.`,
          type: 'error'
        });
        return false;
      }
    }

    const payloadItems = cart.map(i => ({
      id_producto: i.id_producto || i.id,
      quantity: i.quantity,
      precio: i.precio_venta,
      nombre: i.nombre,
      codigo: i.codigo,
      costo: i.costo || 0
    }));

    const saleData = {
      totalVenta: total,
      subtotal,
      descuento: discountAmount,
      items: payloadItems,
      pagoDetalles,
      userId,
      clientId: Number(pagoDetalles.clienteId || 0),
      empleadoId: pagoDetalles.empleadoId || null, // FIXED: Send empleadoId to root for salesController
      tasaDolarAlMomento: tasaDolar,
      originalOrderId: currentOrder?.serverSaleId || null
    };

    // --- LÓGICA DE COBRO (SIEMPRE SINCRONIZADA CON SERVIDOR) ---
    const isInstant = !pagoDetalles.shouldPrintNow;

    // Helper: Construir los detalles de pago normalizados para la caja
    const buildCajaDetails = () => {
      const details = { ...pagoDetalles };
      const totalSale = Math.max(0, Number(saleData.totalVenta) || 0);

      details.efectivo = Math.max(0, Number(details.efectivo) || 0);
      details.tarjeta = Math.max(0, Number(details.tarjeta) || 0);
      details.transferencia = Math.max(0, Number(details.transferencia) || 0);
      details.credito = Math.max(0, Number(details.credito) || 0);
      details.cambio = Math.max(0, Number(details.cambio) || 0);
      details.dolares = Math.max(0, Number(details.dolares) || 0);
      details.totalVenta = totalSale;

      const tasaSafe = Number(details.tasaDolarAlMomento || tasaDolar) || 36.60;
      details.tasaDolarAlMomento = tasaSafe;

      const dolaresConvertidos = details.dolares * tasaSafe;
      if (details.ingresoCaja === undefined || details.ingresoCaja === null || isNaN(details.ingresoCaja)) {
        details.ingresoCaja = Math.max(0, details.efectivo + dolaresConvertidos - details.cambio);
      }
      details.ingresoCaja = Math.max(0, Number(details.ingresoCaja) || 0);

      const hayTarjeta = details.tarjeta > 0.001;
      const hayTransferencia = details.transferencia > 0.001;
      const hayCredito = details.credito > 0.001;
      const hayDolares = details.dolares > 0.001;
      const hayEfectivo = details.efectivo > 0.001;
      const esContadoPuro = !hayTarjeta && !hayTransferencia && !hayCredito && !hayDolares;

      if (esContadoPuro && !hayEfectivo && totalSale > 0.001) {
        details.efectivo = totalSale;
        details.ingresoCaja = totalSale;
      }
      return { details, totalSale };
    };

    try {
      if (isInstant) {
        showAlert({ title: "Procesando...", message: "Guardando venta en el servidor..." });
      }

      // 1. Guardar Venta
      const response = await api.createSale(saleData, token);
      const responseData = response.data || response || {};
      const savedSale = { ...saleData, ...responseData };
      savedSale.id = responseData.id || responseData.saleId || responseData._id || 'N/A';
      savedSale.items = payloadItems;
      savedSale.pagoDetalles = pagoDetalles;
      savedSale.fecha = new Date().toISOString();

      // 2. Registrar en Caja (SIEMPRE que esté abierta)
      if (isCajaOpen && cajaSession) {
        const { details, totalSale } = buildCajaDetails();
        const clientNameFound = clients?.find(c => c.id_cliente === Number(pagoDetalles.clienteId))?.nombre || "Consumidor Final";

        const newTransaction = {
          type: 'venta',
          amount: totalSale,
          at: new Date().toISOString(),
          userId,
          note: `Venta #${savedSale.id} - ${clientNameFound}`,
          pagoDetalles: details,
          id: savedSale.id
        };

        await api.addCajaTx({ userId, tx: newTransaction }, token);
        await refreshSession(); // Sincronizar estado real desde el servidor
      }

      // 3. Acciones Finales según tipo de venta
      if (pagoDetalles.shouldPrintNow) {
        setShouldAutoTriggerPrint(true);
        setTicketData(savedSale);
      } else {
        showAlert({ title: "✅ Éxito", message: `Venta #${savedSale.id} procesada y caja actualizada.` });
      }

      // 4. Limpiar UI solamente al finalizar con éxito total
      handleRemoveOrder(orderToCloseId);
      setProductsState(prev => prev.map(p => {
        const sold = payloadItems.find(i => i.id_producto === (p.id_producto || p.id));
        if (sold) return { ...p, existencia: Math.max(0, (p.existencia || 0) - (sold.quantity || 0)) };
        return p;
      }));

      playSuccessSound();
      refreshProducts().catch(console.error);
      return true;

    } catch (err) {
      console.error("[POS] Error en venta:", err);
      showAlert({
        title: "⚠️ Fallo de Sincronización",
        message: `La venta NO pudo completarse. Verifique su conexión.\nError: ${err.message}`,
        type: 'error'
      });
      return false;
    }
  };

  // Handlers for cash entry/exit
  const handleCashEntry = () => {
    openModal('cashEntry');
  };

  const handleCashExit = () => {
    openModal('cashExit');
  };

  const processCashTransaction = async (type, amount, note) => {
    if (!amount || amount <= 0) {
      showAlert({ title: "Error", message: "Ingrese un monto válido" });
      return;
    }

    const transaction = {
      type,
      amount: parseFloat(amount),
      note,
      at: new Date().toISOString(),
      userId
    };

    try {
      await api.addCajaTx({ userId, tx: transaction }, token);
    } catch (e) {
      console.error("Error saving manual tx:", e);
      showAlert({ title: "Error Servidor", message: "No se guardó en el servidor, pero se actualizará localmente." });
    }

    // Strict Sync: Refresh from server
    await refreshSession();
    closeModal();
    showAlert({
      title: "Éxito",
      message: type === 'entrada' ? 'Entrada registrada' : 'Salida registrada'
    });
  };

  const renameTicket = (newName) => {
    if (newName && newName.trim()) {
      updateActiveOrder('name', newName.trim());
      closeModal();
      showAlert({ title: "Ticket Renombrado", message: `Nombre actualizado a: ${newName.trim()} ` });
    }
  };



  // Handlers for Item Actions
  const handleUpdateItemPrice = (newItemPrice) => {
    const item = modal.data?.item;
    if (!item) return;

    const price = parseFloat(newItemPrice);
    const costo = item.costo || item.raw?.costo || 0;

    if (price < costo) {
      showAlert({ title: "Precio Inválido", message: `El precio C$${price.toFixed(2)} es menor al costo(C$${costo.toFixed(2)}).` });
      return;
    }

    const pid = item.id_producto || item.id;
    const newCart = cart.map(i => (i.id_producto || i.id) === pid ? { ...i, precio_venta: price } : i);
    updateActiveCart(newCart);
    closeModal();
  };

  const handleItemWholesale = (item) => {
    const pid = item.id_producto || item.id;
    const product = products.find(p => (p.id_producto || p.id) === pid) || item;
    const mayorista = Number(product.mayoreo || product.mayorista || 0);

    if (!mayorista) {
      showAlert({ title: "Aviso", message: "Este producto no tiene precio mayorista." });
      return;
    }

    // Toggle: if current price is equal to wholesale price (approx), switch back to retail
    const currentPrice = Number(item.precio_venta || 0);
    const isWholesaleConfigured = Math.abs(currentPrice - mayorista) < 0.01;

    // Retail price fallback: product.venta, product.precio, or current item price if we are not wholesale
    const retailPrice = Number(product.venta || product.precio || (isWholesaleConfigured ? item.originalPrice : item.precio_venta) || 0);

    const newPrice = isWholesaleConfigured ? retailPrice : mayorista;

    const newCart = cart.map(i => (i.id_producto || i.id) === pid ? { ...i, precio_venta: newPrice } : i);
    updateActiveCart(newCart);

    if (isWholesaleConfigured) {
      showAlert({ title: "Precio Revertido", message: "Se ha restablecido el precio regular." });
    } else {
      showAlert({ title: "Precio Mayorista", message: "✅ ACTIVADO Precio Mayorista" });
    }
  };

  const handleItemDiscount = (val, type) => {
    const item = modal.data?.item;
    if (!item) return;

    const pid = item.id_producto || item.id;
    let newPrice = item.precio_venta;
    const value = parseFloat(val);

    if (isNaN(value) || value < 0) {
      showAlert({ title: "Valor Inválido", message: "Ingrese un valor de descuento válido." });
      return;
    }

    if (type === 'percentage') {
      newPrice = newPrice - (newPrice * (value / 100));
    } else {
      newPrice = newPrice - value;
    }

    // Cost check
    const costo = item.costo || item.raw?.costo || 0;
    if (newPrice < costo) {
      showAlert({ title: "Precio Inválido", message: `El descuento deja el precio(C$${newPrice.toFixed(2)}) por debajo del costo.` });
      return;
    }

    const newCart = cart.map(i => (i.id_producto || i.id) === pid ? { ...i, precio_venta: newPrice } : i);
    updateActiveCart(newCart);
    closeModal();
  };

  // Handler for global wholesale price toggle
  const toggleWholesalePrice = () => {
    let updatedCount = 0;
    const newCart = cart.map(item => {
      const product = products.find(p => (p.id_producto || p.id) === (item.id_producto || item.id));
      if (!product) return item;

      const mayorista = Number(product.mayoreo || product.mayorista || 0);
      if (!mayorista) return item;

      const currentPrice = Number(item.precio_venta || 0);
      const isCurrentlyWholesale = Math.abs(currentPrice - mayorista) < 0.01;

      const retailPrice = Number(product.venta || product.precio || item.originalPrice || item.precio_venta || 0);
      const targetPrice = isCurrentlyWholesale ? retailPrice : mayorista;

      // Only update if price actually changes
      if (Math.abs(currentPrice - targetPrice) > 0.01) {
        updatedCount++;
        return { ...item, precio_venta: targetPrice };
      }
      return item;
    });

    if (updatedCount > 0) {
      updateActiveCart(newCart);
      const firstChanged = newCart.find((item, i) => Math.abs(item.precio_venta - (cart[i]?.precio_venta || 0)) > 0.01);
      const product = products.find(p => (p.id_producto || p.id) === (firstChanged?.id_producto || firstChanged?.id));
      const isNowWholesale = product && Math.abs(firstChanged.precio_venta - Number(product.mayoreo || product.mayorista || 0)) < 0.01;

      showAlert({
        title: "Precio Actualizado",
        message: `${isNowWholesale ? "ACTIVADO" : "DESACTIVADO"} precio mayorista en ${updatedCount} producto(s).`
      });
    } else {
      showAlert({ title: "Sin Cambios", message: "No hay productos con precio mayorista disponible o ya están aplicados." });
    }
  };

  // Handler for discount
  const applyDiscount = (discountData) => {
    updateActiveOrder('discount', discountData);
    closeModal();
  };

  /* -----------------------------------------------------------------
   * VISTA DE CAJA CERRADA
   * ----------------------------------------------------------------- */
  if (!isCajaOpen) {
    return (
      <S.PageWrapper style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <FaLock size={50} color="#cbd5e1" style={{ marginBottom: '1rem' }} />
        <h1 style={{ color: '#64748b', margin: '0 0 0.5rem 0' }}>Caja Cerrada</h1>
        <p style={{ color: '#94a3b8', marginBottom: '1.5rem' }}>Debes realizar la apertura de caja para procesar ventas.</p>
        <S.Button primary onClick={() => openModal('caja')}><FaKeyboard /> Abrir Caja (F9)</S.Button>
        {modal.name === 'caja' && (
          <CajaModal
            isOpen={true}
            onClose={closeModal}
            currentUser={currentUser}
            isCajaOpen={isCajaOpen}
            session={cajaSession}
            isAdmin={isAdmin}
            showAlert={showAlert}
            showConfirmation={showConfirmation}
            initialTasaDolar={tasaDolar}
            onOpenCaja={async (montoInicial, tasa) => {
              try {
                const newSession = await api.openCajaSession({
                  userId,
                  openedAt: new Date().toISOString(),
                  openedBy: { id: userId, name: currentUser?.nombre || currentUser?.nombre_usuario },
                  initialAmount: montoInicial,
                  tasaDolar: tasa
                }, token);

                // Strict Sync:
                await refreshSession(); // Gets the new session with ID and Tasa
                closeModal();
              } catch (e) {
                showAlert({ title: 'Error', message: 'No se pudo abrir la caja en el servidor.' });
              }
            }}
            onCloseCaja={async (montoCounted) => {
              try {
                const closed = await api.closeCajaSession({
                  userId,
                  closedAt: new Date().toISOString(),
                  closedBy: { id: userId, name: currentUser?.nombre || currentUser?.nombre_usuario },
                  countedAmount: montoCounted,
                  notes: 'Cierre desde POS'
                }, token);

                // Strict Sync:
                await refreshSession(); // Should return null/closed
                closeModal();
                showAlert({ title: 'Caja Cerrada', message: 'La sesión se ha cerrado y guardado correctamente.' });
              } catch (e) {
                console.error(e);
                // NO ZOMBIE RECOVERY. Server error is displayed.
                showAlert({ title: 'Error', message: 'Error cerrando caja en servidor: ' + (e.message || 'Desconocido') });
              }
            }}
          />
        )}
      </S.PageWrapper>
    );
  }

  /* -----------------------------------------------------------------
   * RENDER PRINCIPAL POS
   * ----------------------------------------------------------------- */
  return (
    <S.PageWrapper>
      <S.HeaderActions>
        <S.BackButton to="/dashboard" style={{ padding: '6px 10px', fontSize: '0.88rem' }}>
          <FaArrowLeft /> <span className="pos-brand-title" style={{ marginLeft: 4 }}>Regresar</span>
        </S.BackButton>
        <div
          onClick={handleSecretTrigger}
          style={{
            fontWeight: '800',
            letterSpacing: '1px',
            userSelect: 'none',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 4
          }}
          title=""
        >
          <span className="pos-brand-title">SISTEMA</span>
          <span style={{ cursor: 'pointer' }}>POS</span>
        </div>
        <div className="right-actions">
          <S.Button secondary onClick={refreshData} title="Sincronizar" style={{ padding: '6px 8px', fontSize: '0.85rem' }}>
            <FaSync />
          </S.Button>
          <S.Button
            secondary
            onClick={() => {
              if (!requireActionPermission('pos.historial_ventas', 'Ver Historial de Ventas en POS')) return;
              openModal('salesHistory');
            }}
            title="Historial de Ventas"
            style={{ padding: '6px 8px', fontSize: '0.85rem', opacity: hasPermission('pos.historial_ventas') ? 1 : 0.65 }}
          >
            <FaHistory />
          </S.Button>
          <S.Button
            secondary
            onClick={() => {
              if (!requireActionPermission('caja.movimientos', 'Registrar Entrada de Efectivo en Caja')) return;
              openModal('cashEntry');
            }}
            title="Entrada de Dinero"
            style={{ padding: '6px 8px', fontSize: '0.85rem', opacity: hasPermission('caja.movimientos') ? 1 : 0.65 }}
          >
            <FaArrowDown color="#10b981" />
          </S.Button>
          <S.Button
            secondary
            onClick={() => {
              if (!requireActionPermission('caja.movimientos', 'Registrar Salida / Gasto de Efectivo en Caja')) return;
              openModal('cashExit');
            }}
            title="Salida de Dinero"
            style={{ padding: '6px 8px', fontSize: '0.85rem', opacity: hasPermission('caja.movimientos') ? 1 : 0.65 }}
          >
            <FaArrowUp color="#ef4444" />
          </S.Button>
          <S.Button
            secondary
            onClick={async () => {
              if (!requireActionPermission('caja.abrir_cerrar', 'Abrir / Cerrar y Arquear Turno de Caja')) return;
              if (isCajaOpen && userId) {
                try {
                  await api.dedupCajaSession(userId, token);
                  await refreshSession();
                } catch (e) { console.error('dedup error:', e); }
              }
              openModal('caja');
            }}
            style={{ padding: '6px 9px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px', opacity: hasPermission('caja.abrir_cerrar') ? 1 : 0.65 }}
          >
            <FaLock /> <span className="pos-brand-title">{currentUser?.nombre_usuario || 'Caja'}</span>
          </S.Button>
        </div>
      </S.HeaderActions>

      <S.PageContentWrapper>
        {/* PANEL IZQUIERDO: PRODUCTOS */}
        <S.MainPanel>
          <ProductPanel
            products={products}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            searchType={searchType}
            setSearchType={setSearchType}
            onProductClick={(p) => handleAddToCart(p, 1)}
            cartItems={cart}
            inputRef={searchRef}
            reservedStock={reservedStock} // Pass the reservation map
          />
        </S.MainPanel>

        {/* PANEL DERECHO: CARRITO / TICKETS */}
        <S.CartPanel isOpen={isMobileCartOpen}>
          <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexShrink: 0 }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.15rem' }}>
                <FaShoppingCart color="#2563eb" /> Carrito
              </h3>
              <S.Button secondary onClick={() => setIsMobileCartOpen(false)} style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
                <FaTimes /> Cerrar
              </S.Button>
            </div>

            {/* Gestión de Multi-Tickets */}
            <S.TicketContainer>
              {orders.map(o => (
                <S.Button
                  key={o.id}
                  primary={o.id === activeOrderId}
                  secondary={o.id !== activeOrderId}
                  onClick={() => setActiveOrderId(o.id)}
                  onDoubleClick={() => openModal('renameTicket')}
                  style={{ fontSize: '0.75rem', padding: '6px 10px', display: 'flex', alignItems: 'center', gap: '5px' }}
                >
                  {o.name}
                  <span
                    style={{ marginLeft: 5, fontWeight: 'bold', cursor: 'pointer' }}
                    onClick={(e) => { e.stopPropagation(); handleRemoveOrder(o.id); }}
                  >
                    ×
                  </span>
                </S.Button>
              ))}
              <S.Button secondary onClick={handleNewOrder} title="Nuevo Ticket"><FaPlus /></S.Button>
            </S.TicketContainer>

            {/* Action Buttons for Cart Management */}
            <div style={{ display: 'flex', gap: '6px', marginTop: '0.75rem', flexWrap: 'wrap' }}>
              <S.Button
                secondary
                onClick={() => {
                  if (!requireActionPermission('pos.descuentos', 'Aplicar Precio Mayorista en Carrito')) return;
                  toggleWholesalePrice();
                }}
                title="Cambiar a Precio Mayorista"
                disabled={cart.length === 0}
                style={{ flex: 1, fontSize: '0.75rem', padding: '8px', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'center', opacity: hasPermission('pos.descuentos') ? 1 : 0.65 }}
              >
                <FaTag size={12} /> Mayorista {!hasPermission('pos.descuentos') && '🔒'}
              </S.Button>
              <S.Button
                secondary
                onClick={() => {
                  if (!requireActionPermission('pos.descuentos', 'Aplicar Descuento a la Venta')) return;
                  openModal('discount');
                }}
                title="Aplicar Descuento"
                disabled={cart.length === 0}
                style={{ flex: 1, fontSize: '0.75rem', padding: '8px', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'center', opacity: hasPermission('pos.descuentos') ? 1 : 0.65 }}
              >
                <FaPercentage size={12} /> Descuento {!hasPermission('pos.descuentos') && '🔒'}
              </S.Button>
            </div>

            {/* Lista de Items en Carrito */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', margin: '0.5rem 0', paddingRight: '4px', WebkitOverflowScrolling: 'touch' }}>
              <AnimatePresence>
                {cart.length === 0 ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ textAlign: 'center', color: '#94a3b8', marginTop: '2rem' }}>
                    Selecciona productos para vender
                  </motion.div>
                ) : (
                  cart.map(item => (
                    <S.CartItemWrapper
                      as={motion.div}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.15 }}
                      key={item.id_producto || item.id}
                      style={{ margin: '0 0 8px 0', padding: '10px' }}
                    >
                      <div style={{ flex: 1, minWidth: 0, paddingRight: '8px' }}>
                        <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.nombre}</div>
                        <div style={{ fontSize: '0.78rem', fontWeight: 'bold', color: '#334155' }}>{item.codigo}</div>
                        <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '2px' }}>
                          Unit: C$ {fmt(item.precio_venta)}
                        </div>
                        <div style={{ fontSize: '0.92rem', fontWeight: '900', color: '#15803d', marginTop: '1px' }}>
                          Total: C$ {fmt(Number(item.quantity || 1) * Number(item.precio_venta || 0))}
                        </div>
                        <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                          <S.RoundBtn
                            title="Editar Precio"
                            onClick={() => {
                              if (!requireActionPermission('pos.descuentos', 'Modificar Precio Unitario de Producto')) return;
                              openModal('editPrice', { item });
                            }}
                          >
                            <FaPencilAlt size={10} />
                          </S.RoundBtn>
                          <S.RoundBtn
                            title="Precio Mayorista"
                            onClick={() => {
                              if (!requireActionPermission('pos.descuentos', 'Aplicar Precio Mayorista al Producto')) return;
                              handleItemWholesale(item);
                            }}
                          >
                            <FaTag size={10} />
                          </S.RoundBtn>
                          <S.RoundBtn
                            title="Descuento Item"
                            onClick={() => {
                              if (!requireActionPermission('pos.descuentos', 'Aplicar Descuento por Producto')) return;
                              openModal('itemDiscount', { item });
                            }}
                          >
                            <FaPercentage size={10} />
                          </S.RoundBtn>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        <S.QtyControl style={{ padding: '2px' }}>
                          <S.RoundBtn onClick={() => handleUpdateCartQuantity(item.id_producto || item.id, item.quantity - 1)}><FaMinus size={9} /></S.RoundBtn>
                          <span style={{ fontWeight: 800, minWidth: 22, textAlign: 'center', fontSize: '0.95rem', color: '#0f172a' }}>{item.quantity}</span>
                          <S.RoundBtn onClick={() => handleUpdateCartQuantity(item.id_producto || item.id, item.quantity + 1)}><FaPlus size={9} /></S.RoundBtn>
                        </S.QtyControl>
                        <S.RoundBtn onClick={() => { playDeleteSound(); updateActiveCart(cart.filter(x => (x.id_producto || x.id) !== (item.id_producto || item.id))); }} style={{ background: '#fef2f2', color: '#ef4444' }}><FaTrashAlt size={12} /></S.RoundBtn>
                      </div>
                    </S.CartItemWrapper>
                  ))
                )}
              </AnimatePresence>
            </div>

            {/* Totales y Botón Cobrar (Sticky footer) */}
            <div style={{ borderTop: '2px solid #e2e8f0', paddingTop: '0.6rem', marginTop: 'auto', flexShrink: 0, background: '#ffffff', paddingBottom: 'calc(10px + env(safe-area-inset-bottom, 0px))' }}>
              <S.TotalsRow style={{ padding: '3px 8px' }}><span>Subtotal</span><span>C$ {fmt(subtotal)}</span></S.TotalsRow>
              <S.TotalsRow style={{ color: '#ef4444', padding: '3px 8px' }}><span>Descuento</span><span>- C$ {fmt(discountAmount)}</span></S.TotalsRow>
              <S.TotalsRow className="grand-total" style={{ fontSize: '1.35rem', marginTop: '2px', padding: '6px 8px 4px 8px' }}>
                <span>TOTAL</span><span>C$ {fmt(total)}</span>
              </S.TotalsRow>

              <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                <S.Button
                  secondary
                  style={{ flex: 1, padding: '12px 6px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '5px', justifyContent: 'center' }}
                  onClick={() => {
                    if (!requireActionPermission('pedidos_apartados.gestionar', 'Crear Proforma / Cotización')) return;
                    openModal('proformaName');
                  }}
                >
                  <FaFileInvoice /> Proforma
                </S.Button>

                <S.Button
                  primary
                  style={{ flex: 2, padding: '14px 10px', fontSize: '1.15rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', opacity: hasPermission('pos.cobrar') ? 1 : 0.7 }}
                  onClick={() => {
                    if (!requireActionPermission('pos.cobrar', 'Facturar y Cobrar Venta en POS')) return;
                    openModal('payment', { total });
                  }}
                  disabled={cart.length === 0}
                >
                  $ COBRAR (F2) {!hasPermission('pos.cobrar') && '🔒'}
                </S.Button>
              </div>
            </div>
          </div>
        </S.CartPanel>

        <S.MobileCartToggle onClick={() => setIsMobileCartOpen(true)}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ background: '#3b82f6', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>
              {cart.reduce((a, c) => a + (c.quantity || 0), 0)}
            </div>
            <span>Ver Venta</span>
          </div>
          <span>C$ {fmt(total)}</span>
        </S.MobileCartToggle>

      </S.PageContentWrapper>

      {/* Modales y Alertas */}
      <AnimatePresence>
        {alert.isOpen && (
          <S.ModalOverlay onClick={closeAlert}>
            <S.ModalContent onClick={e => e.stopPropagation()} style={{ maxWidth: '380px', textAlign: 'center' }}>
              <h2 style={{ marginTop: 0 }}>{alert.title}</h2>
              <p style={{ color: '#475569' }}>{alert.message}</p>
              <S.Button primary onClick={closeAlert} style={{ width: '100%', marginTop: '1rem' }}>Entendido</S.Button>
            </S.ModalContent>
          </S.ModalOverlay>
        )}

        {confirmation.isOpen && (
          <S.ModalOverlay onClick={closeConfirmation}>
            <S.ModalContent onClick={e => e.stopPropagation()} style={{ maxWidth: '380px', textAlign: 'center' }}>
              <h2 style={{ marginTop: 0 }}>{confirmation.title}</h2>
              <p style={{ color: '#475569' }}>{confirmation.message}</p>
              <div style={{ display: 'flex', gap: '10px', marginTop: '1rem' }}>
                <S.Button onClick={closeConfirmation} style={{ flex: 1 }}>Cancelar</S.Button>
                <S.Button primary onClick={() => { confirmation.onConfirm?.(); closeConfirmation(); }} style={{ flex: 1 }}>Confirmar</S.Button>
              </div>
            </S.ModalContent>
          </S.ModalOverlay>
        )}

        {modal.name === 'payment' && (
          <PaymentModal
            isOpen={true}
            onClose={closeModal}
            total={modal.data.total}
            onFinishSale={handleFinishSale} // Corrected prop name
            tasaDolar={tasaDolar}
            clientes={clients || []} // Pass clients from auth context
            users={allUsers}
            empleados={empleados} // NUEVO: Pasar empleados al modal
            initialClientId={activeOrder?.clientId}
            showAlert={showAlert} // Pass alert handler
          />
        )}

        {modal.name === 'caja' && (
          <CajaModal
            isOpen={true}
            onClose={closeModal}
            currentUser={currentUser}
            isCajaOpen={isCajaOpen}
            session={cajaSession}
            isAdmin={isAdmin}
            clients={clients || []} // Pass clients for name resolution
            showAlert={showAlert}
            showConfirmation={showConfirmation}
            initialTasaDolar={tasaDolar}
            onOpenCaja={async (montoInicial, tasa) => {
              try {
                const newSession = await api.openCajaSession({
                  userId,
                  openedAt: new Date().toISOString(),
                  openedBy: { id: userId, name: currentUser?.nombre_usuario },
                  initialAmount: montoInicial,
                  tasaDolar: tasa
                }, token);

                // Strict Sync:
                await refreshSession();
                closeModal();
              } catch (e) {
                showAlert({ title: 'Error', message: 'No se pudo abrir la caja en el servidor.' });
              }
            }}
            onCloseCaja={async (montoCounted) => {
              try {
                await api.closeCajaSession({
                  userId,
                  closedAt: new Date().toISOString(),
                  closedBy: { id: userId, name: currentUser?.nombre_usuario },
                  countedAmount: montoCounted,
                  notes: 'Cierre desde POS'
                }, token);

                // Strict Sync:
                await refreshSession();
                closeModal();
                showAlert({ title: 'Caja Cerrada', message: 'La sesión se ha cerrado y guardado correctamente.' });
              } catch (e) {
                console.error(e);
                showAlert({ title: 'Error', message: 'Error cerrando caja en servidor.' });
              }
            }}
          />
        )}

        {modal.name === 'salesHistory' && (
          <SalesHistoryModal
            isOpen={true}
            onClose={closeModal}
            dailySales={[]}
            loadSales={async (date, clientId) => {
              try {
                // Correctly call fetchSales from api.js with (token, { date, clientId })
                const data = await api.fetchSales(token, { date, clientId });
                return data || [];
              } catch (error) {
                console.error('Error loading sales:', error);
                return [];
              }
            }}
            isAdmin={isAdmin}
            users={allUsers} // Fixed: Pass ALL users so history shows seller names
            clients={clients || []} // Pass clients from auth context
            onReprintTicket={(sale) => {
              setShouldAutoTriggerPrint(false); // Reprint: no auto-trigger
              setTicketData(sale); // Open TicketModal for reprint
            }}
            onCancelSale={async (sale) => {
              try {
                // Determine sale ID whether passing object or just ID (legacy safety)
                const saleId = sale?.id || sale;
                await api.cancelSale(saleId, token);
                showAlert({ title: "Venta Cancelada", message: `La venta #${saleId} ha sido cancelada exitosamente.` });

                // --- CRITICAL UPDATE: Update Caja with Cancellation ---
                if (isCajaOpen && cajaSession && typeof sale === 'object') {
                  // Calculate amount to deduct (similar to logic in backend or return)
                  // We assume we revert the CASH portion. Or if it was all cash, revert all.
                  // SafeParse payment details
                  let detalles = typeof sale.pagoDetalles === 'string'
                    ? JSON.parse(sale.pagoDetalles || '{}')
                    : (sale.pagoDetalles || {});

                  // Check how much cash was actually in the box for this sale
                  // If 'ingresoCaja' exists, use it. Otherwise calculate.
                  let cashToRevert = Number(detalles.ingresoCaja || 0);

                  // Fallback if ingresoCaja not set but efectivo is
                  if (!cashToRevert && detalles.efectivo) {
                    cashToRevert = Number(detalles.efectivo);
                    // If there was change given, net might be less? 
                    // Usually 'ingresoCaja' = efectivo - cambio. 
                    // If only 'efectivo' is stored, we might assume it's the net paid?
                    // Let's safe bet on totalVenta if it was a cash sale.
                  }

                  // If logic is ambiguous, default to Sale Total if it was CASH/CONTADO
                  const isCredit = detalles.credito > 0;
                  if (cashToRevert === 0 && !isCredit && sale.totalVenta) {
                    cashToRevert = Number(sale.totalVenta);
                  }

                  // Don't deduct if it was purely credit or transfer (unless transfer is counted in box? Usually not physical)
                  // We only deduct PHYSICAL CASH.
                  if (cashToRevert > 0) {
                    const cancelTx = {
                      type: 'cancelacion',
                      amount: -cashToRevert,
                      at: new Date().toISOString(),
                      userId,
                      userName: currentUser?.nombre_usuario || 'Caja',
                      note: `Cancelación Venta #${saleId}`,
                      pagoDetalles: { efectivo: cashToRevert, ingresoCaja: -cashToRevert },
                      id: 'CANCEL-' + Date.now()
                    };

                    // Persistir en servidor + refrescar
                    await api.addCajaTx({ userId, tx: cancelTx }, token);
                    await refreshSession();
                  }
                }
                // -----------------------------------------------------

              } catch (error) {
                console.error('Cancel error:', error);
                showAlert({ title: "Error", message: "No se pudo cancelar la venta: " + (error.message || 'Error desconocido') });
                throw error;
              }
            }}
            onReturnItem={async (sale, item, qty) => {
              try {
                // GUARD: Verificar si hay suficiente efectivo para la devolución
                const unitPrice = item.precio || item.precio_venta || 0;
                const refundAmount = unitPrice * qty;

                if (isCajaOpen && cajaSession) {
                  const cajaDisponible = currentStats.efectivoEsperadoCordobas || 0;
                  if (refundAmount > cajaDisponible) {
                    showAlert({
                      title: "⚠️ No se puede devolver",
                      message: `No hay suficiente efectivo en caja para esta devolución.\n\nMonto a devolver: C$${refundAmount.toFixed(2)}\nEfectivo disponible: C$${cajaDisponible.toFixed(2)}`,
                      type: 'error'
                    });
                    return;
                  }
                }

                // 1. Call Backend API to process return logic
                const payload = {
                  originalSaleId: sale.id,
                  item: item,
                  quantity: qty,
                  userId
                };
                await api.returnItem(payload, token);

                // 2. refundAmount ya calculado arriba en el guard

                // 3. Update Caja Session locally to reflect cash outflow (Return)
                if (isCajaOpen && cajaSession) {
                  const refundTransaction = {
                    type: 'devolucion',
                    amount: -refundAmount, // Negative amount for deduction
                    at: new Date().toISOString(),
                    userId,
                    userName: currentUser?.nombre_usuario || 'Caja',
                    note: `Devolución: ${qty}x ${item.nombre}`,
                    pagoDetalles: { efectivo: -refundAmount, ingresoCaja: -refundAmount, totalVenta: -refundAmount },
                    id: 'REFUND-' + Date.now()
                  };
                  // Persistir en servidor + refrescar
                  await api.addCajaTx({ userId, tx: refundTransaction }, token);
                  await refreshSession();

                  showAlert({ title: "Devolución Exitosa", message: `Devolución registrada en sistema y C$${refundAmount.toFixed(2)} descontados de caja.` });
                } else {
                  showAlert({ title: "Devolución Exitosa (Caja Cerrada)", message: "Devolución registrada, pero NO se descontó de caja porque está cerrada." });
                }

              } catch (error) {
                console.error('Return error:', error);
                showAlert({ title: "Error", message: "Error al procesar devolución: " + (error.message || 'Error desconocido') });
                throw error;
              }
            }}
            onAbonoSuccess={() => {
              console.log('Abono success');
            }}
            empleados={empleados}
          />
        )}

        {/* Ticket Modal for Printing */}
        {ticketData && (
          <TicketModal
            isOpen={true}
            transaction={ticketData}
            onClose={() => {
              const wasAutoPrint = shouldAutoTriggerPrint;
              setTicketData(null);
              setShouldAutoTriggerPrint(false);
              if (wasAutoPrint) {
                showAlert({ title: "✅ ¡Venta Realizada con Éxito!", message: "El ticket se envió a imprimir correctamente." });
              }
            }}
            autoTriggerPrint={shouldAutoTriggerPrint}
            showAlert={showAlert}
            clients={clients}
            users={[user]}
            currentUser={user}
          />
        )}

        {modal.name === 'proformaName' && (
          <PromptModal
            isOpen={true}
            onClose={closeModal}
            title="Datos de Proforma"
            fields={[{ name: 'name', label: 'A nombre de:', type: 'text', placeholder: 'Nombre del Cliente (Opcional)' }]}
            onSubmit={(values) => {
              closeModal();
              setTimeout(() => openModal('proforma', { proformaFor: values.name }), 200);
            }}
            icon={<FaFileInvoice color="#0b72b9" />}
          />
        )}

        {modal.name === 'proforma' && (
          <ProformaModal
            isOpen={true}
            onClose={closeModal}
            cart={cart}
            total={total}
            subtotal={subtotal}
            discount={discountAmount}
            proformaFor={modal.data?.proformaFor}
            currentUser={currentUser}
          />
        )}

        {modal.name === 'cashEntry' && (
          <PromptModal
            isOpen={true}
            onClose={closeModal}
            title="Entrada de Dinero"
            fields={[
              { name: 'amount', label: 'Monto (C$)', type: 'number', placeholder: '0.00' },
              { name: 'note', label: 'Motivo', type: 'text', placeholder: 'Descripción de la entrada' }
            ]}
            onSubmit={(values) => processCashTransaction('entrada', values.amount, values.note)}
            icon={<FaMoneyBillWave color="#10b981" />}
          />
        )}

        {modal.name === 'cashExit' && (
          <PromptModal
            isOpen={true}
            onClose={closeModal}
            title="Salida de Dinero"
            fields={[
              { name: 'amount', label: 'Monto (C$)', type: 'number', placeholder: '0.00' },
              { name: 'note', label: 'Motivo', type: 'text', placeholder: 'Descripción de la salida' }
            ]}
            onSubmit={(values) => processCashTransaction('salida', values.amount, values.note)}
            icon={<FaMoneyBillWave color="#ef4444" />}
          />
        )}

        {modal.name === 'renameTicket' && (
          <PromptModal
            isOpen={true}
            onClose={closeModal}
            title="Renombrar Ticket"
            fields={[
              { name: 'name', label: 'Nuevo Nombre', type: 'text', defaultValue: activeOrder?.name || 'Ticket' }
            ]}
            onSubmit={(values) => renameTicket(values.name)}
            icon={<FaEdit color="#2563eb" />}
          />
        )}

        {modal.name === 'editPrice' && (
          <PromptModal
            isOpen={true}
            onClose={closeModal}
            title="Editar Precio"
            fields={[
              {
                name: 'price',
                label: `Nuevo Precio(C$)[Costo: C$${(modal.data?.item?.costo || 0).toFixed(2)}]`,
                type: 'number',
                defaultValue: modal.data?.item?.precio_venta
              }
            ]}
            onSubmit={(values) => handleUpdateItemPrice(values.price)}
            icon={<FaPencilAlt color="#f59e0b" />}
          />
        )}

        {modal.name === 'itemDiscount' && (
          <PromptModal
            isOpen={true}
            onClose={closeModal}
            title="Descuento al Producto"
            fields={[
              {
                name: 'type', label: 'Tipo', type: 'select', options: [
                  { value: 'fixed', label: 'Monto Fijo (C$)' },
                  { value: 'percentage', label: 'Porcentaje (%)' }
                ], defaultValue: 'fixed'
              },
              { name: 'value', label: 'Valor', type: 'number', placeholder: '0.00' }
            ]}
            onSubmit={(values) => handleItemDiscount(values.value, values.type)}
            icon={<FaPercentage color="#2563eb" />}
          />
        )}

        {modal.name === 'discount' && (
          <PromptModal
            isOpen={true}
            onClose={closeModal}
            title="Aplicar Descuento"
            fields={[
              {
                name: 'type', label: 'Tipo', type: 'select', options: [
                  { value: 'fixed', label: 'Monto Fijo (C$)' },
                  { value: 'percentage', label: 'Porcentaje (%)' }
                ], defaultValue: 'fixed'
              },
              { name: 'value', label: 'Valor', type: 'number', placeholder: '0.00' }
            ]}
            onSubmit={(values) => {
              const discountData = {
                type: values.type,
                value: parseFloat(values.value) || 0
              };
              applyDiscount(discountData);
            }}
            icon={<FaPercentage color="#2563eb" />}
          />
        )}

        <ConfirmationModal
          isOpen={confirmation.isOpen}
          onClose={closeConfirmation}
          title={confirmation.title}
          message={confirmation.message}
          onConfirm={() => {
            if (confirmation.onConfirm) confirmation.onConfirm();
            closeConfirmation();
          }}
        />

        {modal.name === 'pinPrompt' && (
          <PromptModal
            isOpen={true}
            onClose={closeModal}
            title="Acceso Restringido"
            fields={[{ name: 'pin', label: 'PIN de Seguridad', type: 'password', autoFocus: true }]}
            onSubmit={(values) => {
              if (String(values?.pin || '').trim() === '111987') {
                closeModal();
                modal.data?.action?.();
              } else {
                showAlert({ title: 'Error', message: 'PIN Incorrecto', type: 'error' });
              }
            }}
            icon={<FaLock color="#dc3545" />}
          />
        )}

        {secretModalOpen && (
          <SecretAdjustModal
            isOpen={true}
            onClose={() => setSecretModalOpen(false)}
            session={cajaSession}
            currentStats={currentStats}
            onConfirm={handleSecretAdjust}
          />
        )}
      </AnimatePresence>

      {/* Botón flotante para móviles */}
      <S.MobileCartToggle onClick={() => setIsMobileCartOpen(true)}>
        <span>🛒 Carrito ({cart.length})</span>
        <span style={{ fontWeight: 'bold' }}>C$ {fmt(total)}</span>
      </S.MobileCartToggle>
    </S.PageWrapper>
  );
};

export default POS;