import React, { useState, useEffect, useMemo, useCallback, useDeferredValue } from 'react';
import ReactDOM from 'react-dom';
import styled, { keyframes } from 'styled-components';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FaArrowLeft, FaSearch, FaTags, FaEdit, FaSave, FaTimes,
  FaCheckCircle, FaExclamationTriangle, FaLock, FaBoxOpen,
  FaFilePdf, FaUsers, FaFileInvoiceDollar, FaToggleOn, FaToggleOff,
  FaSpinner, FaLayerGroup, FaMagic, FaShieldAlt, FaChartPie, FaRoute
} from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import * as api from '../service/api';
import { rankItems } from '../utils/searchEngine';
import { clearWholesaleSession } from '../components/WholesalePinGate';
import WholesaleDashboardTab from './wholesale/WholesaleDashboardTab';
import WholesaleCatalogGeneratorTab from './wholesale/WholesaleCatalogGeneratorTab';
import WholesaleClientsRoutesTab from './wholesale/WholesaleClientsRoutesTab';
import WholesaleRoutesTab from './wholesale/WholesaleRoutesTab';
import WholesaleBillingTab from './wholesale/WholesaleBillingTab';

/* =========================================================================
   ESTILOS — SHELL ERP B2B MAYORISTA (6 SECCIONES)
========================================================================= */

const PageWrapper = styled.div`
  box-sizing: border-box;
  padding: calc(env(safe-area-inset-top, 0px) + 28px) 24px 104px;
  background-color: #f1f5f9;
  min-height: 100vh;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;

  @media (max-width: 768px) {
    padding: calc(env(safe-area-inset-top, 0px) + 20px) 14px 108px;
  }
`;

const ErpShell = styled.div`
  max-width: 1560px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr);
  gap: 20px;
  align-items: start;

  @media (max-width: 1120px) {
    grid-template-columns: 1fr;
  }
`;

const Sidebar = styled.aside`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 16px 12px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  position: sticky;
  top: 20px;

  @media (max-width: 1120px) {
    position: static;
    padding: 12px;
  }
`;

const SidebarBrand = styled.div`
  padding: 4px 10px 14px;
  margin-bottom: 10px;
  border-bottom: 1px solid #f1f5f9;

  strong {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.96rem;
    font-weight: 800;
    color: #0f172a;
  }

  small {
    display: block;
    margin-top: 3px;
    font-size: 0.74rem;
    color: #64748b;
  }
`;

const NavList = styled.nav`
  display: flex;
  flex-direction: column;
  gap: 5px;

  @media (max-width: 1120px) {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 6px;
  }
`;

const NavItem = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 11px;
  border: 1px solid ${p => (p.$active ? '#ddd6fe' : 'transparent')};
  background: ${p => (p.$active ? '#f5f3ff' : 'transparent')};
  color: ${p => (p.$active ? '#6d28d9' : '#475569')};
  font-weight: ${p => (p.$active ? '800' : '600')};
  font-size: 0.86rem;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s;

  svg {
    flex-shrink: 0;
    color: ${p => (p.$active ? '#7c3aed' : '#94a3b8')};
  }

  &:hover {
    background: ${p => (p.$active ? '#f5f3ff' : '#f8fafc')};
    color: ${p => (p.$active ? '#6d28d9' : '#0f172a')};
  }

  @media (max-width: 1120px) {
    width: auto;
    padding: 8px 12px;
    font-size: 0.82rem;
  }
`;

const SidebarFooter = styled.div`
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #f1f5f9;
  display: flex;
  flex-direction: column;
  gap: 8px;

  @media (max-width: 1120px) {
    flex-direction: row;
    flex-wrap: wrap;
  }
`;

const MainColumn = styled.main`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
`;

const TopBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 1.25rem;
`;

const BackBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: white;
  border: 1px solid #cbd5e1;
  color: #475569;
  padding: 8px 14px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    color: #1e293b;
    border-color: #94a3b8;
    background: #f8fafc;
  }
`;

const LockBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #dc2626;
  padding: 8px 14px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: #fee2e2;
  }
`;

const HeaderCard = styled.div`
  background: white;
  border-radius: 16px;
  padding: 1.25rem 1.5rem;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
  margin-bottom: 1.25rem;
`;

const HeaderRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
`;

const ModuleTitle = styled.h1`
  margin: 0;
  font-size: 1.5rem;
  font-weight: 800;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 10px;
`;

const IsolationBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #f5f3ff;
  color: #6d28d9;
  border: 1px solid #ddd6fe;
  padding: 6px 12px;
  border-radius: 99px;
  font-size: 0.8rem;
  font-weight: 700;
`;

const TabsBar = styled.div`
  display: flex;
  gap: 8px;
  margin-top: 1.15rem;
  padding-top: 1rem;
  border-top: 1px solid #f1f5f9;
  flex-wrap: wrap;
`;

const TabBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border-radius: 10px;
  border: 1px solid ${p => (p.$active ? '#7c3aed' : '#e2e8f0')};
  background: ${p => (p.$active ? '#7c3aed' : '#ffffff')};
  color: ${p => (p.$active ? '#ffffff' : '#475569')};
  font-weight: 700;
  font-size: 0.88rem;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    border-color: #7c3aed;
    color: ${p => (p.$active ? '#ffffff' : '#6d28d9')};
  }
`;

const PhaseTag = styled.span`
  font-size: 0.7rem;
  padding: 2px 7px;
  border-radius: 99px;
  background: ${p => (p.$active ? 'rgba(255,255,255,0.22)' : '#f1f5f9')};
  color: ${p => (p.$active ? '#ffffff' : '#64748b')};
  font-weight: 700;
`;

const KpiGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 1.25rem;
`;

const KpiCard = styled.div`
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 4px;

  span {
    font-size: 0.78rem;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  strong {
    font-size: 1.55rem;
    font-weight: 800;
    color: ${p => p.$color || '#0f172a'};
    font-variant-numeric: tabular-nums;
  }

  small {
    font-size: 0.78rem;
    color: #94a3b8;
  }
`;

const FilterBar = styled.div`
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem;
  margin-bottom: 1rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
`;

const SearchWrap = styled.div`
  position: relative;
  flex: 1;
  min-width: 240px;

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
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    font-size: 0.92rem;
    background: #f8fafc;
    outline: none;

    &:focus {
      background: white;
      border-color: #7c3aed;
      box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.12);
    }
  }
`;

const FilterSelect = styled.select`
  padding: 9px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #f8fafc;
  color: #1e293b;
  font-size: 0.88rem;
  font-weight: 600;
  outline: none;
  cursor: pointer;

  &:focus {
    background: white;
    border-color: #7c3aed;
  }
`;

const BulkBar = styled.div`
  background: #f5f3ff;
  border: 1.5px solid #c4b5fd;
  border-radius: 12px;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
`;

const ActionBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 9px;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s;

  ${p => p.$variant === 'primary' && `
    background: #7c3aed; color: white;
    &:hover { background: #6d28d9; }
  `}
  ${p => p.$variant === 'success' && `
    background: #10b981; color: white;
    &:hover { background: #059669; }
  `}
  ${p => p.$variant === 'danger' && `
    background: #fef2f2; color: #dc2626; border-color: #fecaca;
    &:hover { background: #fee2e2; }
  `}
  ${p => p.$variant === 'ghost' && `
    background: white; color: #475569; border-color: #cbd5e1;
    &:hover { background: #f8fafc; color: #0f172a; }
  `}

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const TableCard = styled.div`
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
`;

const TableWrap = styled.div`
  width: 100%;
  overflow-x: auto;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  min-width: 980px;

  thead th {
    background: #f8fafc;
    color: #475569;
    font-size: 0.74rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 12px 10px;
    text-align: left;
    border-bottom: 1px solid #e2e8f0;
    white-space: nowrap;
  }

  tbody td {
    padding: 11px 10px;
    border-bottom: 1px solid #f1f5f9;
    vertical-align: middle;
    font-size: 0.88rem;
    color: #1e293b;
  }

  tbody tr:hover {
    background: #fafbff;
  }
`;

const ProductNameCell = styled.div`
  font-weight: 700;
  color: #0f172a;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  word-break: break-word;
  max-width: 310px;
`;

const PricePill = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-variant-numeric: tabular-nums;

  strong {
    font-size: 0.9rem;
    font-weight: 800;
    color: ${p => (p.$loss ? '#dc2626' : p.$missing ? '#94a3b8' : '#0f172a')};
  }

  small {
    font-size: 0.72rem;
    font-weight: 700;
    color: ${p => (p.$loss ? '#dc2626' : '#16a34a')};
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
`;

const StatusToggleBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 99px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: ${p => (p.$locked ? 'not-allowed' : 'pointer')};
  border: 1px solid ${p => (p.$active ? '#86efac' : p.$locked ? '#e2e8f0' : '#cbd5e1')};
  background: ${p => (p.$active ? '#dcfce7' : p.$locked ? '#f8fafc' : '#ffffff')};
  color: ${p => (p.$active ? '#15803d' : p.$locked ? '#94a3b8' : '#475569')};
  transition: all 0.15s;
`;

const PaginationBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.9rem 1.25rem;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 0.85rem;
  color: #475569;
`;

const ModalOverlay = styled(motion.div)`
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(5px);
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem 1rem;
  overflow-y: auto;
`;

const ModalShell = styled.div`
  background: white;
  width: 100%;
  max-width: 600px;
  border-radius: 20px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 25px 60px -12px rgba(0, 0, 0, 0.3);
`;

const ModalHeader = styled.div`
  padding: 1.4rem 1.6rem 1rem;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
`;

const ModalBody = styled.div`
  padding: 1.25rem 1.6rem 1.5rem;
  overflow-y: auto;
  flex: 1;
`;

const ModalFooter = styled.div`
  padding: 1rem 1.6rem 1.2rem;
  border-top: 1px solid #f1f5f9;
  background: #f8fafc;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
`;

const TierCard = styled.div`
  border: 1.5px solid ${p => (p.$loss ? '#f59e0b' : p.$valid ? '#ddd6fe' : '#e2e8f0')};
  background: ${p => (p.$loss ? '#fffbeb' : '#ffffff')};
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const TierInput = styled.input`
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  border: 1.5px solid #cbd5e1;
  border-radius: 10px;
  font-size: 1rem;
  font-weight: 700;
  color: #0f172a;
  outline: none;

  &:focus {
    border-color: #7c3aed;
    box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.12);
  }
`;

const Spinner = styled(FaSpinner)`
  animation: ${keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`} 0.8s linear infinite;
`;

const PlaceholderPanel = styled.div`
  background: white;
  border: 1px dashed #cbd5e1;
  border-radius: 16px;
  padding: 3.5rem 2rem;
  text-align: center;
  color: #64748b;
`;

/* =========================================================================
   HELPERS
========================================================================= */

const ITEMS_PER_PAGE = 50;

const fmtC = (n) =>
  `C$ ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const calcMargin = (price, cost) => {
  const p = Number(price);
  const c = Number(cost);
  if (!Number.isFinite(p) || p <= 0) return null;
  const profit = p - c;
  const pct = c > 0 ? (profit / c) * 100 : null;
  return { profit, pct, isLoss: c > 0 && p < c };
};

/* =========================================================================
   MODAL: EDITAR PRECIOS MAYORISTAS A, B y C (SIN TOCAR `venta` NORMAL)
========================================================================= */

const PricingModal = ({ product, onClose, onSaved, token }) => {
  const [priceA, setPriceA] = useState(product.precio_mayorista_a ?? '');
  const [priceB, setPriceB] = useState(product.precio_mayorista_b ?? '');
  const [priceC, setPriceC] = useState(product.precio_mayorista_c ?? '');
  const [active, setActive] = useState(Boolean(product.catalogo_mayorista));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const cost = Number(product.costo || 0);
  const numA = parseFloat(priceA);
  const numB = parseFloat(priceB);
  const numC = parseFloat(priceC);

  const allValid = Number.isFinite(numA) && numA > 0 &&
    Number.isFinite(numB) && numB > 0 &&
    Number.isFinite(numC) && numC > 0;

  const mA = calcMargin(numA, cost);
  const mB = calcMargin(numB, cost);
  const mC = calcMargin(numC, cost);
  const anyLoss = Boolean(mA?.isLoss || mB?.isLoss || mC?.isLoss);

  useEffect(() => {
    if (!allValid && active) setActive(false);
  }, [allValid, active]);

  const applySuggestedMargins = () => {
    if (cost <= 0) {
      toast.error('Este producto tiene costo 0; ingresa los precios manualmente.');
      return;
    }
    // A = mejor tarifa (mayor volumen +15%), B = intermedio (+25%), C = entrada mayorista (+35%)
    setPriceA((cost * 1.15).toFixed(2));
    setPriceB((cost * 1.25).toFixed(2));
    setPriceC((cost * 1.35).toFixed(2));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (active && !allValid) {
      setError('Para habilitar el producto en el catálogo mayorista debes definir los 3 precios (A, B y C) mayores a 0.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateWholesalePricing(
        product.id_producto,
        {
          precio_mayorista_a: priceA === '' ? null : Number(priceA),
          precio_mayorista_b: priceB === '' ? null : Number(priceB),
          precio_mayorista_c: priceC === '' ? null : Number(priceC),
          catalogo_mayorista: active ? 1 : 0
        },
        token
      );
      toast.success('Precios mayoristas A, B y C guardados');
      onSaved(res);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Error al guardar precios mayoristas.');
    } finally {
      setSaving(false);
    }
  };

  return ReactDOM.createPortal(
    <ModalOverlay initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <ModalShell onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
              Tarifas Mayoristas (A, B y C)
            </h2>
            <div style={{ fontSize: '0.84rem', color: '#64748b', marginTop: 4 }}>
              <strong>{product.codigo || 'S/C'}</strong> · {product.nombre}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: '#f1f5f9', border: 'none', borderRadius: 10, width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}
          >
            <FaTimes />
          </button>
        </ModalHeader>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <ModalBody>
            {/* Info compartida de solo lectura */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 14px', marginBottom: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Costo (Solo Lectura)</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>{fmtC(cost)}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Existencia Compartida</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: product.existencia > 0 ? '#15803d' : '#dc2626' }}>{product.existencia} uds</div>
              </div>
              <ActionBtn type="button" $variant="ghost" onClick={applySuggestedMargins} title="Calcular +15% / +25% / +35% sobre costo">
                <FaMagic size={12} /> Sugerir +15/25/35%
              </ActionBtn>
            </div>

            <div style={{ fontSize: '0.78rem', color: '#6d28d9', background: '#f5f3ff', border: '1px solid #ddd6fe', padding: '8px 12px', borderRadius: 10, marginBottom: '1rem', fontWeight: 600 }}>
              <FaShieldAlt style={{ marginRight: 6, verticalAlign: 'middle' }} />
              Aislamiento garantizado: guardar aquí jamás modifica el Precio de Venta normal del POS.
            </div>

            {error && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '10px 12px', borderRadius: 10, marginBottom: '1rem', fontSize: '0.85rem', fontWeight: 600 }}>
                {error}
              </div>
            )}

            {anyLoss && (
              <div style={{ background: '#fffbeb', border: '1.5px solid #f59e0b', color: '#92400e', padding: '10px 12px', borderRadius: 10, marginBottom: '1rem', fontSize: '0.84rem', fontWeight: 700, display: 'flex', gap: 8, alignItems: 'center' }}>
                <FaExclamationTriangle style={{ flexShrink: 0, color: '#d97706' }} />
                <span>Advertencia: Al menos uno de los precios mayoristas es menor al Costo ({fmtC(cost)}). Revisa antes de activar.</span>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.85rem', marginBottom: '1.1rem' }}>
              {[
                { key: 'A', label: 'Precio A (Nivel Top)', val: priceA, set: setPriceA, m: mA },
                { key: 'B', label: 'Precio B (Nivel Medio)', val: priceB, set: setPriceB, m: mB },
                { key: 'C', label: 'Precio C (Nivel Base)', val: priceC, set: setPriceC, m: mC },
              ].map((tier) => (
                <TierCard key={tier.key} $loss={tier.m?.isLoss} $valid={Boolean(tier.m && !tier.m.isLoss)}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#334155' }}>{tier.label}</label>
                  <TierInput
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={tier.val}
                    onChange={(e) => { tier.set(e.target.value); setError(''); }}
                  />
                  {tier.m ? (
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: tier.m.isLoss ? '#dc2626' : '#15803d' }}>
                      {tier.m.isLoss ? 'Pérdida: ' : 'Ganancia: '}
                      {fmtC(tier.m.profit)}
                      {tier.m.pct !== null && ` (${tier.m.pct.toFixed(1)}%)`}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Requerido para activar</div>
                  )}
                </TierCard>
              ))}
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px 14px',
                borderRadius: 12,
                border: `1.5px solid ${active ? '#86efac' : '#e2e8f0'}`,
                background: active ? '#f0fdf4' : '#f8fafc',
                cursor: allValid ? 'pointer' : 'not-allowed',
                opacity: allValid ? 1 : 0.65
              }}
            >
              <input
                type="checkbox"
                checked={active}
                disabled={!allValid}
                onChange={(e) => setActive(e.target.checked)}
                style={{ width: 18, height: 18 }}
              />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>
                  Habilitar en Catálogo Mayorista
                </div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                  {allValid
                    ? 'Los 3 precios (A, B y C) están completos y listos para publicar.'
                    : 'Bloqueado: completa Precio A, Precio B y Precio C mayores a 0 para habilitar.'}
                </div>
              </div>
            </label>
          </ModalBody>

          <ModalFooter>
            <ActionBtn type="button" $variant="ghost" onClick={onClose}>Cancelar</ActionBtn>
            <ActionBtn type="submit" $variant="primary" disabled={saving}>
              <FaSave /> {saving ? 'Guardando...' : 'Guardar Precios A/B/C'}
            </ActionBtn>
          </ModalFooter>
        </form>
      </ModalShell>
    </ModalOverlay>,
    document.body
  );
};

/* =========================================================================
   COMPONENTE PRINCIPAL: MÓDULO MAYORISTA COMPLETO (FASE 1)
========================================================================= */

const WholesaleCatalog = () => {
  const navigate = useNavigate();
  const { token, socket } = useAuth();

  const [activeTab, setActiveTab] = useState('dashboard'); // 'products' | 'catalog_gen' | 'clients' | 'billing'
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filtros Tab 1
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearch = useDeferredValue(searchTerm);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | inactive | ready | incomplete | in_stock
  const [currentPage, setCurrentPage] = useState(1);

  // Selección en lote y modal
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [editingProduct, setEditingProduct] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const [prods, cats] = await Promise.all([
        api.fetchWholesaleProducts(token),
        api.fetchWholesaleCategories(token)
      ]);
      setProducts(Array.isArray(prods) ? prods : []);
      setCategories(Array.isArray(cats) ? cats : []);
    } catch (err) {
      console.error('[WholesaleCatalog] loadData error:', err);
      toast.error('Error al cargar productos del módulo mayorista');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!socket) return;
    const handleSync = () => loadData();
    socket.on('wholesale_update', handleSync);
    return () => socket.off('wholesale_update', handleSync);
  }, [socket, loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [deferredSearch, categoryFilter, statusFilter]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let readyCount = 0;
    let inStockActive = 0;
    for (const p of products) {
      if (p.precios_completos) readyCount++;
      if (p.catalogo_mayorista === 1) {
        activeCount++;
        if (p.existencia > 0) inStockActive++;
      }
    }
    return {
      total: products.length,
      activeCount,
      readyCount,
      inStockActive
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = products;
    if (categoryFilter) {
      list = list.filter(p => String(p.id_categoria || '') === String(categoryFilter));
    }
    if (statusFilter === 'active') list = list.filter(p => p.catalogo_mayorista === 1);
    else if (statusFilter === 'inactive') list = list.filter(p => p.catalogo_mayorista !== 1);
    else if (statusFilter === 'ready') list = list.filter(p => p.precios_completos);
    else if (statusFilter === 'incomplete') list = list.filter(p => !p.precios_completos);
    else if (statusFilter === 'in_stock') list = list.filter(p => p.existencia > 0);

    if (deferredSearch.trim()) {
      return rankItems(list, deferredSearch, ['nombre', 'codigo', 'descripcion']);
    }
    return list;
  }, [products, categoryFilter, statusFilter, deferredSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredProducts, currentPage]);

  const allPageSelected = paginatedProducts.length > 0 && paginatedProducts.every(p => selectedIds.has(p.id_producto));

  const toggleSelectOne = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectPage = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (allPageSelected) {
        paginatedProducts.forEach(p => next.delete(p.id_producto));
      } else {
        paginatedProducts.forEach(p => next.add(p.id_producto));
      }
      return next;
    });
  };

  const handleToggleSingle = async (product) => {
    const targetActive = product.catalogo_mayorista !== 1;
    if (targetActive && !product.precios_completos) {
      toast.error('Debes definir Precios A, B y C mayores a 0 antes de activar este producto.');
      setEditingProduct(product);
      return;
    }

    setBusyId(product.id_producto);
    try {
      await api.toggleWholesaleProduct(product.id_producto, targetActive, token);
      setProducts(prev => prev.map(p => (
        p.id_producto === product.id_producto
          ? { ...p, catalogo_mayorista: targetActive ? 1 : 0 }
          : p
      )));
      toast.success(targetActive ? 'Habilitado en catálogo mayorista' : 'Deshabilitado del catálogo');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'No se pudo cambiar el estado');
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkToggle = async (targetActive) => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    setBulkBusy(true);
    try {
      const res = await api.bulkToggleWholesaleProducts(ids, targetActive, token);
      if (res?.skippedCount > 0) {
        toast(res.message, { duration: 5000 });
      } else {
        toast.success(res?.message || 'Lote actualizado');
      }
      setSelectedIds(new Set());
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error en actualización masiva');
    } finally {
      setBulkBusy(false);
    }
  };

  const handlePricingSaved = (updated) => {
    setProducts(prev => prev.map(p => (
      p.id_producto === updated.id_producto
        ? {
          ...p,
          precio_mayorista_a: updated.precio_mayorista_a,
          precio_mayorista_b: updated.precio_mayorista_b,
          precio_mayorista_c: updated.precio_mayorista_c,
          catalogo_mayorista: updated.catalogo_mayorista,
          precios_completos: updated.precios_completos
        }
        : p
    )));
    setEditingProduct(null);
  };

  const handleLockModule = () => {
    clearWholesaleSession();
    toast.success('Sesión mayorista bloqueada');
    navigate('/dashboard');
  };

  const renderPriceCell = (price, cost) => {
    if (price === null || price === undefined || Number(price) <= 0) {
      return (
        <PricePill $missing>
          <strong>—</strong>
        </PricePill>
      );
    }
    const m = calcMargin(price, cost);
    return (
      <PricePill $loss={m?.isLoss}>
        <strong>{fmtC(price)}</strong>
        {m && (
          <small>
            {m.isLoss ? <FaExclamationTriangle size={10} /> : '+'}
            {fmtC(m.profit)}
            {m.pct !== null ? ` (${m.pct.toFixed(0)}%)` : ''}
          </small>
        )}
      </PricePill>
    );
  };

  const navItems = [
    { id: 'dashboard', label: 'Resumen / Dashboard', icon: FaChartPie, title: 'Resumen Ejecutivo Mayorista', subtitle: 'KPIs del mes, rentabilidad estimada, top clientes, desempeño por ruta y accesos rápidos.' },
    { id: 'products', label: 'Catálogo y Tarifas A/B/C', icon: FaLayerGroup, title: 'Catálogo y Tarifas Mayoristas (A / B / C)', subtitle: 'Activa productos con sus 3 niveles de precio y controla márgenes sin alterar el precio normal del POS.' },
    { id: 'generator', label: 'Generador de Catálogos Pro', icon: FaFilePdf, title: 'Generador de Catálogos Pro (PDF y Excel)', subtitle: 'Crea listas personalizadas por Tarifa A, B, C o comparativo interno de 3 niveles con fotos y portada comercial.' },
    { id: 'clients', label: 'Clientes Mayoristas', icon: FaUsers, title: 'Directorio de Clientes Mayoristas', subtitle: 'Gestiona negocios, asigna rutas, consulta historial de compras y ajusta niveles A, B o C.' },
    { id: 'routes', label: 'Rutas de Distribución', icon: FaRoute, title: 'Rutas de Distribución y Cobertura', subtitle: 'Administra zonas, días de visita, vendedores de ruta, cartera de clientes y volumen facturado por ruta.' },
    { id: 'billing', label: 'Facturación y Reportes', icon: FaFileInvoiceDollar, title: 'Facturación, Proformas y Rentabilidad', subtitle: 'Emite proformas convertibles en 1 clic, facturas con descuento atómico de stock, impresión 80mm/Carta y reportes.' },
  ];

  const currentSection = navItems.find(item => item.id === activeTab) || navItems[0];

  return (
    <PageWrapper>
      <ErpShell>
        {/* BARRA LATERAL ERP B2B */}
        <Sidebar>
          <SidebarBrand>
            <strong>
              <FaTags color="#7c3aed" /> Mayorista B2B
            </strong>
            <small>Módulo aislado · PIN 1987</small>
          </SidebarBrand>

          <NavList>
            {navItems.map(item => {
              const Icon = item.icon;
              return (
                <NavItem
                  key={item.id}
                  type="button"
                  $active={activeTab === item.id}
                  onClick={() => setActiveTab(item.id)}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                </NavItem>
              );
            })}
          </NavList>

          <SidebarFooter>
            <BackBtn type="button" onClick={() => navigate('/dashboard')} style={{ width: '100%', justifyContent: 'center' }}>
              <FaArrowLeft /> Volver al Panel
            </BackBtn>
            <LockBtn
              type="button"
              onClick={handleLockModule}
              style={{ width: '100%', justifyContent: 'center' }}
              title="Cerrar sesión privada mayorista y exigir PIN nuevamente"
            >
              <FaLock /> Bloquear Módulo
            </LockBtn>
          </SidebarFooter>
        </Sidebar>

        {/* CONTENIDO PRINCIPAL */}
        <MainColumn>
          <HeaderCard style={{ marginBottom: 0 }}>
            <HeaderRow>
              <div>
                <ModuleTitle>
                  <FaTags color="#7c3aed" /> {currentSection.title}
                </ModuleTitle>
                <p style={{ margin: '5px 0 0', color: '#64748b', fontSize: '0.88rem', lineHeight: 1.45 }}>
                  {currentSection.subtitle}
                </p>
              </div>
              <IsolationBadge>
                <FaShieldAlt /> Precio Normal POS Protegido · Stock Compartido
              </IsolationBadge>
            </HeaderRow>
          </HeaderCard>

          {activeTab === 'dashboard' && (
            <WholesaleDashboardTab onNavigate={setActiveTab} />
          )}

          {activeTab === 'products' && (
        <>
          <KpiGrid>
            <KpiCard>
              <span>Total Inventario</span>
              <strong>{stats.total.toLocaleString()}</strong>
              <small>Productos disponibles para configurar</small>
            </KpiCard>
            <KpiCard $color="#7c3aed">
              <span>Activos en Catálogo</span>
              <strong>{stats.activeCount.toLocaleString()}</strong>
              <small>Con tarifas A, B y C válidas</small>
            </KpiCard>
            <KpiCard $color="#0284c7">
              <span>Con Precios A/B/C Listos</span>
              <strong>{stats.readyCount.toLocaleString()}</strong>
              <small>Habilitables en 1 clic</small>
            </KpiCard>
            <KpiCard $color="#15803d">
              <span>Activos Con Stock</span>
              <strong>{stats.inStockActive.toLocaleString()}</strong>
              <small>Listos para catálogo y venta</small>
            </KpiCard>
          </KpiGrid>

          <FilterBar>
            <SearchWrap>
              <FaSearch />
              <input
                type="text"
                placeholder="Buscar por nombre, código o descripción..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </SearchWrap>

            <FilterSelect value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="">Todas las categorías</option>
              {categories.map(c => (
                <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>
              ))}
            </FilterSelect>

            <FilterSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">Todos los productos</option>
              <option value="active">Activos en Catálogo Mayorista</option>
              <option value="inactive">Inactivos</option>
              <option value="ready">Con A, B y C completos</option>
              <option value="incomplete">Faltan precios A, B o C</option>
              <option value="in_stock">Solo con existencia &gt; 0</option>
            </FilterSelect>
          </FilterBar>

          {selectedIds.size > 0 && (
            <BulkBar>
              <div style={{ fontWeight: 700, color: '#5b21b6', fontSize: '0.9rem' }}>
                {selectedIds.size} producto(s) seleccionado(s)
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <ActionBtn $variant="success" disabled={bulkBusy} onClick={() => handleBulkToggle(true)}>
                  <FaCheckCircle /> Habilitar en Catálogo
                </ActionBtn>
                <ActionBtn $variant="danger" disabled={bulkBusy} onClick={() => handleBulkToggle(false)}>
                  <FaTimes /> Deshabilitar
                </ActionBtn>
                <ActionBtn $variant="ghost" disabled={bulkBusy} onClick={() => setSelectedIds(new Set())}>
                  Limpiar selección
                </ActionBtn>
              </div>
            </BulkBar>
          )}

          <TableCard>
            {loading ? (
              <div style={{ padding: '4rem', textAlign: 'center', color: '#64748b' }}>
                <Spinner size={28} color="#7c3aed" />
                <p style={{ marginTop: 12, fontWeight: 600 }}>Cargando catálogo mayorista...</p>
              </div>
            ) : paginatedProducts.length === 0 ? (
              <div style={{ padding: '4rem', textAlign: 'center', color: '#64748b' }}>
                <FaBoxOpen size={44} style={{ opacity: 0.3, marginBottom: 12 }} />
                <h3 style={{ margin: '0 0 6px', color: '#334155' }}>Sin resultados</h3>
                <p style={{ margin: 0 }}>Prueba otro filtro o búsqueda.</p>
              </div>
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <th style={{ width: 38, textAlign: 'center' }}>
                          <input type="checkbox" checked={allPageSelected} onChange={toggleSelectPage} />
                        </th>
                        <th>Producto</th>
                        <th>Stock</th>
                        <th>Costo (Lectura)</th>
                        <th>Precio A</th>
                        <th>Precio B</th>
                        <th>Precio C</th>
                        <th>Catálogo</th>
                        <th style={{ textAlign: 'right' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedProducts.map((p) => {
                        const isChecked = selectedIds.has(p.id_producto);
                        const isActive = p.catalogo_mayorista === 1;
                        return (
                          <tr key={p.id_producto}>
                            <td style={{ textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectOne(p.id_producto)}
                              />
                            </td>
                            <td>
                              <ProductNameCell title={p.nombre}>{p.nombre}</ProductNameCell>
                              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 3, fontFamily: 'monospace' }}>
                                {p.codigo || 'S/C'} · <span style={{ fontFamily: 'inherit' }}>{p.nombre_categoria}</span>
                              </div>
                            </td>
                            <td>
                              <span style={{
                                padding: '3px 9px',
                                borderRadius: 8,
                                fontWeight: 800,
                                fontSize: '0.8rem',
                                background: p.existencia > 5 ? '#dcfce7' : p.existencia > 0 ? '#fef3c7' : '#fee2e2',
                                color: p.existencia > 5 ? '#15803d' : p.existencia > 0 ? '#b45309' : '#b91c1c'
                              }}>
                                {p.existencia}
                              </span>
                            </td>
                            <td>
                              <strong style={{ color: '#475569' }}>{fmtC(p.costo)}</strong>
                            </td>
                            <td>{renderPriceCell(p.precio_mayorista_a, p.costo)}</td>
                            <td>{renderPriceCell(p.precio_mayorista_b, p.costo)}</td>
                            <td>{renderPriceCell(p.precio_mayorista_c, p.costo)}</td>
                            <td>
                              <StatusToggleBtn
                                type="button"
                                $active={isActive}
                                $locked={!p.precios_completos && !isActive}
                                disabled={busyId === p.id_producto}
                                onClick={() => handleToggleSingle(p)}
                                title={
                                  !p.precios_completos && !isActive
                                    ? 'Define Precios A, B y C mayores a 0 para habilitar'
                                    : isActive
                                      ? 'Clic para deshabilitar del catálogo'
                                      : 'Clic para habilitar en catálogo mayorista'
                                }
                              >
                                {isActive ? <FaToggleOn size={16} /> : <FaToggleOff size={16} />}
                                {isActive ? 'Activo' : p.precios_completos ? 'Inactivo' : 'Faltan A/B/C'}
                              </StatusToggleBtn>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <ActionBtn $variant="primary" onClick={() => setEditingProduct(p)}>
                                <FaEdit size={12} /> Precios A/B/C
                              </ActionBtn>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>

                <PaginationBar>
                  <span>
                    Mostrando {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filteredProducts.length)} de {filteredProducts.length.toLocaleString()} productos
                  </span>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <ActionBtn $variant="ghost" disabled={currentPage <= 1} onClick={() => setCurrentPage(p => p - 1)}>
                      Anterior
                    </ActionBtn>
                    <strong>Página {currentPage} / {totalPages}</strong>
                    <ActionBtn $variant="ghost" disabled={currentPage >= totalPages} onClick={() => setCurrentPage(p => p + 1)}>
                      Siguiente
                    </ActionBtn>
                  </div>
                </PaginationBar>
              </>
            )}
          </TableCard>
        </>
      )}

          {activeTab === 'generator' && (
            <WholesaleCatalogGeneratorTab products={products} categories={categories} />
          )}

          {activeTab === 'clients' && (
            <WholesaleClientsRoutesTab token={token} clientsOnly />
          )}

          {activeTab === 'routes' && (
            <WholesaleRoutesTab />
          )}

          {activeTab === 'billing' && (
            <WholesaleBillingTab products={products} token={token} onStockChanged={loadData} />
          )}
        </MainColumn>
      </ErpShell>

      <AnimatePresence>
        {editingProduct && (
          <PricingModal
            product={editingProduct}
            token={token}
            onClose={() => setEditingProduct(null)}
            onSaved={handlePricingSaved}
          />
        )}
      </AnimatePresence>
    </PageWrapper>
  );
};

export default WholesaleCatalog;
