import React, { useState, useEffect, useCallback } from 'react';
import styled, { keyframes } from 'styled-components';
import {
  FaChartBar, FaCoins, FaFileInvoiceDollar, FaPercent, FaFilter,
  FaSyncAlt, FaSpinner, FaRoute, FaUsers, FaLayerGroup
} from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import * as api from '../../service/api';

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
`;

const FilterBar = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1rem 1.25rem;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: flex-end;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 145px;
  flex: 1;

  label {
    font-size: 0.72rem;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
  }

  input, select {
    padding: 8px 10px;
    border: 1.5px solid #cbd5e1;
    border-radius: 9px;
    font-size: 0.85rem;
    color: #0f172a;
    background: #f8fafc;
    outline: none;

    &:focus {
      background: #ffffff;
      border-color: #7c3aed;
    }
  }
`;

const ApplyBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 16px;
  border-radius: 10px;
  border: none;
  background: #7c3aed;
  color: #ffffff;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: #6d28d9;
  }
`;

const KpiGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(195px, 1fr));
  gap: 12px;
`;

const KpiBox = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem 1.15rem;
  border-top: 3px solid ${p => p.$accent || '#7c3aed'};

  small {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.72rem;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
  }

  strong {
    display: block;
    font-size: 1.35rem;
    font-weight: 800;
    color: ${p => p.$color || '#0f172a'};
    font-variant-numeric: tabular-nums;
    margin-top: 4px;
  }
`;

const GridTwo = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.15rem;

  @media (max-width: 1024px) {
    grid-template-columns: 1fr;
  }
`;

const Card = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.15rem 1.25rem;

  h4 {
    margin: 0 0 0.85rem;
    font-size: 0.94rem;
    font-weight: 800;
    color: #0f172a;
    display: flex;
    align-items: center;
    gap: 8px;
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
    color: #64748b;
    padding: 8px;
    border-bottom: 1px solid #e2e8f0;
    white-space: nowrap;
  }

  td {
    padding: 8.5px 8px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 0.83rem;
    color: #1e293b;
  }
`;

const spin = keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`;
const SpinIcon = styled(FaSpinner)`animation: ${spin} 0.8s linear infinite;`;

const fmtC = (n) =>
  `C$ ${new Intl.NumberFormat('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n || 0))}`;

const todayIso = () => new Date().toISOString().slice(0, 10);
const firstDayOfMonthIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

export default function WholesaleReportsSubTab({ routes = [], clients = [] }) {
  const { token } = useAuth();
  const [from, setFrom] = useState(firstDayOfMonthIso);
  const [to, setTo] = useState(todayIso);
  const [routeId, setRouteId] = useState('');
  const [clientId, setClientId] = useState('');
  const [tier, setTier] = useState('');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.fetchWholesaleReports(
        {
          from,
          to,
          id_ruta: routeId || undefined,
          id_cliente: clientId || undefined,
          nivel_precio: tier || undefined,
        },
        token
      );
      setReport(res);
    } catch (err) {
      toast.error(err.message || 'Error cargando reporte mayorista.');
    } finally {
      setLoading(false);
    }
  }, [token, from, to, routeId, clientId, tier]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const s = report?.summary || {};
  const byTier = report?.byTier || [];
  const byRoute = report?.byRoute || [];
  const byClient = report?.byClient || [];

  return (
    <Wrapper>
      <FilterBar>
        <Field>
          <label>Desde</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field>
          <label>Hasta</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Field>
          <label>Ruta</label>
          <select value={routeId} onChange={(e) => setRouteId(e.target.value)}>
            <option value="">Todas las rutas</option>
            {routes.map((r) => (
              <option key={r.id_ruta} value={r.id_ruta}>{r.nombre}</option>
            ))}
          </select>
        </Field>
        <Field>
          <label>Cliente</label>
          <select value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">Todos los clientes</option>
            {clients.map((c) => (
              <option key={c.id_cliente_mayorista} value={c.id_cliente_mayorista}>
                {c.nombre_negocio}
              </option>
            ))}
          </select>
        </Field>
        <Field style={{ maxWidth: 150 }}>
          <label>Tarifa</label>
          <select value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="">A / B / C</option>
            <option value="A">Solo Nivel A</option>
            <option value="B">Solo Nivel B</option>
            <option value="C">Solo Nivel C</option>
          </select>
        </Field>
        <ApplyBtn type="button" onClick={loadReport} disabled={loading}>
          {loading ? <SpinIcon /> : <FaFilter />} Filtrar
        </ApplyBtn>
      </FilterBar>

      {/* Resumen de Rentabilidad */}
      <KpiGrid>
        <KpiBox $accent="#7c3aed">
          <small><FaFileInvoiceDollar /> Ingresos Facturados</small>
          <strong>{fmtC(s.ingresos_totales)}</strong>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 2 }}>
            {s.total_facturas || 0} facturas confirmadas
          </div>
        </KpiBox>
        <KpiBox $accent="#64748b">
          <small><FaChartBar /> Costo Total</small>
          <strong>{fmtC(s.costo_total)}</strong>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 2 }}>
            Ticket promedio: {fmtC(s.ticket_promedio)}
          </div>
        </KpiBox>
        <KpiBox $accent="#16a34a" $color="#15803d">
          <small><FaCoins /> Ganancia Neta</small>
          <strong>{fmtC(s.ganancia_total)}</strong>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 2 }}>
            Descuentos otorgados: {fmtC(s.descuento_total)}
          </div>
        </KpiBox>
        <KpiBox $accent="#0284c7" $color="#0369a1">
          <small><FaPercent /> Margen de Rentabilidad</small>
          <strong>{Number(s.margen_pct || 0).toFixed(2)}%</strong>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 2 }}>
            Sobre facturación neta del periodo
          </div>
        </KpiBox>
      </KpiGrid>

      {/* Desglose por Nivel A/B/C y por Ruta */}
      <GridTwo>
        <Card>
          <h4><FaLayerGroup style={{ color: '#7c3aed' }} /> Rentabilidad por Nivel de Tarifa (A / B / C)</h4>
          {byTier.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '0.85rem' }}>Sin facturas confirmadas en el periodo.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <Table>
                <thead>
                  <tr>
                    <th>Tarifa</th>
                    <th style={{ textAlign: 'right' }}>Facturas</th>
                    <th style={{ textAlign: 'right' }}>Ingresos</th>
                    <th style={{ textAlign: 'right' }}>Ganancia</th>
                    <th style={{ textAlign: 'right' }}>Margen</th>
                  </tr>
                </thead>
                <tbody>
                  {byTier.map((t) => (
                    <tr key={t.nivel_precio}>
                      <td style={{ fontWeight: 800 }}>Nivel {t.nivel_precio}</td>
                      <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{t.facturas}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{fmtC(t.ingresos)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#15803d', fontVariantNumeric: 'tabular-nums' }}>{fmtC(t.ganancia)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{t.margen_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card>

        <Card>
          <h4><FaRoute style={{ color: '#0284c7' }} /> Ventas y Ganancia por Ruta</h4>
          {byRoute.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '0.85rem' }}>Sin ventas por ruta en el periodo.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <Table>
                <thead>
                  <tr>
                    <th>Ruta</th>
                    <th style={{ textAlign: 'right' }}>Facturas</th>
                    <th style={{ textAlign: 'right' }}>Ingresos</th>
                    <th style={{ textAlign: 'right' }}>Ganancia</th>
                    <th style={{ textAlign: 'right' }}>Margen</th>
                  </tr>
                </thead>
                <tbody>
                  {byRoute.map((r) => (
                    <tr key={`${r.id_ruta}-${r.ruta_nombre}`}>
                      <td style={{ fontWeight: 700 }}>{r.ruta_nombre}</td>
                      <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.facturas}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{fmtC(r.ingresos)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#15803d', fontVariantNumeric: 'tabular-nums' }}>{fmtC(r.ganancia)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{r.margen_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card>
      </GridTwo>

      {/* Desglose por Cliente */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h4 style={{ margin: 0 }}><FaUsers style={{ color: '#15803d' }} /> Ranking de Clientes en el Periodo</h4>
          <button
            type="button"
            onClick={loadReport}
            style={{ background: 'none', border: 'none', color: '#7c3aed', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <FaSyncAlt /> Recargar
          </button>
        </div>
        {byClient.length === 0 ? (
          <div style={{ color: '#64748b', fontSize: '0.85rem' }}>Sin compras registradas con los filtros seleccionados.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <Table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Ruta</th>
                  <th>Nivel</th>
                  <th style={{ textAlign: 'right' }}>Facturas</th>
                  <th style={{ textAlign: 'right' }}>Ingresos</th>
                  <th style={{ textAlign: 'right' }}>Ganancia</th>
                  <th style={{ textAlign: 'right' }}>Margen</th>
                </tr>
              </thead>
              <tbody>
                {byClient.map((c) => (
                  <tr key={c.id_cliente_mayorista}>
                    <td style={{ fontWeight: 700 }}>{c.nombre_negocio}</td>
                    <td style={{ color: '#64748b' }}>{c.ruta_nombre}</td>
                    <td style={{ fontWeight: 800 }}>Nivel {c.nivel_precio}</td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{c.facturas}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{fmtC(c.ingresos)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: '#15803d', fontVariantNumeric: 'tabular-nums' }}>{fmtC(c.ganancia)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{c.margen_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    </Wrapper>
  );
}
