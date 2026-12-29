import React, { useState, useEffect, useMemo } from 'react';
import ReactDOM from 'react-dom';
import styled, { keyframes } from 'styled-components';
import {
  FaMapMarkerAlt, FaWarehouse, FaLayerGroup, FaStickyNote, FaTimes,
  FaEdit, FaSave, FaSpinner, FaBoxOpen, FaPlus, FaCheck
} from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import * as api from '../service/api';

const spin = keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`;
const Spin = styled(FaSpinner)`animation: ${spin} 0.8s linear infinite;`;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.62);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  z-index: 9999;
`;

const ModalCard = styled.div`
  background: #ffffff;
  border-radius: 18px;
  width: 100%;
  max-width: 490px;
  box-shadow: 0 25px 60px rgba(15, 23, 42, 0.3);
  overflow: hidden;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
`;

const Header = styled.div`
  padding: 1rem 1.25rem;
  background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
  color: #ffffff;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;

  h3 {
    margin: 0;
    font-size: 1rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    gap: 8px;
  }
`;

const CloseBtn = styled.button`
  background: rgba(255, 255, 255, 0.16);
  border: none;
  color: #ffffff;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.28);
  }
`;

const Body = styled.div`
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const ProductStrip = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
`;

const Thumb = styled.div`
  width: 58px;
  height: 58px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #94a3b8;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

const LocationHighlight = styled.div`
  border-radius: 14px;
  padding: 1rem 1.15rem;
  background: ${p => (p.$assigned ? 'linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)' : '#f8fafc')};
  border: 1.5px solid ${p => (p.$assigned ? '#93c5fd' : '#e2e8f0')};
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const LocRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;

  small {
    font-size: 0.7rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #64748b;
    display: flex;
    align-items: center;
    gap: 5px;
  }

  strong {
    font-size: 1.25rem;
    font-weight: 900;
    color: #0f172a;
    line-height: 1.2;
  }
`;

const FieldGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 5px;

  label {
    font-size: 0.74rem;
    font-weight: 700;
    text-transform: uppercase;
    color: #475569;
  }

  select, input {
    width: 100%;
    box-sizing: border-box;
    padding: 9px 11px;
    border: 1.5px solid #cbd5e1;
    border-radius: 10px;
    font-size: 0.88rem;
    color: #0f172a;
    background: #ffffff;
    outline: none;

    &:focus {
      border-color: #2563eb;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
    }
  }
`;

const InlineRow = styled.div`
  display: flex;
  gap: 6px;
  align-items: center;
`;

const Btn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: ${p => (p.$icon ? '9px 11px' : '9px 15px')};
  border-radius: 10px;
  border: 1px solid ${p => (p.$primary ? '#2563eb' : '#cbd5e1')};
  background: ${p => (p.$primary ? '#2563eb' : '#ffffff')};
  color: ${p => (p.$primary ? '#ffffff' : '#334155')};
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;

  &:hover:not(:disabled) {
    filter: brightness(0.96);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const Footer = styled.div`
  padding: 0.9rem 1.25rem;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
`;

export default function ProductLocationModal({ product, onClose, onLocationUpdated }) {
  const { token, user, hasPermission } = useAuth();
  const [thumbUrl, setThumbUrl] = useState(null);
  const [editMode, setEditMode] = useState(false);

  const [sections, setSections] = useState([]);
  const [loadingLocs, setLoadingLocs] = useState(false);
  const [saving, setSaving] = useState(false);

  const [seccionId, setSeccionId] = useState('');
  const [estanteId, setEstanteId] = useState('');
  const [nota, setNota] = useState('');

  // Creación rápida inline
  const [quickAdd, setQuickAdd] = useState(null); // 'section' | 'shelf' | null
  const [quickName, setQuickName] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);

  const canEditLocation = useMemo(() => {
    if (!user) return false;
    const role = String(user.rol || '').trim().toLowerCase();
    if (role === 'administrador' || role === 'admin' || user.es_principal) {
      return true;
    }
    if (typeof hasPermission === 'function') {
      return Boolean(hasPermission('ubicaciones.organizar'));
    }
    return false;
  }, [user, hasPermission]);

  const canManageCatalog = useMemo(() => {
    if (!user) return false;
    const role = String(user.rol || '').trim().toLowerCase();
    if (role === 'administrador' || role === 'admin' || user.es_principal) {
      return true;
    }
    if (typeof hasPermission === 'function') {
      return Boolean(hasPermission('inventario.crear'));
    }
    return false;
  }, [user, hasPermission]);

  useEffect(() => {
    if (!product) return;
    setSeccionId(product.id_seccion ? String(product.id_seccion) : '');
    setEstanteId(product.id_estante ? String(product.id_estante) : '');
    setNota(product.ubicacion_nota || '');
    setEditMode(false);
    setQuickAdd(null);

    let cancelled = false;
    const cached = api.getCachedImage(product.id_producto);
    if (cached) {
      setThumbUrl(cached);
    } else if (product.imagen) {
      setThumbUrl(product.imagen);
    } else {
      setThumbUrl(null);
      api.fetchProductImage(product.id_producto).then((img) => {
        if (!cancelled && img) setThumbUrl(img);
      });
    }
    return () => { cancelled = true; };
  }, [product]);

  useEffect(() => {
    if (!editMode || !product) return;
    let cancelled = false;
    setLoadingLocs(true);
    api.fetchLocations(token)
      .then((res) => {
        if (!cancelled) setSections(Array.isArray(res) ? res : []);
      })
      .catch(() => toast.error('No se pudieron cargar las secciones de bodega.'))
      .finally(() => {
        if (!cancelled) setLoadingLocs(false);
      });
    return () => { cancelled = true; };
  }, [editMode, product, token]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  const availableShelves = useMemo(() => {
    const sec = sections.find((s) => String(s.id_seccion) === String(seccionId));
    return sec?.estantes || [];
  }, [sections, seccionId]);

  if (!product) return null;

  const hasLocation = Boolean(product.id_seccion || product.seccion_nombre || product.id_estante || product.estante_nombre || product.ubicacion_nota);

  const handleQuickCreate = async () => {
    if (!quickName.trim()) return;
    setQuickSaving(true);
    try {
      if (quickAdd === 'section') {
        const created = await api.createLocationSection({ nombre: quickName.trim() }, token);
        const list = await api.fetchLocations(token);
        setSections(Array.isArray(list) ? list : []);
        if (created?.id_seccion) {
          setSeccionId(String(created.id_seccion));
          setEstanteId('');
        }
        toast.success(`Sección "${quickName.trim()}" creada.`);
      } else if (quickAdd === 'shelf' && seccionId) {
        const created = await api.createLocationShelf(
          { id_seccion: Number(seccionId), nombre: quickName.trim() },
          token
        );
        const list = await api.fetchLocations(token);
        setSections(Array.isArray(list) ? list : []);
        if (created?.id_estante) setEstanteId(String(created.id_estante));
        toast.success(`Estante "${quickName.trim()}" creado.`);
      }
      setQuickAdd(null);
      setQuickName('');
    } catch (err) {
      toast.error(err.message || 'No se pudo crear.');
    } finally {
      setQuickSaving(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api.updateProductLocation(
        product.id_producto,
        {
          id_seccion: seccionId ? Number(seccionId) : null,
          id_estante: estanteId ? Number(estanteId) : null,
          ubicacion_nota: nota.trim() || null,
        },
        token
      );
      toast.success('Ubicación guardada correctamente.');
      onLocationUpdated?.(updated);
      setEditMode(false);
      onClose?.();
    } catch (err) {
      toast.error(err.message || 'Error al guardar la ubicación.');
    } finally {
      setSaving(false);
    }
  };

  return ReactDOM.createPortal(
    <Overlay onClick={onClose}>
      <ModalCard onClick={(e) => e.stopPropagation()}>
        <Header>
          <h3><FaMapMarkerAlt style={{ color: '#38bdf8' }} /> Ubicación en Bodega</h3>
          <CloseBtn type="button" onClick={onClose} title="Cerrar">
            <FaTimes />
          </CloseBtn>
        </Header>

        <Body>
          <ProductStrip>
            <Thumb>
              {thumbUrl ? <img src={thumbUrl} alt={product.nombre} /> : <FaBoxOpen size={22} />}
            </Thumb>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a', lineHeight: 1.3 }}>
                {product.nombre}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 3 }}>
                Código: <strong>{product.codigo || 'S/C'}</strong>
                {product.existencia !== undefined && (
                  <> · Stock: <strong style={{ color: Number(product.existencia) > 0 ? '#15803d' : '#dc2626' }}>{product.existencia}</strong></>
                )}
              </div>
            </div>
          </ProductStrip>

          {!editMode ? (
            <LocationHighlight $assigned={hasLocation}>
              {hasLocation ? (
                <>
                  <LocRow>
                    <small><FaWarehouse color="#2563eb" /> Sección</small>
                    <strong>{product.seccion_nombre || 'Sin sección'}</strong>
                  </LocRow>
                  <div style={{ height: 1, background: 'rgba(148,163,184,0.28)' }} />
                  <LocRow>
                    <small><FaLayerGroup color="#0d9488" /> Estante / Ubicación</small>
                    <strong style={{ color: '#0f766e' }}>{product.estante_nombre || 'Sin estante específico'}</strong>
                  </LocRow>
                  {product.ubicacion_nota && (
                    <>
                      <div style={{ height: 1, background: 'rgba(148,163,184,0.28)' }} />
                      <LocRow>
                        <small><FaStickyNote color="#d97706" /> Referencia / Nota</small>
                        <div style={{ fontSize: '0.94rem', fontWeight: 600, color: '#334155' }}>
                          {product.ubicacion_nota}
                        </div>
                      </LocRow>
                    </>
                  )}
                </>
              ) : (
                <div style={{ textAlign: 'center', padding: '1rem 0.5rem', color: '#64748b' }}>
                  <FaMapMarkerAlt size={28} style={{ opacity: 0.3, marginBottom: 6 }} />
                  <div style={{ fontWeight: 800, color: '#334155', fontSize: '0.96rem' }}>
                    Sin ubicación asignada
                  </div>
                  <div style={{ fontSize: '0.82rem', marginTop: 3 }}>
                    Este repuesto todavía no tiene sección ni estante registrados.
                  </div>
                </div>
              )}
            </LocationHighlight>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {loadingLocs ? (
                <div style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>
                  <Spin /> Cargando secciones y estantes...
                </div>
              ) : (
                <>
                  <FieldGroup>
                    <label>Sección de Bodega</label>
                    <InlineRow>
                      <select
                        value={seccionId}
                        onChange={(e) => {
                          setSeccionId(e.target.value);
                          setEstanteId('');
                        }}
                      >
                        <option value="">— Sin sección —</option>
                        {sections.map((s) => (
                          <option key={s.id_seccion} value={s.id_seccion}>{s.nombre}</option>
                        ))}
                      </select>
                      {canManageCatalog && (
                        <Btn
                          type="button"
                          $icon
                          title="Crear nueva sección rápido"
                          onClick={() => { setQuickAdd(quickAdd === 'section' ? null : 'section'); setQuickName(''); }}
                        >
                          <FaPlus size={12} />
                        </Btn>
                      )}
                    </InlineRow>
                  </FieldGroup>

                  {quickAdd === 'section' && (
                    <InlineRow style={{ background: '#eff6ff', padding: 8, borderRadius: 10 }}>
                      <input
                        style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #93c5fd', fontSize: '0.84rem' }}
                        value={quickName}
                        onChange={(e) => setQuickName(e.target.value)}
                        placeholder="Nombre nueva sección..."
                        autoFocus
                      />
                      <Btn type="button" $primary $icon disabled={quickSaving} onClick={handleQuickCreate}>
                        {quickSaving ? <Spin /> : <FaCheck />}
                      </Btn>
                    </InlineRow>
                  )}

                  <FieldGroup>
                    <label>Estante / Ubicación</label>
                    <InlineRow>
                      <select
                        value={estanteId}
                        onChange={(e) => setEstanteId(e.target.value)}
                        disabled={!seccionId}
                      >
                        <option value="">{seccionId ? '— Sin estante específico —' : 'Selecciona primero una sección'}</option>
                        {availableShelves.map((sh) => (
                          <option key={sh.id_estante} value={sh.id_estante}>{sh.nombre}</option>
                        ))}
                      </select>
                      {canManageCatalog && (
                        <Btn
                          type="button"
                          $icon
                          disabled={!seccionId}
                          title="Crear nuevo estante rápido"
                          onClick={() => { setQuickAdd(quickAdd === 'shelf' ? null : 'shelf'); setQuickName(''); }}
                        >
                          <FaPlus size={12} />
                        </Btn>
                      )}
                    </InlineRow>
                  </FieldGroup>

                  {quickAdd === 'shelf' && seccionId && (
                    <InlineRow style={{ background: '#f0fdfa', padding: 8, borderRadius: 10 }}>
                      <input
                        style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #5eead4', fontSize: '0.84rem' }}
                        value={quickName}
                        onChange={(e) => setQuickName(e.target.value)}
                        placeholder="Nombre nuevo estante..."
                        autoFocus
                      />
                      <Btn type="button" $primary $icon disabled={quickSaving} onClick={handleQuickCreate}>
                        {quickSaving ? <Spin /> : <FaCheck />}
                      </Btn>
                    </InlineRow>
                  )}

                  <FieldGroup>
                    <label>Referencia / Nota (Opcional)</label>
                    <input
                      value={nota}
                      onChange={(e) => setNota(e.target.value)}
                      placeholder="Ej: Nivel 2, caja azul, fondo derecha"
                      maxLength={150}
                    />
                  </FieldGroup>
                </>
              )}
            </div>
          )}
        </Body>

        <Footer>
          {!editMode ? (
            <>
              <Btn type="button" onClick={onClose}>Cerrar</Btn>
              {canEditLocation && (
                <Btn type="button" $primary onClick={() => setEditMode(true)}>
                  <FaEdit /> {hasLocation ? 'Cambiar Ubicación' : 'Asignar Ubicación Ahora'}
                </Btn>
              )}
            </>
          ) : (
            <>
              <Btn type="button" onClick={() => setEditMode(false)} disabled={saving}>Cancelar</Btn>
              <Btn type="button" $primary onClick={handleSave} disabled={saving}>
                {saving ? <Spin /> : <FaSave />} {saving ? 'Guardando...' : 'Guardar Ubicación'}
              </Btn>
            </>
          )}
        </Footer>
      </ModalCard>
    </Overlay>,
    document.body
  );
}
