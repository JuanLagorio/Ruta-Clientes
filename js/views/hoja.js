// ── Vista previa e impresión de la hoja de un reparto ──────────────────────
import { armarHoja, resumen } from '../recorrido.js';
import { hojaHTML } from '../hoja.js';
import { ajustarHoja, esperarRecursos, imprimirHojas, tituloImpresion } from '../impresion.js';
import { editarPedido } from './pedidos.js';
import { ico } from '../ui.js';
import { esc, fechaLarga, hoyISO, sumarDias, capitalizar, plural } from '../util.js';

export const NOMBRE = 'hoja';

export async function render({ app, main, params }) {
  const { fecha, rutaId } = params;
  const ruta = app.ruta(rutaId);
  const volver = fecha === hoyISO() ? '#/' : '#/hoy/' + fecha;
  if (!ruta) {
    main.innerHTML = '<div class="vacio">' + ico('alerta') + '<h2>Esa ruta no existe</h2><p><a class="enlace" href="' + volver + '">Volver</a></p></div>';
    return;
  }
  let clientes = null;
  let pedidos = null;
  const base = '#/hoja/';

  main.innerHTML =
    '<div class="vista vista-hoja">' +
      '<header class="encabezado">' +
        '<div>' +
          '<a href="' + volver + '" class="volver">' + ico('atras') + 'Hojas del día</a>' +
          '<div class="antetitulo">' + esc(capitalizar(fechaLarga(fecha))) + '</div>' +
          '<h1>' + esc(ruta.nombre) + '</h1>' +
          '<p class="sub" id="hj-sub"></p>' +
        '</div>' +
        '<div class="acciones acciones-envuelven">' +
          '<a class="btn-icono" href="' + base + sumarDias(fecha, -1) + '/' + encodeURIComponent(rutaId) + '" aria-label="Día anterior">' + ico('atras') + '</a>' +
          '<a class="btn-icono" href="' + base + sumarDias(fecha, 1) + '/' + encodeURIComponent(rutaId) + '" aria-label="Día siguiente">' + ico('adelante') + '</a>' +
          '<button type="button" class="btn btn-sec" id="hj-pedido">' + ico('pedido') + 'Agregar pedido</button>' +
          '<a class="btn btn-sec" href="#/clientes/' + encodeURIComponent(rutaId) + '">' + ico('clientes') + 'Clientes</a>' +
          '<button type="button" class="btn btn-primario" id="hj-imprimir">' + ico('imprimir') + 'Imprimir</button>' +
        '</div>' +
      '</header>' +
      '<div class="papel-marco"><div class="papel" id="hj-papel"><p class="sutil">Cargando…</p></div></div>' +
    '</div>';

  let html = '';
  let texto = '';
  let vez = 0;

  // La vista previa es la hoja oficio tal cual sale: se ajusta igual que al imprimir.
  function ajustar() {
    const k = ajustarHoja(main.querySelector('#hj-papel .hoja'));
    main.querySelector('#hj-sub').textContent = texto + ' · ' +
      'entra en una hoja oficio' + (Math.round(k * 100) !== 100 ? ' con la letra al ' + Math.round(k * 100) + ' %' : '') +
      // En Windows "Oficio" es el Legal (216 × 356); el oficio de acá es "8 5x13in".
      ' (al imprimir, elegí el papel «8 5x13in», no «Oficio», que en Windows es más largo)';
  }

  function pintar() {
    if (clientes === null || pedidos === null) return;
    const renglones = armarHoja({ clientes, pedidos, rutaId });
    const r = resumen(renglones);
    texto = plural(r.total, 'cliente', 'clientes') +
      (r.conPedido ? ' · ' + plural(r.conPedido, 'con pedido', 'con pedido') : ' · sin pedidos') +
      (r.nuevos ? ' (' + plural(r.nuevos, 'cliente nuevo', 'clientes nuevos') + ')' : '');
    html = hojaHTML({ ruta, fecha, renglones });
    const papel = main.querySelector('#hj-papel');
    papel.innerHTML = html;
    ajustar();
    const esta = ++vez;
    esperarRecursos(papel).then(() => { if (esta === vez && papel.isConnected) ajustar(); });
  }

  main.querySelector('#hj-imprimir').onclick = () => { if (html) imprimirHojas([html], tituloImpresion(ruta, fecha)); };
  main.querySelector('#hj-pedido').onclick = () => editarPedido(app, { fecha, rutaId });

  const err = (e) => app.alError(e);
  const bajas = [
    app.store.escucharRuta(rutaId, (doc) => { clientes = doc.clientes || {}; pintar(); }, err),
    app.store.escucharPedidos(fecha, (p) => { pedidos = p || {}; pintar(); }, err)
  ];
  return () => bajas.forEach((f) => f && f());
}
