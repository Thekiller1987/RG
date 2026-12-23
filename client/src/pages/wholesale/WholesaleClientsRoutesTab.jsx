import React, { useState, useEffect, useMemo, useCallback, useDeferredValue } from 'react';
import ReactDOM from 'react-dom';
import styled, { keyframes } from 'styled-components';
import {
  FaUsers, FaRoute, FaPlus, FaEdit, FaTrash, FaSearch, FaHistory,
  FaPhoneAlt, FaMapMarkerAlt, FaTimes, FaSave, FaSpinner,
  FaFileInvoiceDollar, FaBoxOpen, FaExclamationTriangle, FaIdCard,
  FaCalendarAlt, FaUserTie, FaStore
} from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import * as api from '../../service/api';

/* =========================================================================
   ESTILOS COMPARTIDOS (Consistencia total con Inventario y Módulo Mayorista)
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

const SegmentedControl = styled.div`
  display: inline-flex;
  background: #e2e8f0;
  padding: 4px;
  border-radius: 12px;
  gap: 4px;
`;

const SegmentBtn = styled.button`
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

const PrimaryBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 16px;
  border-radius: 10px;
  border: none;
  background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.88rem;
  cursor: pointer;
  transition: all 0.15s;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 16px -4px rgba(124, 58, 237, 0.35);
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const GhostBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: #f8fafc;
    color: #0f172a;
    border-color: #94a3b8;
  }
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const DangerBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #dc2626;
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: #fee2e2;
  }
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const FilterBar = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 0.9rem 1rem;
  margin-bottom: 1rem;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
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

const SelectControl = styled.select`
  padding: 9px 12px;
  border: 1.5px solid #cbd5e1;
  border-radius: 10px;
  background: #f8fafc;
  color: #0f172a;
  font-size: 0.88rem;
  font-weight: 600;
  outline: none;
  cursor: pointer;

  &:focus {
    background: #ffffff;
    border-color: #7c3aed;
  }
`;

const CardsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1rem;
`;

const Card = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.15rem 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
  transition: border-color 0.15s, box-shadow 0.15s;

  &:hover {
    border-color: #c4b5fd;
    box-shadow: 0 10px 20px -6px rgba(124, 58, 237, 0.1);
  }
`;

const TierSwitcher = styled.div`
  display: inline-flex;
  background: #f1f5f9;
  padding: 3px;
  border-radius: 9px;
  gap: 3px;
`;

const TierChip = styled.button`
  border: none;
  padding: 4px 10px;
  border-radius: 7px;
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
  background: ${p => {
    if (!p.$active) return 'transparent';
    if (p.$tier === 'A') return '#7c3aed';
    if (p.$tier === 'B') return '#2563eb';
    return '#0f766e';
  }};
  color: ${p => (p.$active ? '#ffffff' : '#64748b')};
  transition: all 0.15s;

  &:disabled {
    opacity: 0.55;
    cursor: wait;
  }
`;

const NumText = styled.span`
  font-variant-numeric: tabular-nums;
`;

const MetricStrip = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  background: #f8fafc;
  border: 1px solid #f1f5f9;
  border-radius: 12px;
  padding: 10px;

  div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  span {
    font-size: 0.7rem;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
  }

  strong {
    font-size: 0.96rem;
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }
`;

/* --- PORTAL MODAL STYLES --- */
const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(5px);
  z-index: 2500;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem 1rem;
  overflow-y: auto;
`;

const ModalShell = styled.div`
  background: #ffffff;
  width: 100%;
  max-width: ${p => p.$maxWidth || '580px'};
  border-radius: 20px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 25px 60px -12px rgba(0, 0, 0, 0.32);
`;

const ModalHeader = styled.div`
  padding: 1.4rem 1.6rem 1rem;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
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
  flex-shrink: 0;
`;

const FormGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.9rem;

  @media (max-width: 560px) {
    grid-template-columns: 1fr;
  }
`;

const FormField = styled.div`
  display: flex;
  flex-direction: column;
  gap: 5px;
  grid-column: ${p => (p.$full ? '1 / -1' : 'auto')};

  label {
    font-size: 0.78rem;
    font-weight: 700;
    color: #475569;
  }

  input, select, textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 9px 12px;
    border: 1.5px solid #cbd5e1;
    border-radius: 10px;
    font-size: 0.9rem;
    color: #0f172a;
    outline: none;
    font-family: inherit;

    &:focus {
      border-color: #7c3aed;
      box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.12);
    }
  }
`;

const HistoryTable = styled.table`
  width: 100%;
  border-collapse: collapse;

  th {
    background: #f8fafc;
    color: #475569;
    font-size: 0.72rem;
    font-weight: 800;
    text-transform: uppercase;
    padding: 9px 10px;
    text-align: left;
    border-bottom: 1px solid #e2e8f0;
  }

  td {
    padding: 9px 10px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 0.84rem;
    color: #1e293b;
  }
`;

const fmtC = (n) =>
  `C$ ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (iso) => {
  if (!iso) return 'Sin compras';
  return new Date(iso).toLocaleDateString('es-NI', {
    timeZone: 'America/Managua',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

/* =========================================================================
   MODALES PORTALIZADOS (Confirmación, Ruta, Cliente, Historial)
========================================================================= */

const ConfirmModal = ({ open, title, message, confirmLabel = 'Confirmar', loading, onCancel, onConfirm }) => {
  if (!open) return null;
  return ReactDOM.createPortal(
    <Overlay onClick={onCancel}>
      <ModalShell $maxWidth="420px" onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FaExclamationTriangle color="#dc2626" /> {title}
          </h3>
          <button type="button" onClick={onCancel} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FaTimes />
          </button>
        </ModalHeader>
        <ModalBody>
          <p style={{ margin: 0, color: '#475569', fontSize: '0.92rem', lineHeight: 1.5 }}>{message}</p>
        </ModalBody>
        <ModalFooter>
          <GhostBtn type="button" disabled={loading} onClick={onCancel}>Cancelar</GhostBtn>
          <DangerBtn type="button" disabled={loading} onClick={onConfirm}>
            {loading ? <Spin /> : <FaTrash size={12} />} {loading ? 'Procesando...' : confirmLabel}
          </DangerBtn>
        </ModalFooter>
      </ModalShell>
    </Overlay>,
    document.body
  );
};

const RouteFormModal = ({ route, token, onClose, onSaved }) => {
  const isEdit = Boolean(route?.id_ruta);
  const [form, setForm] = useState({
    nombre: route?.nombre || '',
    zona: route?.zona || '',
    dias_visita: route?.dias_visita || '',
    encargado: route?.encargado || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      toast.error('Ingresa el nombre de la ruta.');
      return;
    }
    setSaving(true);
    try {
      if (isEdit) {
        await api.updateWholesaleRoute(route.id_ruta, form, token);
        toast.success('Ruta actualizada');
      } else {
        await api.createWholesaleRoute(form, token);
        toast.success('Ruta creada');
      }
      onSaved();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error al guardar ruta');
    } finally {
      setSaving(false);
    }
  };

  return ReactDOM.createPortal(
    <Overlay onClick={onClose}>
      <ModalShell $maxWidth="520px" onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FaRoute color="#7c3aed" /> {isEdit ? 'Editar Ruta Mayorista' : 'Nueva Ruta Mayorista'}
          </h3>
          <button type="button" onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FaTimes />
          </button>
        </ModalHeader>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <ModalBody>
            <FormGrid>
              <FormField $full>
                <label>Nombre de la Ruta *</label>
                <input
                  value={form.nombre}
                  onChange={(e) => setForm(f => ({ ...f, nombre: e.target.value }))}
                  placeholder="Ej: Ruta Norte, Ruta Sur, Local Juigalpa"
                  required
                />
              </FormField>
              <FormField $full>
                <label>Zona / Cobertura</label>
                <input
                  value={form.zona}
                  onChange={(e) => setForm(f => ({ ...f, zona: e.target.value }))}
                  placeholder="Ej: Santo Tomás, Villa Sandino, Acoyapa"
                />
              </FormField>
              <FormField>
                <label>Días de Visita</label>
                <input
                  value={form.dias_visita}
                  onChange={(e) => setForm(f => ({ ...f, dias_visita: e.target.value }))}
                  placeholder="Ej: Lunes y Jueves"
                />
              </FormField>
              <FormField>
                <label>Encargado / Vendedor</label>
                <input
                  value={form.encargado}
                  onChange={(e) => setForm(f => ({ ...f, encargado: e.target.value }))}
                  placeholder="Nombre del agente de ruta"
                />
              </FormField>
            </FormGrid>
          </ModalBody>
          <ModalFooter>
            <GhostBtn type="button" onClick={onClose}>Cancelar</GhostBtn>
            <PrimaryBtn type="submit" disabled={saving}>
              {saving ? <Spin /> : <FaSave />} {saving ? 'Guardando...' : 'Guardar Ruta'}
            </PrimaryBtn>
          </ModalFooter>
        </form>
      </ModalShell>
    </Overlay>,
    document.body
  );
};

const ClientFormModal = ({ client, routes, token, onClose, onSaved }) => {
  const isEdit = Boolean(client?.id_cliente_mayorista);
  const [form, setForm] = useState({
    nombre_negocio: client?.nombre_negocio || '',
    contacto: client?.contacto || '',
    telefono: client?.telefono || '',
    direccion: client?.direccion || '',
    ruc_cedula: client?.ruc_cedula || '',
    id_ruta: client?.id_ruta || '',
    nivel_precio: client?.nivel_precio || 'C',
    notas: client?.notas || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nombre_negocio.trim()) {
      toast.error('Ingresa el nombre del negocio o cliente.');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, id_ruta: form.id_ruta ? Number(form.id_ruta) : null };
      if (isEdit) {
        await api.updateWholesaleClient(client.id_cliente_mayorista, payload, token);
        toast.success('Cliente mayorista actualizado');
      } else {
        await api.createWholesaleClient(payload, token);
        toast.success('Cliente mayorista creado');
      }
      onSaved();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error al guardar cliente');
    } finally {
      setSaving(false);
    }
  };

  return ReactDOM.createPortal(
    <Overlay onClick={onClose}>
      <ModalShell $maxWidth="620px" onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FaStore color="#7c3aed" /> {isEdit ? 'Editar Cliente Mayorista' : 'Nuevo Cliente Mayorista'}
          </h3>
          <button type="button" onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FaTimes />
          </button>
        </ModalHeader>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <ModalBody>
            <FormGrid>
              <FormField $full>
                <label>Nombre del Negocio / Cliente *</label>
                <input
                  value={form.nombre_negocio}
                  onChange={(e) => setForm(f => ({ ...f, nombre_negocio: e.target.value }))}
                  placeholder="Ej: Taller y Repuestos El Progreso"
                  required
                />
              </FormField>
              <FormField>
                <label>Persona de Contacto</label>
                <input
                  value={form.contacto}
                  onChange={(e) => setForm(f => ({ ...f, contacto: e.target.value }))}
                  placeholder="Nombre del encargado"
                />
              </FormField>
              <FormField>
                <label>Teléfono / WhatsApp</label>
                <input
                  value={form.telefono}
                  onChange={(e) => setForm(f => ({ ...f, telefono: e.target.value }))}
                  placeholder="Ej: 8888-9999"
                />
              </FormField>
              <FormField>
                <label>RUC / Cédula</label>
                <input
                  value={form.ruc_cedula}
                  onChange={(e) => setForm(f => ({ ...f, ruc_cedula: e.target.value }))}
                  placeholder="Identificación fiscal"
                />
              </FormField>
              <FormField>
                <label>Ruta Asignada</label>
                <select
                  value={form.id_ruta}
                  onChange={(e) => setForm(f => ({ ...f, id_ruta: e.target.value }))}
                >
                  <option value="">-- Sin Ruta Asignada --</option>
                  {routes.map(r => (
                    <option key={r.id_ruta} value={r.id_ruta}>{r.nombre}</option>
                  ))}
                </select>
              </FormField>
              <FormField $full>
                <label>Nivel de Tarifa Mayorista</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {[
                    { id: 'A', label: 'Nivel A', desc: 'Mayor volumen' },
                    { id: 'B', label: 'Nivel B', desc: 'Intermedio' },
                    { id: 'C', label: 'Nivel C', desc: 'Mayorista base' },
                  ].map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, nivel_precio: t.id }))}
                      style={{
                        padding: '10px 8px',
                        borderRadius: 10,
                        border: `2px solid ${form.nivel_precio === t.id ? '#7c3aed' : '#e2e8f0'}`,
                        background: form.nivel_precio === t.id ? '#f5f3ff' : '#ffffff',
                        color: form.nivel_precio === t.id ? '#6d28d9' : '#475569',
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      <div>{t.label}</div>
                      <small style={{ fontWeight: 600, opacity: 0.8 }}>{t.desc}</small>
                    </button>
                  ))}
                </div>
              </FormField>
              <FormField $full>
                <label>Dirección</label>
                <input
                  value={form.direccion}
                  onChange={(e) => setForm(f => ({ ...f, direccion: e.target.value }))}
                  placeholder="Dirección completa de entrega"
                />
              </FormField>
              <FormField $full>
                <label>Notas / Condiciones</label>
                <textarea
                  rows={2}
                  value={form.notas}
                  onChange={(e) => setForm(f => ({ ...f, notas: e.target.value }))}
                  placeholder="Observaciones de entrega, días de pedido, etc."
                />
              </FormField>
            </FormGrid>
          </ModalBody>
          <ModalFooter>
            <GhostBtn type="button" onClick={onClose}>Cancelar</GhostBtn>
            <PrimaryBtn type="submit" disabled={saving}>
              {saving ? <Spin /> : <FaSave />} {saving ? 'Guardando...' : 'Guardar Cliente'}
            </PrimaryBtn>
          </ModalFooter>
        </form>
      </ModalShell>
    </Overlay>,
    document.body
  );
};

const ClientHistoryModal = ({ client, token, onClose, onTierChanged }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingTier, setUpdatingTier] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.fetchWholesaleClientHistory(client.id_cliente_mayorista, token);
      setData(res);
    } catch (err) {
      toast.error('Error al cargar historial del cliente');
    } finally {
      setLoading(false);
    }
  }, [client.id_cliente_mayorista, token]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleQuickTier = async (nextTier) => {
    if (!data || data.cliente.nivel_precio === nextTier) return;
    setUpdatingTier(true);
    try {
      await api.updateWholesaleClientTier(client.id_cliente_mayorista, nextTier, token);
      setData(prev => ({ ...prev, cliente: { ...prev.cliente, nivel_precio: nextTier } }));
      onTierChanged(client.id_cliente_mayorista, nextTier);
      toast.success(`Cliente actualizado a Nivel ${nextTier}`);
    } catch (err) {
      toast.error('No se pudo actualizar el nivel');
    } finally {
      setUpdatingTier(false);
    }
  };

  return ReactDOM.createPortal(
    <Overlay onClick={onClose}>
      <ModalShell $maxWidth="820px" onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FaHistory color="#7c3aed" /> Expediente Mayorista — {client.nombre_negocio}
            </h3>
            <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: 3 }}>
              {client.nombre_ruta ? `Ruta: ${client.nombre_ruta}` : 'Sin ruta asignada'}
              {client.telefono ? ` · Tel: ${client.telefono}` : ''}
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FaTimes />
          </button>
        </ModalHeader>

        <ModalBody>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              <Spin size={26} color="#7c3aed" />
              <p style={{ marginTop: 10, fontWeight: 600 }}>Cargando historial de compras...</p>
            </div>
          ) : data ? (
            <>
              {/* Categorización rápida de Nivel A/B/C */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 12, padding: '10px 14px', marginBottom: '1rem' }}>
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#5b21b6', textTransform: 'uppercase' }}>Categorización de Tarifa</div>
                  <div style={{ fontSize: '0.84rem', color: '#475569' }}>Sube o baja el nivel del cliente según su volumen mensual e histórico.</div>
                </div>
                <TierSwitcher>
                  {['A', 'B', 'C'].map(t => (
                    <TierChip
                      key={t}
                      type="button"
                      $tier={t}
                      $active={data.cliente.nivel_precio === t}
                      disabled={updatingTier}
                      onClick={() => handleQuickTier(t)}
                    >
                      Nivel {t}
                    </TierChip>
                  ))}
                </TierSwitcher>
              </div>

              {/* KPIs del Cliente */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: '1.25rem' }}>
                {[
                  { lbl: 'Total Histórico', val: fmtC(data.resumen.total_historico), color: '#0f172a' },
                  { lbl: 'Comprado Este Mes', val: fmtC(data.resumen.total_mes), color: '#7c3aed' },
                  { lbl: 'Facturas / Proformas', val: `${data.resumen.total_facturas} / ${data.resumen.total_proformas}`, color: '#0284c7' },
                  { lbl: 'Ticket Promedio', val: fmtC(data.resumen.ticket_promedio), color: '#15803d' },
                ].map(k => (
                  <div key={k.lbl} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 12px' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>{k.lbl}</div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: k.color, fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>{k.val}</div>
                  </div>
                ))}
              </div>

              {/* Productos Frecuentes */}
              <h4 style={{ margin: '0 0 0.6rem', fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                <FaBoxOpen color="#7c3aed" /> Productos Más Comprados
              </h4>
              {data.productos_frecuentes.length === 0 ? (
                <div style={{ background: '#f8fafc', borderRadius: 10, padding: '1rem', color: '#94a3b8', fontSize: '0.86rem', marginBottom: '1.25rem' }}>
                  Este cliente aún no registra facturas confirmadas.
                </div>
              ) : (
                <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: '1.25rem' }}>
                  <HistoryTable>
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Producto</th>
                        <th style={{ textAlign: 'right' }}>Unidades</th>
                        <th style={{ textAlign: 'right' }}>Total Comprado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.productos_frecuentes.map(tp => (
                        <tr key={tp.id_producto}>
                          <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{tp.codigo_producto || 'S/C'}</td>
                          <td style={{ fontWeight: 600 }}>{tp.nombre_producto}</td>
                          <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{tp.total_unidades}</td>
                          <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: 800, color: '#6d28d9' }}>{fmtC(tp.total_comprado)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </HistoryTable>
                </div>
              )}

              {/* Documentos: Facturas y Proformas */}
              <h4 style={{ margin: '0 0 0.6rem', fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                <FaFileInvoiceDollar color="#7c3aed" /> Historial de Facturas y Proformas ({data.documentos.length})
              </h4>
              {data.documentos.length === 0 ? (
                <div style={{ background: '#f8fafc', borderRadius: 10, padding: '1rem', color: '#94a3b8', fontSize: '0.86rem' }}>
                  Sin facturas ni proformas registradas todavía.
                </div>
              ) : (
                <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
                  <HistoryTable>
                    <thead>
                      <tr>
                        <th>Documento</th>
                        <th>Fecha</th>
                        <th>Tipo / Estado</th>
                        <th>Tarifa</th>
                        <th style={{ textAlign: 'right' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.documentos.map(d => (
                        <tr key={d.id_venta_mayorista}>
                          <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{d.codigo_doc}</td>
                          <td>{fmtDate(d.fecha)}</td>
                          <td>
                            <span style={{
                              padding: '2px 8px',
                              borderRadius: 99,
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              background: d.estado === 'ANULADA' ? '#fee2e2' : d.tipo_documento === 'PROFORMA' ? '#fef3c7' : '#dcfce7',
                              color: d.estado === 'ANULADA' ? '#b91c1c' : d.tipo_documento === 'PROFORMA' ? '#b45309' : '#15803d'
                            }}>
                              {d.tipo_documento} · {d.estado}
                            </span>
                          </td>
                          <td>Nivel {d.nivel_precio}</td>
                          <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: 800 }}>{fmtC(d.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </HistoryTable>
                </div>
              )}
            </>
          ) : null}
        </ModalBody>

        <ModalFooter>
          <GhostBtn type="button" onClick={onClose}>Cerrar Expediente</GhostBtn>
        </ModalFooter>
      </ModalShell>
    </Overlay>,
    document.body
  );
};

/* =========================================================================
   COMPONENTE PRINCIPAL TAB 3: CLIENTES MAYORISTAS Y RUTAS
========================================================================= */

export default function WholesaleClientsRoutesTab({ token, clientsOnly = false }) {
  const [subView, setSubView] = useState('clients'); // 'clients' | 'routes'
  const [clients, setClients] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearch = useDeferredValue(searchTerm);
  const [routeFilter, setRouteFilter] = useState('');
  const [tierFilter, setTierFilter] = useState('');

  // Modales
  const [routeModal, setRouteModal] = useState({ open: false, item: null });
  const [clientModal, setClientModal] = useState({ open: false, item: null });
  const [historyClient, setHistoryClient] = useState(null);
  const [confirmState, setConfirmState] = useState({ open: false, kind: null, item: null, loading: false });
  const [tierBusyId, setTierBusyId] = useState(null);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [cRes, rRes] = await Promise.all([
        api.fetchWholesaleClients(token),
        api.fetchWholesaleRoutes(token)
      ]);
      setClients(Array.isArray(cRes) ? cRes : []);
      setRoutes(Array.isArray(rRes) ? rRes : []);
    } catch (err) {
      toast.error('Error al cargar clientes y rutas mayoristas');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredClients = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return clients.filter(c => {
      if (routeFilter && String(c.id_ruta || '') !== String(routeFilter)) return false;
      if (tierFilter && c.nivel_precio !== tierFilter) return false;
      if (!q) return true;
      return (
        String(c.nombre_negocio || '').toLowerCase().includes(q) ||
        String(c.contacto || '').toLowerCase().includes(q) ||
        String(c.telefono || '').toLowerCase().includes(q) ||
        String(c.ruc_cedula || '').toLowerCase().includes(q) ||
        String(c.nombre_ruta || '').toLowerCase().includes(q)
      );
    });
  }, [clients, deferredSearch, routeFilter, tierFilter]);

  const filteredRoutes = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter(r =>
      String(r.nombre || '').toLowerCase().includes(q) ||
      String(r.zona || '').toLowerCase().includes(q) ||
      String(r.encargado || '').toLowerCase().includes(q)
    );
  }, [routes, deferredSearch]);

  const handleQuickTierChange = async (clientId, nextTier) => {
    setTierBusyId(clientId);
    try {
      await api.updateWholesaleClientTier(clientId, nextTier, token);
      setClients(prev => prev.map(c => (
        c.id_cliente_mayorista === clientId ? { ...c, nivel_precio: nextTier } : c
      )));
      toast.success(`Tarifa actualizada a Nivel ${nextTier}`);
    } catch (err) {
      toast.error('Error al cambiar nivel del cliente');
    } finally {
      setTierBusyId(null);
    }
  };

  const executeDelete = async () => {
    const { kind, item } = confirmState;
    if (!item) return;
    setConfirmState(prev => ({ ...prev, loading: true }));
    try {
      if (kind === 'route') {
        await api.deleteWholesaleRoute(item.id_ruta, token);
        toast.success('Ruta eliminada');
      } else if (kind === 'client') {
        const res = await api.deleteWholesaleClient(item.id_cliente_mayorista, token);
        toast.success(res?.message || 'Cliente eliminado');
      }
      setConfirmState({ open: false, kind: null, item: null, loading: false });
      await loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'No se pudo eliminar');
      setConfirmState(prev => ({ ...prev, loading: false }));
    }
  };

  return (
    <div>
      <SubHeader>
        {clientsOnly ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FaUsers style={{ color: '#7c3aed' }} /> Directorio de Clientes Mayoristas ({clients.length})
            </h3>
          </div>
        ) : (
          <SegmentedControl>
            <SegmentBtn type="button" $active={subView === 'clients'} onClick={() => setSubView('clients')}>
              <FaUsers /> Clientes Mayoristas ({clients.length})
            </SegmentBtn>
            <SegmentBtn type="button" $active={subView === 'routes'} onClick={() => setSubView('routes')}>
              <FaRoute /> Rutas ({routes.length})
            </SegmentBtn>
          </SegmentedControl>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!clientsOnly && (
            <GhostBtn type="button" onClick={() => setRouteModal({ open: true, item: null })}>
              <FaPlus size={12} /> Nueva Ruta
            </GhostBtn>
          )}
          <PrimaryBtn type="button" onClick={() => setClientModal({ open: true, item: null })}>
            <FaPlus size={12} /> Nuevo Cliente Mayorista
          </PrimaryBtn>
        </div>
      </SubHeader>

      <FilterBar>
        <SearchWrap>
          <FaSearch />
          <input
            type="text"
            placeholder={subView === 'clients' ? 'Buscar cliente, contacto, teléfono, RUC o ruta...' : 'Buscar ruta, zona o encargado...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </SearchWrap>

        {subView === 'clients' && (
          <>
            <SelectControl value={routeFilter} onChange={(e) => setRouteFilter(e.target.value)}>
              <option value="">Todas las rutas</option>
              {routes.map(r => (
                <option key={r.id_ruta} value={r.id_ruta}>{r.nombre}</option>
              ))}
            </SelectControl>

            <SelectControl value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
              <option value="">Todos los niveles</option>
              <option value="A">Solo Nivel A</option>
              <option value="B">Solo Nivel B</option>
              <option value="C">Solo Nivel C</option>
            </SelectControl>
          </>
        )}
      </FilterBar>

      {loading ? (
        <div style={{ background: 'white', borderRadius: 16, padding: '3.5rem', textAlign: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
          <Spin size={26} color="#7c3aed" />
          <p style={{ marginTop: 10, fontWeight: 600 }}>Cargando directorio mayorista...</p>
        </div>
      ) : subView === 'clients' ? (
        filteredClients.length === 0 ? (
          <div style={{ background: 'white', borderRadius: 16, padding: '3.5rem 2rem', textAlign: 'center', color: '#64748b', border: '1px dashed #cbd5e1' }}>
            <FaUsers size={42} color="#7c3aed" style={{ opacity: 0.4, marginBottom: 10 }} />
            <h3 style={{ margin: '0 0 6px', color: '#0f172a' }}>Sin clientes mayoristas</h3>
            <p style={{ margin: '0 0 1rem' }}>Crea tus clientes mayoristas, asígnales su ruta y clasifícalos en Nivel A, B o C.</p>
            <PrimaryBtn type="button" onClick={() => setClientModal({ open: true, item: null })}>
              <FaPlus size={12} /> Crear Primer Cliente Mayorista
            </PrimaryBtn>
          </div>
        ) : (
          <CardsGrid>
            {filteredClients.map(c => (
              <Card key={c.id_cliente_mayorista}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                      {c.nombre_negocio}
                    </h3>
                    <div style={{ fontSize: '0.8rem', color: '#6d28d9', fontWeight: 700, marginTop: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <FaRoute size={11} /> {c.nombre_ruta || 'Sin ruta asignada'}
                    </div>
                  </div>
                  <TierSwitcher title="Cambiar nivel de tarifa rápido">
                    {['A', 'B', 'C'].map(t => (
                      <TierChip
                        key={t}
                        type="button"
                        $tier={t}
                        $active={c.nivel_precio === t}
                        disabled={tierBusyId === c.id_cliente_mayorista}
                        onClick={() => handleQuickTierChange(c.id_cliente_mayorista, t)}
                      >
                        {t}
                      </TierChip>
                    ))}
                  </TierSwitcher>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.83rem', color: '#475569' }}>
                  {c.contacto && <div><FaUserTie size={11} style={{ marginRight: 6, color: '#94a3b8' }} />{c.contacto}</div>}
                  {c.telefono && <div><FaPhoneAlt size={11} style={{ marginRight: 6, color: '#94a3b8' }} />{c.telefono}</div>}
                  {c.ruc_cedula && <div><FaIdCard size={11} style={{ marginRight: 6, color: '#94a3b8' }} />{c.ruc_cedula}</div>}
                  {c.direccion && <div><FaMapMarkerAlt size={11} style={{ marginRight: 6, color: '#94a3b8' }} />{c.direccion}</div>}
                </div>

                <MetricStrip>
                  <div>
                    <span>Comprado Mes</span>
                    <strong style={{ color: '#7c3aed' }}>{fmtC(c.total_mes)}</strong>
                  </div>
                  <div>
                    <span>Total Histórico</span>
                    <strong>{fmtC(c.total_historico)}</strong>
                  </div>
                  <div>
                    <span>Facturas / Prof.</span>
                    <strong><NumText>{c.total_facturas} / {c.total_proformas}</NumText></strong>
                  </div>
                  <div>
                    <span>Última Compra</span>
                    <strong style={{ fontSize: '0.82rem', color: '#475569' }}>{fmtDate(c.ultima_compra)}</strong>
                  </div>
                </MetricStrip>

                <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 4 }}>
                  <PrimaryBtn type="button" style={{ flex: 1, justifyContent: 'center', padding: '8px 10px', fontSize: '0.82rem' }} onClick={() => setHistoryClient(c)}>
                    <FaHistory size={12} /> Historial
                  </PrimaryBtn>
                  <GhostBtn type="button" onClick={() => setClientModal({ open: true, item: c })} title="Editar cliente">
                    <FaEdit size={13} />
                  </GhostBtn>
                  <DangerBtn
                    type="button"
                    onClick={() => setConfirmState({ open: true, kind: 'client', item: c, loading: false })}
                    title="Eliminar cliente"
                  >
                    <FaTrash size={12} />
                  </DangerBtn>
                </div>
              </Card>
            ))}
          </CardsGrid>
        )
      ) : filteredRoutes.length === 0 ? (
        <div style={{ background: 'white', borderRadius: 16, padding: '3.5rem 2rem', textAlign: 'center', color: '#64748b', border: '1px dashed #cbd5e1' }}>
          <FaRoute size={42} color="#7c3aed" style={{ opacity: 0.4, marginBottom: 10 }} />
          <h3 style={{ margin: '0 0 6px', color: '#0f172a' }}>Sin rutas configuradas</h3>
          <p style={{ margin: '0 0 1rem' }}>Crea tus rutas comerciales (Norte, Sur, Local, etc.) para organizar tus clientes mayoristas.</p>
          <PrimaryBtn type="button" onClick={() => setRouteModal({ open: true, item: null })}>
            <FaPlus size={12} /> Crear Primera Ruta
          </PrimaryBtn>
        </div>
      ) : (
        <CardsGrid>
          {filteredRoutes.map(r => (
            <Card key={r.id_ruta}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FaRoute color="#7c3aed" /> {r.nombre}
                </h3>
                <span style={{ background: '#f5f3ff', color: '#6d28d9', fontWeight: 800, fontSize: '0.78rem', padding: '4px 10px', borderRadius: 99, fontVariantNumeric: 'tabular-nums' }}>
                  {r.total_clientes} cliente(s)
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.84rem', color: '#475569' }}>
                <div><FaMapMarkerAlt size={11} style={{ marginRight: 6, color: '#94a3b8' }} /><strong>Zona:</strong> {r.zona || 'Sin especificar'}</div>
                <div><FaCalendarAlt size={11} style={{ marginRight: 6, color: '#94a3b8' }} /><strong>Visitas:</strong> {r.dias_visita || 'Sin definir'}</div>
                <div><FaUserTie size={11} style={{ marginRight: 6, color: '#94a3b8' }} /><strong>Encargado:</strong> {r.encargado || 'Sin asignar'}</div>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                <GhostBtn type="button" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setRouteModal({ open: true, item: r })}>
                  <FaEdit size={12} /> Editar
                </GhostBtn>
                <DangerBtn type="button" onClick={() => setConfirmState({ open: true, kind: 'route', item: r, loading: false })}>
                  <FaTrash size={12} />
                </DangerBtn>
              </div>
            </Card>
          ))}
        </CardsGrid>
      )}

      {routeModal.open && (
        <RouteFormModal
          route={routeModal.item}
          token={token}
          onClose={() => setRouteModal({ open: false, item: null })}
          onSaved={() => { setRouteModal({ open: false, item: null }); loadAll(); }}
        />
      )}

      {clientModal.open && (
        <ClientFormModal
          client={clientModal.item}
          routes={routes}
          token={token}
          onClose={() => setClientModal({ open: false, item: null })}
          onSaved={() => { setClientModal({ open: false, item: null }); loadAll(); }}
        />
      )}

      {historyClient && (
        <ClientHistoryModal
          client={historyClient}
          token={token}
          onClose={() => setHistoryClient(null)}
          onTierChanged={(cid, nextTier) => {
            setClients(prev => prev.map(c => (c.id_cliente_mayorista === cid ? { ...c, nivel_precio: nextTier } : c)));
          }}
        />
      )}

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.kind === 'route' ? 'Eliminar Ruta' : 'Eliminar Cliente Mayorista'}
        message={
          confirmState.kind === 'route'
            ? `¿Deseas eliminar la ruta "${confirmState.item?.nombre}"? Los clientes asignados quedarán sin ruta.`
            : `¿Deseas eliminar a "${confirmState.item?.nombre_negocio}"? Si tiene historial de facturas se archivará para conservar los registros.`
        }
        confirmLabel="Sí, eliminar"
        loading={confirmState.loading}
        onCancel={() => setConfirmState({ open: false, kind: null, item: null, loading: false })}
        onConfirm={executeDelete}
      />
    </div>
  );
}
