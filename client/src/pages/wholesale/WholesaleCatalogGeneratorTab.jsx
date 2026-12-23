import React, { useState, useMemo, useDeferredValue } from 'react';
import styled, { keyframes } from 'styled-components';
import {
  FaFilePdf, FaFileExcel, FaSearch, FaCheckSquare, FaRegSquare,
  FaTags, FaShieldAlt, FaBoxOpen, FaSpinner, FaFilter, FaLayerGroup
} from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import { useSettings } from '../../context/SettingsContext';
import { rankItems } from '../../utils/searchEngine';
import { exportWholesaleCatalogPDF, exportWholesaleCatalogExcel } from '../../utils/wholesaleCatalogExport';

const LayoutGrid = styled.div`
  display: grid;
  grid-template-columns: 340px 1fr;
  gap: 1.25rem;
  align-items: start;

  @media (max-width: 980px) {
    grid-template-columns: 1fr;
  }
`;

const Panel = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.25rem;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
`;

const SectionTitle = styled.h3`
  margin: 0 0 0.85rem;
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const FieldLabel = styled.label`
  display: block;
  font-size: 0.78rem;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 6px;
`;

const TextInput = styled.input`
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  border: 1.5px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
  color: #0f172a;
  outline: none;
  margin-bottom: 1rem;

  &:focus {
    border-color: #7c3aed;
    box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.12);
  }
`;

const SelectInput = styled.select`
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  border: 1.5px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
  font-weight: 600;
  color: #0f172a;
  background: #f8fafc;
  outline: none;
  margin-bottom: 1rem;

  &:focus {
    background: #ffffff;
    border-color: #7c3aed;
  }
`;

const TierSelector = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 1rem;
`;

const TierBtn = styled.button`
  padding: 10px 8px;
  border-radius: 12px;
  border: 2px solid ${p => (p.$active ? '#7c3aed' : '#e2e8f0')};
  background: ${p => (p.$active ? '#f5f3ff' : '#ffffff')};
  color: ${p => (p.$active ? '#6d28d9' : '#475569')};
  font-weight: 800;
  font-size: 0.88rem;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transition: all 0.15s;

  small {
    font-size: 0.7rem;
    font-weight: 600;
    color: ${p => (p.$active ? '#7c3aed' : '#94a3b8')};
  }

  &:hover {
    border-color: #7c3aed;
  }
`;

const ExportBtn = styled.button`
  width: 100%;
  padding: 11px 16px;
  border-radius: 11px;
  border: none;
  font-weight: 700;
  font-size: 0.92rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.15s;

  ${p => p.$kind === 'pdf' && `
    background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
    color: white;
    &:hover:not(:disabled) { box-shadow: 0 8px 18px -4px rgba(220,38,38,0.35); transform: translateY(-1px); }
  `}

  ${p => p.$kind === 'excel' && `
    background: linear-gradient(135deg, #16a34a 0%, #15803d 100%);
    color: white;
    &:hover:not(:disabled) { box-shadow: 0 8px 18px -4px rgba(22,163,74,0.35); transform: translateY(-1px); }
  `}

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const PrivacyBanner = styled.div`
  background: #f5f3ff;
  border: 1px solid #ddd6fe;
  color: #5b21b6;
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 0.79rem;
  font-weight: 600;
  line-height: 1.4;
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin-bottom: 1rem;
`;

const SearchRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1rem;
`;

const SearchBox = styled.div`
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
      background: white;
      border-color: #7c3aed;
    }
  }
`;

const TableWrap = styled.div`
  width: 100%;
  overflow-x: auto;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
`;

const PreviewTable = styled.table`
  width: 100%;
  border-collapse: collapse;

  thead th {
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

  tbody td {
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

const NumCell = styled.span`
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: ${p => p.$color || '#0f172a'};
`;

const SmallBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: white;
  color: #334155;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: #7c3aed;
    color: #6d28d9;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const Spin = styled(FaSpinner)`
  animation: ${keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`} 0.8s linear infinite;
`;

const fmtC = (n) =>
  `C$ ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const PREVIEW_PER_PAGE = 35;

export default function WholesaleCatalogGeneratorTab({ products = [], categories = [] }) {
  const { settings } = useSettings();

  const [tier, setTier] = useState('A');
  const [scope, setScope] = useState('all_active'); // all_active | category | in_stock | manual
  const [selectedCategory, setSelectedCategory] = useState('');
  const [includeStock, setIncludeStock] = useState(true);
  const [customTitle, setCustomTitle] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearch = useDeferredValue(searchTerm);
  const [manualIds, setManualIds] = useState(() => new Set());
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(null); // 'pdf' | 'excel' | null

  // Solo productos habilitados en el catálogo mayorista (ya garantizados con A, B y C > 0)
  const activeCatalogProducts = useMemo(
    () => products.filter(p => p.catalogo_mayorista === 1 && p.precios_completos),
    [products]
  );

  // Lista visible para búsqueda / selección manual
  const browsableProducts = useMemo(() => {
    let list = activeCatalogProducts;
    if (scope === 'category' && selectedCategory) {
      list = list.filter(p => String(p.id_categoria || '') === String(selectedCategory));
    } else if (scope === 'in_stock') {
      list = list.filter(p => Number(p.existencia || 0) > 0);
    }

    if (deferredSearch.trim()) {
      return rankItems(list, deferredSearch, ['nombre', 'codigo', 'descripcion']);
    }
    return list;
  }, [activeCatalogProducts, scope, selectedCategory, deferredSearch]);

  // Productos que realmente se exportarán
  const productsToExport = useMemo(() => {
    if (scope === 'manual') {
      return activeCatalogProducts.filter(p => manualIds.has(p.id_producto));
    }
    let list = activeCatalogProducts;
    if (scope === 'category' && selectedCategory) {
      list = list.filter(p => String(p.id_categoria || '') === String(selectedCategory));
    } else if (scope === 'in_stock') {
      list = list.filter(p => Number(p.existencia || 0) > 0);
    }
    return list;
  }, [activeCatalogProducts, scope, selectedCategory, manualIds]);

  const totalPages = Math.max(1, Math.ceil(browsableProducts.length / PREVIEW_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * PREVIEW_PER_PAGE;
    return browsableProducts.slice(start, start + PREVIEW_PER_PAGE);
  }, [browsableProducts, safePage]);

  const getTierPrice = (p) => {
    if (tier === 'A') return Number(p.precio_mayorista_a || 0);
    if (tier === 'B') return Number(p.precio_mayorista_b || 0);
    return Number(p.precio_mayorista_c || 0);
  };

  const toggleManual = (id) => {
    setManualIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setManualIds(prev => {
      const next = new Set(prev);
      browsableProducts.forEach(p => next.add(p.id_producto));
      return next;
    });
  };

  const clearManual = () => setManualIds(new Set());

  const handleExportPDF = async () => {
    if (!productsToExport.length) {
      toast.error('No hay productos seleccionados para exportar.');
      return;
    }
    setExporting('pdf');
    try {
      const fileName = await exportWholesaleCatalogPDF({
        products: productsToExport,
        tier,
        title: customTitle || `Catálogo Mayorista — Tarifa ${tier}`,
        includeStock,
        settings
      });
      toast.success(`PDF generado: ${fileName}`);
    } catch (err) {
      console.error('[WholesaleCatalogGenerator] PDF error:', err);
      toast.error('Error al generar el catálogo PDF.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportExcel = () => {
    if (!productsToExport.length) {
      toast.error('No hay productos seleccionados para exportar.');
      return;
    }
    setExporting('excel');
    try {
      const fileName = exportWholesaleCatalogExcel({
        products: productsToExport,
        tier,
        title: customTitle || `Catálogo Mayorista — Tarifa ${tier}`,
        includeStock,
        settings
      });
      toast.success(`Excel generado: ${fileName}`);
    } catch (err) {
      console.error('[WholesaleCatalogGenerator] Excel error:', err);
      toast.error('Error al generar el catálogo Excel.');
    } finally {
      setExporting(null);
    }
  };

  if (activeCatalogProducts.length === 0) {
    return (
      <Panel style={{ textAlign: 'center', padding: '3.5rem 2rem' }}>
        <FaBoxOpen size={44} color="#7c3aed" style={{ opacity: 0.4, marginBottom: 12 }} />
        <h3 style={{ margin: '0 0 6px', color: '#0f172a' }}>Aún no tienes productos activos en el Catálogo Mayorista</h3>
        <p style={{ margin: 0, color: '#64748b', maxWidth: 520, marginInline: 'auto' }}>
          Ve primero a la pestaña <strong>Productos y Precios A/B/C</strong>, define los 3 precios de tus productos y actívalos para poder generar catálogos en PDF o Excel.
        </p>
      </Panel>
    );
  }

  return (
    <LayoutGrid>
      {/* Panel izquierdo: Configuración de exportación */}
      <Panel>
        <SectionTitle>
          <FaFilter color="#7c3aed" /> Configurar Catálogo
        </SectionTitle>

        <FieldLabel>1. Nivel de Precio a Mostrar</FieldLabel>
        <TierSelector>
          {[
            { id: 'A', sub: 'Top' },
            { id: 'B', sub: 'Medio' },
            { id: 'C', sub: 'Base' }
          ].map(t => (
            <TierBtn
              key={t.id}
              type="button"
              $active={tier === t.id}
              onClick={() => setTier(t.id)}
            >
              <span>Nivel {t.id}</span>
              <small>{t.sub}</small>
            </TierBtn>
          ))}
        </TierSelector>

        <PrivacyBanner>
          <FaShieldAlt size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            El archivo exportado mostrará <strong>únicamente el Precio {tier}</strong>. El costo y los otros dos niveles permanecen ocultos.
          </span>
        </PrivacyBanner>

        <FieldLabel>2. Qué Productos Incluir</FieldLabel>
        <SelectInput
          value={scope}
          onChange={(e) => { setScope(e.target.value); setPage(1); }}
        >
          <option value="all_active">Todos los activos ({activeCatalogProducts.length})</option>
          <option value="in_stock">Solo activos con stock &gt; 0</option>
          <option value="category">Filtrar por categoría</option>
          <option value="manual">Selección manual (checkboxes)</option>
        </SelectInput>

        {scope === 'category' && (
          <>
            <FieldLabel>Categoría</FieldLabel>
            <SelectInput
              value={selectedCategory}
              onChange={(e) => { setSelectedCategory(e.target.value); setPage(1); }}
            >
              <option value="">-- Todas las categorías --</option>
              {categories.map(c => (
                <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>
              ))}
            </SelectInput>
          </>
        )}

        <FieldLabel>3. Título del Catálogo (Opcional)</FieldLabel>
        <TextInput
          type="text"
          placeholder={`Ej: Catálogo Mayorista — Tarifa ${tier}`}
          value={customTitle}
          onChange={(e) => setCustomTitle(e.target.value)}
        />

        <label style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: '1.2rem', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600, color: '#334155' }}>
          <input
            type="checkbox"
            checked={includeStock}
            onChange={(e) => setIncludeStock(e.target.checked)}
            style={{ width: 17, height: 17 }}
          />
          Incluir columna de disponibilidad (Stock)
        </label>

        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 12px', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569' }}>Listos para exportar</span>
          <NumCell $color="#6d28d9" style={{ fontSize: '1.1rem' }}>
            {productsToExport.length.toLocaleString()} productos
          </NumCell>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <ExportBtn
            type="button"
            $kind="pdf"
            disabled={exporting !== null || productsToExport.length === 0}
            onClick={handleExportPDF}
          >
            {exporting === 'pdf' ? <Spin /> : <FaFilePdf />}
            {exporting === 'pdf' ? 'Generando PDF...' : `Descargar PDF (Solo Precio ${tier})`}
          </ExportBtn>

          <ExportBtn
            type="button"
            $kind="excel"
            disabled={exporting !== null || productsToExport.length === 0}
            onClick={handleExportExcel}
          >
            {exporting === 'excel' ? <Spin /> : <FaFileExcel />}
            {exporting === 'excel' ? 'Generando Excel...' : `Descargar Excel .xlsx (Solo Precio ${tier})`}
          </ExportBtn>
        </div>
      </Panel>

      {/* Panel derecho: Vista previa en vivo */}
      <Panel>
        <SectionTitle style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <FaLayerGroup color="#7c3aed" /> Vista Previa — Solo Precio {tier}
          </span>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#6d28d9', background: '#f5f3ff', padding: '4px 10px', borderRadius: 99 }}>
            <FaTags style={{ marginRight: 5 }} /> Costo y otros niveles ocultos
          </span>
        </SectionTitle>

        <SearchRow>
          <SearchBox>
            <FaSearch />
            <input
              type="text"
              placeholder="Buscar producto en vista previa..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
            />
          </SearchBox>

          {scope === 'manual' && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <SmallBtn type="button" onClick={selectAllVisible}>
                <FaCheckSquare /> Seleccionar visibles ({browsableProducts.length})
              </SmallBtn>
              <SmallBtn type="button" onClick={clearManual}>
                <FaRegSquare /> Limpiar ({manualIds.size})
              </SmallBtn>
            </div>
          )}
        </SearchRow>

        <TableWrap>
          <PreviewTable>
            <thead>
              <tr>
                {scope === 'manual' && <th style={{ width: 38, textAlign: 'center' }}>Sel.</th>}
                <th>Código</th>
                <th>Descripción del Producto</th>
                <th>Categoría</th>
                {includeStock && <th style={{ textAlign: 'center' }}>Disp.</th>}
                <th style={{ textAlign: 'right' }}>Precio {tier} (C$)</th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={scope === 'manual' ? (includeStock ? 6 : 5) : (includeStock ? 5 : 4)} style={{ textAlign: 'center', padding: '2.5rem', color: '#94a3b8' }}>
                    Sin productos para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                paginated.map(p => {
                  const checked = manualIds.has(p.id_producto);
                  return (
                    <tr
                      key={p.id_producto}
                      onClick={() => scope === 'manual' && toggleManual(p.id_producto)}
                      style={scope === 'manual' ? { cursor: 'pointer', background: checked ? '#f5f3ff' : undefined } : undefined}
                    >
                      {scope === 'manual' && (
                        <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleManual(p.id_producto)}
                          />
                        </td>
                      )}
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#475569' }}>
                        {p.codigo || 'S/C'}
                      </td>
                      <td style={{ fontWeight: 700, color: '#0f172a' }}>{p.nombre}</td>
                      <td style={{ color: '#64748b' }}>{p.nombre_categoria}</td>
                      {includeStock && (
                        <td style={{ textAlign: 'center' }}>
                          <NumCell $color={p.existencia > 0 ? '#15803d' : '#dc2626'}>
                            {p.existencia > 0 ? p.existencia : 'Agotado'}
                          </NumCell>
                        </td>
                      )}
                      <td style={{ textAlign: 'right' }}>
                        <NumCell $color="#6d28d9">{fmtC(getTierPrice(p))}</NumCell>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </PreviewTable>
        </TableWrap>

        {browsableProducts.length > PREVIEW_PER_PAGE && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.9rem', fontSize: '0.84rem', color: '#475569' }}>
            <span>Página {safePage} de {totalPages} ({browsableProducts.length} mostrados)</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <SmallBtn type="button" disabled={safePage <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                Anterior
              </SmallBtn>
              <SmallBtn type="button" disabled={safePage >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                Siguiente
              </SmallBtn>
            </div>
          </div>
        )}
      </Panel>
    </LayoutGrid>
  );
}
