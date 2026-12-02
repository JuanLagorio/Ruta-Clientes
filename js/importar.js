// ── Importar las planillas de Excel de cada reparto ────────────────────────
// Recibe las filas de la hoja (arrays de celdas, como las da SheetJS con
// { header: 1 }) y devuelve la lista de clientes lista para la app.
//
// Las planillas no son todas iguales:
//  • El nombre a veces está en la columna A y a veces en la B (con "NOMBRE" arriba de la A).
//  • Las columnas de razón social y RUT cambian de lugar, y ahí mismo se anotan
//    cosas útiles: "*ABRE A LAS 9 HS*", "** 1 x mes**", "EL PINAR".
// Se queda con nombre, dirección, localidad, notas y teléfono. Razón social y RUT no van.

import { DIAS, limpiar, normalizar, sinTildes, tituloCaso, nombrePropio } from './util.js';

// Localidades que aparecen anotadas sueltas en una celda (no adentro de una dirección).
const LOCALIDADES = [
  'el pinar', 'lagomar', 'solymar', 'lomas de solymar', 'la tahona', 'las piedras', 'shangrila',
  'san jose de carrasco', 'atlantida', 'piriapolis', 'punta del este', 'maldonado', 'pando',
  'parque del plata', 'la floresta', 'salinas', 'neptunia', 'marindia', 'pinamar', 'la paz',
  'progreso', 'canelones', 'ciudad de la costa', 'colonia nicolich', 'barra de carrasco',
  'paso carrasco', 'carrasco', 'costa azul', 'san luis', 'las toscas', 'cuchilla alta',
  'la barra', 'manantiales', 'san carlos', 'pan de azucar', 'punta ballena', 'montevideo',
  'el bosque', 'medanos de solymar', 'el tesoro', 'portezuelo', 'la blanqueada'
].map(normalizar);

export function esLocalidad(texto) {
  return LOCALIDADES.includes(normalizar(texto));
}

const PALABRAS_ENCABEZADO = ['nombre', 'nombres', 'cliente', 'clientes'];

function texto(v) {
  if (v == null) return '';
  return limpiar(String(v));
}

// Separa lo que va entre asteriscos (notas) del resto.
// "Grazie Italia ** + 10,30HS.**" → { principal: "Grazie Italia", notas: ["+ 10,30HS."] }
// "PIZZERIA LUIGI*S" es un apóstrofo, no una nota → "PIZZERIA LUIGI'S"
export function separarNotas(s) {
  const t = String(s || '').replace(/(\p{L})\*(\p{L})/gu, "$1'$2").replace(/\*+/g, '*');
  const partes = t.split('*');
  const principal = limpiar(partes.filter((_, i) => i % 2 === 0).join(' '));
  const notas = partes.filter((_, i) => i % 2 === 1).map(limpiar).filter(Boolean);
  return { principal, notas };
}

// Celulares (09x xxx xxx, a veces sin el 0) y fijos (2xxx xxxx / 4xxx xxxx).
export function comoTelefono(v) {
  const d = String(v == null ? '' : v).replace(/[\s\-./]/g, '');
  if (!/^\d+$/.test(d)) return null;
  if (/^09\d{7}$/.test(d)) return d;
  if (/^9\d{7}$/.test(d)) return '0' + d;
  if (/^[24]\d{7}$/.test(d)) return d;
  return null;
}

// Celulares escritos adentro de un texto: "ana 099000001", "perez099000002".
const CEL_EN_TEXTO = /(^|\D)(0?9\d{7})(?!\d)/;

export function sacarTelefono(t) {
  const m = String(t || '').match(CEL_EN_TEXTO);
  if (!m) return { tel: null, resto: limpiar(t) };
  const tel = comoTelefono(m[2]);
  const resto = limpiar(String(t).replace(m[2], ' ')).replace(/^[\s:,.-]+|[\s:,.-]+$/g, '');
  return { tel, resto };
}

function esSoloNumero(v) {
  return /^[\d\s\-./]+$/.test(String(v == null ? '' : v).trim());
}

function rolColumna(t) {
  const n = normalizar(t);
  if (!n) return null;
  if (PALABRAS_ENCABEZADO.includes(n)) return 'nombre';
  if (n.startsWith('direcc')) return 'direccion';
  if (n.startsWith('razon')) return 'razon';
  if (n === 'rut') return 'rut';
  if (n === 'entrada' || n === 'salida') return 'hora';
  return 'otro';
}

// Fila de encabezado: la primera (de las 10 primeras) que dice NOMBRE o CLIENTE.
function buscarEncabezado(filas) {
  for (let i = 0; i < Math.min(filas.length, 10); i++) {
    const fila = filas[i] || [];
    if (fila.some((c) => PALABRAS_ENCABEZADO.includes(normalizar(c)))) return i;
  }
  return -1;
}

// ── Nombre de la ruta a partir del archivo y del título de la hoja ─────────
const DIAS_NORM = DIAS.map(normalizar);
const LUGARES_ZONA = [
  ['costadeoro', 'Ciudad de la Costa'],
  ['puntadeleste', 'Punta del Este'],
  ['piriapolis', ''],
  ['atlantida', '']
];

function sobrante(s) {
  // Saca "reparto", "rep.", "R1", el número de reparto y los días: queda el lugar.
  let t = sinTildes(String(s || '')).replace(/\.xlsx?$/i, '');
  t = t.replace(/\b(reparto|rep)\b\.?/gi, ' ').replace(/\br\s*\d\b/gi, ' ').replace(/\b\d\b/g, ' ');
  DIAS_NORM.forEach((d) => { t = t.replace(new RegExp('\\b' + d + '\\b', 'gi'), ' '); });
  t = t.replace(/[()]/g, ' ').replace(/^[\s\-.,]+|[\s\-.,]+$/g, '');
  return limpiar(t);
}

export function sugerirRuta(nombreArchivo, titulo) {
  const todo = sinTildes((nombreArchivo || '') + ' ' + (titulo || '')).toLowerCase();
  const m = todo.match(/\breparto\s*r?\s*(\d)\b/) || todo.match(/\br\s*(\d)\b/);
  const reparto = m ? Number(m[1]) : null;
  const palabras = todo.split(/[^a-z]+/);
  const dias = DIAS_NORM.map((d, i) => (palabras.includes(d) ? i : -1)).filter((i) => i >= 0);
  const delArchivo = sobrante(nombreArchivo);
  const delTitulo = sobrante(titulo);
  // "COSTA ORO" (archivo) está dentro de "COSTA DE ORO" (título): se usa el título, que es más completo.
  const palabrasDe = (s) => s.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const palabrasTitulo = palabrasDe(delTitulo);
  const archivoEnTitulo = !!delArchivo && palabrasDe(delArchivo).every((p) => palabrasTitulo.includes(p));
  const lugarCrudo = (!delArchivo || archivoEnTitulo ? delTitulo || delArchivo : delArchivo).replace(/\s*-\s*/g, '-');
  const lugar = lugarCrudo ? tituloCaso(lugarCrudo) : '';
  const nl = normalizar(lugar);
  const conZona = LUGARES_ZONA.find(([k]) => nl.includes(k));
  const zona = nombrePropio(conZona ? conZona[1] : 'Montevideo');
  const partes = [];
  if (reparto) partes.push('Reparto ' + reparto);
  dias.forEach((d) => partes.push(DIAS[d].charAt(0).toUpperCase() + DIAS[d].slice(1)));
  if (lugar) partes.push(lugar);
  return {
    nombre: partes.join(' · ') || limpiar(String(nombreArchivo || 'Ruta').replace(/\.xlsx?$/i, '')),
    reparto,
    dias,
    zona
  };
}

// ── Lectura de la hoja ─────────────────────────────────────────────────────
export function leerPlanilla(filas, nombreArchivo = '') {
  filas = (filas || []).map((f) => (Array.isArray(f) ? f : []));
  const iEnc = buscarEncabezado(filas);
  const avisos = [];
  if (iEnc < 0) {
    return { titulo: '', ruta: sugerirRuta(nombreArchivo, ''), clientes: [], avisos: ['No se encontró la fila de encabezado (NOMBRE / CLIENTE).'] };
  }

  const titulo = limpiar(filas.slice(0, iEnc).map((f) => f.map(texto).filter(Boolean).join(' ')).filter(Boolean).join(' '));
  const enc = filas[iEnc];
  let ultimaCol = 0;
  enc.forEach((c, i) => { if (texto(c)) ultimaCol = i; });
  const roles = [];
  for (let i = 0; i <= ultimaCol; i++) roles.push(rolColumna(texto(enc[i])));

  const iNombre = roles.indexOf('nombre');
  let iDir = roles.indexOf('direccion');
  if (iDir < 0) iDir = iNombre + 1;
  // Columnas con nombre: todas las que están antes de la dirección y no tienen otro rol
  // (cubre "NOMBRE | (vacía) | DIRECCION" y "(vacía) | NOMBRE | DIRECCION").
  const colsNombre = [];
  for (let i = 0; i < iDir; i++) if (roles[i] == null || roles[i] === 'nombre') colsNombre.push(i);
  if (!colsNombre.length) colsNombre.push(iNombre);
  const colsResto = [];
  for (let i = iDir + 1; i <= ultimaCol; i++) if (roles[i] !== 'hora') colsResto.push(i);

  const clientes = [];
  filas.slice(iEnc + 1).forEach((fila, k) => {
    const nFila = iEnc + k + 2; // número de fila como en Excel
    const notas = [];
    let zona = '';
    let tel = '';

    const anotar = (t) => {
      if (!t) return;
      const st = sacarTelefono(t);
      if (st.tel) {
        if (!tel) { tel = st.tel; t = st.resto; } // "*099000003*" → teléfono; "perez099000002" → teléfono + nota "perez"
        if (!t) return;
      }
      if (!zona && esLocalidad(t)) zona = tituloCaso(t);
      else if (!notas.some((n) => normalizar(n) === normalizar(t))) notas.push(t);
    };

    // Nombre (puede haber uno en A y otro en B)
    const nombres = [];
    colsNombre.forEach((i) => {
      const t = texto(fila[i]);
      if (!t || PALABRAS_ENCABEZADO.includes(normalizar(t))) return;
      const tel1 = esSoloNumero(t) ? comoTelefono(t) : null;
      if (tel1) { tel = tel || tel1; return; }
      const { principal, notas: ns } = separarNotas(t);
      if (principal) {
        nombres.push(principal);
        ns.forEach(anotar);
      } else if (ns.length) {
        // "*Carniceria Marcat xLa Familia*": todo entre asteriscos, igual es el nombre
        nombres.push(ns[0]);
        ns.slice(1).forEach(anotar);
      }
    });
    const distintos = [];
    // La columna de más a la derecha manda (es la "oficial"); la otra suele ser una anotación.
    nombres.reverse().forEach((n) => {
      const nn = normalizar(n);
      const igual = distintos.findIndex((d) => {
        const dn = normalizar(d);
        return dn === nn || dn.includes(nn) || nn.includes(dn);
      });
      if (igual < 0) distintos.push(n);
      else if (normalizar(n).length > normalizar(distintos[igual]).length) distintos[igual] = n;
    });

    // Dirección (a veces trae un teléfono o una nota)
    let direccion = '';
    const tDir = texto(fila[iDir]);
    if (tDir) {
      if (esSoloNumero(tDir)) {
        const t = comoTelefono(tDir);
        if (t) tel = tel || t;
      } else {
        const { principal, notas: ns } = separarNotas(tDir);
        if (esLocalidad(principal)) zona = tituloCaso(principal); // "SALINAS": es la localidad, no la dirección
        else direccion = principal;
        ns.forEach(anotar);
      }
    }

    // Resto de las columnas: solo notas (*…*), localidades y teléfonos. Razón social y RUT no van.
    colsResto.forEach((i) => {
      const t = texto(fila[i]);
      if (!t) return;
      if (esSoloNumero(t)) {
        const t2 = comoTelefono(t);
        if (t2) tel = tel || t2;
        return;
      }
      const { principal, notas: ns } = separarNotas(t);
      ns.forEach(anotar);
      if (!principal) return;
      if (esLocalidad(principal)) { if (!zona) zona = tituloCaso(principal); return; }
      // Razón social no va… salvo que traiga un teléfono (suele ser el contacto).
      if (sacarTelefono(principal).tel) anotar(principal);
    });

    if (!distintos.length) {
      if (direccion || notas.length) avisos.push('Fila ' + nFila + ': tiene dirección o notas pero no nombre, no se importa (' + (direccion || notas[0]) + ').');
      return;
    }
    if (distintos.length > 1) {
      avisos.push('Fila ' + nFila + ': tenía dos nombres (' + distintos.join(' / ') + '). Revisalo después de importar.');
    }
    clientes.push({
      nombre: nombrePropio(distintos.join(' / ')),
      direccion: nombrePropio(direccion),
      zona: nombrePropio(zona),
      nota: notas.join(' · '),
      tel
    });
  });

  return { titulo, ruta: sugerirRuta(nombreArchivo, titulo), clientes, avisos };
}

// Compara con los clientes que ya tiene la ruta (por nombre, sin tildes ni mayúsculas).
export function marcarRepetidos(nuevos, existentes) {
  const ya = new Set(Object.values(existentes || {}).filter((c) => c && !c.baja).map((c) => normalizar(c.nombre)));
  return nuevos.map((c) => ({ ...c, repetido: ya.has(normalizar(c.nombre)) }));
}
