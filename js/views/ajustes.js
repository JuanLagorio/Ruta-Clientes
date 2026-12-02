// ── Ajustes ────────────────────────────────────────────────────────────────
import { ico, confirmar } from '../ui.js';
import { esc } from '../util.js';

export const NOMBRE = 'ajustes';
const CLAVE_TEMA = 'donasol_ruta_tema';

export async function render({ app, main }) {
  let tema = null;
  try { tema = localStorage.getItem(CLAVE_TEMA); } catch (e) { /* nada */ }
  const prueba = app.store.modo === 'prueba';

  main.innerHTML =
    '<div class="vista vista-ajustes">' +
      '<header class="encabezado"><div><h1>Ajustes</h1></div></header>' +
      '<section class="bloque"><h2>Pantalla</h2>' +
        '<div class="segmentado" role="radiogroup" aria-label="Colores">' +
          [['', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([v, t]) =>
            '<label><input type="radio" name="tema" value="' + v + '"' + ((tema || '') === v ? ' checked' : '') + ' /><span>' + t + '</span></label>').join('') +
        '</div>' +
        '<p class="sutil chico">La hoja impresa sale siempre en blanco, elijas lo que elijas.</p>' +
      '</section>' +
      (prueba
        ? '<section class="bloque"><h2>Modo prueba</h2>' +
            '<p>Los datos son de ejemplo y quedan solo en este equipo.</p>' +
            '<p><button type="button" class="btn btn-sec" id="aj-reset">' + ico('borrar') + 'Volver a los datos de ejemplo</button></p>' +
          '</section>'
        : '') +
      '<section class="bloque"><h2>Cuenta</h2>' +
        '<p>' + (prueba ? 'Modo prueba (sin cuenta).' : 'Entraste como <b>' + esc(app.store.usuario) + '</b>.') + '</p>' +
        '<button type="button" class="btn btn-sec" id="aj-salir">' + ico('salir') + (prueba ? 'Salir del modo prueba' : 'Cerrar sesión') + '</button>' +
      '</section>' +
    '</div>';

  main.querySelectorAll('input[name="tema"]').forEach((r) => r.addEventListener('change', () => {
    const v = r.value;
    try { v ? localStorage.setItem(CLAVE_TEMA, v) : localStorage.removeItem(CLAVE_TEMA); } catch (e) { /* nada */ }
    if (v) document.documentElement.dataset.theme = v;
    else delete document.documentElement.dataset.theme;
  }));
  const reset = main.querySelector('#aj-reset');
  if (reset) reset.onclick = async () => {
    if (await confirmar('Datos de ejemplo', '¿Borrar lo que hiciste en el modo prueba y volver a los datos de ejemplo?', 'Sí, volver')) {
      await app.store.borrarTodo();
      location.hash = '';
      location.reload();
    }
  };
  main.querySelector('#aj-salir').onclick = () => app.salir();
}
