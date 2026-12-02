// ── Pedidos (oficina) ──────────────────────────────────────────────────────
// Lo que antes se anotaba a mano en la planilla impresa: un cliente (de la
// ruta o uno nuevo) con lo que pidió, para un día. Sale escrito en la hoja
// impresa de ese reparto, y si es un cliente nuevo, como un renglón más.

import { clientesActivos } from '../recorrido.js';
import { insertarCliente, opcionesPosicion } from '../acciones.js';
import { ico, toast, dialogo, confirmar } from '../ui.js';
import { esc, fechaLarga, fechaCorta, hoyISO, sumarDias, diaSemana, capitalizar, normalizar, idAleatorio, limpiar, proximaFecha, nombreDias, plural, nombrePropio } from '../util.js';

export const NOMBRE = 'pedidos';

export async function render({ app, main, params }) {
  const hoy = hoyISO();
  const fecha = params.fecha || hoy;
  let pedidos = null;
  let proximos = [];

  main.innerHTML =
    '<div class="vista vista-pedidos">' +
      '<header class="encabezado">' +
        '<div><div class="antetitulo">Pedidos</div><h1>' + esc(capitalizar(fechaLarga(fecha))) + '</h1></div>' +
        '<div class="selector-fecha">' +
          '<a class="btn-icono" href="#/pedidos/' + sumarDias(fecha, -1) + '" aria-label="Día anterior">' + ico('atras') + '</a>' +
          '<input type="date" id="pd-fecha" value="' + fecha + '" aria-label="Elegir día" />' +
          '<a class="btn-icono" href="#/pedidos/' + sumarDias(fecha, 1) + '" aria-label="Día siguiente">' + ico('adelante') + '</a>' +
          '<button type="button" class="btn btn-primario" id="pd-nuevo">' + ico('mas') + 'Nuevo pedido</button>' +
        '</div>' +
      '</header>' +
      '<div class="dos-columnas"><div id="pd-lista"></div><aside id="pd-proximos"></aside></div>' +
    '</div>';

  main.querySelector('#pd-fecha').addEventListener('change', (e) => {
    if (e.target.value) location.hash = '#/pedidos/' + e.target.value;
  });
  main.querySelector('#pd-nuevo').onclick = () => editarPedido(app, { fecha });

  const lista = main.querySelector('#pd-lista');

  function pintar() {
    if (pedidos === null) return;
    const todos = Object.entries(pedidos).filter(([, p]) => p && p.rutaId).map(([id, p]) => ({ ...p, id }));
    if (!todos.length) {
      lista.innerHTML = '<div class="bloque vacio">' + ico('pedido') + '<h2>No hay pedidos para este día</h2>' +
        '<p>Anotá acá lo que piden los clientes: sale escrito en la hoja impresa del reparto, y si es un cliente que no está en la ruta, como un renglón más.</p></div>';
    } else {
      const porRuta = new Map();
      todos.sort((a, b) => (a.creado || 0) - (b.creado || 0)).forEach((p) => {
        if (!porRuta.has(p.rutaId)) porRuta.set(p.rutaId, []);
        porRuta.get(p.rutaId).push(p);
      });
      lista.innerHTML = [...porRuta.entries()].map(([rutaId, ps]) => {
        const ruta = app.ruta(rutaId) || { nombre: '(ruta borrada)' };
        return '<section class="bloque"><h2>' + ico('camion') + esc(ruta.nombre) +
          ' <a class="enlace chico" href="#/hoja/' + fecha + '/' + encodeURIComponent(rutaId) + '">Ver hoja</a></h2>' +
          '<ul class="lista-pedidos">' + ps.map((p) => {
            return '<li data-id="' + esc(p.id) + '">' +
              '<div class="pd-info">' +
                '<b>' + esc(p.nombre) + '</b>' + (p.clienteId ? '' : ' <span class="tag tag-pedido">no está en la lista</span>') +
                (p.direccion ? '<span class="sutil">' + esc([p.direccion, p.zona].filter(Boolean).join(' · ')) + '</span>' : '') +
                '<span class="pd-detalle">' + esc(p.detalle) + '</span>' +
              '</div>' +
              '<div class="pd-acciones">' +
                '<button type="button" class="btn btn-sec btn-chico" data-acc="editar">' + ico('editar') + 'Editar</button>' +
                '<button type="button" class="btn btn-sec btn-chico btn-borrar" data-acc="borrar" aria-label="Borrar pedido">' + ico('borrar') + '</button>' +
              '</div>' +
            '</li>';
          }).join('') + '</ul></section>';
      }).join('');
    }

    const otros = proximos.filter((x) => x.fecha !== fecha)
      .map((x) => ({ fecha: x.fecha, n: Object.values(x.pedidos || {}).filter((p) => p && p.rutaId).length }))
      .filter((x) => x.n > 0);
    main.querySelector('#pd-proximos').innerHTML = otros.length
      ? '<section class="bloque"><h2>Próximos días con pedidos</h2><ul class="lista-simple">' +
        otros.map((x) => '<li><a href="#/pedidos/' + x.fecha + '"><span>' + esc(capitalizar(fechaCorta(x.fecha))) + '</span><span class="sutil">' + plural(x.n, 'pedido', 'pedidos') + '</span>' + ico('adelante') + '</a></li>').join('') +
        '</ul></section>'
      : '';
  }

  lista.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-acc]');
    if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    const p = pedidos[id];
    if (!p) return;
    if (b.dataset.acc === 'editar') {
      editarPedido(app, { fecha, pid: id, pedido: p });
    } else if (b.dataset.acc === 'borrar') {
      if (await confirmar('Borrar pedido', '¿Borrar el pedido de <b>' + esc(p.nombre) + '</b>?', 'Borrar', 'btn-primario')) {
        app.escribir(() => app.store.borrarPedido(fecha, id));
      }
    }
  });

  const err = (e) => app.alError(e);
  const bajas = [
    app.store.escucharPedidos(fecha, (p) => { pedidos = p || {}; pintar(); }, err),
    app.store.escucharPedidosDesde(hoy, (l) => { proximos = l || []; pintar(); }, err)
  ];
  return () => bajas.forEach((f) => f && f());
}

// ── Diálogo de pedido (nuevo o editar) ─────────────────────────────────────
export async function editarPedido(app, { fecha, pid = null, pedido = null, rutaId: rutaFija = null }) {
  const rutas = app.rutas();
  if (!rutas.length) {
    toast('Primero cargá las rutas (Clientes → Importar planillas).', 'mal');
    return;
  }
  const dow = diaSemana(fecha);
  const rutaInicial = (pedido && pedido.rutaId) || rutaFija ||
    (rutas.find((r) => (r.dias || []).includes(dow)) || rutas[0]).id;
  const cache = new Map();
  const cargarClientes = async (id) => {
    if (!cache.has(id)) cache.set(id, (await app.store.getRuta(id)).clientes || {});
    return cache.get(id);
  };
  let clientes = await cargarClientes(rutaInicial);
  const nombreInicial = pedido ? pedido.nombre : '';

  const v = await dialogo({
    titulo: pid ? 'Editar pedido' : 'Nuevo pedido',
    ancho: 'ancho',
    html:
      '<div class="form-grilla">' +
        '<label class="campo"><span>Ruta</span><select id="pf-ruta">' +
          rutas.map((r) => '<option value="' + esc(r.id) + '"' + (r.id === rutaInicial ? ' selected' : '') + '>' + esc(r.nombre) + '</option>').join('') +
        '</select></label>' +
        '<label class="campo"><span>Día</span><input type="date" id="pf-fecha" value="' + fecha + '" /></label>' +
      '</div>' +
      '<p class="sutil chico" id="pf-aviso-dia"></p>' +
      '<label class="campo"><span>Cliente</span>' +
        '<input type="text" id="pf-cliente" list="pf-lista" autocomplete="off" placeholder="Escribí el nombre: si es de la ruta aparece en la lista" value="' + esc(nombreInicial) + '" /></label>' +
      '<datalist id="pf-lista"></datalist>' +
      '<p class="estado-cliente" id="pf-estado"></p>' +
      '<fieldset class="nuevo-cliente" id="pf-nuevo" hidden>' +
        '<legend>Cliente nuevo (no está en la ruta)</legend>' +
        '<div class="form-grilla">' +
          '<label class="campo"><span>Dirección</span><input type="text" id="pf-dir" value="' + esc(pedido && !pedido.clienteId ? pedido.direccion || '' : '') + '" /></label>' +
          '<label class="campo"><span>Localidad</span><input type="text" id="pf-zona" value="' + esc(pedido && !pedido.clienteId ? pedido.zona || '' : '') + '" /></label>' +
          '<label class="campo"><span>Teléfono</span><input type="text" id="pf-tel" inputmode="tel" value="' + esc(pedido && !pedido.clienteId ? pedido.tel || '' : '') + '" /></label>' +
          '<label class="campo"><span>Dónde va en la hoja</span><select id="pf-despues"></select></label>' +
        '</div>' +
        (pid ? '' : '<label class="interruptor"><input type="checkbox" id="pf-fijo" /> Dejarlo como cliente fijo de esta ruta</label>') +
      '</fieldset>' +
      '<label class="campo"><span>Lo que pide</span><textarea id="pf-detalle" rows="3" placeholder="Ej.: 2 lavandina 5 L, 1 desengrasante">' + esc(pedido ? pedido.detalle || '' : '') + '</textarea></label>',
    botones: [
      { texto: 'Cancelar', valor: null, clase: 'btn-sec' },
      { texto: pid ? 'Guardar cambios' : 'Agregar pedido', valor: 'ok', clase: 'btn-primario' }
    ],
    alAbrir: (c) => {
      const $ = (s) => c.querySelector(s);
      const despuesInicial = pedido && !pedido.clienteId ? pedido.despues || '' : '';
      const refrescarLista = () => {
        const activos = clientesActivos(clientes);
        $('#pf-lista').innerHTML = activos.map((x) => '<option value="' + esc(x.nombre) + '">' + esc(x.direccion || '') + '</option>').join('');
        $('#pf-despues').innerHTML = opcionesPosicion(clientes, despuesInicial);
      };
      const refrescarEstado = () => {
        const t = $('#pf-cliente').value;
        const encontrado = buscarCliente(clientes, t);
        const hay = limpiar(t).length > 0;
        $('#pf-nuevo').hidden = !hay || !!encontrado;
        $('#pf-estado').innerHTML = !hay ? ''
          : encontrado ? ico('ok', 'ico-chico') + ' Cliente de la ruta' + (encontrado.direccion ? ': ' + esc(encontrado.direccion) : '')
            : ico('mas', 'ico-chico') + ' No está en esta ruta: se agrega como parada nueva para ese día.';
        $('#pf-estado').className = 'estado-cliente ' + (encontrado ? 'es-de-ruta' : hay ? 'es-nuevo' : '');
      };
      const refrescarDia = () => {
        const r = app.ruta($('#pf-ruta').value);
        const f = $('#pf-fecha').value;
        const aviso = $('#pf-aviso-dia');
        if (r && f && (r.dias || []).length && !(r.dias || []).includes(diaSemana(f))) {
          const prox = proximaFecha(r.dias, f);
          aviso.innerHTML = ico('alerta', 'ico-chico') + ' Esta ruta sale los ' + esc(nombreDias(r.dias)) + '. ' +
            '<button type="button" class="btn-link" id="pf-usar">Pasarlo al ' + esc(fechaCorta(prox)) + '</button>';
          $('#pf-usar').onclick = () => { $('#pf-fecha').value = prox; refrescarDia(); };
        } else {
          aviso.innerHTML = '';
        }
      };
      refrescarLista();
      refrescarEstado();
      refrescarDia();
      $('#pf-cliente').addEventListener('input', refrescarEstado);
      $('#pf-fecha').addEventListener('change', refrescarDia);
      $('#pf-ruta').addEventListener('change', async () => {
        clientes = await cargarClientes($('#pf-ruta').value);
        refrescarLista();
        refrescarEstado();
        refrescarDia();
      });
      if (!pid) setTimeout(() => $('#pf-cliente').focus(), 50);
    },
    validar: (c) => {
      if (!limpiar(c.querySelector('#pf-cliente').value)) return 'Falta el cliente.';
      if (!c.querySelector('#pf-fecha').value) return 'Falta el día.';
      if (!limpiar(c.querySelector('#pf-detalle').value)) return 'Falta lo que pide.';
      return null;
    }
  });
  if (v !== 'ok') return;

  const d = document.getElementById('dialogo');
  const $ = (s) => d.querySelector(s);
  const rutaId = $('#pf-ruta').value;
  const nuevaFecha = $('#pf-fecha').value;
  const nombre = limpiar($('#pf-cliente').value);
  const detalle = limpiar($('#pf-detalle').value);
  const fijo = $('#pf-fijo') && $('#pf-fijo').checked;
  const despues = $('#pf-despues').value || null;
  clientes = await cargarClientes(rutaId);
  const encontrado = buscarCliente(clientes, nombre);
  const id = pid || idAleatorio('p');
  let datos;

  if (encontrado) {
    datos = { rutaId, clienteId: encontrado.id, nombre: encontrado.nombre, direccion: encontrado.direccion || '', zona: encontrado.zona || '', detalle };
  } else {
    const nuevo = { nombre: nombrePropio(nombre), direccion: nombrePropio($('#pf-dir').value), zona: nombrePropio($('#pf-zona').value), tel: limpiar($('#pf-tel').value) };
    if (fijo) {
      const cid = await insertarCliente(app, rutaId, clientes, nuevo, despues);
      datos = { rutaId, clienteId: cid, ...nuevo, detalle };
    } else {
      datos = { rutaId, clienteId: null, ...nuevo, despues: despues || null, detalle };
    }
  }
  datos.creado = (pedido && pedido.creado) || Date.now();

  if (pid && nuevaFecha !== fecha) await app.escribir(() => app.store.borrarPedido(fecha, pid));
  const ok = await app.escribir(() => app.store.guardarPedido(nuevaFecha, id, datos));
  if (ok) {
    toast(pid ? 'Pedido guardado' : 'Pedido agregado para el ' + fechaCorta(nuevaFecha), 'bien');
    if (nuevaFecha !== fecha && location.hash.startsWith('#/pedidos')) location.hash = '#/pedidos/' + nuevaFecha;
  }
}

function buscarCliente(clientes, texto) {
  const n = normalizar(texto);
  if (!n) return null;
  return clientesActivos(clientes).find((c) => normalizar(c.nombre) === n) || null;
}

