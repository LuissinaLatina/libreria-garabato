import fs from 'node:fs';
import path from 'node:path';

const ARTICULOS_DIR = path.resolve('src/content/articulos');
const UPLOADS_DIR = path.resolve('public/images/uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  console.error('❌ No existe public/images/uploads');
  process.exit(1);
}

function normalizar(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const archivosImg = fs.readdirSync(UPLOADS_DIR).filter(f => /\.(png|jpe?g|webp|gif)$/i.test(f));

const porNombre = new Map();
for (const file of archivosImg) {
  const clave = normalizar(file);
  porNombre.set(clave, `/images/uploads/${file}`);
}

const archivosMd = fs.readdirSync(ARTICULOS_DIR).filter(f => f.endsWith('.md'));
let asignadas = 0;
let sinImagen = 0;

for (const file of archivosMd) {
  const full = path.join(ARTICULOS_DIR, file);
  let contenido = fs.readFileSync(full, 'utf8');

  const mTitle = contenido.match(/^title:\s*"([^"]+)"/m);
  const mSku = contenido.match(/^sku:\s*"([^"]+)"/m);
  const mBarcode = contenido.match(/^barcode:\s*"([^"]+)"/m);

  const candidatos = [
    mSku?.[1],
    mBarcode?.[1],
    mTitle?.[1],
    file.replace(/\.md$/, '')
  ].filter(Boolean);

  let rutaImg = null;
  for (const c of candidatos) {
    const clave = normalizar(c);
    if (porNombre.has(clave)) {
      rutaImg = porNombre.get(clave);
      break;
    }
  }

  if (!rutaImg) {
    sinImagen++;
    continue;
  }

  if (/^image:\s*.*$/m.test(contenido)) {
    contenido = contenido.replace(/^image:\s*.*$/m, `image: ${JSON.stringify(rutaImg)}`);
  } else {
    contenido = contenido.replace(/^title:.*$/m, `$&\nimage: ${JSON.stringify(rutaImg)}`);
  }

  fs.writeFileSync(full, contenido, 'utf8');
  asignadas++;
}

console.log(`✅ Imágenes asignadas: ${asignadas}`);
console.log(`⚠️ Productos sin imagen encontrada: ${sinImagen}`);