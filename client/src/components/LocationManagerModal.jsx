import React, { useState, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';
import styled, { keyframes } from 'styled-components';
import {
  FaMapMarkerAlt, FaWarehouse, FaLayerGroup, FaPlus, FaEdit, FaTrash,
  FaTimes, FaSave, FaSpinner, FaExclamationTriangle, FaCheck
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

const Shell = styled.div`
  background: #ffffff;
  border-radius: 18px;
  width: 100%;
  max-width: 920px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 25px 60px rgba(15, 23, 42, 0.3);
  overflow: hidden;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
`;

const Header = styled.div`
  padding: 1.15rem 1.4rem;
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  color: #ffffff;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;

  h2 {
    margin: 0;
    font-size: 1.12rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  small {
    display: block;
    font-size: 0.78rem;
    color: #cbd5e1;
    margin-top: 2px;
  }
`;

const CloseBtn = styled.button`
  background: rgba(255, 255, 255, 0.14);
  border: none;
  color: #ffffff;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.25);
  }
`;

const Body = styled.div`
  padding: 1.25rem;
  overflow-y: auto;
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 1.15rem;

  @media (max-width: 780px) {
    grid-template-columns: 1fr;
  }
`;

const Column = styled.div`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 360px;
`;

const ColHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;

  h3 {
    margin: 0;
    font-size: 0.92rem;
    font-weight: 800;
    color: #0f172a;
    display: flex;
    align-items: center;
    gap: 7px;
  }
`;

const InlineForm = styled.form`
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;

  input {
    width: 100%;
    box-sizing: border-box;
    padding: 8px 10px;
    border: 1.5px solid #e2e8f0;
    border-radius: 8px;
    font-size: 0.85rem;
    outline: none;

    &:focus {
      border-color: #2563eb;
    }
  }
`;

const Btn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: ${p => (p.$sm ? '6px 10px' : '8px 13px')};
  border-radius: 9px;
  border: 1px solid ${p => (p.$variant === 'primary' ? '#2563eb' : p.$variant === 'danger' ? '#fecaca' : '#cbd5e1')};
  background: ${p => (p.$variant === 'primary' ? '#2563eb' : p.$variant === 'danger' ? '#fef2f2' : '#ffffff')};
  color: ${p => (p.$variant === 'primary' ? '#ffffff' : p.$variant === 'danger' ? '#dc2626' : '#334155')};
  font-size: ${p => (p.$sm ? '0.76rem' : '0.82rem')};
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

const ItemList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 7px;
  overflow-y: auto;
  max-height: 400px;
`;

const RowCard = styled.div`
  background: ${p => (p.$selected ? '#eff6ff' : '#ffffff')};
  border: 1.5px solid ${p => (p.$selected ? '#2563eb' : '#e2e8f0')};
  border-radius: 11px;
  padding: 9px 11px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  cursor: ${p => (p.$clickable ? 'pointer' : 'default')};
  transition: all 0.14s;

  &:hover {
    border-color: ${p => (p.$selected ? '#2563eb' : '#94a3b8')};
  }
`;

const Badge = styled.span`
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 99px;
  background: ${p => p.$bg || '#f1f5f9'};
  color: ${p => p.$color || '#475569'};
  white-space: nowrap;
`;

const ConfirmBox = styled.div`
  background: #ffffff;
  border-radius: 16px;
  padding: 1.35rem;
  max-width: 420px;
  width: 100%;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.35);
`;

export default function LocationManagerModal({ isOpen, onClose, onChanged }) {
  const { token } = useAuth();
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState(null);

  // Form Sección
  const [secFormOpen, setSecFormOpen] = useState(false);
  const [editingSec, setEditingSec] = useState(null);
  const [secName, setSecName] = useState('');
  const [secDesc, setSecDesc] = useState('');
  const [savingSec, setSavingSec] = useState(false);

  // Form Estante
  const [shelfFormOpen, setShelfFormOpen] = useState(false);
  const [editingShelf, setEditingShelf] = useState(null);
  const [shelfName, setShelfName] = useState('');
  const [shelfDesc, setShelfDesc] = useState('');
  const [savingShelf, setSavingShelf] = useState(false);

  // Confirmación de eliminación
  const [confirmDel, setConfirmDel] = useState(null); // { type: 'section'|'shelf', item, warningMsg, force }
  const [deleting, setDeleting] = useState(false);

  const loadLocations = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.fetchLocations(token);
      const list = Array.isArray(data) ? data : [];
      setSections(list);
      setSelectedSectionId((prev) => {
        if (prev && list.some((s) => s.id_seccion === prev)) return prev;
        return list[0]?.id_seccion || null;
      });
    } catch (err) {
      toast.error(err.message || 'Error cargando ubicaciones de bodega.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (isOpen) {
      loadLocations();
    }
  }, [isOpen, loadLocations]);

  if (!isOpen) return null;

  const selectedSection = sections.find((s) => s.id_seccion === selectedSectionId) || null;
  const shelves = selectedSection?.estantes || [];

  const openNewSection = () => {
    setEditingSec(null);
    setSecName('');
    setSecDesc('');
    setSecFormOpen(true);
  };

  const openEditSection = (sec, e) => {
    e.stopPropagation();
    setEditingSec(sec);
    setSecName(sec.nombre || '');
    setSecDesc(sec.descripcion || '');
    setSecFormOpen(true);
  };

  const handleSaveSection = async (e) => {
    e.preventDefault();
    if (!secName.trim()) {
      toast.error('Ingresa el nombre de la sección.');
      return;
    }
    setSavingSec(true);
    try {
      if (editingSec) {
        await api.updateLocationSection(editingSec.id_seccion, { nombre: secName.trim(), descripcion: secDesc.trim() || null }, token);
        toast.success('Sección actualizada.');
      } else {
        const created = await api.createLocationSection({ nombre: secName.trim(), descripcion: secDesc.trim() || null }, token);
        toast.success(`Sección "${secName.trim()}" creada.`);
        if (created?.id_seccion) setSelectedSectionId(created.id_seccion);
      }
      setSecFormOpen(false);
      await loadLocations();
      onChanged?.();
    } catch (err) {
      toast.error(err.message || 'Error guardando sección.');
    } finally {
      setSavingSec(false);
    }
  };

  const openNewShelf = () => {
    if (!selectedSection) {
      toast.error('Primero crea o selecciona una sección.');
      return;
    }
    setEditingShelf(null);
    setShelfName('');
    setShelfDesc('');
    setShelfFormOpen(true);
  };

  const openEditShelf = (sh) => {
    setEditingShelf(sh);
    setShelfName(sh.nombre || '');
    setShelfDesc(sh.descripcion || '');
    setShelfFormOpen(true);
  };

  const handleSaveShelf = async (e) => {
    e.preventDefault();
    if (!shelfName.trim() || !selectedSection) {
      toast.error('Ingresa el nombre del estante / ubicación.');
      return;
    }
    setSavingShelf(true);
    try {
      if (editingShelf) {
        await api.updateLocationShelf(
          editingShelf.id_estante,
          { nombre: shelfName.trim(), descripcion: shelfDesc.trim() || null, id_seccion: selectedSection.id_seccion },
          token
        );
        toast.success('Estante actualizado.');
      } else {
        await api.createLocationShelf(
          { id_seccion: selectedSection.id_seccion, nombre: shelfName.trim(), descripcion: shelfDesc.trim() || null },
          token
        );
        toast.success(`Estante "${shelfName.trim()}" agregado.`);
      }
      setShelfFormOpen(false);
      await loadLocations();
      onChanged?.();
    } catch (err) {
      toast.error(err.message || 'Error guardando estante.');
    } finally {
      setSavingShelf(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDel) return;
    setDeleting(true);
    try {
      if (confirmDel.type === 'section') {
        await api.deleteLocationSection(confirmDel.item.id_seccion, Boolean(confirmDel.force), token);
        toast.success('Sección eliminada.');
      } else {
        await api.deleteLocationShelf(confirmDel.item.id_estante, Boolean(confirmDel.force), token);
        toast.success('Estante eliminado.');
      }
      setConfirmDel(null);
      await loadLocations();
      onChanged?.();
    } catch (err) {
      const msg = err.message || '';
      if (!confirmDel.force && (msg.includes('producto(s) asignado(s)') || err.status === 409)) {
        setConfirmDel((prev) => ({ ...prev, force: true, warningMsg: msg }));
      } else {
        toast.error(msg || 'Error al eliminar.');
      }
    } finally {
      setDeleting(false);
    }
  };

  return ReactDOM.createPortal(
    <Overlay onClick={onClose}>
      <Shell onClick={(e) => e.stopPropagation()}>
        <Header>
          <div>
            <h2>
              <FaMapMarkerAlt style={{ color: '#38bdf8' }} /> Ubicaciones de Bodega (Secciones y Estantes)
            </h2>
            <small>Organiza tus pasillos, vitrinas y estantes para encontrar cualquier repuesto al instante.</small>
          </div>
          <CloseBtn type="button" onClick={onClose} title="Cerrar">
            <FaTimes />
          </CloseBtn>
        </Header>

        <Body>
          {/* COLUMNA IZQUIERDA: SECCIONES */}
          <Column>
            <ColHeader>
              <h3><FaWarehouse color="#2563eb" /> Secciones ({sections.length})</h3>
              <Btn type="button" $sm $variant="primary" onClick={openNewSection}>
                <FaPlus size={11} /> Nueva Sección
              </Btn>
            </ColHeader>

            {secFormOpen && (
              <InlineForm onSubmit={handleSaveSection}>
                <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#1e40af' }}>
                  {editingSec ? 'Editar Sección' : 'Nueva Sección de Bodega'}
                </div>
                <input
                  value={secName}
                  onChange={(e) => setSecName(e.target.value)}
                  placeholder="Ej: Bodega Principal, Vitrina, Pasillo Motos"
                  autoFocus
                  required
                />
                <input
                  value={secDesc}
                  onChange={(e) => setSecDesc(e.target.value)}
                  placeholder="Descripción breve (opcional)"
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                  <Btn type="button" $sm onClick={() => setSecFormOpen(false)} disabled={savingSec}>Cancelar</Btn>
                  <Btn type="submit" $sm $variant="primary" disabled={savingSec}>
                    {savingSec ? <Spin /> : <FaSave />} Guardar
                  </Btn>
                </div>
              </InlineForm>
            )}

            {loading ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                <Spin /> Cargando...
              </div>
            ) : sections.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: '#64748b', fontSize: '0.84rem' }}>
                No hay secciones creadas. Pulsa <strong>Nueva Sección</strong> para comenzar.
              </div>
            ) : (
              <ItemList>
                {sections.map((sec) => {
                  const active = sec.id_seccion === selectedSectionId;
                  return (
                    <RowCard
                      key={sec.id_seccion}
                      $selected={active}
                      $clickable
                      onClick={() => {
                        setSelectedSectionId(sec.id_seccion);
                        setShelfFormOpen(false);
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a' }}>{sec.nombre}</div>
                        {sec.descripcion && (
                          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 2 }}>{sec.descripcion}</div>
                        )}
                        <div style={{ display: 'flex', gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
                          <Badge $bg="#e0f2fe" $color="#0369a1">{sec.estantes?.length || 0} estantes</Badge>
                          <Badge>{sec.total_productos || 0} prod.</Badge>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 5 }}>
                        <Btn type="button" $sm onClick={(e) => openEditSection(sec, e)} title="Editar sección">
                          <FaEdit />
                        </Btn>
                        <Btn
                          type="button"
                          $sm
                          $variant="danger"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDel({ type: 'section', item: sec, force: false, warningMsg: null });
                          }}
                          title="Eliminar sección"
                        >
                          <FaTrash />
                        </Btn>
                      </div>
                    </RowCard>
                  );
                })}
              </ItemList>
            )}
          </Column>

          {/* COLUMNA DERECHA: ESTANTES DE LA SECCIÓN SELECCIONADA */}
          <Column>
            <ColHeader>
              <h3>
                <FaLayerGroup color="#0d9488" />
                {selectedSection ? `Estantes en "${selectedSection.nombre}" (${shelves.length})` : 'Estantes / Ubicaciones'}
              </h3>
              <Btn type="button" $sm $variant="primary" onClick={openNewShelf} disabled={!selectedSection}>
                <FaPlus size={11} /> Nuevo Estante
              </Btn>
            </ColHeader>

            {shelfFormOpen && selectedSection && (
              <InlineForm onSubmit={handleSaveShelf}>
                <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#0f766e' }}>
                  {editingShelf ? 'Editar Estante' : `Nuevo Estante en ${selectedSection.nombre}`}
                </div>
                <input
                  value={shelfName}
                  onChange={(e) => setShelfName(e.target.value)}
                  placeholder="Ej: Estante A-1, Gaveta 4, Gancho 2"
                  autoFocus
                  required
                />
                <input
                  value={shelfDesc}
                  onChange={(e) => setShelfDesc(e.target.value)}
                  placeholder="Referencia (opcional)"
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                  <Btn type="button" $sm onClick={() => setShelfFormOpen(false)} disabled={savingShelf}>Cancelar</Btn>
                  <Btn type="submit" $sm $variant="primary" disabled={savingShelf}>
                    {savingShelf ? <Spin /> : <FaCheck />} Guardar
                  </Btn>
                </div>
              </InlineForm>
            )}

            {!selectedSection ? (
              <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#64748b', fontSize: '0.84rem' }}>
                Selecciona una sección a la izquierda para ver o agregar sus estantes.
              </div>
            ) : shelves.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#64748b', fontSize: '0.84rem' }}>
                La sección <strong>{selectedSection.nombre}</strong> aún no tiene estantes. Pulsa <strong>Nuevo Estante</strong> para agregar uno.
              </div>
            ) : (
              <ItemList>
                {shelves.map((sh) => (
                  <RowCard key={sh.id_estante}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>{sh.nombre}</div>
                      {sh.descripcion && (
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 2 }}>{sh.descripcion}</div>
                      )}
                      <div style={{ marginTop: 4 }}>
                        <Badge>{sh.total_productos || 0} productos asignados</Badge>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <Btn type="button" $sm onClick={() => openEditShelf(sh)} title="Editar estante">
                        <FaEdit />
                      </Btn>
                      <Btn
                        type="button"
                        $sm
                        $variant="danger"
                        onClick={() => setConfirmDel({ type: 'shelf', item: sh, force: false, warningMsg: null })}
                        title="Eliminar estante"
                      >
                        <FaTrash />
                      </Btn>
                    </div>
                  </RowCard>
                ))}
              </ItemList>
            )}
          </Column>
        </Body>
      </Shell>

      {/* Modal interno de confirmación */}
      {confirmDel && (
        <Overlay style={{ zIndex: 10010 }} onClick={() => !deleting && setConfirmDel(null)}>
          <ConfirmBox onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#dc2626', fontWeight: 800, fontSize: '1rem', marginBottom: 10 }}>
              <FaExclamationTriangle />
              {confirmDel.type === 'section' ? 'Eliminar Sección' : 'Eliminar Estante'}
            </div>
            <p style={{ margin: '0 0 1rem', fontSize: '0.88rem', color: '#334155', lineHeight: 1.5 }}>
              {confirmDel.warningMsg ? (
                confirmDel.warningMsg
              ) : (
                <>
                  ¿Deseas eliminar <strong>{confirmDel.item?.nombre}</strong>?
                  {confirmDel.type === 'section' && ' También se eliminarán los estantes dentro de esta sección.'}
                </>
              )}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Btn type="button" onClick={() => setConfirmDel(null)} disabled={deleting}>Cancelar</Btn>
              <Btn
                type="button"
                $variant="danger"
                style={{ background: '#dc2626', color: '#ffffff', borderColor: '#dc2626' }}
                onClick={executeDelete}
                disabled={deleting}
              >
                {deleting ? <Spin /> : <FaTrash />} {confirmDel.force ? 'Sí, Eliminar de Todos Modos' : 'Eliminar'}
              </Btn>
            </div>
          </ConfirmBox>
        </Overlay>
      )}
    </Overlay>,
    document.body
  );
}
