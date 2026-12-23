import React, { useState, useEffect, useMemo, useCallback } from 'react';
import ReactDOM from 'react-dom';
import styled, { keyframes } from 'styled-components';
import {
  FaRoute, FaPlus, FaEdit, FaTrash, FaSearch, FaUsers, FaUserTie,
  FaCalendarAlt, FaMapMarkerAlt, FaTimes, FaSave, FaSpinner,
  FaChartBar, FaCheckCircle
} from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import * as api from '../../service/api';

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
`;

const TopBar = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1rem 1.25rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
`;

const SearchBox = styled.div`
  position: relative;
  flex: 1;
  min-width: 240px;
  max-width: 420px;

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
    border: 1.5px solid #e2e8f0;
    border-radius: 10px;
    font-size: 0.88rem;
    outline: none;

    &:focus {
      border-color: #7c3aed;
    }
  }
`;

const PrimaryBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border-radius: 10px;
  border: none;
  background: #7c3aed;
  color: #ffffff;
  font-weight: 700;
  font-size: 0.86rem;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: #6d28d9;
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const RoutesGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
  gap: 1rem;
`;

const RouteCard = styled.div`
  background: #ffffff;
  border: 1px solid ${p => (p.$selected ? '#7c3aed' : '#e2e8f0')};
  border-radius: 16px;
  padding: 1.15rem 1.25rem;
  box-shadow: ${p => (p.$selected ? '0 0 0 3px rgba(124,58,237,0.12)' : '0 2px 6px rgba(15, 23, 42, 0.04)')};
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: all 0.15s;
`;

const CardTop = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
`;

const RouteName = styled.h3`
  margin: 0;
  font-size: 1.02rem;
  font-weight: 800;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const MetaList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.82rem;
  color: #475569;

  div {
    display: flex;
    align-items: center;
    gap: 7px;
  }

  svg {
    color: #94a3b8;
    flex-shrink: 0;
  }
`;

const StatsRow = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid #f1f5f9;
`;

const StatBox = styled.div`
  background: #f8fafc;
  border-radius: 10px;
  padding: 7px 9px;

  small {
    display: block;
    font-size: 0.68rem;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
  }

  strong {
    display: block;
    font-size: 0.88rem;
    font-weight: 800;
    color: ${p => p.$color || '#0f172a'};
    font-variant-numeric: tabular-nums;
    margin-top: 2px;
  }
`;

const CardActions = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid #f1f5f9;
`;

const SmallBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid ${p => p.$border || '#cbd5e1'};
  background: ${p => p.$bg || '#ffffff'};
  color: ${p => p.$color || '#334155'};
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;

  &:hover {
    filter: brightness(0.96);
  }
`;

const DetailPanel = styled.div`
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 16px;
  padding: 1.25rem;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;

  th {
    text-align: left;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    color: #64748b;
    padding: 8px 10px;
    border-bottom: 1px solid #e2e8f0;
  }

  td {
    padding: 9px 10px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 0.84rem;
    color: #1e293b;
  }
`;

const ModalOverlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 9999;
`;

const ModalBox = styled.div`
  background: #ffffff;
  border-radius: 18px;
  width: 100%;
  max-width: 480px;
  box-shadow: 0 24px 50px rgba(15, 23, 42, 0.28);
  overflow: hidden;
`;

const ModalHeader = styled.div`
  padding: 1.15rem 1.4rem;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;

  h3 {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 800;
    color: #0f172a;
    display: flex;
    align-items: center;
    gap: 8px;
  }
`;

const ModalBody = styled.div`
  padding: 1.25rem 1.4rem;
`;

const FieldLabel = styled.label`
  display: block;
  font-size: 0.74rem;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
  margin-bottom: 5px;
`;

const Input = styled.input`
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  border: 1.5px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.88rem;
  outline: none;
  margin-bottom: 0.85rem;

  &:focus {
    border-color: #7c3aed;
  }
`;

const ModalFooter = styled.div`
  padding: 1rem 1.4rem;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
`;

const spin = keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`;
const SpinIcon = styled(FaSpinner)`animation: ${spin} 0.8s linear infinite;`;

const fmtC = (n) =>
  `C$ ${new Intl.NumberFormat('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n || 0))}`;

const EMPTY_FORM = { nombre: '', zona: '', dias_visita: '', encargado: '' };

export default function WholesaleRoutesTab() {
  const { token } = useAuth();
  const [routes, setRoutes] = useState([]);
  const [clients, setClients] = useState([]);
  const [salesByRoute, setSalesByRoute] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rList, cList, dash] = await Promise.all([
        api.fetchWholesaleRoutes(token),
        api.fetchWholesaleClients(token),
        api.fetchWholesaleDashboard(token),
      ]);
      setRoutes(Array.isArray(rList) ? rList : []);
      setClients(Array.isArray(cList) ? cList : []);
      const map = {};
      (dash?.topRoutes || []).forEach((tr) => {
        map[tr.id_ruta] = {
          total_vendido: Number(tr.total_vendido || 0),
          ganancia_ruta: Number(tr.ganancia_ruta || 0),
          facturas_ruta: Number(tr.facturas_ruta || 0),
        };
      });
      setSalesByRoute(map);
    } catch (err) {
      toast.error(err.message || 'Error cargando rutas mayoristas.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredRoutes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter((r) =>
      [r.nombre, r.zona, r.encargado, r.dias_visita]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [routes, search]);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id_ruta === selectedRouteId) || null,
    [routes, selectedRouteId]
  );

  const clientsInSelectedRoute = useMemo(() => {
    if (!selectedRouteId) return [];
    return clients.filter((c) => Number(c.id_ruta) === Number(selectedRouteId));
  }, [clients, selectedRouteId]);

  const openNew = () => {
    setEditingRoute(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (r) => {
    setEditingRoute(r);
    setForm({
      nombre: r.nombre || '',
      zona: r.zona || '',
      dias_visita: r.dias_visita || '',
      encargado: r.encargado || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      toast.error('El nombre de la ruta es obligatorio.');
      return;
    }
    setSaving(true);
    try {
      if (editingRoute) {
        await api.updateWholesaleRoute(editingRoute.id_ruta, form, token);
        toast.success('Ruta actualizada.');
      } else {
        await api.createWholesaleRoute(form, token);
        toast.success('Ruta creada.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Error guardando la ruta.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.deleteWholesaleRoute(confirmDelete.id_ruta, token);
      toast.success('Ruta eliminada.');
      if (selectedRouteId === confirmDelete.id_ruta) setSelectedRouteId(null);
      setConfirmDelete(null);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Error eliminando la ruta.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Wrapper>
      <TopBar>
        <SearchBox>
          <FaSearch size={13} />
          <input
            type="text"
            placeholder="Buscar ruta por nombre, zona, días de visita o encargado..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </SearchBox>

        <PrimaryBtn type="button" onClick={openNew}>
          <FaPlus /> Nueva Ruta de Distribución
        </PrimaryBtn>
      </TopBar>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
          <SpinIcon size={22} />
          <div style={{ marginTop: 8 }}>Cargando rutas de distribución...</div>
        </div>
      ) : filteredRoutes.length === 0 ? (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '2.5rem', textAlign: 'center', color: '#64748b' }}>
          <FaRoute size={32} style={{ opacity: 0.35, marginBottom: 8 }} />
          <div style={{ fontWeight: 700, color: '#334155' }}>No hay rutas registradas</div>
          <div style={{ fontSize: '0.84rem', marginTop: 4 }}>Crea tu primera ruta (ej. Ruta Norte, Ruta Sur, Local) para asignar clientes y medir ventas por zona.</div>
        </div>
      ) : (
        <RoutesGrid>
          {filteredRoutes.map((r) => {
            const routeClients = clients.filter((c) => Number(c.id_ruta) === Number(r.id_ruta));
            const stats = salesByRoute[r.id_ruta] || { total_vendido: 0, ganancia_ruta: 0, facturas_ruta: 0 };
            const isSelected = selectedRouteId === r.id_ruta;

            return (
              <RouteCard key={r.id_ruta} $selected={isSelected}>
                <CardTop>
                  <RouteName>
                    <FaRoute style={{ color: '#7c3aed' }} />
                    {r.nombre}
                  </RouteName>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    padding: '3px 9px',
                    borderRadius: 99,
                    background: '#dcfce7',
                    color: '#15803d',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4
                  }}>
                    <FaCheckCircle size={10} /> Activa
                  </span>
                </CardTop>

                <MetaList>
                  <div><FaMapMarkerAlt /> <span>Zona: <strong>{r.zona || 'No especificada'}</strong></span></div>
                  <div><FaCalendarAlt /> <span>Días de visita: <strong>{r.dias_visita || 'Sin asignar'}</strong></span></div>
                  <div><FaUserTie /> <span>Encargado: <strong>{r.encargado || 'Sin asignar'}</strong></span></div>
                </MetaList>

                <StatsRow>
                  <StatBox>
                    <small>Clientes</small>
                    <strong>{routeClients.length}</strong>
                  </StatBox>
                  <StatBox $color="#6d28d9">
                    <small>Facturado</small>
                    <strong>{fmtC(stats.total_vendido)}</strong>
                  </StatBox>
                  <StatBox $color="#15803d">
                    <small>Ganancia</small>
                    <strong>{fmtC(stats.ganancia_ruta)}</strong>
                  </StatBox>
                </StatsRow>

                <CardActions>
                  <SmallBtn
                    type="button"
                    $bg={isSelected ? '#f5f3ff' : '#ffffff'}
                    $border={isSelected ? '#7c3aed' : '#cbd5e1'}
                    $color={isSelected ? '#6d28d9' : '#334155'}
                    onClick={() => setSelectedRouteId(isSelected ? null : r.id_ruta)}
                  >
                    <FaUsers /> {isSelected ? 'Ocultar Clientes' : `Ver Clientes (${routeClients.length})`}
                  </SmallBtn>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <SmallBtn type="button" onClick={() => openEdit(r)}>
                      <FaEdit /> Editar
                    </SmallBtn>
                    <SmallBtn
                      type="button"
                      $bg="#fef2f2"
                      $border="#fecaca"
                      $color="#dc2626"
                      onClick={() => setConfirmDelete(r)}
                    >
                      <FaTrash />
                    </SmallBtn>
                  </div>
                </CardActions>
              </RouteCard>
            );
          })}
        </RoutesGrid>
      )}

      {/* Detalle de Clientes asignados a la ruta seleccionada */}
      {selectedRoute && (
        <DetailPanel>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FaChartBar style={{ color: '#7c3aed' }} />
              Clientes en {selectedRoute.nombre} ({clientsInSelectedRoute.length})
            </h3>
            <SmallBtn type="button" onClick={() => setSelectedRouteId(null)}>
              <FaTimes /> Cerrar
            </SmallBtn>
          </div>

          {clientsInSelectedRoute.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '0.86rem', padding: '1rem 0' }}>
              Esta ruta aún no tiene clientes asignados. Puedes asignarlos desde la sección <strong>Clientes Mayoristas</strong>.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <Table>
                <thead>
                  <tr>
                    <th>Negocio / Cliente</th>
                    <th>Contacto / Teléfono</th>
                    <th>Nivel</th>
                    <th style={{ textAlign: 'right' }}>Total Comprado</th>
                  </tr>
                </thead>
                <tbody>
                  {clientsInSelectedRoute.map((c) => (
                    <tr key={c.id_cliente_mayorista}>
                      <td style={{ fontWeight: 700 }}>{c.nombre_negocio}</td>
                      <td>{c.contacto || '—'} {c.telefono ? `· ${c.telefono}` : ''}</td>
                      <td>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: 99,
                          fontWeight: 800,
                          fontSize: '0.74rem',
                          background: c.nivel_precio === 'A' ? '#f5f3ff' : c.nivel_precio === 'B' ? '#e0f2fe' : '#dcfce7',
                          color: c.nivel_precio === 'A' ? '#6d28d9' : c.nivel_precio === 'B' ? '#0369a1' : '#15803d',
                        }}>
                          Nivel {c.nivel_precio}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                        {fmtC(c.total_comprado)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </DetailPanel>
      )}

      {/* Modal Crear / Editar Ruta (Portal) */}
      {modalOpen && ReactDOM.createPortal(
        <ModalOverlay onClick={() => !saving && setModalOpen(false)}>
          <ModalBox onClick={(e) => e.stopPropagation()}>
            <ModalHeader>
              <h3><FaRoute style={{ color: '#7c3aed' }} /> {editingRoute ? 'Editar Ruta' : 'Nueva Ruta de Distribución'}</h3>
              <SmallBtn type="button" onClick={() => setModalOpen(false)}><FaTimes /></SmallBtn>
            </ModalHeader>
            <form onSubmit={handleSave}>
              <ModalBody>
                <FieldLabel>Nombre de la Ruta *</FieldLabel>
                <Input
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  placeholder="Ej: Ruta Norte — Matagalpa / Jinotega"
                  required
                />
                <FieldLabel>Zona / Cobertura</FieldLabel>
                <Input
                  value={form.zona}
                  onChange={(e) => setForm({ ...form, zona: e.target.value })}
                  placeholder="Ej: Chontales, Boaco, Camoapa"
                />
                <FieldLabel>Días de Visita</FieldLabel>
                <Input
                  value={form.dias_visita}
                  onChange={(e) => setForm({ ...form, dias_visita: e.target.value })}
                  placeholder="Ej: Lunes y Jueves"
                />
                <FieldLabel>Encargado / Vendedor de Ruta</FieldLabel>
                <Input
                  value={form.encargado}
                  onChange={(e) => setForm({ ...form, encargado: e.target.value })}
                  placeholder="Nombre del agente o vendedor"
                />
              </ModalBody>
              <ModalFooter>
                <SmallBtn type="button" onClick={() => setModalOpen(false)} disabled={saving}>Cancelar</SmallBtn>
                <PrimaryBtn type="submit" disabled={saving}>
                  {saving ? <SpinIcon /> : <FaSave />} {saving ? 'Guardando...' : 'Guardar Ruta'}
                </PrimaryBtn>
              </ModalFooter>
            </form>
          </ModalBox>
        </ModalOverlay>,
        document.body
      )}

      {/* Modal Confirmar Eliminación (Portal) */}
      {confirmDelete && ReactDOM.createPortal(
        <ModalOverlay onClick={() => !deleting && setConfirmDelete(null)}>
          <ModalBox onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <ModalHeader>
              <h3 style={{ color: '#dc2626' }}><FaTrash /> Eliminar Ruta</h3>
              <SmallBtn type="button" onClick={() => setConfirmDelete(null)}><FaTimes /></SmallBtn>
            </ModalHeader>
            <ModalBody>
              <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155', lineHeight: 1.5 }}>
                ¿Deseas eliminar la ruta <strong>{confirmDelete.nombre}</strong>? Los clientes asignados a esta ruta quedarán como "Sin ruta" pero no se perderá su historial.
              </p>
            </ModalBody>
            <ModalFooter>
              <SmallBtn type="button" onClick={() => setConfirmDelete(null)} disabled={deleting}>Cancelar</SmallBtn>
              <PrimaryBtn
                type="button"
                style={{ background: '#dc2626' }}
                disabled={deleting}
                onClick={handleDelete}
              >
                {deleting ? <SpinIcon /> : <FaTrash />} {deleting ? 'Eliminando...' : 'Eliminar'}
              </PrimaryBtn>
            </ModalFooter>
          </ModalBox>
        </ModalOverlay>,
        document.body
      )}
    </Wrapper>
  );
}
