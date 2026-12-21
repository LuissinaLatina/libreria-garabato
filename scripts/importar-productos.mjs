import fs from 'node:fs';
import path from 'node:path';
import XLSX from 'xlsx';

const EXCEL_PATH = path.resolve('productos_syscorp.xlsx');
const ARTICULOS_DIR = path.resolve('src/content/articulos');
const CATEGORIAS_DIR = path.resolve('src/content/categorias');
const STOCK_JSON = path.resolve('src/data/stock.json');
const MAPEO_JSON = path.resolve('src/data/mapeo-syscorp.json');

fs.mkdirSync(ARTICULOS_DIR, { recursive: true });
fs.mkdirSync(CATEGORIAS_DIR, { recursive: true });
fs.mkdirSync(path.dirname(STOCK_JSON), { recursive: true });

// 1. Leer Excel como buffer (compatible con ESM)
const buffer = fs.readFileSync(EXCEL_PATH);
const workbook = XLSX.read(buffer, { type: 'buffer' });
const sheetName = workbook.SheetNames.includes('Productos')
  ? 'Productos'
  : workbook.SheetNames[0];
const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });

// Limpieza básica de nombres
function limpiarNombre(nombre) {
  let s = String(nombre).trim().replace(/\s+/g, ' ');
  s = s.replace(/\bLAICERA\b/gi, 'Lapicera')
       .replace(/\bpeper\b/gi, 'Paper')
       .replace(/\bBLACO\b/gi, 'Blanco')
       .replace(/\bARANQUE\b/gi, 'Arranque')
       .replace(/\bREUDUO\b/gi, 'Residuo')
       .replace(/\bBAMDEJA\b/gi, 'Bandeja')
       .replace(/\bAS AS\b/gi, 'AS')
       .replace(/\bCINTIFICA\b/gi, 'Científica');
  return s
    .toLowerCase()
    .replace(/(^|\s|\/|-)([a-záéíóúñ])/g, (m, p1, p2) => p1 + p2.toUpperCase())
    .replace(/\bA4\b/g, 'A4')
    .replace(/\bA5\b/g, 'A5')
    .replace(/\bA6\b/g, 'A6')
    .replace(/\bA3\b/g, 'A3')
    .replace(/\bN\d+\b/gi, m => m.toUpperCase())
    .replace(/\bML\b/g, 'ml')
    .replace(/\bGR\b/g, 'g')
    .replace(/\bX(\d+)\b/gi, 'x$1');
}

function slugify(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

// 2. Clasificador de 3 niveles: Categoría -> Subcategoría -> Sub-subcategoría
function detectarCategoria(nombre, desc) {
  const t = `${nombre} ${desc}`.toLowerCase();

  // Descartables y Bolsas
  if (/(bolsa|bandeja|vaso|plato|cubiert|tenedor|cuchill|cuchara|pote|caja|film|aluminio|manteca|guante|riñon|arranque|molde|bisagra|porta pancho|brochet|escarbadiente|papel gris|fiambre|hilo piolin|hilo sisal)/.test(t)) {
    if (/bandeja/.test(t)) return ['Descartables y Bolsas', 'Bandejas y cajas', 'Bandejas'];
    if (/caja/.test(t)) return ['Descartables y Bolsas', 'Bandejas y cajas', 'Cajas'];
    if (/bolsa|riñon|arranque|film|aluminio|manteca|papel gris/.test(t)) return ['Descartables y Bolsas', 'Bolsas y envoltorios', 'Bolsas'];
    if (/vaso/.test(t)) return ['Descartables y Bolsas', 'Vasos, platos y utensilios', 'Vasos'];
    if (/plato/.test(t)) return ['Descartables y Bolsas', 'Vasos, platos y utensilios', 'Platos'];
    if (/cubiert|tenedor|cuchill|cuchara|porta pancho|brochet|escarbadiente/.test(t)) return ['Descartables y Bolsas', 'Vasos, platos y utensilios', 'Cubiertos y palitos'];
    if (/molde|pote/.test(t)) return ['Descartables y Bolsas', 'Repostería', 'Moldes y potes'];
    return ['Descartables y Bolsas', 'Comercio y gastronomía', 'Varios'];
  }

  // Fiestas y Regalería
  if (/(globo|guirnalda|cortina|vela|bengala|topper|banderin|disfraz|traje|mascara|careta|halloween|navidad|navideñ|papá noel|papa noel|calabaza|caldero|adorno|arbol|nieve|bomba|piñata|cotillón|gorro|vincha|antifaz|tutu|confeti|sahumerio)/.test(t)) {
    if (/navidad|navideñ|papá noel|papa noel|arbol|adorno|angelito|reno|campana|nieve/.test(t)) return ['Fiestas y Regalería', 'Navidad', 'Adornos y árboles'];
    if (/halloween|bruja|calabaza|caldero|diablo|diabla|sangre|terror|araña/.test(t)) return ['Fiestas y Regalería', 'Halloween', 'Disfraces y decoración'];
    if (/globo|guirnalda|cortina|banderin|topper|piñata|bomba|confeti|vela|bengala|inflador/.test(t)) return ['Fiestas y Regalería', 'Cotillón y cumpleaños', 'Globos y decoración'];
    if (/disfraz|traje|mascara|careta|gorro|vincha|antifaz|tutu/.test(t)) return ['Fiestas y Regalería', 'Disfraces', 'Accesorios'];
    return ['Fiestas y Regalería', 'Cotillón y cumpleaños', 'Varios'];
  }

  // Regalería y Novedades
  if (/(taza|termo|aros|perfilador|cepill|colero|traba|moño|bolsa de regalo|papel regalo|libro de cuento|rompecabezas|rompecbezas|naipes|carta|cante|uno|pelota|pila|reloj|lupa|mouse|bazar|regalo)/.test(t)) {
    if (/taza|termo|vaso term/.test(t)) return ['Regalería y Novedades', 'Tazas y termos', 'Tazas y termos'];
    if (/pelota|rompecabezas|naipes|carta|uno/.test(t)) return ['Regalería y Novedades', 'Juegos y juguetes', 'Juegos'];
    return ['Regalería y Novedades', 'Accesorios y regalos', 'Varios'];
  }

  // Manualidades
  if (/(plasticola|boligoma|barra.*adhesiv|voligoma|silicona|unipox|poxiran|gotita|pegamento|adhesivo|goma eva|cartulina|carton gris|marfilina|papel crepe|papel glace|papel seda|papel madera|papel de forrar|papel autoadhesivo|brillantina|palito.*helado|porcelana fria|arcilla|masalina|yeso|iman|microfibra|sticker)/.test(t)) {
    if (/plasticola|boligoma|voligoma|adhesivo|pegamento|gotita|unipox|poxiran|silicona|barra/.test(t)) return ['Manualidades', 'Pegamentos y siliconas', 'Pegamentos'];
    if (/goma eva|cartulina|carton|marfilina|papel|palito|brillantina|sticker|iman/.test(t)) return ['Manualidades', 'Papeles y decoración', 'Papeles y goma eva'];
    if (/porcelana|arcilla|masalina|yeso/.test(t)) return ['Manualidades', 'Modelado', 'Porcelana y arcilla'];
    return ['Manualidades', 'Papeles y decoración', 'Varios'];
  }

  // Artística
  if (/(tempera|acuarela|pintura|acrilic|oleo|barniz|pincel|pinceleta|paleta|tiza|carbonilla|pastel|atril|bastidor)/.test(t)) {
    if (/pincel|pinceleta/.test(t)) return ['Artística', 'Pinceles y pincelitas', 'Pinceles'];
    if (/tempera|acuarela|pintura|acrilic|oleo|barniz/.test(t)) return ['Artística', 'Pinturas', 'Témperas y acrílicos'];
    if (/tiza|carbonilla|paleta/.test(t)) return ['Artística', 'Accesorios artísticos', 'Accesorios'];
    return ['Artística', 'Pinturas', 'Varios'];
  }

  if (/(lapiz.*color|crayon|marcador.*color|felpa|fibra|plastilina|dibujo)/.test(t)) {
    if (/plastilina/.test(t)) return ['Artística', 'Plastilina y modelado', 'Plastilina'];
    if (/crayon/.test(t)) return ['Artística', 'Crayones', 'Crayones'];
    if (/felpa|fibra|marcador/.test(t)) return ['Artística', 'Marcadores y fibras', 'Fibras'];
    if (/lapiz.*color/.test(t)) return ['Artística', 'Lápices de colores', 'Lápices'];
    return ['Artística', 'Accesorios artísticos', 'Dibujo'];
  }

  // Escolar y Cuadernos
  if (/(cuaderno|cuad |cuad\.|libreta|agenda|planner|block|repuesto|rep |carpeta|carp |folio|separador|ficha|cartuchera|mochila|sobre|clasificador|libro|diccionario|calculadora|calcu|geometr|regla|escuadra|semicirculo|compas|transportador|tabla periodica|mapa|constitucion|escarapela|portamina|mina)/.test(t)) {
    if (/cuaderno|cuad |cuad\.|libreta|block|repuesto|rep |ficha|agenda|planner|diario/.test(t)) return ['Escolar y Cuadernos', 'Cuadernos y blocks', 'Cuadernos y repuestos'];
    if (/carpeta|carp |folio|separador|sobre|clasificador/.test(t)) return ['Escolar y Cuadernos', 'Carpetas y folios', 'Carpetas y folios'];
    if (/cartuchera|mochila/.test(t)) return ['Escolar y Cuadernos', 'Cartucheras y mochilas', 'Cartucheras'];
    if (/calculadora|calcu/.test(t)) return ['Escolar y Cuadernos', 'Calculadoras', 'Científicas y escritorio'];
    if (/geometr|regla|escuadra|semicirculo|compas|transportador|tabla periodica|mapa|constitucion|libro|diccionario/.test(t)) return ['Escolar y Cuadernos', 'Útiles y consulta', 'Geometría y libros'];
    return ['Escolar y Cuadernos', 'Cuadernos y blocks', 'Varios'];
  }

  // Oficina
  if (/(abrochadora|perforadora|broche|clip|alfiler|chinche|etiqueta|nota|señalador|talonario|recibo|pagare|planilla|comprobante|almohadilla|sello|tinta sello|cinta|resma|hoja|papel|caja archi|archivo|sacabocado|tijera|trincheta|corrector|sacapunta|goma)/.test(t)) {
    if (/abrochadora|broche|clip|alfiler|chinche|perforadora|sacabocado/.test(t)) return ['Oficina', 'Abrochado y sujeción', 'Abrochadoras y clips'];
    if (/etiqueta|nota|señalador/.test(t)) return ['Oficina', 'Notas y etiquetas', 'Notas adhesivas'];
    if (/talonario|recibo|pagare|planilla|comprobante|sello|almohadilla/.test(t)) return ['Oficina', 'Administración y sellos', 'Talonarios y sellos'];
    if (/cinta|resma|hoja|papel|caja archi|archivo|sobre/.test(t)) return ['Oficina', 'Papeles y cintas', 'Papeles y cintas'];
    if (/tijera|trincheta|corrector|sacapunta|goma/.test(t)) return ['Oficina', 'Corrección y corte', 'Tijeras y correctores'];
  }

  // Escritura
  if (/(lapicera|boligrafo|birome|lapiz|marcador|resaltador|felpon|fibr|roller|estilografo|portamina|mina)/.test(t)) {
    if (/lapicera|boligrafo|birome|roller|estilografo/.test(t)) return ['Escritura', 'Lapiceras y rollers', 'Lapiceras'];
    if (/resaltador|felpon|marcador/.test(t)) return ['Escritura', 'Resaltadores y marcadores', 'Resaltadores'];
    if (/lapiz|portamina|mina/.test(t)) return ['Escritura', 'Lápices y portaminas', 'Lápices negros'];
    return ['Escritura', 'Lapiceras y rollers', 'Varios'];
  }

  return ['Librería', 'Varios', 'Varios'];
}

// 3. Detectar marca
const MARCAS = [
  'Bic', 'Skycolor', 'Paper Mate', 'Dolche', 'Filgo', 'Maped', 'Simball', 'Pizzini',
  'Deli', 'Sifap', 'Sta', 'Ezco', 'Katana', 'Liggo', 'FW', 'Lobo', 'Triunfante',
  'Húsares', 'Éxito', 'América', 'Lapridá', 'Potosí', 'Playcolor', 'Olami',
  'Keyroad', 'Wero', 'Tiny', 'Medoro', 'BRW', 'Benabi', 'Eccole',
  'Multiscope', 'Cresko', 'Sabonis', 'Trabi', 'Solma', 'Party Time', 'Zeriño',
  'Todo Blu', 'Tuky', 'Pelikan', 'Stiko', 'Cablefix', 'Chamex', 'Avery', 'Pegasola',
  'Lolita', 'Koby', 'Vais', 'Introclub', 'Faber', 'Faber-Castell', 'Mis Hojas',
  'Trazo', 'Onix', 'Rivadavia', 'Luma', 'Copy', 'Memofix', 'Sanborns'
];

function detectarMarca(nombre, desc) {
  const texto = `${nombre} ${desc}`.toLowerCase();
  for (const m of MARCAS) {
    if (texto.includes(m.toLowerCase())) return m;
  }
  return 'Garabato';
}

// 4. Descripción autogenerada si falta o es genérica
function generarDescripcion(nombre, descOriginal, categoria) {
  const d = String(descOriginal || '').trim();
  if (d.length > 20 && d.toLowerCase() !== 'varios') return d;
  const cat = categoria[0];
  return `${nombre} de excelente calidad, ideal para uso escolar, de oficina y cotidiano. Categoría: ${cat}. Consultá disponibilidad y variedades en Librería Garabato.`;
}

// 5. Procesar filas
const stockInicial = {};
const mapeo = {};
const slugsUsados = new Set();
const categoriasCreadas = new Map();

let contador = 0;

for (const row of rows) {
  const nombreRaw = String(row['Nombre'] || '').trim();
  if (!nombreRaw) continue;

  contador++;
  const sku = `GAR-${String(contador).padStart(4, '0')}`;
  const title = limpiarNombre(nombreRaw);
  const priceRaw = parseFloat(String(row['Precio'] || '0').replace(',', '.'));
  const price = isNaN(priceRaw) ? 0 : priceRaw;

  const [category, subcategory, subsubcategory] = detectarCategoria(title, String(row['Descripción'] || ''));
  const brand = detectarMarca(title, String(row['Descripción'] || ''));
  const description = generarDescripcion(title, row['Descripción'], [category, subcategory]);

  let baseSlug = slugify(title) || sku.toLowerCase();
  let slug = baseSlug;
  let n = 2;
  while (slugsUsados.has(slug)) {
    slug = `${baseSlug}-${n++}`;
  }
  slugsUsados.add(slug);

  const esOferta = false;
  const esNovedad = /novedad|nuevo|glitter|pastel|fluo|metalizado/i.test(title);

  const md = `---
title: ${JSON.stringify(title)}
sku: ${JSON.stringify(sku)}
category: ${JSON.stringify(category)}
subcategory: ${JSON.stringify(subcategory)}
subsubcategory: ${JSON.stringify(subsubcategory)}
brand: ${JSON.stringify(brand)}
price: ${price}
consultarPrecio: ${price === 0 ? 'true' : 'false'}
offer: ${esOferta}
novedad: ${esNovedad}
image: ""
description: ${JSON.stringify(description)}
characteristics:
  - "Código: ${sku}"
  - "Rubro: ${category}"
  - "Subcategoría: ${subcategory}"
  - "Tipo: ${subsubcategory}"
${brand !== 'Garabato' ? `  - "Marca: ${brand}"` : ''}
---

${description}
`;

  fs.writeFileSync(path.join(ARTICULOS_DIR, `${slug}.md`), md, 'utf8');

  stockInicial[sku] = 10;
  mapeo[sku] = {
    nombreOriginalSyscorp: nombreRaw,
    nombreWeb: title,
    archivo: `${slug}.md`,
    precio: price,
    category,
    subcategory,
    subsubcategory,
  };

  if (!categoriasCreadas.has(category)) {
    categoriasCreadas.set(category, new Set());
  }
  categoriasCreadas.get(category).add(subcategory);
}

// 6. Generar categorías principales
for (const [category, subs] of categoriasCreadas.entries()) {
  const catSlug = slugify(category);
  const mdCat = `---
title: ${JSON.stringify(category)}
description: ${JSON.stringify(`Artículos de ${category}: ${Array.from(subs).join(', ')}.`)}
---

Artículos de ${category}.
`;
  fs.writeFileSync(path.join(CATEGORIAS_DIR, `${catSlug}.md`), mdCat, 'utf8');
}

// 7. Guardar stock.json y mapeo-syscorp.json
fs.writeFileSync(STOCK_JSON, JSON.stringify(stockInicial, null, 2), 'utf8');
fs.writeFileSync(MAPEO_JSON, JSON.stringify(mapeo, null, 2), 'utf8');

console.log(`✅ Importación completada:`);
console.log(`- ${contador} artículos generados en src/content/articulos/`);
console.log(`- ${categoriasCreadas.size} categorías generadas en src/content/categorias/`);
console.log(`- Stock inicial creado en src/data/stock.json`);
console.log(`- Mapeo Syscorp -> Web guardado en src/data/mapeo-syscorp.json`);