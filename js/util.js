// ── Utilidades generales (fechas, texto) ───────────────────────────────────

export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const pad = (n) => String(n).padStart(2, '0');

// Fechas siempre como 'AAAA-MM-DD' en hora local (Uruguay).
export function hoyISO() {
  return aISO(new Date());
}

export function aISO(d) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

export function deISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function sumarDias(iso, n) {
  const d = deISO(iso);
  d.setDate(d.getDate() + n);
  return aISO(d);
}

export function diaSemana(iso) {
  return deISO(iso).getDay();
}

export function fechaLarga(iso) {
  const d = deISO(iso);
  return DIAS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()];
}

export function fechaCorta(iso) {
  const d = deISO(iso);
  return DIAS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + '/' + (d.getMonth() + 1);
}

export function horaAhora(d = new Date()) {
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}

// Primera fecha desde "desde" (incluida) en la que sale una ruta con esos días.
export function proximaFecha(dias, desde) {
  if (!Array.isArray(dias) || !dias.length) return desde;
  for (let i = 0; i < 7; i++) {
    const f = sumarDias(desde, i);
    if (dias.includes(diaSemana(f))) return f;
  }
  return desde;
}

export function nombreDias(dias) {
  if (!Array.isArray(dias) || !dias.length) return 'sin día fijo';
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => dias.includes(d)).map((d) => DIAS[d]).join(', ');
}

// ── Texto ──────────────────────────────────────────────────────────────────
export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function sinTildes(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Para comparar nombres: sin tildes, sin mayúsculas, sin signos.
export function normalizar(s) {
  return sinTildes(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export function limpiar(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
}

export function capitalizar(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y']);

// "EL PINAR " → "El Pinar", "COSTA DE ORO" → "Costa de Oro"
export function tituloCaso(s) {
  return limpiar(s).toLowerCase().split(' ').map((p, i) =>
    i > 0 && MINUSCULAS.has(p) ? p : p.replace(/(^|[-/(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
  ).join(' ');
}

// Nombres, direcciones y localidades: todo en minúscula y la primera letra de cada palabra en mayúscula.
// "PANADERIA LUXEMBURGO" → "Panaderia Luxemburgo", "bar arocena (LA TAHONA)" → "Bar Arocena (La Tahona)",
// "YUDA'S 2" → "Yuda's 2" (después del apóstrofo no va mayúscula), "AV.CALCAGNO" → "Av.Calcagno".
export function nombrePropio(s) {
  return limpiar(s).toLowerCase().replace(/(^|[\s(\/\-"“.,])(\p{L})/gu, (m, antes, letra) => antes + letra.toUpperCase());
}

export function slug(s) {
  return sinTildes(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'ruta';
}

export function plural(n, uno, varios) {
  return n + ' ' + (n === 1 ? uno : varios);
}

// ── Varios ─────────────────────────────────────────────────────────────────
export function debounce(fn, ms) {
  let t;
  const f = (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  f.cancelar = () => clearTimeout(t);
  return f;
}

export function idAleatorio(prefijo) {
  return prefijo + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 7);
}

export function diaId(fecha, rutaId) {
  return fecha + '_' + rutaId;
}
