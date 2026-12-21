import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync('sistema.db');
const tablas = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();

console.log('Tablas encontradas:');
for (const t of tablas) {
  if (t.name.startsWith('sqlite_')) continue;
  console.log(`\n--- Tabla: ${t.name} ---`);
  const cols = db.prepare(`PRAGMA table_info(${t.name})`).all();
  console.log(cols.map(c => c.name).join(', '));
  const muestra = db.prepare(`SELECT * FROM ${t.name} LIMIT 2`).all();
  console.log('Muestra:', JSON.stringify(muestra, null, 2));
}