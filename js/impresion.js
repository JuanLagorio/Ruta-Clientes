// ── Hojas oficio: ajustar para que entren en una página e imprimir ─────────
// Cada hoja va siempre en una sola hoja oficio (216 × 330 mm), ocupándola toda:
//  • Si sobra lugar, se agranda todo (la letra también, hasta ESCALA_MAX).
//  • Si no entra, se achica todo lo justo.
//  • Lo que quede libre se reparte estirando los renglones (hasta 9 mm), para
//    escribir cómodo.
// Siempre ocupa el ancho de la hoja. Se usa igual en la vista previa (que es la
// página tal cual sale) y al imprimir.

const MM = 96 / 25.4; // píxeles por milímetro
export const OFICIO = { ancho: 216, alto: 330, margen: 8 }; // mm; mismo @page que app.css
const ANCHO = (OFICIO.ancho - 2 * OFICIO.margen) * MM;
const ALTO = (OFICIO.alto - 2 * OFICIO.margen) * MM * 0.99; // 3 mm de aire, por las dudas
const FILA_MAX = 9 * MM;
const ESCALA_MIN = 0.4;
const ESCALA_MAX = 1.5; // la letra de la lista llega a unos 12,5 pt

// El mayor valor entre min y max para el que sirve(valor) da true (sirve tiene que
// ser "monótona": si sirve un valor, sirven todos los menores).
export function mayorQueSirve(sirve, min, max, pasos = 12) {
  if (sirve(max)) return max;
  if (!sirve(min)) return min;
  let lo = min;
  let hi = max;
  for (let i = 0; i < pasos; i++) {
    const m = (lo + hi) / 2;
    if (sirve(m)) lo = m;
    else hi = m;
  }
  return lo;
}

// Devuelve la escala que quedó (1 = tamaño normal; más de 1 = letra agrandada).
//
// Cómo se mide: con el zoom puesto (los bordes y renglones no se achican en
// proporción exacta). Y como el papel se arma sin el escalado de pantalla de
// Windows (125 %, 150 %…) que cambia esos redondeos, se mide con zoom
// x / devicePixelRatio, que redondea igual que el papel, y se pasa a px de papel.
// Sin eso, con pantalla al 150 % un reparto de 87 clientes salía en dos hojas.
export function ajustarHoja(hoja) {
  if (!hoja) return 1;
  const tabla = hoja.querySelector('.hoja-tabla');
  const dpr = window.devicePixelRatio || 1;
  const fila = (h) => { if (tabla) tabla.style.setProperty('--alto-fila', h > 0 ? h + 'px' : 'auto'); };
  const escala = (x) => { hoja.style.width = ANCHO / x + 'px'; hoja.style.zoom = String(x / dpr); };
  const cabe = () => hoja.getBoundingClientRect().height * dpr <= ALTO;
  fila(0);
  const k = mayorQueSirve((x) => { escala(x); return cabe(); }, ESCALA_MIN, ESCALA_MAX, 14);
  escala(k);
  // Si todavía sobra lugar (la letra llegó al máximo, o agrandarla un poco más
  // pasaba nombres a dos líneas y no entraba), se estiran los renglones hasta
  // llenar la hoja. El alto va antes del zoom: FILA_MAX / k queda en FILA_MAX en el papel.
  if (tabla && cabe()) fila(mayorQueSirve((h) => { fila(h); return cabe(); }, 0, FILA_MAX / k));
  hoja.style.zoom = String(k);
  hoja.dataset.escala = String(k);
  return k;
}

// Espera el logo y las letras, para medir bien y que no salga la hoja sin logo.
export async function esperarRecursos(contenedor) {
  const imgs = [...contenedor.querySelectorAll('img')].filter((i) => !i.complete);
  await Promise.all(imgs.map((i) => new Promise((ok) => {
    i.addEventListener('load', ok, { once: true });
    i.addEventListener('error', ok, { once: true });
  })));
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
}

export function tituloImpresion(ruta, fecha) {
  const [y, m, d] = fecha.split('-');
  return 'Hoja ' + ruta.nombre.replace(/[·/\\]/g, '-') + ' ' + d + '-' + m + '-' + y;
}

// Imprime una o varias hojas (cada una en su página). En la ventana de impresión
// se puede elegir "Guardar como PDF": el nombre sugerido es `titulo`.
export async function imprimirHojas(htmls, titulo) {
  const cont = document.getElementById('impresion');
  cont.innerHTML = htmls.join('');
  cont.classList.add('midiendo'); // armada fuera de la pantalla, con el ancho de la hoja
  await esperarRecursos(cont);
  cont.querySelectorAll('.hoja').forEach(ajustarHoja);
  cont.classList.remove('midiendo');
  const antes = document.title;
  document.title = titulo;
  window.print();
  setTimeout(() => { document.title = antes; }, 500);
}
