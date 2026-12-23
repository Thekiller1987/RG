import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const fmtNum = (n) =>
  new Intl.NumberFormat('es-NI', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(n || 0));

const fmtC = (n) => `C$ ${fmtNum(n)}`;

const fmtDateTime = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-NI', {
    timeZone: 'America/Managua',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const escHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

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
 * 1. Impresión Térmica 80mm (Factura / Proforma Mayorista)
 * Nunca imprime costo ni otros niveles de precio.
 */
export function printWholesaleThermal80mm({ sale, settings = {} }) {
  if (!sale) return;
  const companyName = settings?.empresa_nombre || 'Multirepuestos RG';
  const companyRuc = settings?.empresa_ruc || '';
  const companyPhone = settings?.empresa_telefono || '';
  const companyAddress = settings?.empresa_direccion || '';

  const isProforma = sale.tipo_documento === 'PROFORMA';
  const isCancelled = sale.estado === 'ANULADA';
  const titleLabel = isProforma ? 'PROFORMA MAYORISTA' : 'FACTURA MAYORISTA';
  const items = Array.isArray(sale.items) ? sale.items : [];

  const rowsHtml = items.map((it) => `
    <tr>
      <td class="desc">
        <div class="pname">${escHtml(it.nombre_producto)}</div>
        <div class="pmeta">${escHtml(it.codigo_producto || 'S/C')} · ${it.cantidad} x ${fmtC(it.precio_unitario)}</div>
      </td>
      <td class="amt">${fmtC(it.subtotal)}</td>
    </tr>
  `).join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(titleLabel)} ${escHtml(sale.codigo_doc)}</title>
  <style>
    @page { size: 80mm auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Courier New', Courier, monospace;
      width: 74mm;
      margin: 0 auto;
      padding: 4px 2px 12px;
      color: #000;
      font-size: 11px;
      line-height: 1.3;
    }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .title { font-size: 14px; font-weight: bold; margin: 2px 0; }
    .badge {
      display: inline-block;
      border: 1.5px solid #000;
      padding: 2px 8px;
      font-weight: bold;
      font-size: 12px;
      margin: 5px 0;
    }
    .cancelled {
      border: 2px solid #000;
      padding: 3px;
      text-align: center;
      font-weight: bold;
      margin: 6px 0;
    }
    .hr { border-top: 1px dashed #000; margin: 6px 0; }
    .meta div { margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; }
    th {
      text-align: left;
      border-bottom: 1px solid #000;
      padding: 3px 0;
      font-size: 10px;
    }
    th.amt, td.amt { text-align: right; white-space: nowrap; vertical-align: top; }
    td { padding: 4px 0; border-bottom: 1px dotted #999; }
    .pname { font-weight: bold; word-break: break-word; }
    .pmeta { font-size: 10px; }
    .totals { margin-top: 6px; }
    .totals .row { display: flex; justify-content: space-between; margin: 2px 0; }
    .totals .grand { font-size: 13px; font-weight: bold; border-top: 1.5px solid #000; padding-top: 4px; margin-top: 4px; }
    .sign { margin-top: 18px; text-align: center; font-size: 10px; }
    .sign-line { border-top: 1px solid #000; width: 80%; margin: 22px auto 3px; }
    .note { margin-top: 8px; font-size: 10px; text-align: center; }
  </style>
</head>
<body>
  <div class="center">
    <div class="title">${escHtml(companyName.toUpperCase())}</div>
    ${companyRuc ? `<div>RUC: ${escHtml(companyRuc)}</div>` : ''}
    ${companyPhone ? `<div>Tel: ${escHtml(companyPhone)}</div>` : ''}
    ${companyAddress ? `<div>${escHtml(companyAddress)}</div>` : ''}
    <div class="badge">${escHtml(titleLabel)}</div>
    <div class="bold">${escHtml(sale.codigo_doc)}</div>
  </div>
  ${isCancelled ? `<div class="cancelled">*** DOCUMENTO ANULADO ***</div>` : ''}
  <div class="hr"></div>
  <div class="meta">
    <div><span class="bold">Fecha:</span> ${escHtml(fmtDateTime(sale.fecha))}</div>
    <div><span class="bold">Cliente:</span> ${escHtml(sale.nombre_negocio)}</div>
    ${sale.cliente_ruc ? `<div><span class="bold">RUC/Ced:</span> ${escHtml(sale.cliente_ruc)}</div>` : ''}
    ${sale.cliente_telefono ? `<div><span class="bold">Tel:</span> ${escHtml(sale.cliente_telefono)}</div>` : ''}
    ${sale.nombre_ruta ? `<div><span class="bold">Ruta:</span> ${escHtml(sale.nombre_ruta)}</div>` : ''}
    <div><span class="bold">Tarifa:</span> Nivel ${escHtml(sale.nivel_precio)} · <span class="bold">Pago:</span> ${escHtml(sale.metodo_pago)}</div>
  </div>
  <div class="hr"></div>
  <table>
    <thead>
      <tr>
        <th>Artículo</th>
        <th class="amt">Total</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  <div class="totals">
    <div class="row"><span>Subtotal:</span><span>${fmtC(sale.subtotal)}</span></div>
    ${Number(sale.descuento) > 0 ? `<div class="row"><span>Descuento:</span><span>-${fmtC(sale.descuento)}</span></div>` : ''}
    <div class="row grand"><span>TOTAL:</span><span>${fmtC(sale.total)}</span></div>
  </div>
  ${sale.notas ? `<div class="hr"></div><div><span class="bold">Notas:</span> ${escHtml(sale.notas)}</div>` : ''}
  ${isProforma
    ? `<div class="note">PROFORMA — Cotización informativa. No descuenta inventario ni constituye factura fiscal.</div>`
    : `<div class="sign"><div class="sign-line"></div>Recibido Conforme</div>`
  }
  <div class="note bold">¡Gracias por su preferencia!</div>
  <script>
    window.onload = function() {
      window.focus();
      setTimeout(function() { window.print(); }, 200);
    };
  </script>
</body>
</html>`;

  const w = window.open('', '_blank', 'width=400,height=680');
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}

/**
 * 2. Hoja Carta / PDF Formal (Factura o Proforma Mayorista)
 * Listo para imprimir o enviar por WhatsApp. Incluye logo, sello y firmas.
 */
export async function exportWholesaleDocumentPDF({ sale, settings = {} }) {
  if (!sale) return null;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const companyName = settings?.empresa_nombre || 'Multirepuestos RG';
  const companyRuc = settings?.empresa_ruc || '';
  const companyPhone = settings?.empresa_telefono || '';
  const companyAddress = settings?.empresa_direccion || '';
  const companyLogo = settings?.empresa_logo_url || '';

  const isProforma = sale.tipo_documento === 'PROFORMA';
  const isCancelled = sale.estado === 'ANULADA';

  // Franja superior
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 4.5, 'F');
  if (isCancelled) {
    doc.setFillColor(220, 38, 38);
  } else if (isProforma) {
    doc.setFillColor(217, 119, 6);
  } else {
    doc.setFillColor(124, 58, 237);
  }
  doc.rect(0, 4.5, pageWidth, 1.5, 'F');

  // Logo + Empresa (Izquierda)
  let textX = margin;
  const logoObj = await loadImageAsDataUrl(companyLogo);
  if (logoObj?.dataUrl) {
    const logoH = 16;
    const logoW = Math.min(26, logoH * (logoObj.ratio || 1));
    doc.addImage(logoObj.dataUrl, 'PNG', margin, 10, logoW, logoH);
    textX = margin + logoW + 4;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(String(companyName), textX, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  let yInfo = 19.5;
  if (companyRuc) { doc.text(`RUC: ${companyRuc}`, textX, yInfo); yInfo += 3.8; }
  if (companyPhone) { doc.text(`Tel: ${companyPhone}`, textX, yInfo); yInfo += 3.8; }
  if (companyAddress) {
    const lines = doc.splitTextToSize(String(companyAddress), 92);
    doc.text(lines.slice(0, 2), textX, yInfo);
  }

  // Sello / Caja de Documento (Derecha)
  const boxW = 64;
  const boxX = pageWidth - margin - boxW;
  if (isCancelled) {
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(239, 68, 68);
  } else if (isProforma) {
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(245, 158, 11);
  } else {
    doc.setFillColor(245, 243, 255);
    doc.setDrawColor(124, 58, 237);
  }
  doc.roundedRect(boxX, 10, boxW, 20, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  if (isCancelled) doc.setTextColor(185, 28, 28);
  else if (isProforma) doc.setTextColor(180, 83, 9);
  else doc.setTextColor(109, 40, 217);

  doc.text(
    isProforma ? 'PROFORMA MAYORISTA' : 'FACTURA MAYORISTA',
    boxX + boxW / 2,
    16,
    { align: 'center' }
  );

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(String(sale.codigo_doc || ''), boxX + boxW / 2, 22, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Estado: ${sale.estado}  |  Tarifa ${sale.nivel_precio}`, boxX + boxW / 2, 27, { align: 'center' });

  // Caja de Cliente y Ruta
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, 34, pageWidth - margin * 2, 22, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Cliente: ${sale.nombre_negocio || ''}`, margin + 4, 40);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Contacto: ${sale.cliente_contacto || '—'}   |   Tel: ${sale.cliente_telefono || '—'}`, margin + 4, 45);
  doc.text(`Dirección: ${String(sale.cliente_direccion || '—').slice(0, 85)}`, margin + 4, 50);

  const rightColX = pageWidth / 2 + 22;
  doc.text(`Fecha: ${fmtDateTime(sale.fecha)}`, rightColX, 40);
  doc.text(`Ruta: ${sale.nombre_ruta || 'Sin ruta'}`, rightColX, 45);
  doc.text(`RUC/Cédula: ${sale.cliente_ruc || '—'}   |   Pago: ${sale.metodo_pago}`, rightColX, 50);

  // Tabla de artículos (SIN COSTO)
  const items = Array.isArray(sale.items) ? sale.items : [];
  autoTable(doc, {
    startY: 60,
    head: [['#', 'Código', 'Descripción del Producto', 'Cant.', 'P. Unitario', 'Subtotal']],
    body: items.map((it, idx) => [
      String(idx + 1),
      String(it.codigo_producto || 'S/C'),
      String(it.nombre_producto || ''),
      String(it.cantidad),
      fmtC(it.precio_unitario),
      fmtC(it.subtotal),
    ]),
    margin: { left: margin, right: margin, bottom: 38 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.8,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 26, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { halign: 'center', cellWidth: 14, fontStyle: 'bold' },
      4: { halign: 'right', cellWidth: 28 },
      5: { halign: 'right', cellWidth: 30, fontStyle: 'bold' },
    },
  });

  let finalY = (doc.lastAutoTable?.finalY || 120) + 6;
  if (finalY > pageHeight - 52) {
    doc.addPage();
    finalY = 20;
  }

  // Notas a la izquierda + Totales a la derecha
  if (sale.notas) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Observaciones:', margin, finalY + 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(String(sale.notas), 105);
    doc.text(noteLines.slice(0, 4), margin, finalY + 9);
  }

  const totW = 66;
  const totX = pageWidth - margin - totW;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(totX, finalY, totW, Number(sale.descuento) > 0 ? 24 : 18, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text('Subtotal:', totX + 4, finalY + 6);
  doc.text(fmtC(sale.subtotal), totX + totW - 4, finalY + 6, { align: 'right' });

  let totY = finalY + 13;
  if (Number(sale.descuento) > 0) {
    doc.text('Descuento:', totX + 4, finalY + 12);
    doc.text(`-${fmtC(sale.descuento)}`, totX + totW - 4, finalY + 12, { align: 'right' });
    totY = finalY + 19.5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('TOTAL:', totX + 4, totY);
  doc.setTextColor(109, 40, 217);
  doc.text(fmtC(sale.total), totX + totW - 4, totY, { align: 'right' });

  // Líneas de firma (Entregado / Recibido)
  const signY = Math.min(pageHeight - 20, finalY + 40);
  doc.setDrawColor(100, 116, 139);
  doc.line(margin + 10, signY, margin + 75, signY);
  doc.line(pageWidth - margin - 75, signY, pageWidth - margin - 10, signY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Entregado por', margin + 42.5, signY + 4.5, { align: 'center' });
  doc.text('Recibido conforme', pageWidth - margin - 42.5, signY + 4.5, { align: 'center' });

  if (isProforma) {
    doc.setFontSize(7.8);
    doc.setTextColor(180, 83, 9);
    doc.text(
      'Nota: Documento de proforma/cotización informativa. No descuenta existencias hasta convertirse en factura.',
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  const fileName = `${sale.codigo_doc || 'Documento_Mayorista'}.pdf`;
  doc.save(fileName);
  return fileName;
}
