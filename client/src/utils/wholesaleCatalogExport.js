import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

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
    .slice(0, 48) || 'Catalogo_Mayorista';

const getTierPrice = (product, tier) => {
  if (tier === 'A') return Number(product.precio_mayorista_a || 0);
  if (tier === 'B') return Number(product.precio_mayorista_b || 0);
  return Number(product.precio_mayorista_c || 0);
};

const loadImageAsDataUrl = (url) =>
  new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxSide = 220;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        canvas.width = Math.max(1, Math.round((img.width || 100) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 100) * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          ratio: canvas.width / canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

/**
 * Genera PDF vectorial listo para enviar por WhatsApp.
 * REGLA ESTRICTA: Muestra ÚNICAMENTE el nivel seleccionado (A, B o C).
 * Oculta siempre `costo` y los demás niveles de precio.
 */
export async function exportWholesaleCatalogPDF({
  products = [],
  tier = 'A',
  title = '',
  includeStock = true,
  settings = {}
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const companyName = settings?.empresa_nombre || 'Multirepuestos RG';
  const companyRuc = settings?.empresa_ruc || '';
  const companyPhone = settings?.empresa_telefono || '';
  const companyAddress = settings?.empresa_direccion || '';
  const companyLogo = settings?.empresa_logo_url || '';

  const dateLabel = new Date().toLocaleDateString('es-NI', {
    timeZone: 'America/Managua',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const catalogTitle = String(title || '').trim() || `Catálogo Mayorista — Tarifa ${tier}`;

  // Franja superior elegante
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 4.5, 'F');
  doc.setFillColor(124, 58, 237);
  doc.rect(0, 4.5, pageWidth, 1.5, 'F');

  // Logo + datos de empresa (Izquierda)
  let textStartX = margin;
  const logoObj = await loadImageAsDataUrl(companyLogo);
  if (logoObj?.dataUrl) {
    const logoH = 16;
    const logoW = Math.min(26, logoH * (logoObj.ratio || 1));
    doc.addImage(logoObj.dataUrl, 'PNG', margin, 10, logoW, logoH);
    textStartX = margin + logoW + 4;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(String(companyName), textStartX, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  let infoY = 19.5;
  if (companyRuc) {
    doc.text(`RUC: ${companyRuc}`, textStartX, infoY);
    infoY += 3.8;
  }
  if (companyPhone) {
    doc.text(`Tel: ${companyPhone}`, textStartX, infoY);
    infoY += 3.8;
  }
  if (companyAddress) {
    const addrLines = doc.splitTextToSize(String(companyAddress), 95);
    doc.text(addrLines.slice(0, 2), textStartX, infoY);
  }

  // Badge derecho con título y tarifa
  const badgeW = 66;
  const badgeX = pageWidth - margin - badgeW;
  doc.setFillColor(245, 243, 255);
  doc.setDrawColor(196, 181, 253);
  doc.roundedRect(badgeX, 10, badgeW, 18, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(109, 40, 217);
  doc.text(`LISTA MAYORISTA — NIVEL ${tier}`, badgeX + badgeW / 2, 16, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Fecha: ${dateLabel}  |  ${products.length} productos`, badgeX + badgeW / 2, 21.5, { align: 'center' });
  doc.text('Precios expresados en Córdobas (C$)', badgeX + badgeW / 2, 25.5, { align: 'center' });

  // Subtítulo del catálogo
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(catalogTitle, margin, 35);

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, 37.5, pageWidth - margin, 37.5);

  // Tabla: SOLO el precio del nivel seleccionado
  const head = includeStock
    ? [['#', 'Código', 'Descripción del Producto', 'Categoría', 'Disp.', `Precio ${tier} (C$)`]]
    : [['#', 'Código', 'Descripción del Producto', 'Categoría', `Precio ${tier} (C$)`]];

  const body = products.map((p, idx) => {
    const price = getTierPrice(p, tier);
    const row = [
      String(idx + 1),
      String(p.codigo || 'S/C'),
      String(p.nombre || ''),
      String(p.nombre_categoria || 'General'),
    ];
    if (includeStock) {
      row.push(p.existencia > 0 ? String(p.existencia) : 'Agotado');
    }
    row.push(fmtC(price));
    return row;
  });

  const columnStyles = includeStock
    ? {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 26, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 28 },
      4: { halign: 'center', cellWidth: 16 },
      5: { halign: 'right', cellWidth: 28, fontStyle: 'bold', textColor: [109, 40, 217] },
    }
    : {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 28, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 32 },
      4: { halign: 'right', cellWidth: 30, fontStyle: 'bold', textColor: [109, 40, 217] },
    };

  autoTable(doc, {
    startY: 40,
    head,
    body,
    margin: { left: margin, right: margin, bottom: 16 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.6,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
    didDrawPage: (data) => {
      const pageCount = doc.internal.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${companyName} — Catálogo Mayorista Nivel ${tier}  |  Precios sujetos a cambio sin previo aviso`,
        margin,
        pageHeight - 8
      );
      doc.text(
        `Página ${data.pageNumber} de ${pageCount}`,
        pageWidth - margin,
        pageHeight - 8,
        { align: 'right' }
      );
    },
  });

  const fileName = `${safeFileName(catalogTitle)}_Nivel_${tier}.pdf`;
  doc.save(fileName);
  return fileName;
}

/**
 * Genera archivo Excel (.xlsx) real con formato limpio.
 * REGLA ESTRICTA: Muestra ÚNICAMENTE el nivel seleccionado (A, B o C).
 * Oculta siempre `costo` y los demás niveles.
 */
export function exportWholesaleCatalogExcel({
  products = [],
  tier = 'A',
  title = '',
  includeStock = true,
  settings = {}
}) {
  const companyName = settings?.empresa_nombre || 'Multirepuestos RG';
  const companyPhone = settings?.empresa_telefono || '';
  const catalogTitle = String(title || '').trim() || `Catálogo Mayorista — Tarifa ${tier}`;
  const dateLabel = new Date().toLocaleDateString('es-NI', {
    timeZone: 'America/Managua',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const headers = includeStock
    ? ['#', 'Código', 'Descripción del Producto', 'Categoría', 'Disponible', `Precio ${tier} (C$)`]
    : ['#', 'Código', 'Descripción del Producto', 'Categoría', `Precio ${tier} (C$)`];

  const aoa = [
    [companyName.toUpperCase()],
    [catalogTitle],
    [`Fecha: ${dateLabel}   |   Tarifa: Nivel ${tier}   |   Tel: ${companyPhone}   |   Moneda: Córdobas (C$)`],
    [],
    headers,
    ...products.map((p, idx) => {
      const price = Number(getTierPrice(p, tier).toFixed(2));
      const row = [
        idx + 1,
        String(p.codigo || 'S/C'),
        String(p.nombre || ''),
        String(p.nombre_categoria || 'General'),
      ];
      if (includeStock) row.push(Number(p.existencia || 0));
      row.push(price);
      return row;
    }),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = includeStock
    ? [{ wch: 6 }, { wch: 18 }, { wch: 48 }, { wch: 20 }, { wch: 12 }, { wch: 16 }]
    : [{ wch: 6 }, { wch: 18 }, { wch: 52 }, { wch: 22 }, { wch: 16 }];

  const lastCol = includeStock ? 5 : 4;
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: lastCol } },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Catalogo_Nivel_${tier}`);

  const fileName = `${safeFileName(catalogTitle)}_Nivel_${tier}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}
