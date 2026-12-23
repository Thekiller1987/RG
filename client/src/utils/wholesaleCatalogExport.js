import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { API_URL } from '../service/api';

const fmtNum = (n) =>
  new Intl.NumberFormat('es-NI', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(n || 0));

const fmtC = (n) => `C$ ${fmtNum(n)}`;

const safeFileName = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 52) || 'Catalogo_Mayorista';

export const getTierPrice = (product, tier) => {
  if (tier === 'A') return Number(product.precio_mayorista_a || 0);
  if (tier === 'B') return Number(product.precio_mayorista_b || 0);
  return Number(product.precio_mayorista_c || 0);
};

export const sortAndGroupCatalogProducts = (products = [], { sortBy = 'name_asc', tierMode = 'A', groupByCategory = false } = {}) => {
  const refTier = tierMode === 'ABC' ? 'A' : tierMode;
  const list = [...products];

  list.sort((a, b) => {
    if (sortBy === 'name_desc') return String(b.nombre || '').localeCompare(String(a.nombre || ''), 'es');
    if (sortBy === 'price_asc') return getTierPrice(a, refTier) - getTierPrice(b, refTier);
    if (sortBy === 'price_desc') return getTierPrice(b, refTier) - getTierPrice(a, refTier);
    if (sortBy === 'stock_desc') return Number(b.existencia || 0) - Number(a.existencia || 0);
    return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es');
  });

  if (!groupByCategory) {
    return [{ category: null, items: list }];
  }

  const map = new Map();
  list.forEach((p) => {
    const cat = String(p.categoria_nombre || 'Sin Categoría').trim() || 'Sin Categoría';
    if (!map.has(cat)) map.set(cat, []);
    map.get(cat).push(p);
  });

  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0], 'es'))
    .map(([category, items]) => ({ category, items }));
};

const loadImageAsDataUrl = (url, maxSide = 220) =>
  new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 4500);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        canvas.width = Math.max(1, Math.round((img.width || 100) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 100) * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.82),
          ratio: canvas.width / canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });

const resolveProductImageUrl = (product) => {
  if (product?.imagen && typeof product.imagen === 'string' && product.imagen.startsWith('data:')) {
    return product.imagen;
  }
  if (product?.imagen_url && typeof product.imagen_url === 'string') {
    return product.imagen_url;
  }
  if (product?.id_producto) {
    return `${API_URL}/products/${product.id_producto}/image`;
  }
  return null;
};

/**
 * Carga miniaturas de productos en lotes controlados (para formato Visual o tabla con foto).
 */
async function preloadProductThumbnails(products = [], limit = 160) {
  const map = new Map();
  const subset = products.slice(0, limit);
  const batchSize = 8;

  for (let i = 0; i < subset.length; i += batchSize) {
    const batch = subset.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (p) => {
        const url = resolveProductImageUrl(p);
        const img = await loadImageAsDataUrl(url, 140);
        return [p.id_producto, img];
      })
    );
    results.forEach(([id, img]) => {
      if (img?.dataUrl) map.set(id, img);
    });
  }
  return map;
}

/**
 * Genera PDF profesional de Catálogo Mayorista.
 * - Modo cliente ('A' | 'B' | 'C'): muestra ÚNICAMENTE el nivel elegido y JAMÁS el costo ni los demás niveles.
 * - Modo interno ('ABC'): muestra Comparativo A, B y C y opcionalmente el Costo solo si includeCostInInternal === true.
 * - Soporta 2 diseños: 'table' (Tabla Detallada) y 'visual' (Catálogo Visual con Fotos).
 */
export async function exportWholesaleCatalogPDF({
  products = [],
  tierMode = 'A',
  tier, // compatibilidad con firma anterior
  includeCostInInternal = false,
  pdfLayout = 'table',
  columns = {},
  groupByCategory = false,
  sortBy = 'name_asc',
  title = '',
  subtitle = '',
  orderPhone = '',
  commercialNotes = '',
  settings = {},
}) {
  const activeMode = tierMode || tier || 'A';
  const isInternal = activeMode === 'ABC';
  const showCost = isInternal && Boolean(includeCostInInternal);

  const cols = {
    showCode: columns.showCode !== false,
    showCategory: columns.showCategory !== false,
    showDescription: Boolean(columns.showDescription),
    showStock: columns.showStock !== false,
    showPhoto: Boolean(columns.showPhoto) || pdfLayout === 'visual',
  };

  const doc = new jsPDF({
    orientation: isInternal && showCost ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'letter',
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 13;

  const companyName = settings?.empresa_nombre || 'Multirepuestos RG';
  const companyRuc = settings?.empresa_ruc || '';
  const companyPhone = String(orderPhone || '').trim() || settings?.empresa_telefono || '';
  const companyAddress = settings?.empresa_direccion || '';
  const companyLogo = settings?.empresa_logo_url || '';

  const dateLabel = new Date().toLocaleDateString('es-NI', {
    timeZone: 'America/Managua',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const defaultTitle = isInternal
    ? 'Comparativo Interno de Tarifas Mayoristas (A / B / C)'
    : `Catálogo Mayorista — Tarifa ${activeMode}`;
  const catalogTitle = String(title || '').trim() || defaultTitle;
  const catalogSubtitle = String(subtitle || '').trim();
  const notesText = String(commercialNotes || '').trim();

  // Precargar logo y miniaturas si aplica
  const [logoObj, thumbMap] = await Promise.all([
    loadImageAsDataUrl(companyLogo, 220),
    cols.showPhoto ? preloadProductThumbnails(products, pdfLayout === 'visual' ? 140 : 100) : Promise.resolve(new Map()),
  ]);

  // --- ENCABEZADO PORTADA / PRIMERA PÁGINA ---
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 4.5, 'F');
  doc.setFillColor(isInternal ? 217 : 124, isInternal ? 119 : 58, isInternal ? 6 : 237);
  doc.rect(0, 4.5, pageWidth, 1.8, 'F');

  let textStartX = margin;
  if (logoObj?.dataUrl) {
    const logoH = 16;
    const logoW = Math.min(26, logoH * (logoObj.ratio || 1));
    doc.addImage(logoObj.dataUrl, 'JPEG', margin, 10, logoW, logoH);
    textStartX = margin + logoW + 4;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(String(companyName), textStartX, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  let infoY = 19.3;
  if (companyRuc) {
    doc.text(`RUC: ${companyRuc}`, textStartX, infoY);
    infoY += 3.6;
  }
  if (companyPhone) {
    doc.text(`Pedidos / WhatsApp: ${companyPhone}`, textStartX, infoY);
    infoY += 3.6;
  }
  if (companyAddress) {
    const addrLines = doc.splitTextToSize(String(companyAddress), 95);
    doc.text(addrLines.slice(0, 2), textStartX, infoY);
  }

  // Bloque derecho: título + badge de tarifa + fecha
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(isInternal ? 180 : 109, isInternal ? 83 : 40, isInternal ? 9 : 217);
  const titleLines = doc.splitTextToSize(catalogTitle, 95);
  doc.text(titleLines.slice(0, 2), pageWidth - margin, 14.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  const metaY = titleLines.length > 1 ? 23.5 : 20;
  doc.text(`Fecha: ${dateLabel}  ·  ${products.length} productos`, pageWidth - margin, metaY, { align: 'right' });

  const badgeText = isInternal
    ? showCost
      ? 'USO INTERNO · TARIFAS A/B/C + COSTO'
      : 'USO INTERNO · COMPARATIVO A / B / C'
    : `LISTA DE PRECIOS · NIVEL ${activeMode}`;

  doc.setFillColor(isInternal ? 254 : 245, isInternal ? 243 : 243, isInternal ? 199 : 255);
  doc.setDrawColor(isInternal ? 252 : 221, isInternal ? 211 : 214, isInternal ? 77 : 254);
  doc.roundedRect(pageWidth - margin - 66, metaY + 2.2, 66, 6.2, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(isInternal ? 146 : 109, isInternal ? 64 : 40, isInternal ? 14 : 217);
  doc.text(badgeText, pageWidth - margin - 33, metaY + 6.4, { align: 'center' });

  let cursorY = 33.5;

  // Subtítulo / vigencia y notas comerciales
  if (catalogSubtitle || notesText) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    const boxLines = [];
    if (catalogSubtitle) boxLines.push(`Vigencia / Referencia: ${catalogSubtitle}`);
    if (notesText) boxLines.push(`Condiciones Comerciales: ${notesText}`);
    const wrapped = boxLines.flatMap((line) => doc.splitTextToSize(line, pageWidth - margin * 2 - 8));
    const boxH = Math.max(9, wrapped.length * 4 + 4.5);
    doc.roundedRect(margin, cursorY, pageWidth - margin * 2, boxH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(wrapped, margin + 4, cursorY + 5);
    cursorY += boxH + 4;
  } else {
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, cursorY - 1, pageWidth - margin, cursorY - 1);
    cursorY += 2.5;
  }

  const groups = sortAndGroupCatalogProducts(products, { sortBy, tierMode: activeMode, groupByCategory });

  if (pdfLayout === 'visual') {
    // =========================================================================
    // DISEÑO 2: CATÁLOGO VISUAL CON FOTOS (Grid 2 columnas de tarjetas)
    // =========================================================================
    const gap = 5;
    const colsPerRow = isInternal ? 2 : 2;
    const cardW = (pageWidth - margin * 2 - gap * (colsPerRow - 1)) / colsPerRow;
    const cardH = cols.showDescription ? 36 : 29;

    const ensureSpace = (neededH) => {
      if (cursorY + neededH > pageHeight - 15) {
        doc.addPage();
        cursorY = 14;
      }
    };

    groups.forEach((group) => {
      if (group.category) {
        ensureSpace(12);
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(margin, cursorY, pageWidth - margin * 2, 7.5, 1.5, 1.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(30, 41, 59);
        doc.text(`${group.category.toUpperCase()}  (${group.items.length})`, margin + 3.5, cursorY + 5.1);
        cursorY += 10;
      }

      for (let i = 0; i < group.items.length; i += colsPerRow) {
        ensureSpace(cardH + 3);
        const rowItems = group.items.slice(i, i + colsPerRow);

        rowItems.forEach((p, idx) => {
          const x = margin + idx * (cardW + gap);
          const y = cursorY;

          // Contenedor de tarjeta
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(226, 232, 240);
          doc.roundedRect(x, y, cardW, cardH, 2.2, 2.2, 'FD');

          // Foto / miniatura
          const imgSize = cardH - 6;
          const imgX = x + 3;
          const imgY = y + 3;
          const thumb = thumbMap.get(p.id_producto);
          if (thumb?.dataUrl) {
            doc.addImage(thumb.dataUrl, 'JPEG', imgX, imgY, imgSize, imgSize);
          } else {
            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(imgX, imgY, imgSize, imgSize, 1.5, 1.5, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(6.5);
            doc.setTextColor(148, 163, 184);
            doc.text('SIN FOTO', imgX + imgSize / 2, imgY + imgSize / 2 + 1, { align: 'center' });
          }

          // Textos a la derecha de la foto
          const tx = imgX + imgSize + 3.5;
          const tw = cardW - imgSize - 9;
          let ty = y + 6.2;

          // Línea superior: Código y Categoría
          const metaParts = [];
          if (cols.showCode) metaParts.push(String(p.codigo || 'S/C'));
          if (cols.showCategory && p.categoria_nombre) metaParts.push(String(p.categoria_nombre));
          if (cols.showStock) metaParts.push(`Stock: ${Number(p.existencia || 0)}`);
          if (metaParts.length > 0) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(6.7);
            doc.setTextColor(100, 116, 139);
            doc.text(doc.splitTextToSize(metaParts.join(' · '), tw)[0] || '', tx, ty);
            ty += 3.8;
          }

          // Nombre
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.4);
          doc.setTextColor(15, 23, 42);
          const nameLines = doc.splitTextToSize(String(p.nombre || ''), tw).slice(0, 2);
          doc.text(nameLines, tx, ty);
          ty += nameLines.length * 3.5 + 1;

          // Descripción opcional
          if (cols.showDescription && p.descripcion) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6.8);
            doc.setTextColor(100, 116, 139);
            const descLines = doc.splitTextToSize(String(p.descripcion), tw).slice(0, 2);
            doc.text(descLines, tx, ty);
          }

          // Zona de precio en la base de la tarjeta
          const priceY = y + cardH - 3.6;
          if (isInternal) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.2);
            doc.setTextColor(109, 40, 217);
            const line = `A: ${fmtC(p.precio_mayorista_a)}  ·  B: ${fmtC(p.precio_mayorista_b)}  ·  C: ${fmtC(p.precio_mayorista_c)}`;
            doc.text(line, tx, priceY);
            if (showCost) {
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(6.5);
              doc.setTextColor(100, 116, 139);
              doc.text(`Costo: ${fmtC(p.costo)}`, tx, priceY - 3.6);
            }
          } else {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10);
            doc.setTextColor(109, 40, 217);
            doc.text(fmtC(getTierPrice(p, activeMode)), tx, priceY);
          }
        });

        cursorY += cardH + 3.5;
      }
    });
  } else {
    // =========================================================================
    // DISEÑO 1: TABLA DETALLADA COMPACTA
    // =========================================================================
    const headers = [];
    const columnStyles = {};
    let colIdx = 0;

    if (cols.showPhoto) {
      headers.push('Foto');
      columnStyles[colIdx++] = { cellWidth: 13, halign: 'center', valign: 'middle' };
    }
    if (cols.showCode) {
      headers.push('Código');
      columnStyles[colIdx++] = { cellWidth: 22, fontStyle: 'bold', textColor: [71, 85, 105] };
    }
    headers.push('Producto');
    columnStyles[colIdx++] = { cellWidth: 'auto', fontStyle: 'bold' };

    if (cols.showCategory) {
      headers.push('Categoría');
      columnStyles[colIdx++] = { cellWidth: 28, textColor: [100, 116, 139] };
    }
    if (cols.showStock) {
      headers.push('Stock');
      columnStyles[colIdx++] = { cellWidth: 15, halign: 'center' };
    }
    if (showCost) {
      headers.push('Costo');
      columnStyles[colIdx++] = { cellWidth: 24, halign: 'right', textColor: [100, 116, 139] };
    }
    if (isInternal) {
      headers.push('Tarifa A');
      columnStyles[colIdx++] = { cellWidth: 25, halign: 'right', fontStyle: 'bold', textColor: [109, 40, 217] };
      headers.push('Tarifa B');
      columnStyles[colIdx++] = { cellWidth: 25, halign: 'right', fontStyle: 'bold', textColor: [3, 105, 161] };
      headers.push('Tarifa C');
      columnStyles[colIdx++] = { cellWidth: 25, halign: 'right', fontStyle: 'bold', textColor: [21, 128, 61] };
    } else {
      headers.push(`Precio (${activeMode})`);
      columnStyles[colIdx++] = { cellWidth: 30, halign: 'right', fontStyle: 'bold', textColor: [109, 40, 217] };
    }

    const bodyRows = [];
    const rowProductIds = [];

    groups.forEach((group) => {
      if (group.category) {
        bodyRows.push([
          {
            content: `${group.category.toUpperCase()} (${group.items.length} productos)`,
            colSpan: headers.length,
            styles: {
              fillColor: [241, 245, 249],
              textColor: [30, 41, 59],
              fontStyle: 'bold',
              fontSize: 8.5,
              halign: 'left',
              cellPadding: { top: 2.8, bottom: 2.8, left: 3, right: 3 },
            },
          },
        ]);
        rowProductIds.push(null);
      }

      group.items.forEach((p) => {
        const row = [];
        if (cols.showPhoto) row.push('');
        if (cols.showCode) row.push(String(p.codigo || 'S/C'));
        const prodLabel = cols.showDescription && p.descripcion
          ? `${p.nombre || ''}\n${String(p.descripcion).slice(0, 110)}`
          : String(p.nombre || '');
        row.push(prodLabel);
        if (cols.showCategory) row.push(String(p.categoria_nombre || 'General'));
        if (cols.showStock) row.push(String(Number(p.existencia || 0)));
        if (showCost) row.push(fmtC(p.costo));
        if (isInternal) {
          row.push(fmtC(p.precio_mayorista_a));
          row.push(fmtC(p.precio_mayorista_b));
          row.push(fmtC(p.precio_mayorista_c));
        } else {
          row.push(fmtC(getTierPrice(p, activeMode)));
        }
        bodyRows.push(row);
        rowProductIds.push(p.id_producto);
      });
    });

    autoTable(doc, {
      startY: cursorY,
      head: [headers],
      body: bodyRows,
      theme: 'grid',
      margin: { left: margin, right: margin, bottom: 16 },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 8.2,
        fontStyle: 'bold',
        halign: 'left',
      },
      styles: {
        fontSize: 7.8,
        cellPadding: cols.showPhoto ? 2.8 : 2.3,
        minCellHeight: cols.showPhoto ? 12 : undefined,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
        valign: 'middle',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles,
      didDrawCell: (data) => {
        if (cols.showPhoto && data.section === 'body' && data.column.index === 0) {
          const pid = rowProductIds[data.row.index];
          const thumb = pid ? thumbMap.get(pid) : null;
          if (thumb?.dataUrl) {
            const size = Math.min(data.cell.height - 2, 9.5);
            const cx = data.cell.x + (data.cell.width - size) / 2;
            const cy = data.cell.y + (data.cell.height - size) / 2;
            doc.addImage(thumb.dataUrl, 'JPEG', cx, cy, size, size);
          }
        }
      },
    });
  }

  // Pie de página en todas las hojas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 11.5, pageWidth - margin, pageHeight - 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(100, 116, 139);
    const leftFooter = isInternal
      ? `${companyName} · Documento Interno Confidencial (A/B/C)`
      : `${companyName} · Catálogo Mayorista Tarifa ${activeMode}${companyPhone ? ` · Pedidos: ${companyPhone}` : ''}`;
    doc.text(leftFooter, margin, pageHeight - 7);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
  }

  const suffix = isInternal ? 'Comparativo_ABC' : `Tarifa_${activeMode}`;
  const fileName = `${safeFileName(catalogTitle)}_${suffix}_${dateLabel.replace(/\//g, '-')}.pdf`;
  doc.save(fileName);
  return fileName;
}

/**
 * Genera Excel (.xlsx) profesional con los campos seleccionados.
 * - Modo cliente ('A' | 'B' | 'C'): incluye ÚNICAMENTE el nivel seleccionado (nunca costo ni otros niveles).
 * - Modo interno ('ABC'): incluye columnas Tarifa A, Tarifa B y Tarifa C (y Costo solo si includeCostInInternal === true).
 */
export function exportWholesaleCatalogExcel({
  products = [],
  tierMode = 'A',
  tier,
  includeCostInInternal = false,
  columns = {},
  groupByCategory = false,
  sortBy = 'name_asc',
  title = '',
  subtitle = '',
  orderPhone = '',
  commercialNotes = '',
  settings = {},
}) {
  const activeMode = tierMode || tier || 'A';
  const isInternal = activeMode === 'ABC';
  const showCost = isInternal && Boolean(includeCostInInternal);

  const cols = {
    showCode: columns.showCode !== false,
    showCategory: columns.showCategory !== false,
    showDescription: Boolean(columns.showDescription),
    showStock: columns.showStock !== false,
  };

  const companyName = settings?.empresa_nombre || 'Multirepuestos RG';
  const companyPhone = String(orderPhone || '').trim() || settings?.empresa_telefono || '';
  const dateLabel = new Date().toLocaleDateString('es-NI', {
    timeZone: 'America/Managua',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const defaultTitle = isInternal
    ? 'Comparativo Interno Tarifas A-B-C'
    : `Catálogo Mayorista — Tarifa ${activeMode}`;
  const catalogTitle = String(title || '').trim() || defaultTitle;

  const groups = sortAndGroupCatalogProducts(products, { sortBy, tierMode: activeMode, groupByCategory });

  const headerRow = [];
  const colWidths = [];
  if (cols.showCode) {
    headerRow.push('Código');
    colWidths.push({ wch: 15 });
  }
  headerRow.push('Producto');
  colWidths.push({ wch: 42 });
  if (cols.showDescription) {
    headerRow.push('Descripción');
    colWidths.push({ wch: 40 });
  }
  if (cols.showCategory) {
    headerRow.push('Categoría');
    colWidths.push({ wch: 22 });
  }
  if (cols.showStock) {
    headerRow.push('Stock Disponible');
    colWidths.push({ wch: 16 });
  }
  if (showCost) {
    headerRow.push('Costo (C$)');
    colWidths.push({ wch: 15 });
  }
  if (isInternal) {
    headerRow.push('Tarifa A (C$)', 'Tarifa B (C$)', 'Tarifa C (C$)');
    colWidths.push({ wch: 15 }, { wch: 15 }, { wch: 15 });
  } else {
    headerRow.push(`Precio Mayorista ${activeMode} (C$)`);
    colWidths.push({ wch: 22 });
  }

  const aoa = [
    [companyName],
    [catalogTitle],
    [`Fecha: ${dateLabel} | Productos: ${products.length}${companyPhone ? ` | Pedidos: ${companyPhone}` : ''}`],
  ];
  if (subtitle) aoa.push([`Vigencia: ${subtitle}`]);
  if (commercialNotes) aoa.push([`Notas: ${commercialNotes}`]);
  aoa.push([]);
  aoa.push(headerRow);

  groups.forEach((group) => {
    if (group.category) {
      aoa.push([`▸ ${group.category.toUpperCase()} (${group.items.length})`]);
    }
    group.items.forEach((p) => {
      const row = [];
      if (cols.showCode) row.push(String(p.codigo || 'S/C'));
      row.push(String(p.nombre || ''));
      if (cols.showDescription) row.push(String(p.descripcion || ''));
      if (cols.showCategory) row.push(String(p.categoria_nombre || 'General'));
      if (cols.showStock) row.push(Number(p.existencia || 0));
      if (showCost) row.push(Number(Number(p.costo || 0).toFixed(2)));
      if (isInternal) {
        row.push(
          Number(Number(p.precio_mayorista_a || 0).toFixed(2)),
          Number(Number(p.precio_mayorista_b || 0).toFixed(2)),
          Number(Number(p.precio_mayorista_c || 0).toFixed(2))
        );
      } else {
        row.push(Number(getTierPrice(p, activeMode).toFixed(2)));
      }
      aoa.push(row);
    });
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = colWidths;

  const wb = XLSX.utils.book_new();
  const sheetName = isInternal ? 'Comparativo_ABC' : `Tarifa_${activeMode}`;
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const suffix = isInternal ? 'Comparativo_ABC' : `Tarifa_${activeMode}`;
  const fileName = `${safeFileName(catalogTitle)}_${suffix}_${dateLabel.replace(/\//g, '-')}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}
