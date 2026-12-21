import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync('sistema.db');
const tablas = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();

let completo = `Total de tablas en sistema.db: ${tablas.length}\n\n`;
let candidatas = [];

for (const t of tablas) {
  if (t.name.startsWith('sqlite_')) continue;
  const cols = db.prepare(`PRAGMA table_info(${t.name})`).all();
  const nombresCols = cols.map(c => c.name);

  const tieneNombre = nombresCols.some(c => /nombre|producto|descripcion|detalle|articulo/i.test(c));
  const tieneCodigo = nombresCols.some(c => /barra|barcode|ean|codigo|cod_|sku/i.test(c));
  const tieneStock = nombresCols.some(c => /stock|cantidad|cant_|existencia|saldo/i.test(c));

  const muestra = db.prepare(`SELECT * FROM ${t.name} LIMIT 2`).all();

  completo += `--- Tabla: ${t.name} ---\n`;
  completo += `Columnas: ${nombresCols.join(', ')}\n`;
  completo += `Muestra: ${JSON.stringify(muestra, null, 2)}\n\n`;

  if (tieneNombre || tieneCodigo || tieneStock) {
    candidatas.push({
      tabla: t.name,
      columnas: nombresCols,
      muestra
    });
  }
}

fs.writeFileSync('tablas-db.txt', completo, 'utf8');

console.log('==============================================');
console.log(`TABLAS CANDIDATAS A PRODUCTOS/STOCK (${candidatas.length}):`);
console.log('==============================================');
for (const c of candidatas) {
  console.log(`\n>> TABLA: ${c.tabla}`);
  console.log(`   COLUMNAS: ${c.columnas.join(', ')}`);
  console.log(`   MUESTRA: ${JSON.stringify(c.muestra, null, 2)}`);
}
console.log('\n✅ El listado completo se guardó en: tablas-db.txt');