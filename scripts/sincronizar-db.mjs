import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DB_PATH = path.resolve('sistema.db');
const ARTICULOS_DIR = path.resolve('src/content/articulos');
const STOCK_JSON = path.resolve('src/data/stock.json');

if (!fs.existsSync(DB_PATH)) {
  console.error('❌ No se encontró sistema.db en la raíz de mi-libreria');
  process.exit(1);
}

const db = new DatabaseSync(DB_PATH);
const filas = db.prepare(`
  SELECT codigo, descripcion, cod_barras, stock_actual
  FROM articulos
  WHERE activo = 1 OR activo IS NULL
`).all();

function normalizar(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Mapa por descripción normalizada
const porDesc = new Map();
// Mapa por código numérico (1 -> GAR-0001)
const porCodigo = new Map();

for (const f of filas) {
  const descNorm = normalizar(f.descripcion);
  if (descNorm) porDesc.set(descNorm, f);
  if (f.codigo) {
    const num = Number(String(f.codigo).replace(/\D/g, ''));
    if (num) porCodigo.set(num, f);
  }
}

const archivosMd = fs.readdirSync(ARTICULOS_DIR).filter(f => f.endsWith('.md'));
const stock = {};
let matchDesc = 0;
let matchCodigo = 0;

for (const file of archivosMd) {
  const full = path.join(ARTICULOS_DIR, file);
  let contenido = fs.readFileSync(full, 'utf8');

  const mTitle = contenido.match(/^title:\s*"([^"]+)"/m);
  const mSku = contenido.match(/^sku:\s*"(GAR-(\d+))"/m);
  if (!mTitle) continue;

  const titleNorm = normalizar(mTitle[1]);
  const skuFull = mSku ? mSku[1] : '';
  const skuNum = mSku ? Number(mSku[2]) : null;

  let fila = porDesc.get(titleNorm);
  if (fila) matchDesc++;
  else if (skuNum && porCodigo.has(skuNum)) {
    fila = porCodigo.get(skuNum);
    matchCodigo++;
  }

  if (!fila) continue;

  const codigoBarra = fila.cod_barras ? String(fila.cod_barras).trim() : String(fila.codigo || skuFull);
  const barcodeFinal = codigoBarra || skuFull;

  // Actualizar/insertar barcode en frontmatter
  if (/^barcode:/m.test(contenido)) {
    contenido = contenido.replace(/^barcode:.*$/m, `barcode: ${JSON.stringify(barcodeFinal)}`);
  } else {
    contenido = contenido.replace(/^sku:.*$/m, `$&\nbarcode: ${JSON.stringify(barcodeFinal)}`);
  }

  fs.writeFileSync(full, contenido, 'utf8');

  // Guardar stock real
  const claveStock = skuFull || file.replace(/\.md$/, '');
  stock[claveStock] = Number(fila.stock_actual ?? 0);
}

fs.writeFileSync(STOCK_JSON, JSON.stringify(stock, null, 2), 'utf8');

console.log(`✅ Sincronización completada:`);
console.log(`- Coincidencias por descripción: ${matchDesc}`);
console.log(`- Coincidencias por código: ${matchCodigo}`);
console.log(`- Productos actualizados con barcode: ${matchDesc + matchCodigo}`);
console.log(`- stock.json actualizado.`);