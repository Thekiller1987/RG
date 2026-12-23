import React, { useState, useEffect, useMemo, useCallback, useDeferredValue } from 'react';
import ReactDOM from 'react-dom';
import styled, { keyframes } from 'styled-components';
import {
  FaFileInvoiceDollar, FaShoppingCart, FaSearch, FaPlus, FaMinus, FaTrash,
  FaPrint, FaFilePdf, FaExchangeAlt, FaBan, FaTimes, FaSpinner, FaRoute,
  FaTags, FaCheckCircle, FaClipboardList, FaBoxOpen, FaExclamationTriangle,
  FaUserTie, FaChartBar
} from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import * as api from '../../service/api';
import { rankItems } from '../../utils/searchEngine';
import { printWholesaleThermal80mm, exportWholesaleDocumentPDF } from '../../utils/wholesalePrintUtils';
import WholesaleReportsSubTab from './WholesaleReportsSubTab';

/* =========================================================================
   ESTILOS (Consistentes con Fases 1 y 2)
========================================================================= */

const Spin = styled(FaSpinner)`
  animation: ${keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`} 0.8s linear infinite;
`;

const SubHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 1.15rem;
`;

const Segmented = styled.div`
  display: inline-flex;
  background: #e2e8f0;
  padding: 4px;
  border-radius: 12px;
  gap: 4px;
`;

const SegBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 16px;
  border-radius: 9px;
  border: none;
  font-weight: 700;
  font-size: 0.86rem;
  cursor: pointer;
  background: ${p => (p.$active ? '#ffffff' : 'transparent')};
  color: ${p => (p.$active ? '#6d28d9' : '#475569')};
  box-shadow: ${p => (p.$active ? '0 2px 5px rgba(15,23,42,0.08)' : 'none')};
  transition: all 0.15s;
`;

const PosLayout = styled.div`
  display: grid;
  grid-template-columns: 1fr 410px;
  gap: 1.25rem;
  align-items: start;

  @media (max-width: 1080px) {
    grid-template-columns: 1fr;
  }
`;

const Panel = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.2rem;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
`;

const SearchWrap = styled.div`
  position: relative;
  flex: 1;
  min-width: 220px;

  svg {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
  }

  input {
    width: 100%;
    box-sizing: border-box;
    padding: 9px 12px 9px 36px;
    border: 1.5px solid #cbd5e1;
    border-radius: 10px;
    font-size: 0.9rem;
    background: #f8fafc;
    outline: none;

    &:focus {
      background: #ffffff;
      border-color: #7c3aed;
      box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.12);
    }
  }
`;

const SelectInput = styled.select`
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  border: 1.5px solid #cbd5e1;
  border-radius: 10px;
  background: #f8fafc;
  color: #0f172a;
  font-size: 0.9rem;
  font-weight: 600;
  outline: none;
  cursor: pointer;

  &:focus {
    background: #ffffff;
    border-color: #7c3aed;
  }
`;

const ProductList = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 4px;
`;

const ProdCard = styled.button`
  text-align: left;
  background: #ffffff;
  border: 1.5px solid ${p => (p.$inCart ? '#a78bfa' : '#e2e8f0')};
  border-radius: 12px;
  padding: 10px 12px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 5px;
  transition: all 0.15s;

  &:hover {
    border-color: #7c3aed;
    background: #faf9ff;
    transform: translateY(-1px);
  }
`;

const ProdTitle = styled.div`
  font-weight: 700;
  font-size: 0.85rem;
  color: #0f172a;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  word-break: break-word;
`;

const Num = styled.span`
  font-variant-numeric: tabular-nums;
`;

const CartItemRow = styled.div`
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: #f8fafc;
`;

const QtyBtn = styled.button`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    border-color: #7c3aed;
    color: #6d28d9;
  }
`;

const Btn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 10px 14px;
  border-radius: 10px;
  font-weight: 700;
  font-size: 0.88rem;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s;

  ${p => p.$variant === 'invoice' && `
    background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%);
    color: #ffffff;
    &:hover:not(:disabled) { box-shadow: 0 8px 18px -4px rgba(124,58,237,0.35); transform: translateY(-1px); }
  `}
  ${p => p.$variant === 'proforma' && `
    background: #fffbeb;
    color: #b45309;
    border-color: #fcd34d;
    &:hover:not(:disabled) { background: #fef3c7; }
  `}
  ${p => p.$variant === 'success' && `
    background: #16a34a;
    color: #ffffff;
    &:hover:not(:disabled) { background: #15803d; }
  `}
  ${p => p.$variant === 'danger' && `
    background: #fef2f2;
    color: #dc2626;
    border-color: #fecaca;
    &:hover:not(:disabled) { background: #fee2e2; }
  `}
  ${p => p.$variant === 'ghost' && `
    background: #ffffff;
    color: #334155;
    border-color: #cbd5e1;
    &:hover:not(:disabled) { background: #f8fafc; border-color: #94a3b8; }
  `}

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const TableWrap = styled.div`
  width: 100%;
  overflow-x: auto;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
`;

const DocsTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  min-width: 880px;

  th {
    background: #f8fafc;
    color: #475569;
    font-size: 0.74rem;
    font-weight: 800;
    text-transform: uppercase;
    padding: 11px 10px;
    text-align: left;
    border-bottom: 1px solid #e2e8f0;
    white-space: nowrap;
  }

  td {
    padding: 10px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 0.86rem;
    color: #1e293b;
    vertical-align: middle;
  }

  tbody tr:hover {
    background: #fafbff;
  }
`;

/* --- PORTAL MODALS --- */
const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(5px);
  z-index: 2600;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem 1rem;
  overflow-y: auto;
`;

const ModalShell = styled.div`
  background: #ffffff;
  width: 100%;
  max-width: ${p => p.$maxWidth || '520px'};
  border-radius: 20px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 25px 60px -12px rgba(0, 0, 0, 0.32);
`;

const ModalHeader = styled.div`
  padding: 1.35rem 1.5rem 1rem;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
`;

const ModalBody = styled.div`
  padding: 1.25rem 1.5rem 1.4rem;
  overflow-y: auto;
  flex: 1;
`;

const ModalFooter = styled.div`
  padding: 1rem 1.5rem 1.2rem;
  border-top: 1px solid #f1f5f9;
  background: #f8fafc;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
`;

const fmtC = (n) =>
  `C$ ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDateTime = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-NI', {
    timeZone: 'America/Managua',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const getTierPrice = (product, tier) => {
  if (tier === 'A') return Number(product.precio_mayorista_a || 0);
  if (tier === 'B') return Number(product.precio_mayorista_b || 0);
  return Number(product.precio_mayorista_c || 0);
};

/* =========================================================================
   MODALES PORTALIZADOS (Éxito/Impresión, Convertir Proforma, Anular)
========================================================================= */

const PrintSuccessModal = ({ sale, settings, onClose }) => {
  const [pdfBusy, setPdfBusy] = useState(false);
  if (!sale) return null;

  const isProforma = sale.tipo_documento === 'PROFORMA';

  const handlePDF = async () => {
    setPdfBusy(true);
    try {
      const f = await exportWholesaleDocumentPDF({ sale, settings });
      toast.success(`PDF descargado: ${f}`);
    } catch {
      toast.error('Error al generar PDF');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleThermal = () => {
    const ok = printWholesaleThermal80mm({ sale, settings });
    if (!ok) toast.error('Permite ventanas emergentes para imprimir el ticket 80mm.');
  };

  return ReactDOM.createPortal(
    <Overlay onClick={onClose}>
      <ModalShell $maxWidth="460px" onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FaCheckCircle color={isProforma ? '#d97706' : '#16a34a'} />
            {isProforma ? 'Proforma Guardada' : 'Factura Confirmada'}
          </h3>
          <button type="button" onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FaTimes />
          </button>
        </ModalHeader>
        <ModalBody>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ color: '#64748b', fontSize: '0.84rem', fontWeight: 600 }}>Documento:</span>
              <strong style={{ fontFamily: 'monospace', fontSize: '0.96rem', color: '#6d28d9' }}>{sale.codigo_doc}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ color: '#64748b', fontSize: '0.84rem', fontWeight: 600 }}>Cliente:</span>
              <strong style={{ fontSize: '0.88rem', color: '#0f172a' }}>{sale.nombre_negocio}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ color: '#64748b', fontSize: '0.84rem', fontWeight: 600 }}>Tarifa / Ruta:</span>
              <strong style={{ fontSize: '0.86rem', color: '#334155' }}>Nivel {sale.nivel_precio} · {sale.nombre_ruta || 'Sin ruta'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 8, marginTop: 8 }}>
              <span style={{ fontWeight: 800, color: '#0f172a' }}>TOTAL:</span>
              <strong style={{ fontSize: '1.15rem', color: '#6d28d9', fontVariantNumeric: 'tabular-nums' }}>{fmtC(sale.total)}</strong>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Btn type="button" $variant="ghost" onClick={handleThermal}>
              <FaPrint /> Ticket 80mm
            </Btn>
            <Btn type="button" $variant="invoice" disabled={pdfBusy} onClick={handlePDF}>
              {pdfBusy ? <Spin /> : <FaFilePdf />} {pdfBusy ? 'Generando...' : 'PDF Carta'}
            </Btn>
          </div>
        </ModalBody>
        <ModalFooter>
          <Btn type="button" $variant="ghost" onClick={onClose}>Cerrar</Btn>
        </ModalFooter>
      </ModalShell>
    </Overlay>,
    document.body
  );
};

const ConvertProformaModal = ({ doc, loading, onCancel, onConfirm }) => {
  const [payMethod, setPayMethod] = useState(doc?.metodo_pago || 'EFECTIVO');
  if (!doc) return null;

  return ReactDOM.createPortal(
    <Overlay onClick={onCancel}>
      <ModalShell $maxWidth="460px" onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FaExchangeAlt color="#16a34a" /> Convertir Proforma a Factura
          </h3>
          <button type="button" onClick={onCancel} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FaTimes />
          </button>
        </ModalHeader>
        <ModalBody>
          <p style={{ margin: '0 0 1rem', color: '#475569', fontSize: '0.9rem', lineHeight: 1.45 }}>
            Al confirmar, se emitirá una <strong>Factura Mayorista</strong> para <strong>{doc.nombre_negocio}</strong> ({doc.codigo_doc} · <Num>{fmtC(doc.total)}</Num>), <strong>se descontará el stock</strong> del inventario compartido y la proforma pasará a estado <em>CONVERTIDA</em>.
          </p>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#475569', marginBottom: 6 }}>
            Método de Pago
          </label>
          <SelectInput value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
            <option value="EFECTIVO">Efectivo</option>
            <option value="TRANSFERENCIA">Transferencia</option>
            <option value="TARJETA">Tarjeta</option>
            <option value="CREDITO">Crédito</option>
          </SelectInput>
        </ModalBody>
        <ModalFooter>
          <Btn type="button" $variant="ghost" disabled={loading} onClick={onCancel}>Cancelar</Btn>
          <Btn type="button" $variant="success" disabled={loading} onClick={() => onConfirm(doc, payMethod)}>
            {loading ? <Spin /> : <FaCheckCircle />} {loading ? 'Convirtiendo...' : 'Convertir y Descontar Stock'}
          </Btn>
        </ModalFooter>
      </ModalShell>
    </Overlay>,
    document.body
  );
};

const CancelSaleModal = ({ doc, loading, onCancel, onConfirm }) => {
  const [motivo, setMotivo] = useState('');
  if (!doc) return null;
  const isFactura = doc.tipo_documento === 'FACTURA';

  return ReactDOM.createPortal(
    <Overlay onClick={onCancel}>
      <ModalShell $maxWidth="460px" onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FaExclamationTriangle color="#dc2626" /> Anular {isFactura ? 'Factura' : 'Proforma'} {doc.codigo_doc}
          </h3>
          <button type="button" onClick={onCancel} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FaTimes />
          </button>
        </ModalHeader>
        <ModalBody>
          <p style={{ margin: '0 0 1rem', color: '#475569', fontSize: '0.9rem', lineHeight: 1.45 }}>
            {isFactura
              ? 'Esta acción anulará la factura confirmada, devolverá todas las unidades al inventario compartido y registrará el movimiento de anulación en el historial.'
              : 'Esta acción marcará la proforma como ANULADA (no afecta inventario).'}
          </p>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#475569', marginBottom: 6 }}>
            Motivo de anulación (opcional)
          </label>
          <input
            type="text"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej: Pedido cancelado por el cliente, error en cantidad..."
            style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', border: '1.5px solid #cbd5e1', borderRadius: 10, fontSize: '0.9rem' }}
          />
        </ModalBody>
        <ModalFooter>
          <Btn type="button" $variant="ghost" disabled={loading} onClick={onCancel}>Cancelar</Btn>
          <Btn type="button" $variant="danger" disabled={loading} onClick={() => onConfirm(doc, motivo)}>
            {loading ? <Spin /> : <FaBan />} {loading ? 'Anulando...' : 'Sí, Anular Documento'}
          </Btn>
        </ModalFooter>
      </ModalShell>
    </Overlay>,
    document.body
  );
};

/* =========================================================================
   COMPONENTE PRINCIPAL TAB 4: FACTURACIÓN MAYORISTA Y PROFORMAS
========================================================================= */

export default function WholesaleBillingTab({ products = [], token, onStockChanged }) {
  const { settings } = useSettings();
  const { refreshProducts } = useAuth();

  const [subView, setSubView] = useState('pos'); // 'pos' | 'documents'
  const [clients, setClients] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [sales, setSales] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);

  // Estado POS Mayorista
  const [selectedClientId, setSelectedClientId] = useState('');
  const [prodSearch, setProdSearch] = useState('');
  const deferredProdSearch = useDeferredValue(prodSearch);
  const [cart, setCart] = useState([]); // [{ id_producto, codigo, nombre, cantidad, existencia, precio_mayorista_a/b/c }]
  const [descuento, setDescuento] = useState('');
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [notas, setNotas] = useState('');
  const [submittingType, setSubmittingType] = useState(null); // 'FACTURA' | 'PROFORMA' | null

  // Estado Bandeja de Documentos
  const [docSearch, setDocSearch] = useState('');
  const deferredDocSearch = useDeferredValue(docSearch);
  const [docTypeFilter, setDocTypeFilter] = useState('');
  const [docStateFilter, setDocStateFilter] = useState('');
  const [docRouteFilter, setDocRouteFilter] = useState('');
  const [busyDocId, setBusyDocId] = useState(null);

  // Modales
  const [printModalSale, setPrintModalSale] = useState(null);
  const [convertDoc, setConvertDoc] = useState(null);
  const [convertBusy, setConvertBusy] = useState(false);
  const [cancelDoc, setCancelDoc] = useState(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  const loadBillingData = useCallback(async () => {
    if (!token) return;
    setLoadingInit(true);
    try {
      const [cRes, rRes, sRes] = await Promise.all([
        api.fetchWholesaleClients(token),
        api.fetchWholesaleRoutes(token),
        api.fetchWholesaleSales({}, token)
      ]);
      setClients(Array.isArray(cRes) ? cRes : []);
      setRoutes(Array.isArray(rRes) ? rRes : []);
      setSales(Array.isArray(sRes) ? sRes : []);
    } catch {
      toast.error('Error al cargar datos de facturación mayorista');
    } finally {
      setLoadingInit(false);
    }
  }, [token]);

  useEffect(() => {
    loadBillingData();
  }, [loadBillingData]);

  // Solo productos habilitados en catálogo mayorista (A, B y C válidos)
  const activeCatalogProducts = useMemo(
    () => products.filter(p => p.catalogo_mayorista === 1 && p.precios_completos),
    [products]
  );

  const selectedClient = useMemo(
    () => clients.find(c => String(c.id_cliente_mayorista) === String(selectedClientId)) || null,
    [clients, selectedClientId]
  );

  const activeTier = selectedClient?.nivel_precio || 'C';

  const visibleProducts = useMemo(() => {
    const list = deferredProdSearch.trim()
      ? rankItems(activeCatalogProducts, deferredProdSearch, ['nombre', 'codigo', 'descripcion'])
      : activeCatalogProducts;
    return list.slice(0, 80);
  }, [activeCatalogProducts, deferredProdSearch]);

  const cartIds = useMemo(() => new Set(cart.map(i => i.id_producto)), [cart]);

  // Recalcular precios del carrito automáticamente según la tarifa del cliente activo
  const pricedCart = useMemo(() => {
    return cart.map(item => {
      const liveProd = activeCatalogProducts.find(p => p.id_producto === item.id_producto) || item;
      const unitPrice = getTierPrice(liveProd, activeTier);
      return {
        ...item,
        existencia: Number(liveProd.existencia ?? item.existencia ?? 0),
        precio_unitario: unitPrice,
        subtotal: Number((unitPrice * item.cantidad).toFixed(2))
      };
    });
  }, [cart, activeCatalogProducts, activeTier]);

  const totals = useMemo(() => {
    const sub = pricedCart.reduce((acc, it) => acc + it.subtotal, 0);
    const disc = Math.min(sub, Math.max(0, Number(descuento || 0)));
    const tot = Math.max(0, sub - disc);
    return {
      subtotal: Number(sub.toFixed(2)),
      descuento: Number(disc.toFixed(2)),
      total: Number(tot.toFixed(2))
    };
  }, [pricedCart, descuento]);

  const addToCart = (prod) => {
    setCart(prev => {
      const existing = prev.find(i => i.id_producto === prod.id_producto);
      if (existing) {
        return prev.map(i => (
          i.id_producto === prod.id_producto ? { ...i, cantidad: i.cantidad + 1 } : i
        ));
      }
      return [
        ...prev,
        {
          id_producto: prod.id_producto,
          codigo: prod.codigo || 'S/C',
          nombre: prod.nombre,
          existencia: Number(prod.existencia || 0),
          precio_mayorista_a: prod.precio_mayorista_a,
          precio_mayorista_b: prod.precio_mayorista_b,
          precio_mayorista_c: prod.precio_mayorista_c,
          cantidad: 1
        }
      ];
    });
  };

  const updateCartQty = (idProducto, nextQty) => {
    const parsed = parseInt(nextQty, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setCart(prev => prev.filter(i => i.id_producto !== idProducto));
      return;
    }
    setCart(prev => prev.map(i => (i.id_producto === idProducto ? { ...i, cantidad: parsed } : i)));
  };

  const handleSubmitOrder = async (tipoDocumento) => {
    if (!selectedClient) {
      toast.error('Selecciona un cliente mayorista primero.');
      return;
    }
    if (!pricedCart.length) {
      toast.error('Agrega al menos un producto al carrito.');
      return;
    }

    if (tipoDocumento === 'FACTURA') {
      const insufficient = pricedCart.find(it => it.cantidad > it.existencia);
      if (insufficient) {
        toast.error(`Stock insuficiente para "${insufficient.nombre}" (disponible: ${insufficient.existencia}).`);
        return;
      }
    }

    setSubmittingType(tipoDocumento);
    try {
      const res = await api.createWholesaleSale(
        {
          id_cliente_mayorista: selectedClient.id_cliente_mayorista,
          tipo_documento: tipoDocumento,
          metodo_pago: metodoPago,
          descuento: totals.descuento,
          notas: notas.trim() || null,
          items: pricedCart.map(it => ({
            id_producto: it.id_producto,
            cantidad: it.cantidad
          }))
        },
        token
      );
      toast.success(res?.message || 'Operación registrada');
      setCart([]);
      setDescuento('');
      setNotas('');
      if (res?.sale) setPrintModalSale(res.sale);
      await loadBillingData();
      if (tipoDocumento === 'FACTURA') {
        await Promise.all([onStockChanged?.(), refreshProducts?.()]);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'No se pudo completar la operación');
    } finally {
      setSubmittingType(null);
    }
  };

  const handleReprint = async (docRow, mode) => {
    setBusyDocId(`${docRow.id_venta_mayorista}-${mode}`);
    try {
      const fullSale = await api.fetchWholesaleSaleById(docRow.id_venta_mayorista, token);
      if (mode === '80mm') {
        const ok = printWholesaleThermal80mm({ sale: fullSale, settings });
        if (!ok) toast.error('Permite ventanas emergentes para imprimir el ticket 80mm.');
      } else {
        const fileName = await exportWholesaleDocumentPDF({ sale: fullSale, settings });
        toast.success(`PDF descargado: ${fileName}`);
      }
    } catch {
      toast.error('Error al cargar el documento para imprimir');
    } finally {
      setBusyDocId(null);
    }
  };

  const executeConvert = async (doc, payMethod) => {
    setConvertBusy(true);
    try {
      const res = await api.convertWholesaleProforma(doc.id_venta_mayorista, { metodo_pago: payMethod }, token);
      toast.success(res?.message || 'Proforma convertida a factura');
      setConvertDoc(null);
      if (res?.sale) setPrintModalSale(res.sale);
      await Promise.all([loadBillingData(), onStockChanged?.(), refreshProducts?.()]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'No se pudo convertir la proforma');
    } finally {
      setConvertBusy(false);
    }
  };

  const executeCancel = async (doc, motivo) => {
    setCancelBusy(true);
    try {
      const res = await api.cancelWholesaleSale(doc.id_venta_mayorista, { motivo }, token);
      toast.success(res?.message || 'Documento anulado');
      setCancelDoc(null);
      await loadBillingData();
      if (res?.restoredStock) {
        await Promise.all([onStockChanged?.(), refreshProducts?.()]);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'No se pudo anular el documento');
    } finally {
      setCancelBusy(false);
    }
  };

  const filteredSales = useMemo(() => {
    const q = deferredDocSearch.trim().toLowerCase();
    return sales.filter(s => {
      if (docTypeFilter && s.tipo_documento !== docTypeFilter) return false;
      if (docStateFilter && s.estado !== docStateFilter) return false;
      if (docRouteFilter && String(s.id_ruta || '') !== String(docRouteFilter)) return false;
      if (!q) return true;
      return (
        String(s.codigo_doc || '').toLowerCase().includes(q) ||
        String(s.nombre_negocio || '').toLowerCase().includes(q) ||
        String(s.nombre_ruta || '').toLowerCase().includes(q)
      );
    });
  }, [sales, deferredDocSearch, docTypeFilter, docStateFilter, docRouteFilter]);

  const pendingProformasCount = useMemo(
    () => sales.filter(s => s.tipo_documento === 'PROFORMA' && s.estado === 'PENDIENTE').length,
    [sales]
  );

  return (
    <div>
      <SubHeader>
        <Segmented>
          <SegBtn type="button" $active={subView === 'pos'} onClick={() => setSubView('pos')}>
            <FaShoppingCart /> Nueva Factura / Proforma
          </SegBtn>
          <SegBtn type="button" $active={subView === 'documents'} onClick={() => setSubView('documents')}>
            <FaClipboardList /> Proformas y Facturas ({sales.length})
            {pendingProformasCount > 0 && (
              <span style={{ background: '#fef3c7', color: '#b45309', padding: '1px 7px', borderRadius: 99, fontSize: '0.72rem' }}>
                {pendingProformasCount} pend.
              </span>
            )}
          </SegBtn>
          <SegBtn type="button" $active={subView === 'reports'} onClick={() => setSubView('reports')}>
            <FaChartBar /> Reportes y Rentabilidad
          </SegBtn>
        </Segmented>
      </SubHeader>

      {subView === 'reports' ? (
        <WholesaleReportsSubTab routes={routes} clients={clients} />
      ) : loadingInit ? (
        <Panel style={{ textAlign: 'center', padding: '3.5rem', color: '#64748b' }}>
          <Spin size={26} color="#7c3aed" />
          <p style={{ marginTop: 10, fontWeight: 600 }}>Cargando facturación mayorista...</p>
        </Panel>
      ) : subView === 'pos' ? (
        <PosLayout>
          {/* Izquierda: Catálogo activo con tarifa del cliente */}
          <Panel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: '1rem' }}>
              <SearchWrap>
                <FaSearch />
                <input
                  type="text"
                  placeholder="Buscar producto activo en catálogo mayorista (nombre o código)..."
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                />
              </SearchWrap>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#6d28d9', background: '#f5f3ff', padding: '6px 11px', borderRadius: 99 }}>
                <FaTags style={{ marginRight: 5 }} />
                {selectedClient ? `Mostrando Tarifa Nivel ${activeTier}` : 'Selecciona cliente para aplicar su tarifa'}
              </span>
            </div>

            {activeCatalogProducts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem 1.5rem', color: '#64748b' }}>
                <FaBoxOpen size={40} style={{ opacity: 0.35, marginBottom: 10 }} />
                <h4 style={{ margin: '0 0 6px', color: '#0f172a' }}>Sin productos habilitados en catálogo mayorista</h4>
                <p style={{ margin: 0, fontSize: '0.88rem' }}>
                  Activa productos con sus Precios A, B y C en la pestaña <strong>Productos y Precios A/B/C</strong>.
                </p>
              </div>
            ) : visibleProducts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2.5rem', color: '#94a3b8' }}>
                No se encontraron productos activos para esa búsqueda.
              </div>
            ) : (
              <ProductList>
                {visibleProducts.map(p => {
                  const tierPrice = getTierPrice(p, activeTier);
                  const inCart = cartIds.has(p.id_producto);
                  return (
                    <ProdCard
                      key={p.id_producto}
                      type="button"
                      $inCart={inCart}
                      onClick={() => addToCart(p)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>
                          {p.codigo || 'S/C'}
                        </span>
                        <span style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: 6,
                          fontVariantNumeric: 'tabular-nums',
                          background: p.existencia > 5 ? '#dcfce7' : p.existencia > 0 ? '#fef3c7' : '#fee2e2',
                          color: p.existencia > 5 ? '#15803d' : p.existencia > 0 ? '#b45309' : '#b91c1c'
                        }}>
                          Stock: {p.existencia}
                        </span>
                      </div>
                      <ProdTitle title={p.nombre}>{p.nombre}</ProdTitle>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 4 }}>
                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Nivel {activeTier}</span>
                        <strong style={{ color: '#6d28d9', fontSize: '0.98rem', fontVariantNumeric: 'tabular-nums' }}>
                          {fmtC(tierPrice)}
                        </strong>
                      </div>
                    </ProdCard>
                  );
                })}
              </ProductList>
            )}
          </Panel>

          {/* Derecha: Carrito Mayorista + Cliente/Ruta + Acciones */}
          <Panel style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: 6 }}>
                <FaUserTie style={{ marginRight: 5 }} /> Cliente Mayorista
              </label>
              <SelectInput
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
              >
                <option value="">-- Seleccionar Cliente Mayorista --</option>
                {clients.map(c => (
                  <option key={c.id_cliente_mayorista} value={c.id_cliente_mayorista}>
                    {c.nombre_negocio} (Nivel {c.nivel_precio}{c.nombre_ruta ? ` · ${c.nombre_ruta}` : ''})
                  </option>
                ))}
              </SelectInput>
            </div>

            {selectedClient && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 10, padding: '8px 12px', fontSize: '0.82rem' }}>
                <span style={{ color: '#5b21b6', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <FaRoute /> {selectedClient.nombre_ruta || 'Sin ruta asignada'}
                </span>
                <span style={{ background: '#7c3aed', color: '#fff', fontWeight: 800, padding: '2px 9px', borderRadius: 99, fontSize: '0.76rem' }}>
                  Tarifa Nivel {selectedClient.nivel_precio}
                </span>
              </div>
            )}

            {/* Artículos en carrito */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '32vh', overflowY: 'auto' }}>
              {pricedCart.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '1.75rem 1rem', border: '1px dashed #cbd5e1', borderRadius: 12, color: '#94a3b8', fontSize: '0.86rem' }}>
                  <FaShoppingCart size={24} style={{ opacity: 0.4, marginBottom: 6 }} />
                  <div>Haz clic en los productos para agregarlos al pedido mayorista.</div>
                </div>
              ) : (
                pricedCart.map(it => {
                  const exceeds = it.cantidad > it.existencia;
                  return (
                    <CartItemRow key={it.id_producto} style={exceeds ? { borderColor: '#f59e0b', background: '#fffbeb' } : undefined}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0f172a', lineHeight: 1.3 }}>{it.nombre}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b', fontVariantNumeric: 'tabular-nums' }}>
                            {it.codigo} · {fmtC(it.precio_unitario)} c/u · Stock: {it.existencia}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateCartQty(it.id_producto, 0)}
                          style={{ background: 'transparent', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 4 }}
                          title="Quitar artículo"
                        >
                          <FaTrash size={12} />
                        </button>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <QtyBtn type="button" onClick={() => updateCartQty(it.id_producto, it.cantidad - 1)}>
                            <FaMinus size={10} />
                          </QtyBtn>
                          <input
                            type="number"
                            min="1"
                            value={it.cantidad}
                            onChange={(e) => updateCartQty(it.id_producto, e.target.value)}
                            style={{ width: 52, textAlign: 'center', padding: '4px', border: '1px solid #cbd5e1', borderRadius: 7, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}
                          />
                          <QtyBtn type="button" onClick={() => updateCartQty(it.id_producto, it.cantidad + 1)}>
                            <FaPlus size={10} />
                          </QtyBtn>
                        </div>
                        <strong style={{ fontVariantNumeric: 'tabular-nums', color: '#0f172a', fontSize: '0.92rem' }}>
                          {fmtC(it.subtotal)}
                        </strong>
                      </div>
                      {exceeds && (
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#b45309', display: 'flex', alignItems: 'center', gap: 5 }}>
                          <FaExclamationTriangle size={11} /> Excede stock actual ({it.existencia} uds). Permitido solo en Proforma.
                        </div>
                      )}
                    </CartItemRow>
                  );
                })
              )}
            </div>

            {/* Descuento, método de pago y notas */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: 4 }}>Método de Pago</label>
                <SelectInput value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)}>
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="TRANSFERENCIA">Transferencia</option>
                  <option value="TARJETA">Tarjeta</option>
                  <option value="CREDITO">Crédito</option>
                </SelectInput>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: 4 }}>Descuento (C$)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={descuento}
                  onChange={(e) => setDescuento(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', border: '1.5px solid #cbd5e1', borderRadius: 10, fontSize: '0.9rem', fontVariantNumeric: 'tabular-nums' }}
                />
              </div>
            </div>

            <input
              type="text"
              placeholder="Notas / referencia de envío (opcional)..."
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box', padding: '8px 12px', border: '1.5px solid #cbd5e1', borderRadius: 10, fontSize: '0.86rem' }}
            />

            {/* Totales */}
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '12px', display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', color: '#475569' }}>
                <span>Subtotal</span>
                <Num style={{ fontWeight: 700 }}>{fmtC(totals.subtotal)}</Num>
              </div>
              {totals.descuento > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', color: '#dc2626' }}>
                  <span>Descuento</span>
                  <Num style={{ fontWeight: 700 }}>-{fmtC(totals.descuento)}</Num>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 7, marginTop: 3, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                <span>Total</span>
                <Num style={{ color: '#6d28d9' }}>{fmtC(totals.total)}</Num>
              </div>
            </div>

            {/* Botones de acción anti-doble clic */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Btn
                type="button"
                $variant="invoice"
                disabled={submittingType !== null || !selectedClient || pricedCart.length === 0}
                onClick={() => handleSubmitOrder('FACTURA')}
              >
                {submittingType === 'FACTURA' ? <Spin /> : <FaFileInvoiceDollar />}
                {submittingType === 'FACTURA' ? 'Confirmando Factura...' : 'Confirmar Factura / Venta (Descuenta stock)'}
              </Btn>

              <Btn
                type="button"
                $variant="proforma"
                disabled={submittingType !== null || !selectedClient || pricedCart.length === 0}
                onClick={() => handleSubmitOrder('PROFORMA')}
              >
                {submittingType === 'PROFORMA' ? <Spin /> : <FaClipboardList />}
                {submittingType === 'PROFORMA' ? 'Guardando Proforma...' : 'Guardar Proforma (No descuenta stock)'}
              </Btn>
            </div>
          </Panel>
        </PosLayout>
      ) : (
        /* BANDEJA DE PROFORMAS Y FACTURAS */
        <Panel>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: '1rem', alignItems: 'center' }}>
            <SearchWrap>
              <FaSearch />
              <input
                type="text"
                placeholder="Buscar por código (FM-/PM-), cliente o ruta..."
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
              />
            </SearchWrap>
            <SelectInput style={{ width: 'auto', minWidth: 150 }} value={docTypeFilter} onChange={(e) => setDocTypeFilter(e.target.value)}>
              <option value="">Todos los tipos</option>
              <option value="FACTURA">Solo Facturas</option>
              <option value="PROFORMA">Solo Proformas</option>
            </SelectInput>
            <SelectInput style={{ width: 'auto', minWidth: 150 }} value={docStateFilter} onChange={(e) => setDocStateFilter(e.target.value)}>
              <option value="">Todos los estados</option>
              <option value="CONFIRMADA">Confirmadas</option>
              <option value="PENDIENTE">Pendientes</option>
              <option value="CONVERTIDA">Convertidas</option>
              <option value="ANULADA">Anuladas</option>
            </SelectInput>
            <SelectInput style={{ width: 'auto', minWidth: 160 }} value={docRouteFilter} onChange={(e) => setDocRouteFilter(e.target.value)}>
              <option value="">Todas las rutas</option>
              {routes.map(r => (
                <option key={r.id_ruta} value={r.id_ruta}>{r.nombre}</option>
              ))}
            </SelectInput>
          </div>

          <TableWrap>
            <DocsTable>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Fecha</th>
                  <th>Cliente / Ruta</th>
                  <th>Tipo / Estado</th>
                  <th>Tarifa</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '2.5rem', color: '#94a3b8' }}>
                      No hay documentos mayoristas registrados para los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  filteredSales.map(s => {
                    const canConvert = s.tipo_documento === 'PROFORMA' && s.estado === 'PENDIENTE';
                    const canCancel = (s.tipo_documento === 'FACTURA' && s.estado === 'CONFIRMADA') || (s.tipo_documento === 'PROFORMA' && s.estado === 'PENDIENTE');
                    return (
                      <tr key={s.id_venta_mayorista}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 800, color: '#0f172a' }}>{s.codigo_doc}</td>
                        <td style={{ whiteSpace: 'nowrap', color: '#475569' }}>{fmtDateTime(s.fecha)}</td>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{s.nombre_negocio}</div>
                          <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                            {s.nombre_ruta || 'Sin ruta'} · {s.total_items} art. ({s.total_unidades} uds)
                          </div>
                        </td>
                        <td>
                          <span style={{
                            padding: '3px 9px',
                            borderRadius: 99,
                            fontSize: '0.74rem',
                            fontWeight: 800,
                            background: s.estado === 'ANULADA' ? '#fee2e2' : s.tipo_documento === 'PROFORMA' ? '#fef3c7' : '#dcfce7',
                            color: s.estado === 'ANULADA' ? '#b91c1c' : s.tipo_documento === 'PROFORMA' ? '#b45309' : '#15803d'
                          }}>
                            {s.tipo_documento} · {s.estado}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, color: '#6d28d9' }}>Nivel {s.nivel_precio}</td>
                        <td style={{ textAlign: 'right', fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: '#0f172a' }}>
                          {fmtC(s.total)}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            {canConvert && (
                              <Btn
                                type="button"
                                $variant="success"
                                style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                                onClick={() => setConvertDoc(s)}
                              >
                                <FaExchangeAlt size={11} /> Convertir
                              </Btn>
                            )}
                            <Btn
                              type="button"
                              $variant="ghost"
                              style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                              disabled={busyDocId === `${s.id_venta_mayorista}-80mm`}
                              onClick={() => handleReprint(s, '80mm')}
                              title="Imprimir Ticket 80mm"
                            >
                              {busyDocId === `${s.id_venta_mayorista}-80mm` ? <Spin /> : <FaPrint size={12} />} 80mm
                            </Btn>
                            <Btn
                              type="button"
                              $variant="ghost"
                              style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                              disabled={busyDocId === `${s.id_venta_mayorista}-pdf`}
                              onClick={() => handleReprint(s, 'pdf')}
                              title="Descargar PDF Carta"
                            >
                              {busyDocId === `${s.id_venta_mayorista}-pdf` ? <Spin /> : <FaFilePdf size={12} color="#dc2626" />} PDF
                            </Btn>
                            {canCancel && (
                              <Btn
                                type="button"
                                $variant="danger"
                                style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                                onClick={() => setCancelDoc(s)}
                                title="Anular documento"
                              >
                                <FaBan size={11} />
                              </Btn>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </DocsTable>
          </TableWrap>
        </Panel>
      )}

      <PrintSuccessModal
        sale={printModalSale}
        settings={settings}
        onClose={() => setPrintModalSale(null)}
      />

      <ConvertProformaModal
        doc={convertDoc}
        loading={convertBusy}
        onCancel={() => setConvertDoc(null)}
        onConfirm={executeConvert}
      />

      <CancelSaleModal
        doc={cancelDoc}
        loading={cancelBusy}
        onCancel={() => setCancelDoc(null)}
        onConfirm={executeCancel}
      />
    </div>
  );
}
