import React, { useState, useMemo, useDeferredValue } from 'react';
import styled, { keyframes } from 'styled-components';
import {
  FaFilePdf, FaFileExcel, FaSearch, FaCheckSquare, FaRegSquare,
  FaTags, FaShieldAlt, FaBoxOpen, FaSpinner, FaFilter, FaLayerGroup,
  FaExclamationTriangle, FaTable, FaThLarge, FaSortAmountDown,
  FaChevronLeft, FaChevronRight, FaPhoneAlt, FaSlidersH, FaEye, FaImage
} from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import { useSettings } from '../../context/SettingsContext';
import { API_URL } from '../../service/api';
import { rankItems } from '../../utils/searchEngine';
import {
  exportWholesaleCatalogPDF,
  exportWholesaleCatalogExcel,
  getTierPrice,
  sortAndGroupCatalogProducts
} from '../../utils/wholesaleCatalogExport';

/* =========================================================================
   ESTILOS — GENERADOR DE CATÁLOGOS PRO (ERP B2B)
========================================================================= */

const LayoutGrid = styled.div`
  display: grid;
  grid-template-columns: 360px minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;

  @media (max-width: 1120px) {
    grid-template-columns: 1fr;
  }
`;

const Panel = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.25rem;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
`;

const ConfigSection = styled.div`
  padding-bottom: 1rem;
  margin-bottom: 1rem;
  border-bottom: 1px solid #f1f5f9;

  &:last-child {
    border-bottom: none;
    margin-bottom: 0;
    padding-bottom: 0;
  }
`;

const SectionTitle = styled.h3`
  margin: 0 0 0.75rem;
  font-size: 0.92rem;
  font-weight: 800;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 8px;

  svg {
    color: #7c3aed;
  }
`;

const FieldLabel = styled.label`
  display: block;
  font-size: 0.74rem;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 5px;
`;

const TextInput = styled.input`
  width: 100%;
  box-sizing: border-box;
  padding: 8.5px 11px;
  border: 1.5px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.86rem;
  color: #0f172a;
  outline: none;
  margin-bottom: 0.75rem;
  background: #ffffff;

  &:focus {
    border-color: #7c3aed;
    box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.12);
  }
`;

const TextArea = styled.textarea`
  width: 100%;
  box-sizing: border-box;
  padding: 8.5px 11px;
  border: 1.5px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.85rem;
  color: #0f172a;
  outline: none;
  resize: vertical;
  min-height: 58px;
  font-family: inherit;

  &:focus {
    border-color: #7c3aed;
    box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.12);
  }
`;

const SelectInput = styled.select`
  width: 100%;
  box-sizing: border-box;
  padding: 8.5px 11px;
  border: 1.5px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.86rem;
  font-weight: 600;
  color: #0f172a;
  background: #f8fafc;
  outline: none;
  margin-bottom: 0.75rem;

  &:focus {
    background: #ffffff;
    border-color: #7c3aed;
  }
`;

const TierGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 8px;
`;

const TierBtn = styled.button`
  padding: 9px 6px;
  border-radius: 11px;
  border: 2px solid ${p => (p.$active ? (p.$internal ? '#d97706' : '#7c3aed') : '#e2e8f0')};
  background: ${p => (p.$active ? (p.$internal ? '#fffbeb' : '#f5f3ff') : '#ffffff')};
  color: ${p => (p.$active ? (p.$internal ? '#b45309' : '#6d28d9') : '#475569')};
  font-weight: 800;
  font-size: 0.84rem;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transition: all 0.15s;

  small {
    font-size: 0.68rem;
    font-weight: 600;
    color: ${p => (p.$active ? (p.$internal ? '#d97706' : '#7c3aed') : '#94a3b8')};
  }

  &:hover {
    border-color: ${p => (p.$internal ? '#d97706' : '#7c3aed')};
  }
`;

const FullTierBtn = styled(TierBtn)`
  width: 100%;
  flex-direction: row;
  justify-content: center;
  gap: 8px;
  padding: 10px 12px;
  margin-bottom: 0.75rem;
`;

const LayoutToggleGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 0.85rem;
`;

const SwitchRow = styled.label`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 9px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  margin-bottom: 6px;
  cursor: pointer;
  font-size: 0.82rem;
  font-weight: 600;
  color: #334155;

  input {
    accent-color: #7c3aed;
    width: 15px;
    height: 15px;
    cursor: pointer;
  }
`;

const PrivacyBanner = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 12px;
  border-radius: 11px;
  background: ${p => (p.$internal ? '#fffbeb' : '#f0fdf4')};
  border: 1px solid ${p => (p.$internal ? '#fde68a' : '#bbf7d0')};
  color: ${p => (p.$internal ? '#92400e' : '#166534')};
  font-size: 0.79rem;
  line-height: 1.4;
  margin-bottom: 0.75rem;

  svg {
    flex-shrink: 0;
    margin-top: 2px;
  }
`;

/* Barra superior fija dentro del Panel de Vista Previa (evita solapamiento con ADA IA) */
const StickyActionBar = styled.div`
  position: sticky;
  top: 12px;
  z-index: 20;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 14px;
  margin-bottom: 1rem;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(8px);
  border: 1px solid #cbd5e1;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
`;

const ActionButtons = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const ExportBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 9px 15px;
  border-radius: 10px;
  border: none;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.15s;
  background: ${p => (p.$variant === 'excel' ? '#15803d' : '#dc2626')};
  color: #ffffff;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.1);

  &:hover:not(:disabled) {
    filter: brightness(0.95);
    transform: translateY(-1px);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
  }
`;

const spin = keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`;
const SpinIcon = styled(FaSpinner)`animation: ${spin} 0.8s linear infinite;`;

const PreviewHeaderBox = styled.div`
  padding: 14px 16px;
  border-radius: 12px;
  background: linear-gradient(135deg, #f8fafc 0%, #f5f3ff 100%);
  border: 1px solid #e2e8f0;
  margin-bottom: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 10px;
`;

const SearchRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 0.85rem;
`;

const SearchBox = styled.div`
  position: relative;
  flex: 1;
  min-width: 210px;

  svg {
    position: absolute;
    left: 11px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
  }

  input {
    width: 100%;
    box-sizing: border-box;
    padding: 8.5px 12px 8.5px 34px;
    border: 1.5px solid #e2e8f0;
    border-radius: 10px;
    font-size: 0.86rem;
    outline: none;

    &:focus {
      border-color: #7c3aed;
    }
  }
`;

const MiniBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7.5px 11px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;

  &:hover {
    background: #f8fafc;
    border-color: #94a3b8;
  }
`;

const TableWrap = styled.div`
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  overflow-x: auto;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;

  th {
    background: #0f172a;
    color: #f8fafc;
    font-size: 0.73rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 10px 11px;
    text-align: left;
    white-space: nowrap;
  }

  td {
    padding: 9px 11px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 0.84rem;
    color: #1e293b;
    vertical-align: middle;
  }

  tbody tr:hover {
    background: #f8fafc;
  }
`;

const CategoryDividerRow = styled.tr`
  td {
    background: #f1f5f9 !important;
    color: #1e293b !important;
    font-weight: 800;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 7px 11px !important;
  }
`;

const VisualGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 12px;
`;

const VisualCard = styled.div`
  display: flex;
  gap: 11px;
  padding: 11px;
  border-radius: 12px;
  border: 1px solid ${p => (p.$selected ? '#c4b5fd' : '#e2e8f0')};
  background: ${p => (p.$selected ? '#faf5ff' : '#ffffff')};
  align-items: center;
  transition: border-color 0.15s;
`;

const ThumbBox = styled.div`
  width: 60px;
  height: 60px;
  border-radius: 9px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #cbd5e1;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

const MoneyCell = styled.span`
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  color: ${p => p.$color || '#6d28d9'};
  white-space: nowrap;
`;

const PaginationBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 1rem;
  padding-top: 0.85rem;
  border-top: 1px solid #f1f5f9;
  font-size: 0.82rem;
  color: #475569;
`;

const EmptyBox = styled.div`
  padding: 2.5rem 1rem;
  text-align: center;
  color: #64748b;
`;

const fmtC = (n) =>
  `C$ ${new Intl.NumberFormat('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n || 0))}`;

const PAGE_SIZE = 24;

export default function WholesaleCatalogGeneratorTab({ products = [], categories = [] }) {
  const { settings } = useSettings();

  // Configuración de tarifas y modo
  const [tierMode, setTierMode] = useState('A'); // 'A' | 'B' | 'C' | 'ABC'
  const [includeCostInInternal, setIncludeCostInInternal] = useState(false);

  // Diseño y columnas
  const [pdfLayout, setPdfLayout] = useState('table'); // 'table' | 'visual'
  const [showCode, setShowCode] = useState(true);
  const [showCategory, setShowCategory] = useState(true);
  const [showDescription, setShowDescription] = useState(false);
  const [showStock, setShowStock] = useState(true);
  const [showPhoto, setShowPhoto] = useState(false);

  // Agrupación y orden
  const [groupByCategory, setGroupByCategory] = useState(false);
  const [sortBy, setSortBy] = useState('name_asc');

  // Filtros de alcance
  const [scope, setScope] = useState('all'); // 'all' | 'category' | 'in_stock' | 'manual'
  const [categoryId, setCategoryId] = useState('');
  const [onlyWithStock, setOnlyWithStock] = useState(false);
  const [manualIds, setManualIds] = useState(() => new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearch = useDeferredValue(searchTerm);
  const [page, setPage] = useState(1);

  // Detalles comerciales de portada/pie
  const [customTitle, setCustomTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [orderPhone, setOrderPhone] = useState(() => settings?.empresa_telefono || '');
  const [commercialNotes, setCommercialNotes] = useState('');

  // Estados de exportación
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const isInternal = tierMode === 'ABC';

  // Solo productos activos en el catálogo mayorista (ya tienen A, B y C válidos > 0)
  const activeProducts = useMemo(
    () => products.filter((p) => Boolean(p.catalogo_mayorista)),
    [products]
  );

  // Candidatos según filtros de alcance y búsqueda
  const candidateProducts = useMemo(() => {
    let list = activeProducts;
    if (scope === 'category' && categoryId) {
      list = list.filter((p) => String(p.id_categoria || '') === String(categoryId));
    }
    if (scope === 'in_stock' || onlyWithStock) {
      list = list.filter((p) => Number(p.existencia || 0) > 0);
    }
    if (deferredSearch.trim()) {
      list = rankItems(list, deferredSearch, ['nombre', 'codigo', 'categoria_nombre', 'descripcion']);
    }
    return list;
  }, [activeProducts, scope, categoryId, onlyWithStock, deferredSearch]);

  // Productos que efectivamente saldrán en el archivo exportado
  const exportProducts = useMemo(() => {
    const base = scope === 'manual'
      ? activeProducts.filter((p) => manualIds.has(p.id_producto))
      : candidateProducts;
    const grouped = sortAndGroupCatalogProducts(base, { sortBy, tierMode, groupByCategory });
    return grouped.flatMap((g) => g.items);
  }, [scope, activeProducts, manualIds, candidateProducts, sortBy, tierMode, groupByCategory]);

  // Lista ordenada para la vista previa
  const previewFlatList = useMemo(() => {
    const base = scope === 'manual' ? candidateProducts : exportProducts;
    const grouped = sortAndGroupCatalogProducts(base, { sortBy, tierMode, groupByCategory });
    return grouped.flatMap((g) => g.items);
  }, [scope, candidateProducts, exportProducts, sortBy, tierMode, groupByCategory]);

  const totalPages = Math.max(1, Math.ceil(previewFlatList.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedGroups = useMemo(() => {
    const slice = previewFlatList.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
    return sortAndGroupCatalogProducts(slice, { sortBy, tierMode, groupByCategory });
  }, [previewFlatList, safePage, sortBy, tierMode, groupByCategory]);

  const toggleManualId = (id) => {
    setManualIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setManualIds((prev) => {
      const next = new Set(prev);
      candidateProducts.forEach((p) => next.add(p.id_producto));
      return next;
    });
  };

  const clearManualSelection = () => setManualIds(new Set());

  const exportPayload = () => ({
    products: exportProducts,
    tierMode,
    includeCostInInternal: isInternal && includeCostInInternal,
    pdfLayout,
    columns: {
      showCode,
      showCategory,
      showDescription,
      showStock,
      showPhoto: showPhoto || pdfLayout === 'visual',
    },
    groupByCategory,
    sortBy,
    title: customTitle,
    subtitle,
    orderPhone,
    commercialNotes,
    settings,
  });

  const handleExportPDF = async () => {
    if (exportProducts.length === 0) {
      toast.error('No hay productos seleccionados para exportar.');
      return;
    }
    setExportingPdf(true);
    try {
      const fileName = await exportWholesaleCatalogPDF(exportPayload());
      toast.success(`PDF generado: ${fileName}`);
    } catch (err) {
      console.error(err);
      toast.error('Error generando el PDF del catálogo.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    if (exportProducts.length === 0) {
      toast.error('No hay productos seleccionados para exportar.');
      return;
    }
    setExportingExcel(true);
    try {
      const fileName = exportWholesaleCatalogExcel(exportPayload());
      toast.success(`Excel generado: ${fileName}`);
    } catch (err) {
      console.error(err);
      toast.error('Error generando el archivo Excel.');
    } finally {
      setExportingExcel(false);
    }
  };

  const effectiveTitle =
    customTitle.trim() ||
    (isInternal ? 'Comparativo Interno de Tarifas (A / B / C)' : `Catálogo Mayorista — Tarifa ${tierMode}`);

  return (
    <LayoutGrid>
      {/* PANEL IZQUIERDO: CONFIGURADOR PROFESIONAL */}
      <Panel>
        <ConfigSection>
          <SectionTitle>
            <FaTags /> 1. Nivel de Tarifa a Exportar
          </SectionTitle>

          <TierGrid>
            {[
              { id: 'A', label: 'Nivel A', sub: 'Preferencial' },
              { id: 'B', label: 'Nivel B', sub: 'Intermedio' },
              { id: 'C', label: 'Nivel C', sub: 'Estándar' },
            ].map((t) => (
              <TierBtn
                key={t.id}
                type="button"
                $active={tierMode === t.id}
                onClick={() => {
                  setTierMode(t.id);
                  setIncludeCostInInternal(false);
                }}
              >
                {t.label}
                <small>{t.sub}</small>
              </TierBtn>
            ))}
          </TierGrid>

          <FullTierBtn
            type="button"
            $internal
            $active={isInternal}
            onClick={() => setTierMode('ABC')}
          >
            <FaLayerGroup /> Comparativo 3 Niveles (A, B y C) — Uso Interno
          </FullTierBtn>

          <PrivacyBanner $internal={isInternal}>
            {isInternal ? <FaExclamationTriangle size={15} /> : <FaShieldAlt size={15} />}
            <div>
              {isInternal ? (
                <>
                  <strong>Modo Uso Interno / Gerencia:</strong> incluye las 3 tarifas (A, B y C). No envíes este archivo a clientes finales.
                </>
              ) : (
                <>
                  <strong>Modo Cliente Seguro:</strong> exporta únicamente la <strong>Tarifa {tierMode}</strong>. Oculta siempre el costo y los otros niveles.
                </>
              )}
            </div>
          </PrivacyBanner>

          {isInternal && (
            <SwitchRow style={{ borderColor: '#fde68a', background: '#fffbeb', color: '#92400e' }}>
              <span>Incluir Precio de Costo (solo interno)</span>
              <input
                type="checkbox"
                checked={includeCostInInternal}
                onChange={(e) => setIncludeCostInInternal(e.target.checked)}
              />
            </SwitchRow>
          )}
        </ConfigSection>

        <ConfigSection>
          <SectionTitle>
            <FaSlidersH /> 2. Diseño, Columnas y Orden
          </SectionTitle>

          <FieldLabel>Diseño del PDF</FieldLabel>
          <LayoutToggleGrid>
            <TierBtn
              type="button"
              $active={pdfLayout === 'table'}
              onClick={() => setPdfLayout('table')}
            >
              <FaTable size={15} />
              Tabla Detallada
              <small>Compacta</small>
            </TierBtn>
            <TierBtn
              type="button"
              $active={pdfLayout === 'visual'}
              onClick={() => setPdfLayout('visual')}
            >
              <FaThLarge size={15} />
              Visual con Fotos
              <small>Tarjetas</small>
            </TierBtn>
          </LayoutToggleGrid>

          <FieldLabel>Columnas visibles</FieldLabel>
          <SwitchRow>
            <span>Mostrar Código</span>
            <input type="checkbox" checked={showCode} onChange={(e) => setShowCode(e.target.checked)} />
          </SwitchRow>
          <SwitchRow>
            <span>Mostrar Categoría</span>
            <input type="checkbox" checked={showCategory} onChange={(e) => setShowCategory(e.target.checked)} />
          </SwitchRow>
          <SwitchRow>
            <span>Mostrar Descripción completa</span>
            <input type="checkbox" checked={showDescription} onChange={(e) => setShowDescription(e.target.checked)} />
          </SwitchRow>
          <SwitchRow>
            <span>Mostrar Stock disponible</span>
            <input type="checkbox" checked={showStock} onChange={(e) => setShowStock(e.target.checked)} />
          </SwitchRow>
          <SwitchRow>
            <span>Mostrar Foto / Miniatura</span>
            <input
              type="checkbox"
              checked={showPhoto || pdfLayout === 'visual'}
              disabled={pdfLayout === 'visual'}
              onChange={(e) => setShowPhoto(e.target.checked)}
            />
          </SwitchRow>

          <div style={{ marginTop: 10 }}>
            <SwitchRow style={{ background: '#f5f3ff', borderColor: '#ddd6fe', color: '#5b21b6' }}>
              <span>Agrupar por Categoría</span>
              <input
                type="checkbox"
                checked={groupByCategory}
                onChange={(e) => setGroupByCategory(e.target.checked)}
              />
            </SwitchRow>
          </div>

          <FieldLabel style={{ marginTop: 8 }}>
            <FaSortAmountDown style={{ marginRight: 5 }} /> Ordenar productos
          </FieldLabel>
          <SelectInput value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="name_asc">Nombre (A – Z)</option>
            <option value="name_desc">Nombre (Z – A)</option>
            <option value="price_asc">Precio (Menor a Mayor)</option>
            <option value="price_desc">Precio (Mayor a Menor)</option>
            <option value="stock_desc">Mayor Stock Disponible</option>
          </SelectInput>
        </ConfigSection>

        <ConfigSection>
          <SectionTitle>
            <FaFilter /> 3. Alcance de Productos
          </SectionTitle>
          <SelectInput
            value={scope}
            onChange={(e) => {
              setScope(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Todos los activos ({activeProducts.length})</option>
            <option value="in_stock">Solo con stock disponible</option>
            <option value="category">Por categoría específica</option>
            <option value="manual">Selección manual ({manualIds.size} elegidos)</option>
          </SelectInput>

          {scope === 'category' && (
            <SelectInput
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Todas las categorías</option>
              {categories.map((c) => (
                <option key={c.id_categoria} value={c.id_categoria}>
                  {c.nombre}
                </option>
              ))}
            </SelectInput>
          )}

          {scope !== 'in_stock' && (
            <SwitchRow>
              <span>Excluir productos sin stock</span>
              <input
                type="checkbox"
                checked={onlyWithStock}
                onChange={(e) => {
                  setOnlyWithStock(e.target.checked);
                  setPage(1);
                }}
              />
            </SwitchRow>
          )}
        </ConfigSection>

        <ConfigSection>
          <SectionTitle>
            <FaPhoneAlt /> 4. Detalles Comerciales (Portada / Pie)
          </SectionTitle>

          <FieldLabel>Título del Catálogo</FieldLabel>
          <TextInput
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder={effectiveTitle}
          />

          <FieldLabel>Subtítulo / Vigencia</FieldLabel>
          <TextInput
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Ej: Precios válidos hasta el 31 de diciembre"
          />

          <FieldLabel>Teléfono / WhatsApp de Pedidos</FieldLabel>
          <TextInput
            value={orderPhone}
            onChange={(e) => setOrderPhone(e.target.value)}
            placeholder="Ej: 8888-8888"
          />

          <FieldLabel>Notas Comerciales</FieldLabel>
          <TextArea
            value={commercialNotes}
            onChange={(e) => setCommercialNotes(e.target.value)}
            placeholder="Ej: Compra mínima C$ 2,500 · Envíos a todo el país · Precios sujetos a cambio."
          />
        </ConfigSection>
      </Panel>

      {/* PANEL DERECHO: BARRA FIJA DE EXPORTACIÓN + VISTA PREVIA REAL */}
      <Panel>
        {/* BARRA SUPERIOR FIJA: Nunca tapada por ADA IA */}
        <StickyActionBar>
          <div>
            <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FaEye style={{ color: '#7c3aed' }} />
              Vista Previa en Vivo
              <span style={{ fontSize: '0.76rem', fontWeight: 700, padding: '2px 9px', borderRadius: 99, background: isInternal ? '#fef3c7' : '#f5f3ff', color: isInternal ? '#b45309' : '#6d28d9' }}>
                {exportProducts.length} productos · {isInternal ? 'Comparativo A/B/C' : `Tarifa ${tierMode}`}
              </span>
            </div>
            <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: 2 }}>
              Formato PDF: <strong>{pdfLayout === 'visual' ? 'Visual con Fotos' : 'Tabla Detallada'}</strong>
              {groupByCategory ? ' · Agrupado por Categoría' : ''}
            </div>
          </div>

          <ActionButtons>
            <ExportBtn
              type="button"
              disabled={exportingPdf || exportProducts.length === 0}
              onClick={handleExportPDF}
            >
              {exportingPdf ? <SpinIcon /> : <FaFilePdf />}
              {exportingPdf ? 'Generando PDF...' : 'Descargar PDF'}
            </ExportBtn>
            <ExportBtn
              type="button"
              $variant="excel"
              disabled={exportingExcel || exportProducts.length === 0}
              onClick={handleExportExcel}
            >
              {exportingExcel ? <SpinIcon /> : <FaFileExcel />}
              {exportingExcel ? 'Generando Excel...' : 'Descargar Excel'}
            </ExportBtn>
          </ActionButtons>
        </StickyActionBar>

        {/* Encabezado simulado del documento */}
        <PreviewHeaderBox>
          <div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>{effectiveTitle}</div>
            {subtitle && <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: 2 }}>{subtitle}</div>}
            {commercialNotes && (
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>{commercialNotes}</div>
            )}
          </div>
          <div style={{ textAlign: 'right', fontSize: '0.78rem', color: '#475569' }}>
            <div style={{ fontWeight: 700, color: '#0f172a' }}>{settings?.empresa_nombre || 'Multirepuestos RG'}</div>
            {orderPhone && <div>Pedidos / WhatsApp: {orderPhone}</div>}
          </div>
        </PreviewHeaderBox>

        {/* Buscador y selección manual */}
        <SearchRow>
          <SearchBox>
            <FaSearch size={13} />
            <input
              type="text"
              placeholder="Buscar producto en vista previa por nombre, código o categoría..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
            />
          </SearchBox>
          {scope === 'manual' && (
            <>
              <MiniBtn type="button" onClick={selectAllVisible}>
                <FaCheckSquare /> Marcar visibles ({candidateProducts.length})
              </MiniBtn>
              <MiniBtn type="button" onClick={clearManualSelection}>
                <FaRegSquare /> Limpiar ({manualIds.size})
              </MiniBtn>
            </>
          )}
        </SearchRow>

        {activeProducts.length === 0 ? (
          <EmptyBox>
            <FaBoxOpen size={36} style={{ opacity: 0.35, marginBottom: 8 }} />
            <div style={{ fontWeight: 700, color: '#334155' }}>No hay productos activos en el catálogo mayorista</div>
            <div style={{ fontSize: '0.84rem', marginTop: 4 }}>
              Ve a <strong>Catálogo y Tarifas (A/B/C)</strong>, define los 3 precios y activa los productos que quieras incluir.
            </div>
          </EmptyBox>
        ) : previewFlatList.length === 0 ? (
          <EmptyBox>
            <FaFilter size={28} style={{ opacity: 0.35, marginBottom: 8 }} />
            <div>No hay productos que coincidan con los filtros actuales.</div>
          </EmptyBox>
        ) : pdfLayout === 'visual' ? (
          /* VISTA PREVIA VISUAL CON FOTOS */
          <div>
            {paginatedGroups.map((group) => (
              <div key={group.category || 'all'} style={{ marginBottom: 16 }}>
                {group.category && (
                  <div style={{
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#334155',
                    background: '#f1f5f9',
                    padding: '6px 10px',
                    borderRadius: 8,
                    marginBottom: 10
                  }}>
                    {group.category} ({group.items.length})
                  </div>
                )}
                <VisualGrid>
                  {group.items.map((p) => {
                    const checked = manualIds.has(p.id_producto);
                    return (
                      <VisualCard
                        key={p.id_producto}
                        $selected={scope === 'manual' && checked}
                        onClick={scope === 'manual' ? () => toggleManualId(p.id_producto) : undefined}
                        style={{ cursor: scope === 'manual' ? 'pointer' : 'default' }}
                      >
                        <ThumbBox>
                          <img
                            src={`${API_URL}/products/${p.id_producto}/image`}
                            alt={p.nombre}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                          <FaImage size={20} style={{ position: 'absolute', pointerEvents: 'none', opacity: 0.25 }} />
                        </ThumbBox>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {[showCode && (p.codigo || 'S/C'), showCategory && (p.categoria_nombre || 'General')].filter(Boolean).join(' · ')}
                            </div>
                            {scope === 'manual' && (
                              <span style={{ color: checked ? '#7c3aed' : '#cbd5e1' }}>
                                {checked ? <FaCheckSquare size={15} /> : <FaRegSquare size={15} />}
                              </span>
                            )}
                          </div>
                          <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0f172a', marginTop: 2, lineHeight: 1.25 }}>
                            {p.nombre}
                          </div>
                          {showDescription && p.descripcion && (
                            <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: 2 }}>
                              {String(p.descripcion).slice(0, 75)}
                            </div>
                          )}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                            {isInternal ? (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.74rem' }}>
                                <MoneyCell $color="#6d28d9">A: {fmtC(p.precio_mayorista_a)}</MoneyCell>
                                <MoneyCell $color="#0369a1">B: {fmtC(p.precio_mayorista_b)}</MoneyCell>
                                <MoneyCell $color="#15803d">C: {fmtC(p.precio_mayorista_c)}</MoneyCell>
                                {includeCostInInternal && (
                                  <MoneyCell $color="#64748b">Costo: {fmtC(p.costo)}</MoneyCell>
                                )}
                              </div>
                            ) : (
                              <MoneyCell style={{ fontSize: '0.94rem' }}>{fmtC(getTierPrice(p, tierMode))}</MoneyCell>
                            )}
                            {showStock && (
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: Number(p.existencia || 0) > 0 ? '#15803d' : '#dc2626' }}>
                                Stock: {Number(p.existencia || 0)}
                              </span>
                            )}
                          </div>
                        </div>
                      </VisualCard>
                    );
                  })}
                </VisualGrid>
              </div>
            ))}
          </div>
        ) : (
          /* VISTA PREVIA TABLA DETALLADA */
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  {scope === 'manual' && <th style={{ width: 34 }} />}
                  {showPhoto && <th style={{ width: 48 }}>Foto</th>}
                  {showCode && <th>Código</th>}
                  <th>Producto</th>
                  {showCategory && <th>Categoría</th>}
                  {showStock && <th style={{ textAlign: 'center' }}>Stock</th>}
                  {isInternal && includeCostInInternal && <th style={{ textAlign: 'right' }}>Costo</th>}
                  {isInternal ? (
                    <>
                      <th style={{ textAlign: 'right' }}>Tarifa A</th>
                      <th style={{ textAlign: 'right' }}>Tarifa B</th>
                      <th style={{ textAlign: 'right' }}>Tarifa C</th>
                    </>
                  ) : (
                    <th style={{ textAlign: 'right' }}>Precio ({tierMode})</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {paginatedGroups.map((group) => (
                  <React.Fragment key={group.category || 'all'}>
                    {group.category && (
                      <CategoryDividerRow>
                        <td colSpan={12}>
                          {group.category} ({group.items.length})
                        </td>
                      </CategoryDividerRow>
                    )}
                    {group.items.map((p) => {
                      const checked = manualIds.has(p.id_producto);
                      return (
                        <tr
                          key={p.id_producto}
                          onClick={scope === 'manual' ? () => toggleManualId(p.id_producto) : undefined}
                          style={{ cursor: scope === 'manual' ? 'pointer' : 'default' }}
                        >
                          {scope === 'manual' && (
                            <td style={{ textAlign: 'center', color: checked ? '#7c3aed' : '#94a3b8' }}>
                              {checked ? <FaCheckSquare size={15} /> : <FaRegSquare size={15} />}
                            </td>
                          )}
                          {showPhoto && (
                            <td>
                              <div style={{ width: 34, height: 34, borderRadius: 6, overflow: 'hidden', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                                <img
                                  src={`${API_URL}/products/${p.id_producto}/image`}
                                  alt=""
                                  loading="lazy"
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                              </div>
                            </td>
                          )}
                          {showCode && (
                            <td style={{ fontWeight: 700, color: '#475569', whiteSpace: 'nowrap' }}>
                              {p.codigo || 'S/C'}
                            </td>
                          )}
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{p.nombre}</div>
                            {showDescription && p.descripcion && (
                              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 2 }}>
                                {String(p.descripcion).slice(0, 120)}
                              </div>
                            )}
                          </td>
                          {showCategory && (
                            <td style={{ color: '#64748b' }}>{p.categoria_nombre || 'General'}</td>
                          )}
                          {showStock && (
                            <td style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: Number(p.existencia || 0) > 0 ? '#15803d' : '#dc2626' }}>
                              {Number(p.existencia || 0)}
                            </td>
                          )}
                          {isInternal && includeCostInInternal && (
                            <td style={{ textAlign: 'right' }}>
                              <MoneyCell $color="#64748b">{fmtC(p.costo)}</MoneyCell>
                            </td>
                          )}
                          {isInternal ? (
                            <>
                              <td style={{ textAlign: 'right' }}>
                                <MoneyCell $color="#6d28d9">{fmtC(p.precio_mayorista_a)}</MoneyCell>
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <MoneyCell $color="#0369a1">{fmtC(p.precio_mayorista_b)}</MoneyCell>
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <MoneyCell $color="#15803d">{fmtC(p.precio_mayorista_c)}</MoneyCell>
                              </td>
                            </>
                          ) : (
                            <td style={{ textAlign: 'right' }}>
                              <MoneyCell>{fmtC(getTierPrice(p, tierMode))}</MoneyCell>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}

        {/* Paginación clara */}
        {previewFlatList.length > 0 && (
          <PaginationBar>
            <div>
              Mostrando{' '}
              <strong>
                {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, previewFlatList.length)}
              </strong>{' '}
              de <strong>{previewFlatList.length}</strong> productos en vista previa
              {scope === 'manual' && (
                <> · <strong>{manualIds.size}</strong> seleccionados para exportar</>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <MiniBtn type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                <FaChevronLeft /> Anterior
              </MiniBtn>
              <span style={{ fontWeight: 700, padding: '0 6px' }}>
                Página {safePage} / {totalPages}
              </span>
              <MiniBtn type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                Siguiente <FaChevronRight />
              </MiniBtn>
            </div>
          </PaginationBar>
        )}
      </Panel>
    </LayoutGrid>
  );
}
