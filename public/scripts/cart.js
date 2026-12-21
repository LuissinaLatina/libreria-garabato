const WHATSAPP_NUMERO = '5493815794479';
const NOMBRE_NEGOCIO = 'Librería Garabato';

function getCarrito() {
  try { return JSON.parse(localStorage.getItem('carrito_garabato') || '[]'); }
  catch { return []; }
}

function saveCarrito(carrito) {
  localStorage.setItem('carrito_garabato', JSON.stringify(carrito));
  actualizarBadgeCarrito();
}

function actualizarBadgeCarrito() {
  const carrito = getCarrito();
  const total = carrito.reduce((acc, item) => acc + item.qty, 0);
  document.querySelectorAll('[data-cart-count]').forEach(el => {
    el.textContent = total;
  });
}

function mostrarToast(mensaje) {
  let toast = document.getElementById('toast-garabato');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast-garabato';
    toast.style.cssText = `
      position: fixed; bottom: 24px; right: 24px;
      background: #184ae8; color: #fff; padding: 12px 18px;
      border-radius: 8px; font-weight: 600;
      box-shadow: 0 6px 20px rgba(0,0,0,.2); z-index: 9999;
      transition: opacity .25s, transform .25s;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = mensaje;
  toast.style.opacity = '1';
  toast.style.transform = 'translateY(0)';
  clearTimeout(window.__toastTimeout);
  window.__toastTimeout = setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
  }, 2600);
}

function agregarAlCarrito(item) {
  const carrito = getCarrito();
  const existente = carrito.find(i => i.id === item.id);
  if (existente) existente.qty += 1;
  else carrito.push({ ...item, qty: 1 });
  saveCarrito(carrito);
  if (document.getElementById('carrito-contenido')) renderCarrito();
  mostrarToast(`✓ "${item.title}" agregado al carrito`);
}

function quitarDelCarrito(id) {
  saveCarrito(getCarrito().filter(i => i.id !== id));
  renderCarrito();
}

function cambiarCantidad(id, delta) {
  const carrito = getCarrito();
  const item = carrito.find(i => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) saveCarrito(carrito.filter(i => i.id !== id));
  else saveCarrito(carrito);
  renderCarrito();
}

function generarBarcodeCanvas(codigo, opciones = {}) {
  if (!window.JsBarcode || !codigo) return null;
  const canvas = document.createElement('canvas');
  const esEan13 = /^\d{12,13}$/.test(String(codigo).trim());
  const opts = {
    format: esEan13 ? 'EAN13' : 'CODE128',
    width: 1.6,
    height: 45,
    displayValue: false,
    margin: 0,
    background: '#ffffff',
    lineColor: '#000000',
    ...opciones
  };
  try {
    JsBarcode(canvas, String(codigo).trim(), opts);
  } catch {
    try {
      opts.format = 'CODE128';
      JsBarcode(canvas, String(codigo).trim(), opts);
    } catch {
      return null;
    }
  }
  return canvas;
}

function renderCarrito() {
  const cont = document.getElementById('carrito-contenido');
  if (!cont) return;
  const carrito = getCarrito();
  if (carrito.length === 0) {
    cont.innerHTML = '<p>Tu carrito está vacío.</p>';
    return;
  }

  let total = 0;
  let html = '<div style="overflow-x:auto;"><table style="width:100%; border-collapse:collapse;">';
  html += '<thead><tr><th align="left">Producto</th><th align="left">Código de barras</th><th>Cantidad</th><th align="right">Subtotal</th><th></th></tr></thead><tbody>';

  carrito.forEach(item => {
    const sub = item.price * item.qty;
    total += sub;
    const cod = item.barcode || item.sku || item.id;
    html += `
      <tr style="border-top:1px solid #e2e6f0;">
        <td style="padding:.6rem 0;">${item.title}<br><small>Cód: ${item.sku || item.id}</small></td>
        <td><img class="barcode-img" data-barcode="${String(cod).replace(/"/g, '&quot;')}" alt="Código de barras" /></td>
        <td align="center">
          <button data-cart-action="menos" data-id="${item.id}">-</button>
          <span style="margin:0 .4rem;">${item.qty}</span>
          <button data-cart-action="mas" data-id="${item.id}">+</button>
        </td>
        <td align="right">$${sub.toLocaleString('es-AR')}</td>
        <td align="right"><button data-cart-action="quitar" data-id="${item.id}">❌</button></td>
      </tr>
    `;
  });

  html += '</tbody></table></div>';
  html += `<h3 style="margin-top:1rem;">Total: $${total.toLocaleString('es-AR')}</h3>`;
  cont.innerHTML = html;

  cont.querySelectorAll('img.barcode-img').forEach(img => {
    const cod = img.dataset.barcode;
    const canvas = generarBarcodeCanvas(cod);
    if (canvas) img.src = canvas.toDataURL('image/png');
    else img.alt = `Cód: ${cod}`;
  });

  cont.querySelectorAll('[data-cart-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (btn.dataset.cartAction === 'menos') cambiarCantidad(id, -1);
      if (btn.dataset.cartAction === 'mas') cambiarCantidad(id, 1);
      if (btn.dataset.cartAction === 'quitar') quitarDelCarrito(id);
    });
  });
}

function obtenerJsPDF() {
  if (window.jspdf && window.jspdf.jsPDF) return window.jspdf.jsPDF;
  if (window.jsPDF) return window.jsPDF;
  return null;
}

async function cargarLogoDataURL() {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxW = 180;
        const scale = Math.min(1, maxW / img.naturalWidth);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: canvas.width,
          height: canvas.height
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = '/images/logo.png';
  });
}

function recortarTexto(doc, texto, maxAncho) {
  let t = String(texto || '');
  if (doc.getTextWidth(t) <= maxAncho) return t;
  while (t.length > 3 && doc.getTextWidth(t + '...') > maxAncho) {
    t = t.slice(0, -1);
  }
  return t + '...';
}

function generarPDFPedido(carrito, cliente, pago, observaciones, total, logo) {
  const JsPDFClass = obtenerJsPDF();
  if (!JsPDFClass) return null;
  const doc = new JsPDFClass('p', 'mm', 'a4');

  const margenX = 15;
  const anchoUtil = 180;
  const xFin = margenX + anchoUtil;

  // --- ENCABEZADO: LOGO + NOMBRE ---
  let y = 16;
  if (logo && logo.dataUrl) {
    const logoH = 20;
    const logoW = (logo.width / logo.height) * logoH;
    doc.addImage(logo.dataUrl, 'PNG', margenX, y, logoW, logoH);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(20, 20, 20);
    doc.text(NOMBRE_NEGOCIO, margenX + logoW + 6, y + 12);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(20, 20, 20);
    doc.text(NOMBRE_NEGOCIO, margenX, y + 12);
  }

  // --- DATOS DEL PEDIDO ---
  y += 25;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);

  doc.text('Pedido / Presupuesto generado desde la web', margenX, y);
  y += 5;
  const fecha = new Date().toLocaleString('es-AR');
  doc.text(`Fecha: ${fecha}`, margenX, y);
  y += 5;
  doc.text(`Cliente: ${cliente}`, margenX, y);
  y += 5;
  doc.text(`Medio de pago: ${pago}`, margenX, y);
  y += 5;
  if (observaciones) {
    doc.text(`Observaciones: ${observaciones}`, margenX, y);
    y += 5;
  }

  // --- CONFIGURACIÓN DE COLUMNAS ---
  const colWidths = [34, 76, 16, 22, 32]; // Suma: 180mm
  const colX = [margenX];
  for (let i = 0; i < colWidths.length; i++) {
    colX.push(colX[i] + colWidths[i]);
  }

  const headerH = 9;
  const rowH = 15;
  const totalH = 10;

  const tablaTop = y + 4;

  // --- CABECERA AZUL ---
  doc.setFillColor(24, 74, 232);
  doc.rect(margenX, tablaTop, anchoUtil, headerH, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);

  const yHeaderText = tablaTop + 6;
  doc.text('Cód. Barra', colX[0] + 2, yHeaderText);
  doc.text('Producto', colX[1] + 2.5, yHeaderText);
  doc.text('Cant.', colX[2] + colWidths[2] / 2, yHeaderText, { align: 'center' });
  doc.text('P. Unit.', colX[3] + colWidths[3] / 2, yHeaderText, { align: 'center' });
  doc.text('Subtotal', colX[4] + colWidths[4] / 2, yHeaderText, { align: 'center' });

  // --- FILAS DE PRODUCTOS ---
  let currentY = tablaTop + headerH;
  doc.setDrawColor(0, 0, 0);

  carrito.forEach((item, index) => {
    if (currentY + rowH > 270) {
      doc.addPage();
      currentY = 20;
      // Redibujar cabecera en nueva página
      doc.setFillColor(24, 74, 232);
      doc.rect(margenX, currentY, anchoUtil, headerH, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      const yH2 = currentY + 6;
      doc.text('Cód. Barra', colX[0] + 2, yH2);
      doc.text('Producto', colX[1] + 2.5, yH2);
      doc.text('Cant.', colX[2] + colWidths[2] / 2, yH2, { align: 'center' });
      doc.text('P. Unit.', colX[3] + colWidths[3] / 2, yH2, { align: 'center' });
      doc.text('Subtotal', colX[4] + colWidths[4] / 2, yH2, { align: 'center' });
      currentY += headerH;
    }

    const cod = item.barcode || item.sku || item.id;
    const sub = item.price * item.qty;

    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);

    // Código de barras en Columna 0
    const canvas = generarBarcodeCanvas(cod, { width: 1.5, height: 45, margin: 0 });
    if (canvas) {
      const imgData = canvas.toDataURL('image/png');
      const maxW = colWidths[0] - 6;
      const maxH = rowH - 4;
      let w = maxW;
      let h = (canvas.height / canvas.width) * w;
      if (h > maxH) {
        h = maxH;
        w = (canvas.width / canvas.height) * h;
      }
      const bx = colX[0] + (colWidths[0] - w) / 2;
      const by = currentY + (rowH - h) / 2;
      doc.addImage(imgData, 'PNG', bx, by, w, h);
    } else {
      doc.text(String(cod).slice(0, 14), colX[0] + 2, currentY + rowH / 2 + 1);
    }

    // Producto (Columna 1)
    const titulo = recortarTexto(doc, item.title, colWidths[1] - 5);
    doc.text(titulo, colX[1] + 2.5, currentY + rowH / 2 + 1);

    // Cantidad (Columna 2)
    doc.text(String(item.qty), colX[2] + colWidths[2] / 2, currentY + rowH / 2 + 1, { align: 'center' });

    // Precio Unitario (Columna 3)
    doc.text(`$${item.price.toLocaleString('es-AR')}`, colX[3] + colWidths[3] / 2, currentY + rowH / 2 + 1, { align: 'center' });

    // Subtotal (Columna 4)
    doc.text(`$${sub.toLocaleString('es-AR')}`, colX[4] + colWidths[4] / 2, currentY + rowH / 2 + 1, { align: 'center' });

    // Avanzar y dibujar línea horizontal de separación
    currentY += rowH;
    doc.setLineWidth(0.4);
    doc.line(margenX, currentY, xFin, currentY);
  });

  // --- FILA TOTAL (3 columnas blancas vacías + casillero verde en P.Unit + Subtotal) ---
  const yTotal = currentY;

  // Fondo blanco para las 3 primeras columnas
  doc.setFillColor(255, 255, 255);
  doc.rect(margenX, yTotal, colX[3] - margenX, totalH, 'F');

  // Fondo verde SOLO en las 2 últimas columnas (P. Unit. + Subtotal unidos)
  doc.setFillColor(34, 168, 74);
  doc.rect(colX[3], yTotal, xFin - colX[3], totalH, 'F');

  // Texto TOTAL en blanco
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`TOTAL: $${total.toLocaleString('es-AR')}`, colX[3] + (xFin - colX[3]) / 2, yTotal + 6.5, { align: 'center' });

  // --- LÍNEAS VERTICALES DE LA TABLA ---
  const tablaBottom = yTotal + totalH;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.4);

  // Verticales Col 0|1, 1|2 y 2|3 (de arriba a abajo)
  doc.line(colX[1], tablaTop, colX[1], tablaBottom);
  doc.line(colX[2], tablaTop, colX[2], tablaBottom);
  doc.line(colX[3], tablaTop, colX[3], tablaBottom);

  // Vertical Col 3|4 (P.Unit | Subtotal) SOLO hasta arriba de la fila de total (no parte el verde)
  doc.line(colX[4], tablaTop, colX[4], yTotal);

  // Línea horizontal arriba de la fila de TOTAL
  doc.line(margenX, yTotal, xFin, yTotal);

  // --- BORDE EXTERIOR GRUESO ---
  doc.setLineWidth(0.9);
  doc.rect(margenX, tablaTop, anchoUtil, tablaBottom - tablaTop, 'S');

  return doc;
}

function obtenerDatosFormulario() {
  const clienteInput = document.getElementById('cliente-nombre');
  const pagoInput = document.getElementById('cliente-pago');
  const obsInput = document.getElementById('cliente-obs');

  const cliente = (clienteInput?.value || '').trim().toUpperCase();
  const pago = (pagoInput?.value || '').trim();
  const observaciones = (obsInput?.value || '').trim();

  if (!cliente) {
    mostrarToast('Ingresá tu nombre completo.');
    clienteInput?.focus();
    return null;
  }
  if (!pago) {
    mostrarToast('Seleccioná un medio de pago.');
    pagoInput?.focus();
    return null;
  }
  return { cliente, pago, observaciones };
}

function generarCaption(cliente, pago, observaciones) {
  let texto = `Nuevo pedido web - ${NOMBRE_NEGOCIO}\n`;
  texto += `Cliente: ${cliente}\n`;
  texto += `Medio de pago: ${pago}`;
  if (observaciones) texto += `\nObs: ${observaciones}`;
  return texto;
}

async function enviarPedidoWhatsApp() {
  const carrito = getCarrito();
  if (carrito.length === 0) {
    mostrarToast('Tu carrito está vacío.');
    return;
  }

  const datos = obtenerDatosFormulario();
  if (!datos) return;

  const { cliente, pago, observaciones } = datos;
  const total = carrito.reduce((acc, it) => acc + it.price * it.qty, 0);
  const caption = generarCaption(cliente, pago, observaciones);

  const logo = await cargarLogoDataURL();

  const doc = generarPDFPedido(carrito, cliente, pago, observaciones, total, logo);
  if (!doc) {
    mostrarToast('Error al generar el PDF.');
    return;
  }

  const nombreArchivo = `pedido-garabato-${Date.now()}.pdf`;
  const pdfBlob = doc.output('blob');
  const pdfFile = new File([pdfBlob], nombreArchivo, { type: 'application/pdf' });

  const esMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (esMobile && navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
    try {
      await navigator.share({
        files: [pdfFile],
        title: `Nuevo pedido web - ${NOMBRE_NEGOCIO}`,
        text: caption
      });
      return;
    } catch {}
  }

  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  const waUrl = `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(caption + '\n(Adjunto el PDF del pedido)')}`;
  window.open(waUrl, '_blank');
  mostrarToast('PDF descargado. Adjuntalo en WhatsApp.');
}

window.addEventListener('DOMContentLoaded', () => {
  actualizarBadgeCarrito();

  const btnEnviar = document.getElementById('btn-enviar-pedido');
  if (btnEnviar) btnEnviar.addEventListener('click', enviarPedidoWhatsApp);

  document.querySelectorAll('.btn-agregar').forEach(btn => {
    btn.addEventListener('click', () => {
      agregarAlCarrito({
        id: btn.dataset.id,
        sku: btn.dataset.sku,
        barcode: btn.dataset.barcode || '',
        title: btn.dataset.title,
        price: Number(btn.dataset.price),
        image: btn.dataset.image,
      });
      const textoOriginal = btn.textContent;
      btn.textContent = '✓ Agregado';
      setTimeout(() => { btn.textContent = textoOriginal; }, 1200);
    });
  });

  renderCarrito();
});