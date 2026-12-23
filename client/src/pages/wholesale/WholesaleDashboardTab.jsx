import React, { useState, useEffect, useCallback } from 'react';
import styled, { keyframes } from 'styled-components';
import {
  FaChartLine, FaCoins, FaFileAlt, FaBoxOpen, FaUsers, FaRoute,
  FaSyncAlt, FaFileInvoiceDollar, FaFilePdf, FaTags, FaTrophy,
  FaSpinner, FaArrowRight, FaClock
} from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import * as api from '../../service/api';

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
`;

const KpiGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
`;

const KpiCard = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.15rem 1.25rem;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
  display: flex;
  flex-direction: column;
  gap: 6px;
  position: relative;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3.5px;
    background: ${p => p.$accent || '#7c3aed'};
  }
`;

const KpiHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.76rem;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;

const IconBadge = styled.span`
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: ${p => p.$bg || '#f5f3ff'};
  color: ${p => p.$color || '#7c3aed'};
`;

const KpiValue = styled.div`
  font-size: 1.5rem;
  font-weight: 800;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
`;

const KpiSub = styled.div`
  font-size: 0.77rem;
  color: #64748b;
`;

const QuickActionsBar = styled.div`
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

const QuickBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border-radius: 10px;
  border: 1px solid ${p => (p.$primary ? '#7c3aed' : '#cbd5e1')};
  background: ${p => (p.$primary ? '#7c3aed' : '#ffffff')};
  color: ${p => (p.$primary ? '#ffffff' : '#334155')};
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    transform: translateY(-1px);
    background: ${p => (p.$primary ? '#6d28d9' : '#f8fafc')};
    border-color: ${p => (p.$primary ? '#6d28d9' : '#94a3b8')};
  }
`;

const TwoCol = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.25rem;

  @media (max-width: 1024px) {
    grid-template-columns: 1fr;
  }
`;

const Card = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.2rem 1.25rem;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
`;

const CardHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.9rem;

  h3 {
    margin: 0;
    font-size: 0.96rem;
    font-weight: 800;
    color: #0f172a;
    display: flex;
    align-items: center;
    gap: 8px;
  }
`;

const LinkBtn = styled.button`
  background: none;
  border: none;
  color: #7c3aed;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;

  &:hover {
    text-decoration: underline;
  }
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;

  th {
    text-align: left;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #64748b;
    padding: 8px 8px;
    border-bottom: 1px solid #e2e8f0;
  }

  td {
    padding: 9px 8px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 0.84rem;
    color: #1e293b;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }
`;

const Pill = styled.span`
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 99px;
  font-size: 0.72rem;
  font-weight: 800;
  background: ${p => p.$bg || '#f1f5f9'};
  color: ${p => p.$color || '#334155'};
`;

const spin = keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`;
const SpinIcon = styled(FaSpinner)`animation: ${spin} 0.8s linear infinite;`;

const fmtC = (n) =>
  `C$ ${new Intl.NumberFormat('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n || 0))}`;

const tierStyle = (t) => {
  if (t === 'A') return { bg: '#f5f3ff', color: '#6d28d9' };
  if (t === 'B') return { bg: '#e0f2fe', color: '#0369a1' };
  return { bg: '#dcfce7', color: '#15803d' };
};

const statusStyle = (estado, tipo) => {
  if (estado === 'ANULADA') return { bg: '#fee2e2', color: '#b91c1c' };
  if (estado === 'CONVERTIDA') return { bg: '#e0f2fe', color: '#0369a1' };
  if (tipo === 'PROFORMA') return { bg: '#fef3c7', color: '#b45309' };
  return { bg: '#dcfce7', color: '#15803d' };
};

export default function WholesaleDashboardTab({ onNavigate }) {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.fetchWholesaleDashboard(token);
      setData(res);
    } catch (err) {
      toast.error(err.message || 'Error cargando resumen mayorista.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const k = data?.kpis || {};
  const topClients = data?.topClients || [];
  const topRoutes = data?.topRoutes || [];
  const recentSales = data?.recentSales || [];

  return (
    <Wrapper>
      {/* Accesos rápidos */}
      <QuickActionsBar>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <QuickBtn type="button" $primary onClick={() => onNavigate('billing')}>
            <FaFileInvoiceDollar /> Nueva Factura / Proforma
          </QuickBtn>
          <QuickBtn type="button" onClick={() => onNavigate('generator')}>
            <FaFilePdf /> Generar Catálogo PDF / Excel
          </QuickBtn>
          <QuickBtn type="button" onClick={() => onNavigate('products')}>
            <FaTags /> Gestionar Tarifas A/B/C
          </QuickBtn>
          <QuickBtn type="button" onClick={() => onNavigate('clients')}>
            <FaUsers /> Clientes Mayoristas
          </QuickBtn>
          <QuickBtn type="button" onClick={() => onNavigate('routes')}>
            <FaRoute /> Rutas
          </QuickBtn>
        </div>

        <QuickBtn type="button" onClick={loadDashboard} disabled={loading}>
          {loading ? <SpinIcon /> : <FaSyncAlt />} Actualizar
        </QuickBtn>
      </QuickActionsBar>

      {/* KPIs Ejecutivos */}
      <KpiGrid>
        <KpiCard $accent="#7c3aed">
          <KpiHeader>
            <span>Ventas del Mes</span>
            <IconBadge $bg="#f5f3ff" $color="#7c3aed"><FaChartLine size={15} /></IconBadge>
          </KpiHeader>
          <KpiValue>{fmtC(k.ventas_mes)}</KpiValue>
          <KpiSub>{k.facturas_mes || 0} facturas confirmadas este mes</KpiSub>
        </KpiCard>

        <KpiCard $accent="#16a34a">
          <KpiHeader>
            <span>Ganancia Estimada (Mes)</span>
            <IconBadge $bg="#dcfce7" $color="#15803d"><FaCoins size={15} /></IconBadge>
          </KpiHeader>
          <KpiValue style={{ color: '#15803d' }}>{fmtC(k.ganancia_mes)}</KpiValue>
          <KpiSub>Margen promedio: <strong>{Number(k.margen_mes || 0).toFixed(1)}%</strong></KpiSub>
        </KpiCard>

        <KpiCard $accent="#d97706">
          <KpiHeader>
            <span>Proformas Pendientes</span>
            <IconBadge $bg="#fef3c7" $color="#b45309"><FaFileAlt size={15} /></IconBadge>
          </KpiHeader>
          <KpiValue>{k.proformas_pendientes || 0}</KpiValue>
          <KpiSub>Monto por cerrar: <strong>{fmtC(k.monto_proformas_pendientes)}</strong></KpiSub>
        </KpiCard>

        <KpiCard $accent="#2563eb">
          <KpiHeader>
            <span>Productos Activos</span>
            <IconBadge $bg="#dbeafe" $color="#1d4ed8"><FaBoxOpen size={15} /></IconBadge>
          </KpiHeader>
          <KpiValue>{k.productos_activos || 0}</KpiValue>
          <KpiSub>
            {k.productos_activos_con_stock || 0} con stock · de {k.total_productos || 0} totales
          </KpiSub>
        </KpiCard>

        <KpiCard $accent="#0891b2">
          <KpiHeader>
            <span>Clientes & Rutas</span>
            <IconBadge $bg="#cffafe" $color="#0e7490"><FaUsers size={15} /></IconBadge>
          </KpiHeader>
          <KpiValue>{k.clientes_activos || 0}</KpiValue>
          <KpiSub>
            A: {k.clientes_a || 0} · B: {k.clientes_b || 0} · C: {k.clientes_c || 0} · {k.rutas_activas || 0} rutas
          </KpiSub>
        </KpiCard>
      </KpiGrid>

      {/* Top 5 Clientes y Top Rutas */}
      <TwoCol>
        <Card>
          <CardHeader>
            <h3><FaTrophy style={{ color: '#d97706' }} /> Top 5 Clientes Mayoristas</h3>
            <LinkBtn type="button" onClick={() => onNavigate('clients')}>
              Ver todos <FaArrowRight size={11} />
            </LinkBtn>
          </CardHeader>
          {topClients.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '0.86rem', padding: '1rem 0' }}>
              Aún no hay clientes mayoristas registrados.
            </div>
          ) : (
            <Table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Nivel</th>
                  <th style={{ textAlign: 'right' }}>Facturas</th>
                  <th style={{ textAlign: 'right' }}>Comprado</th>
                </tr>
              </thead>
              <tbody>
                {topClients.map((c) => {
                  const ts = tierStyle(c.nivel_precio);
                  return (
                    <tr key={c.id_cliente_mayorista}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{c.nombre_negocio}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {c.ruta_nombre || 'Sin ruta'}
                        </div>
                      </td>
                      <td>
                        <Pill $bg={ts.bg} $color={ts.color}>Nivel {c.nivel_precio}</Pill>
                      </td>
                      <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {c.total_facturas}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtC(c.total_comprado)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card>

        <Card>
          <CardHeader>
            <h3><FaRoute style={{ color: '#7c3aed' }} /> Desempeño por Ruta</h3>
            <LinkBtn type="button" onClick={() => onNavigate('routes')}>
              Gestionar rutas <FaArrowRight size={11} />
            </LinkBtn>
          </CardHeader>
          {topRoutes.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '0.86rem', padding: '1rem 0' }}>
              Aún no hay rutas de distribución creadas.
            </div>
          ) : (
            <Table>
              <thead>
                <tr>
                  <th>Ruta</th>
                  <th style={{ textAlign: 'center' }}>Clientes</th>
                  <th style={{ textAlign: 'right' }}>Facturas</th>
                  <th style={{ textAlign: 'right' }}>Facturado</th>
                </tr>
              </thead>
              <tbody>
                {topRoutes.slice(0, 6).map((r) => (
                  <tr key={r.id_ruta}>
                    <td>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{r.nombre}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {r.encargado || r.zona || 'Sin encargado'}
                      </div>
                    </td>
                    <td style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                      {r.total_clientes}
                    </td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {r.facturas_ruta}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: '#6d28d9', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtC(r.total_vendido)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </TwoCol>

      {/* Operaciones recientes */}
      <Card>
        <CardHeader>
          <h3><FaClock style={{ color: '#2563eb' }} /> Últimas Facturas y Proformas Mayoristas</h3>
          <LinkBtn type="button" onClick={() => onNavigate('billing')}>
            Ir a Facturación <FaArrowRight size={11} />
          </LinkBtn>
        </CardHeader>
        {recentSales.length === 0 ? (
          <div style={{ color: '#64748b', fontSize: '0.86rem', padding: '1rem 0' }}>
            Todavía no se han emitido facturas o proformas mayoristas.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <Table>
              <thead>
                <tr>
                  <th>Documento</th>
                  <th>Cliente / Ruta</th>
                  <th>Tipo / Estado</th>
                  <th>Nivel</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                  <th style={{ textAlign: 'right' }}>Ganancia</th>
                </tr>
              </thead>
              <tbody>
                {recentSales.map((s) => {
                  const st = statusStyle(s.estado, s.tipo_documento);
                  const ts = tierStyle(s.nivel_precio);
                  return (
                    <tr key={s.id_venta_mayorista}>
                      <td style={{ fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>
                        {s.codigo_doc}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{s.cliente_nombre}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{s.ruta_nombre || 'Sin ruta'}</div>
                      </td>
                      <td>
                        <Pill $bg={st.bg} $color={st.color}>
                          {s.tipo_documento} · {s.estado}
                        </Pill>
                      </td>
                      <td>
                        <Pill $bg={ts.bg} $color={ts.color}>Nivel {s.nivel_precio}</Pill>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                        {fmtC(s.total)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#15803d', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtC(s.ganancia_total)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    </Wrapper>
  );
}
