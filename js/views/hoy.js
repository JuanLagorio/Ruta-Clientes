// ── Inicio: las hojas del día ──────────────────────────────────────────────
// Las rutas que salen ese día, con cuántos clientes y pedidos tienen, para
// ver la hoja o imprimirla (una o todas juntas).

import { armarHoja, resumen } from '../recorrido.js';
import { hojaHTML } from '../hoja.js';
import { imprimirHojas, tituloImpresion } from '../impresion.js';
import { ico, pildora } from '../ui.js';
import { esc, fechaLarga, hoyISO, sumarDias, diaSemana, capitalizar, DIAS, plural, nombreDias } from '../util.js';

export const NOMBRE = 'hoy';

export async function render({ app, main, params }) {
  const hoy = hoyISO();
  const fecha = params.fecha || hoy;
  const dow = diaSemana(fecha);
  const rutas = app.rutas();

  const clientes = new Map(); // rutaId → clientes
  const subsRuta = new Map();
  let pedidos = null;

  main.innerHTML =
    '<div class="vista vista-hoy">' +
      '<header class="encabezado">' +
        '<div>' +
          '<div class="antetitulo">' + (fecha === hoy ? 'Hoy' : fecha < hoy ? 'Día pasado' : 'Próximo día') + '</div>' +
          '<h1>' + esc(capitalizar(fechaLarga(fecha))) + '</h1>' +
        '</div>' +
        '<div class="selector-fecha">' +
          '<a class="btn-icono" href="#/hoy/' + sumarDias(fecha, -1) + '" aria-label="Día anterior">' + ico('atras') + '</a>' +
          '<input type="date" id="hoy-fecha" value="' + fecha + '" aria-label="Elegir día" />' +
          '<a class="btn-icono" href="#/hoy/' + sumarDias(fecha, 1) + '" aria-label="Día siguiente">' + ico('adelante') + '</a>' +
          (fecha !== hoy ? '<a class="btn btn-sec btn-chico" href="#/">Hoy</a>' : '') +
        '</div>' +
      '</header>' +
      '<div id="hoy-cuerpo"></div>' +
    '</div>';

  main.querySelector('#hoy-fecha').addEventListener('change', (e) => {
    if (e.target.value) location.hash = e.target.value === hoy ? '#/' : '#/hoy/' + e.target.value;
  });

  const cuerpo = main.querySelector('#hoy-cuerpo');
  if (!rutas.length) {
    cuerpo.innerHTML = '<div class="vacio">' + ico('camion') + '<h2>Todavía no hay rutas</h2>' +
      '<p>Empezá importando las planillas de Excel de cada reparto: la app arma las rutas con sus clientes.</p>' +
      '<p><a class="btn btn-primario" href="#/importar">' + ico('subir') + 'Importar planillas</a></p></div>';
    return;
  }

  // Salen ese día: las que tienen ese día fijo, más las que tienen pedidos anotados para ese día.
  function rutasDelDia() {
    const conPedidos = new Set(Object.values(pedidos || {}).filter((p) => p && p.rutaId).map((p) => p.rutaId));
    return rutas.filter((r) => (r.dias || []).includes(dow) || conPedidos.has(r.id));
  }

  function asegurarSuscripciones() {
    rutasDelDia().forEach((r) => {
      if (subsRuta.has(r.id)) return;
      subsRuta.set(r.id, app.store.escucharRuta(r.id, (doc) => { clientes.set(r.id, doc.clientes || {}); pintar(); }, (e) => app.alError(e)));
    });
  }

  function renglonesDe(r) {
    return armarHoja({ clientes: clientes.get(r.id), pedidos, rutaId: r.id });
  }

  function pintar() {
    if (pedidos === null) return;
    asegurarSuscripciones();
    const delDia = rutasDelDia();
    const ids = new Set(delDia.map((r) => r.id));
    const otras = rutas.filter((r) => !ids.has(r.id));
    const listas = delDia.every((r) => clientes.has(r.id));

    let html = '<div class="fila-titulo"><h2 class="titulo-seccion">' +
      (delDia.length ? 'Hojas del ' + DIAS[dow] : 'Ninguna ruta sale los ' + DIAS[dow]) + '</h2>' +
      (delDia.length > 1 ? '<button type="button" class="btn btn-primario" id="hoy-todas"' + (listas ? '' : ' disabled') + '>' + ico('imprimir') + 'Imprimir las ' + delDia.length + '</button>' : '') +
      '</div>';

    if (delDia.length) {
      html += '<div class="grilla-rutas">' + delDia.map((r) => {
        const href = '#/hoja/' + fecha + '/' + encodeURIComponent(r.id);
        if (!clientes.has(r.id)) {
          return '<div class="tarjeta-ruta"><div class="tr-cab"><h3>' + ico('camion') + esc(r.nombre) + '</h3></div><p class="sutil">Cargando…</p></div>';
        }
        const res = resumen(renglonesDe(r));
        return '<div class="tarjeta-ruta">' +
          '<div class="tr-cab"><h3>' + ico('camion') + esc(r.nombre) + '</h3>' +
            (res.conPedido ? pildora(plural(res.conPedido, 'pedido', 'pedidos'), 'aviso', 'pedido') : '') + '</div>' +
          '<div class="tr-datos"><span>' + ico('clientes', 'ico-chico') + plural(res.total, 'cliente', 'clientes') + '</span>' +
            (res.nuevos ? '<span class="txt-pedido">' + plural(res.nuevos, 'cliente nuevo', 'clientes nuevos') + ' por pedido</span>' : '') +
            (!(r.dias || []).includes(dow) ? '<span>' + ico('alerta', 'ico-chico') + 'Sale los ' + esc(nombreDias(r.dias)) + '; aparece por un pedido</span>' : '') +
          '</div>' +
          '<div class="tr-botones">' +
            '<a class="btn btn-sec" href="' + href + '">Ver hoja</a>' +
            '<button type="button" class="btn btn-primario" data-imprimir="' + esc(r.id) + '">' + ico('imprimir') + 'Imprimir</button>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>';
    } else {
      html += '<p class="sutil">Si igual sale alguna, elegila de la lista de abajo.</p>';
    }

    if (otras.length) {
      html += '<details class="bloque otras-rutas"' + (delDia.length ? '' : ' open') + '><summary><h2>Otras rutas</h2><span class="sutil">' + otras.length + '</span></summary>' +
        '<ul class="lista-simple">' +
        otras.map((r) => '<li><a href="#/hoja/' + fecha + '/' + encodeURIComponent(r.id) + '"><span>' + esc(r.nombre) + '</span><span class="sutil chico">' + esc(nombreDias(r.dias)) + '</span>' + ico('adelante') + '</a></li>').join('') +
        '</ul></details>';
    }
    cuerpo.innerHTML = html;
  }

  function imprimirRutas(lista, titulo) {
    imprimirHojas(lista.map((r) => hojaHTML({ ruta: r, fecha, renglones: renglonesDe(r) })), titulo);
  }

  cuerpo.addEventListener('click', (e) => {
    const una = e.target.closest('[data-imprimir]');
    if (una) {
      const r = app.ruta(una.dataset.imprimir);
      if (r && clientes.has(r.id)) imprimirRutas([r], tituloImpresion(r, fecha));
      return;
    }
    if (e.target.closest('#hoy-todas')) {
      const [y, m, d] = fecha.split('-');
      imprimirRutas(rutasDelDia().filter((r) => clientes.has(r.id)), 'Hojas de reparto ' + d + '-' + m + '-' + y);
    }
  });

  const bajas = [app.store.escucharPedidos(fecha, (p) => { pedidos = p || {}; pintar(); }, (e) => app.alError(e))];
  return () => {
    bajas.forEach((f) => f && f());
    subsRuta.forEach((f) => f && f());
  };
}
