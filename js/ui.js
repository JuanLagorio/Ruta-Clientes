// ── Piezas de interfaz compartidas ─────────────────────────────────────────
import { esc } from './util.js';

export function ico(nombre, clase = '') {
  return '<svg class="ico ' + clase + '" aria-hidden="true"><use href="#i-' + nombre + '"/></svg>';
}

let toastTimer;
export function toast(msg, tipo = '', ms = 3200) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast visible ' + tipo;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, ms);
}

export function pildora(texto, tono = 'neutro', icono = 'info') {
  return '<span class="pildora pildora-' + tono + '">' + ico(icono) + '<span>' + esc(texto) + '</span></span>';
}

// ── Diálogo (en lugar de alert/confirm del navegador) ──────────────────────
// validar(cuerpo, valor): devuelve un texto de error para no cerrar, o nada.
export function dialogo({ titulo, html, botones = [{ texto: 'Cerrar', valor: null, clase: 'btn-sec' }], ancho = '', alAbrir, validar }) {
  const d = document.getElementById('dialogo');
  d.className = 'dialogo ' + ancho;
  d.innerHTML =
    '<form method="dialog" class="dialogo-in" novalidate>' +
      '<div class="dialogo-cab"><h2>' + esc(titulo) + '</h2>' +
        '<button value="" class="btn-icono" aria-label="Cerrar" formnovalidate>' + ico('cerrar') + '</button></div>' +
      '<div class="dialogo-cuerpo">' + html + '<p class="dialogo-error" role="alert"></p></div>' +
      '<div class="dialogo-pie">' +
        botones.map((b, i) => '<button value="' + i + '" class="btn ' + (b.clase || 'btn-sec') + '">' + esc(b.texto) + '</button>').join('') +
      '</div>' +
    '</form>';
  const form = d.querySelector('form');
  const cuerpo = d.querySelector('.dialogo-cuerpo');
  form.addEventListener('submit', (e) => {
    const i = e.submitter ? e.submitter.value : '';
    const b = i === '' ? null : botones[Number(i)];
    if (!b || !validar || b.validar === false) return;
    const error = validar(cuerpo, b.valor);
    if (error) {
      e.preventDefault();
      d.querySelector('.dialogo-error').textContent = error;
    }
  });
  return new Promise((resolve) => {
    d.addEventListener('close', function alCerrar() {
      d.removeEventListener('close', alCerrar);
      const i = d.returnValue;
      resolve(i === '' || i == null ? null : botones[Number(i)].valor);
    });
    d.returnValue = '';
    d.showModal();
    if (alAbrir) alAbrir(cuerpo, d);
  });
}

export function confirmar(titulo, texto, si = 'Sí, seguir', clase = 'btn-primario') {
  return dialogo({
    titulo,
    html: '<p>' + texto + '</p>',
    botones: [
      { texto: 'Cancelar', valor: false, clase: 'btn-sec' },
      { texto: si, valor: true, clase }
    ]
  }).then((v) => v === true);
}

// ── Cargar librerías de afuera solo cuando hacen falta (mapa, Excel) ──────
const cargados = new Map();
export function cargarScript(src) {
  if (!cargados.has(src)) {
    cargados.set(src, new Promise((ok, mal) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = () => { cargados.delete(src); mal(new Error('No se pudo cargar ' + src)); };
      document.head.appendChild(s);
    }));
  }
  return cargados.get(src);
}

export function cargarCss(href) {
  if (document.querySelector('link[href="' + href + '"]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = href;
  document.head.appendChild(l);
}
