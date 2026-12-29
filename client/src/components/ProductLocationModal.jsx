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
  background: rgba(15, 23, 42, 0.54);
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
  max-width: 500px;
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.24);
  border: 1px solid #e2e8f0;
  overflow: hidden;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
`;

const Header = styled.div`
  padding: 1rem 1.25rem;
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
`;

const HeaderTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;

  h3 {
    margin: 0;
    font-size: 1rem;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.01em;
  }

  small {
    display: block;
    font-size: 0.74rem;
    color: #64748b;
    margin-top: 1px;
  }
`;

const PinBadge = styled.div`
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: #eff6ff;
  border: 1px solid #dbeafe;
  color: #2563eb;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const CloseBtn = styled.button`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  color: #64748b;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    background: #f1f5f9;
    color: #0f172a;
  }
`;

const Body = styled.div`
  padding: 1.15rem 1.25rem 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const ProductStrip = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
`;

const Thumb = styled.div`
  width: 54px;
  height: 54px;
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
    object-fit: contain;
    padding: 2px;
  }
`;

const LocationGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;

  @media (max-width: 460px) {
    grid-template-columns: 1fr;
  }
`;

const InfoCard = styled.div`
  background: #ffffff;
  border: 1.5px solid ${p => (p.$accent ? p.$accent : '#e2e8f0')};
  border-radius: 13px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);

  small {
    font-size: 0.69rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #64748b;
    display: flex;
    align-items: center;
    gap: 5px;
  }

  strong {
    font-size: 1.08rem;
    font-weight: 800;
    color: ${p => (p.$empty ? '#94a3b8' : p.$textColor || '#0f172a')};
    line-height: 1.25;
    word-break: break-word;
  }
`;

const NoteBlock = styled.div`
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 12px;
  padding: 10px 13px;
  display: flex;
  flex-direction: column;
  gap: 3px;

  small {
    font-size: 0.69rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #b45309;
    display: flex;
    align-items: center;
    gap: 5px;
  }

  div {
    font-size: 0.88rem;
    font-weight: 600;
    color: #78350f;
    line-height: 1.35;
  }
`;

const EmptyLocationBox = styled.div`
  border-radius: 13px;
  padding: 1.25rem 1rem;
  background: #f8fafc;
  border: 1.5px dashed #cbd5e1;
  text-align: center;
  color: #64748b;
`;

const FieldGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 5px;

  label {
    font-size: 0.73rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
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

    &:disabled {
      background: #f8fafc;
      color: #94a3b8;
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
  padding: ${p => (p.$icon ? '9px 11px' : '9px 16px')};
  border-radius: 10px;
  border: 1px solid ${p => (p.$primary ? '#2563eb' : '#cbd5e1')};
  background: ${p => (p.$primary ? '#2563eb' : '#ffffff')};
  color: ${p => (p.$primary ? '#ffffff' : '#334155')};
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;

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
  border-top: 1px solid #f1f5f9;
  background: #f8fafc;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
`;

const isValidImgSrc = (val) =>
  typeof val === 'string' &&
  val.trim() !== '' &&
  val !== 'none' &&
  val !== 'loading' &&
  (val.startsWith('data:image') || val.startsWith('http://') || val.startsWith('https://') || val.startsWith('/'));

export default function ProductLocationModal({ product, onClose, onLocationUpdated }) {
  const { token, user, hasPermission, patchProductLocation } = useAuth();
  const [displayProduct, setDisplayProduct] = useState(product);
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
      return Boolean(hasPermission('ubicaciones.organizar') || hasPermission('inventario.crear'));
    }
    return false;
  }, [user, hasPermission]);

  const activeProductId = product?.id_producto || product?.id;

  useEffect(() => {
    if (!product) {
      setDisplayProduct(null);
      return;
    }
    setDisplayProduct(product);
    setSeccionId(product.id_seccion ? String(product.id_seccion) : '');
    setEstanteId(product.id_estante ? String(product.id_estante) : '');
    setNota(product.ubicacion_nota || '');
    setEditMode(false);
    setQuickAdd(null);
    setQuickName('');

    let cancelled = false;
    const pid = product.id_producto || product.id;
    const cached = api.getCachedImage(pid);

    if (isValidImgSrc(cached)) {
      setThumbUrl(cached);
    } else if (isValidImgSrc(product.imagen)) {
      setThumbUrl(product.imagen);
    } else if (cached === 'none') {
      setThumbUrl(null);
    } else if (pid) {
      setThumbUrl(null);
      api.fetchProductImage(pid, token)
        .then((res) => {
          if (cancelled) return;
          const img = typeof res === 'string' ? res : res?.imagen;
          if (isValidImgSrc(img)) {
            api.setCachedImage(pid, img);
            setThumbUrl(img);
          } else {
            api.setCachedImage(pid, 'none');
            setThumbUrl(null);
          }
        })
        .catch(() => {
          if (!cancelled) setThumbUrl(null);
        });
    }
    return () => { cancelled = true; };
  }, [activeProductId, product?.id_seccion, product?.id_estante, product?.ubicacion_nota, token]);

  useEffect(() => {
    if (!editMode || !displayProduct) return;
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
  }, [editMode, displayProduct?.id_producto, token]);

  useEffect(() => {
    if (!displayProduct) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [displayProduct, onClose]);

  const availableShelves = useMemo(() => {
    const sec = sections.find((s) => String(s.id_seccion) === String(seccionId));
    return sec?.estantes || [];
  }, [sections, seccionId]);

  if (!displayProduct) return null;

  const hasLocation = Boolean(
    displayProduct.id_seccion ||
    displayProduct.seccion_nombre ||
    displayProduct.id_estante ||
    displayProduct.estante_nombre ||
    displayProduct.ubicacion_nota
  );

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
      let finalSeccionId = seccionId ? Number(seccionId) : null;
      let finalEstanteId = estanteId ? Number(estanteId) : null;

      // Si el usuario escribió un estante/sección en el cuadro rápido y pulsó Guardar directo sin pulsar ✓
      if (quickAdd === 'section' && quickName.trim()) {
        const createdSec = await api.createLocationSection({ nombre: quickName.trim() }, token);
        if (createdSec?.id_seccion) {
          finalSeccionId = Number(createdSec.id_seccion);
          finalEstanteId = null;
        }
      } else if (quickAdd === 'shelf' && quickName.trim() && finalSeccionId) {
        const createdShelf = await api.createLocationShelf(
          { id_seccion: finalSeccionId, nombre: quickName.trim() },
          token
        );
        if (createdShelf?.id_estante) {
          finalEstanteId = Number(createdShelf.id_estante);
        }
      }

      const pid = displayProduct.id_producto || displayProduct.id;
      const updated = await api.updateProductLocation(
        pid,
        {
          id_seccion: finalSeccionId,
          id_estante: finalEstanteId,
          ubicacion_nota: nota.trim() || null,
        },
        token
      );

      // Actualización instantánea en el modal, en AuthContext y en el componente padre
      const merged = {
        ...displayProduct,
        id_seccion: updated.id_seccion ?? null,
        seccion_nombre: updated.seccion_nombre ?? null,
        id_estante: updated.id_estante ?? null,
        estante_nombre: updated.estante_nombre ?? null,
        ubicacion_nota: updated.ubicacion_nota ?? null,
      };
      setDisplayProduct(merged);
      setSeccionId(merged.id_seccion ? String(merged.id_seccion) : '');
      setEstanteId(merged.id_estante ? String(merged.id_estante) : '');
      setNota(merged.ubicacion_nota || '');
      setQuickAdd(null);
      setQuickName('');
      setEditMode(false);

      patchProductLocation?.(pid, updated);
      onLocationUpdated?.(updated);
      toast.success('Ubicación actualizada en tiempo real.');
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
          <HeaderTitle>
            <PinBadge>
              <FaMapMarkerAlt size={16} />
            </PinBadge>
            <div>
              <h3>Ubicación en Bodega</h3>
              <small>{editMode ? 'Selecciona sección y estante del repuesto' : 'Ficha rápida de localización'}</small>
            </div>
          </HeaderTitle>
          <CloseBtn type="button" onClick={onClose} title="Cerrar">
            <FaTimes size={14} />
          </CloseBtn>
        </Header>

        <Body>
          <ProductStrip>
            <Thumb>
              {thumbUrl ? (
                <img
                  src={thumbUrl}
                  alt={displayProduct.nombre}
                  onError={() => setThumbUrl(null)}
                />
              ) : (
                <FaBoxOpen size={22} />
              )}
            </Thumb>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a', lineHeight: 1.3 }}>
                {displayProduct.nombre}
              </div>
              <div style={{ fontSize: '0.77rem', color: '#64748b', marginTop: 3 }}>
                Código: <strong>{displayProduct.codigo || 'S/C'}</strong>
                {displayProduct.existencia !== undefined && (
                  <>
                    {' · '}Stock:{' '}
                    <strong style={{ color: Number(displayProduct.existencia) > 0 ? '#15803d' : '#dc2626' }}>
                      {displayProduct.existencia}
                    </strong>
                  </>
                )}
              </div>
            </div>
          </ProductStrip>

          {!editMode ? (
            hasLocation ? (
              <>
                <LocationGrid>
                  <InfoCard $accent="#bfdbfe" $textColor="#1e3a8a">
                    <small><FaWarehouse color="#2563eb" /> Sección</small>
                    <strong>{displayProduct.seccion_nombre || 'Sin sección'}</strong>
                  </InfoCard>
                  <InfoCard
                    $accent={displayProduct.estante_nombre ? '#99f6e4' : '#e2e8f0'}
                    $textColor="#0f766e"
                    $empty={!displayProduct.estante_nombre}
                  >
                    <small><FaLayerGroup color="#0d9488" /> Estante</small>
                    <strong>{displayProduct.estante_nombre || 'Sin asignar'}</strong>
                  </InfoCard>
                </LocationGrid>

                {displayProduct.ubicacion_nota && (
                  <NoteBlock>
                    <small><FaStickyNote /> Referencia / Nota</small>
                    <div>{displayProduct.ubicacion_nota}</div>
                  </NoteBlock>
                )}
              </>
            ) : (
              <EmptyLocationBox>
                <FaMapMarkerAlt size={26} style={{ opacity: 0.3, marginBottom: 6 }} />
                <div style={{ fontWeight: 800, color: '#334155', fontSize: '0.94rem' }}>
                  Sin ubicación asignada
                </div>
                <div style={{ fontSize: '0.8rem', marginTop: 3 }}>
                  Este repuesto todavía no tiene sección ni estante registrados.
                </div>
              </EmptyLocationBox>
            )
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {loadingLocs ? (
                <div style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b', fontSize: '0.86rem' }}>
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
                          <option key={s.id_seccion} value={String(s.id_seccion)}>{s.nombre}</option>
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
                    <InlineRow style={{ background: '#eff6ff', padding: 8, borderRadius: 10, border: '1px solid #bfdbfe' }}>
                      <input
                        style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #93c5fd', fontSize: '0.84rem' }}
                        value={quickName}
                        onChange={(e) => setQuickName(e.target.value)}
                        placeholder="Nombre nueva sección..."
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleQuickCreate();
                          }
                        }}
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
                          <option key={sh.id_estante} value={String(sh.id_estante)}>{sh.nombre}</option>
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
                    <InlineRow style={{ background: '#f0fdfa', padding: 8, borderRadius: 10, border: '1px solid #99f6e4' }}>
                      <input
                        style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #5eead4', fontSize: '0.84rem' }}
                        value={quickName}
                        onChange={(e) => setQuickName(e.target.value)}
                        placeholder="Nombre nuevo estante..."
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleQuickCreate();
                          }
                        }}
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
              <Btn type="button" onClick={() => { setEditMode(false); setQuickAdd(null); }} disabled={saving}>
                Cancelar
              </Btn>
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
