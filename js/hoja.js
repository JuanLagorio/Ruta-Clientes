// ── La hoja impresa de un reparto ──────────────────────────────────────────
// Lo que se lleva el repartidor: casilla para tachar, cliente, dirección, las
// notas y el pedido ya escrito en su renglón (no hay recuadro aparte arriba),
// y una columna en blanco para comentarios.
// Sin razón social ni RUT. Va en una hoja oficio: renglones de una línea, como
// las planillas de Excel (el ajuste para que entre está en js/impresion.js).

import { resumen } from './recorrido.js';
import { esc, fechaLarga, capitalizar, plural } from './util.js';

function direccion(c) {
  return [c.direccion, c.zona].filter(Boolean).join(' · ');
}

export function hojaHTML({ ruta, fecha, renglones }) {
  const r = resumen(renglones);

  const cabecera =
    '<header class="hoja-cab">' +
      '<img src="icons/logo-donasol.jpg" alt="Doña Sol" class="hoja-logo" />' +
      '<div class="hoja-titulo"><h1>' + esc(ruta.nombre) + '</h1><p>' + esc(capitalizar(fechaLarga(fecha))) + '</p></div>' +
      '<div class="hoja-datos">' +
        '<span>Repartidor: <i></i></span>' +
        '<span>' + plural(r.total, 'cliente', 'clientes') + (r.conPedido ? ' · ' + plural(r.conPedido, 'pedido', 'pedidos') : '') + '</span>' +
      '</div>' +
    '</header>';

  const filas = renglones.map((x) => {
    const c = x.cliente;
    return '<tr class="' + (x.pedidos.length ? 'con-pedido' : '') + '">' +
      '<td class="h-check"><span class="casilla"></span></td>' +
      '<td class="h-n">' + x.n + '</td>' +
      '<td class="h-cliente"><b>' + esc(c.nombre) + '</b>' +
        (x.tipo === 'pedido' ? ' <span class="hoja-nuevo">nuevo</span>' : '') +
        (c.nota ? '<span class="h-nota"> · ' + esc(c.nota) + '</span>' : '') +
        x.pedidos.map((p) => '<span class="h-pedido">PEDIDO: ' + esc(p.detalle || '') + '</span>').join('') +
      '</td>' +
      '<td class="h-dir">' + esc(direccion(c)) + '</td>' +
      '<td class="h-coment"></td>' +
    '</tr>';
  }).join('');

  return '<article class="hoja">' + cabecera +
    (renglones.length
      ? '<table class="hoja-tabla"><thead><tr><th class="h-check" aria-label="Visitado">✓</th><th class="h-n">#</th><th class="h-cliente">Cliente</th><th class="h-dir">Dirección</th><th class="h-coment">Comentario</th></tr></thead>' +
        '<tbody>' + filas + '</tbody></table>'
      : '<p class="hoja-vacia">Esta ruta no tiene clientes cargados.</p>') +
  '</article>';
}
