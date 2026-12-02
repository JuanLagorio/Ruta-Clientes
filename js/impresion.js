// ── Hojas oficio: ajustar para que entren en una página e imprimir ─────────
// Cada hoja va siempre en una sola hoja oficio (216 × 330 mm):
//  • Si sobra lugar, los renglones se agrandan (hasta 9 mm) para escribir cómodo.
//  • Si no entra, se achica todo lo justo, y se ensancha para seguir ocupando
//    el ancho de la hoja.
// Se usa igual en la vista previa (que es la página tal cual sale) y al imprimir.

const MM = 96 / 25.4; // píxeles por milímetro
export const OFICIO = { ancho: 216, alto: 330, margen: 8 }; // mm; mismo @page que app.css
const ANCHO = (OFICIO.ancho - 2 * OFICIO.margen) * MM;
const ALTO = (OFICIO.alto - 2 * OFICIO.margen) * MM * 0.98; // un poco de aire: la impresora no mide igual que la pantalla
const FILA_MAX = 9 * MM;
const ESCALA_MIN = 0.4;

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

// Devuelve la escala que quedó (1 = tamaño normal).
export function ajustarHoja(hoja) {
  if (!hoja) return 1;
  const tabla = hoja.querySelector('.hoja-tabla');
  const alto = () => hoja.getBoundingClientRect().height;
  const fila = (h) => { if (tabla) tabla.style.setProperty('--alto-fila', h > 0 ? h + 'px' : 'auto'); };
  hoja.style.zoom = '';
  hoja.style.width = ANCHO + 'px';
  fila(0);
  if (alto() <= ALTO) {
    if (tabla) fila(mayorQueSirve((h) => { fila(h); return alto() <= ALTO; }, 0, FILA_MAX));
    hoja.dataset.escala = '1';
    return 1;
  }
  const k = mayorQueSirve((x) => { hoja.style.width = ANCHO / x + 'px'; return alto() * x <= ALTO; }, ESCALA_MIN, 1);
  hoja.style.width = ANCHO / k + 'px';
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
