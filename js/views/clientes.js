// ── Clientes de cada ruta (oficina) ────────────────────────────────────────
// Subir y bajar clientes, cambiar el orden y corregir direcciones y notas.
// El orden es el de la hoja impresa.

import { clientesActivos, clientesDeBaja } from '../recorrido.js';
import { insertarCliente, moverCliente, moverDespues, anteriorDe, opcionesPosicion, datosCliente } from '../acciones.js';
import { ico, toast, dialogo, confirmar } from '../ui.js';
import { esc, hoyISO, normalizar, debounce, slug, limpiar, nombreDias, DIAS, plural, fechaCorta, proximaFecha, nombrePropio } from '../util.js';

export const NOMBRE = 'clientes';

export async function render(ctx) {
  return ctx.params.rutaId ? renderRuta(ctx) : renderLista(ctx);
}

// ── Lista de rutas ─────────────────────────────────────────────────────────
async function renderLista({ app, main, sigueVigente }) {
  const rutas = app.rutas();
  main.innerHTML =
    '<div class="vista vista-clientes">' +
      '<header class="encabezado">' +
        '<div><div class="antetitulo">Oficina</div><h1>Clientes por ruta</h1></div>' +
        '<div class="acciones">' +
          '<a class="btn btn-sec" href="#/importar">' + ico('subir') + 'Importar planillas</a>' +
          '<button type="button" class="btn btn-primario" id="cl-nueva">' + ico('mas') + 'Nueva ruta</button>' +
        '</div>' +
      '</header>' +
      (rutas.length
        ? '<div class="grilla-rutas" id="cl-rutas">' + rutas.map((r) => tarjetaRuta(r, null)).join('') + '</div>'
        : '<div class="vacio">' + ico('camion') + '<h2>Todavía no hay rutas</h2><p>Lo más rápido es importar las planillas de Excel que ya tienen: cada una queda como una ruta con sus clientes.</p>' +
          '<p><a class="btn btn-primario" href="#/importar">' + ico('subir') + 'Importar planillas</a></p></div>') +
    '</div>';
  main.querySelector('#cl-nueva').onclick = async () => {
    const r = await editarRuta(app, null);
    if (r) location.hash = '#/clientes/' + encodeURIComponent(r.id);
  };
  // Cantidad de clientes de cada ruta (una lectura por ruta)
  await Promise.all(rutas.map(async (r) => {
    try {
      const doc = await app.store.getRuta(r.id);
      if (!sigueVigente()) return;
      const el = main.querySelector('[data-ruta="' + CSS.escape(r.id) + '"]');
      if (el) el.outerHTML = tarjetaRuta(r, clientesActivos(doc.clientes).length);
    } catch (e) { /* sin señal: queda sin el número */ }
  }));
}

function tarjetaRuta(r, n) {
  return '<a class="tarjeta-ruta" data-ruta="' + esc(r.id) + '" href="#/clientes/' + encodeURIComponent(r.id) + '">' +
    '<div class="tr-cab"><h3>' + ico('camion') + esc(r.nombre) + '</h3></div>' +
    '<div class="tr-datos"><span>' + ico('camion', 'ico-chico') + esc(nombreDias(r.dias)) + '</span>' +
      (r.zona ? '<span>' + ico('pin', 'ico-chico') + esc(r.zona) + '</span>' : '') +
      '<span>' + ico('clientes', 'ico-chico') + (n == null ? '…' : plural(n, 'cliente', 'clientes')) + '</span></div>' +
  '</a>';
}

// ── Una ruta ───────────────────────────────────────────────────────────────
async function renderRuta({ app, main, params }) {
  const rutaId = params.rutaId;
  let ruta = app.ruta(rutaId);
  if (!ruta) {
    main.innerHTML = '<div class="vacio">' + ico('alerta') + '<h2>Esa ruta no existe</h2><p><a class="enlace" href="#/clientes">Volver</a></p></div>';
    return;
  }
  let clientes = null;
  let busqueda = '';

  main.innerHTML =
    '<div class="vista vista-clientes">' +
      '<header class="encabezado">' +
        '<div>' +
          '<a href="#/clientes" class="volver">' + ico('atras') + 'Rutas</a>' +
          '<div class="antetitulo" id="cl-sub"></div>' +
          '<h1 id="cl-titulo"></h1>' +
        '</div>' +
        '<div class="acciones acciones-envuelven">' +
          '<button type="button" class="btn btn-sec" id="cl-editar-ruta">' + ico('editar') + 'Editar ruta</button>' +
          '<a class="btn btn-sec" href="#/hoja/' + proximaFecha(ruta.dias, hoyISO()) + '/' + encodeURIComponent(rutaId) + '">' + ico('imprimir') + 'Ver hoja</a>' +
          '<button type="button" class="btn btn-primario" id="cl-agregar">' + ico('mas') + 'Agregar cliente</button>' +
        '</div>' +
      '</header>' +
      '<div class="herramientas">' +
        '<label class="buscador">' + ico('buscar') + '<input type="search" id="cl-buscar" placeholder="Buscar cliente o dirección" aria-label="Buscar" /></label>' +
        '<span class="sutil chico" id="cl-cuenta"></span>' +
      '</div>' +
      '<ol class="lista-clientes" id="cl-lista"><li class="sutil">Cargando…</li></ol>' +
      '<div id="cl-bajas"></div>' +
    '</div>';

  const lista = main.querySelector('#cl-lista');
  const pintarCabecera = () => {
    ruta = app.ruta(rutaId) || ruta;
    main.querySelector('#cl-titulo').textContent = ruta.nombre;
    main.querySelector('#cl-sub').textContent = nombreDias(ruta.dias) + (ruta.zona ? ' · ' + ruta.zona : '');
  };
  pintarCabecera();

  function pintar() {
    if (clientes === null) return;
    const activos = clientesActivos(clientes);
    const bajas = clientesDeBaja(clientes);
    main.querySelector('#cl-cuenta').textContent = plural(activos.length, 'cliente', 'clientes') + (bajas.length ? ' · ' + bajas.length + ' de baja' : '');
    const q = normalizar(busqueda);
    const vis = activos.map((c, i) => ({ c, n: i + 1 })).filter(({ c }) => !q || normalizar([c.nombre, c.direccion, c.zona, c.nota].join(' ')).includes(q));
    lista.innerHTML = !activos.length
      ? '<li class="vacio"><p>Esta ruta no tiene clientes. Agregalos uno por uno o <a class="enlace" href="#/importar">importá la planilla</a>.</p></li>'
      : !vis.length ? '<li class="vacio"><p>No hay clientes con “' + esc(busqueda) + '”.</p></li>'
        : vis.map(({ c, n }) => {
          return '<li data-id="' + esc(c.id) + '">' +
            '<span class="cl-n">' + n + '</span>' +
            '<div class="cl-info">' +
              '<b>' + esc(c.nombre) + '</b>' +
              '<span class="sutil">' + (c.direccion || c.zona ? esc([c.direccion, c.zona].filter(Boolean).join(' · ')) : '<i>Sin dirección</i>') + '</span>' +
              (c.nota ? '<span class="parada-nota">' + ico('alerta', 'ico-chico') + esc(c.nota) + '</span>' : '') +
              (c.tel ? '<span class="sutil chico">' + ico('telefono', 'ico-chico') + esc(c.tel) + '</span>' : '') +
            '</div>' +
            '<div class="cl-acciones">' +
              (q ? '' :
                '<button type="button" class="btn-icono" data-acc="subir" aria-label="Subir"' + (n === 1 ? ' disabled' : '') + '>' + ico('flecha-arriba') + '</button>' +
                '<button type="button" class="btn-icono" data-acc="bajar" aria-label="Bajar"' + (n === activos.length ? ' disabled' : '') + '>' + ico('flecha-abajo') + '</button>') +
              '<button type="button" class="btn-icono" data-acc="editar" aria-label="Editar">' + ico('editar') + '</button>' +
              '<button type="button" class="btn-icono btn-borrar" data-acc="baja" aria-label="Dar de baja">' + ico('borrar') + '</button>' +
            '</div>' +
          '</li>';
        }).join('');

    main.querySelector('#cl-bajas').innerHTML = bajas.length
      ? '<details class="bloque"><summary><h2>Dados de baja</h2><span class="sutil">' + bajas.length + '</span></summary>' +
        '<p class="sutil chico">No salen en la hoja impresa. Se pueden volver a subir en el mismo lugar que estaban.</p>' +
        '<ul class="lista-bajas">' + bajas.map((c) => '<li data-id="' + esc(c.id) + '"><div><b>' + esc(c.nombre) + '</b><span class="sutil chico">' +
          esc(c.direccion || '') + ' · de baja desde el ' + esc(fechaCorta(c.baja)) + '</span></div>' +
          '<button type="button" class="btn btn-sec btn-chico" data-acc="alta">' + ico('flecha-arriba') + 'Volver a subir</button>' +
          '<button type="button" class="btn btn-sec btn-chico btn-borrar" data-acc="borrar" aria-label="Borrar del todo">' + ico('borrar') + '</button></li>').join('') +
        '</ul></details>'
      : '';
  }

  async function onClick(e) {
    const b = e.target.closest('[data-acc]');
    if (!b) return;
    const cid = b.closest('[data-id]').dataset.id;
    const c = clientes[cid];
    if (!c) return;
    const acc = b.dataset.acc;
    const activos = clientesActivos(clientes);
    const n = activos.findIndex((x) => x.id === cid) + 1;
    if (acc === 'subir' && n > 1) moverCliente(app, rutaId, clientes, cid, n - 1);
    else if (acc === 'bajar' && n < activos.length) moverCliente(app, rutaId, clientes, cid, n + 1);
    else if (acc === 'editar') editarCliente(app, ruta, clientes, cid);
    else if (acc === 'baja') {
      if (await confirmar('Dar de baja', '¿Sacar a <b>' + esc(c.nombre) + '</b> de la ruta? Deja de salir en la hoja impresa. Se puede volver a subir desde “Dados de baja”.', 'Dar de baja')) {
        await app.escribir(() => app.store.guardarCliente(rutaId, cid, { ...sinId(c), baja: hoyISO() }));
        toast(c.nombre + ' dado de baja');
      }
    } else if (acc === 'alta') {
      await app.escribir(() => app.store.guardarCliente(rutaId, cid, { ...sinId(c), baja: null }));
      toast(c.nombre + ' volvió a la ruta', 'bien');
    } else if (acc === 'borrar') {
      if (await confirmar('Borrar del todo', '¿Borrar a <b>' + esc(c.nombre) + '</b> para siempre? No se puede deshacer.', 'Borrar', 'btn-primario')) {
        await app.escribir(() => app.store.borrarCliente(rutaId, cid));
      }
    }
  }
  lista.addEventListener('click', onClick);
  main.querySelector('#cl-bajas').addEventListener('click', onClick);

  main.querySelector('#cl-buscar').addEventListener('input', debounce((e) => { busqueda = e.target.value; pintar(); }, 150));
  main.querySelector('#cl-agregar').onclick = () => editarCliente(app, ruta, clientes || {}, null);
  main.querySelector('#cl-editar-ruta').onclick = async () => {
    const r = await editarRuta(app, ruta);
    if (r === 'borrada') location.hash = '#/clientes';
    else if (r) pintarCabecera();
  };

  const err = (e) => app.alError(e);
  const bajas = [
    app.store.escucharRuta(rutaId, (r) => { clientes = r.clientes || {}; pintar(); }, err)
  ];
  return () => bajas.forEach((f) => f && f());
}

function sinId(c) {
  const { id, ...resto } = c;
  return resto;
}

// ── Diálogo de cliente (nuevo o editar) ────────────────────────────────────
async function editarCliente(app, ruta, clientes, cid) {
  const c = cid ? clientes[cid] : {};
  const antes = cid ? anteriorDe(clientes, cid) : '';
  const v = await dialogo({
    titulo: cid ? 'Editar cliente' : 'Agregar cliente a ' + ruta.nombre,
    ancho: 'ancho',
    html:
      '<label class="campo"><span>Nombre</span><input type="text" id="cf-nombre" value="' + esc(c.nombre || '') + '" /></label>' +
      '<div class="form-grilla">' +
        '<label class="campo"><span>Dirección</span><input type="text" id="cf-dir" value="' + esc(c.direccion || '') + '" placeholder="Ej.: Rivera 2622 o Rivera y Propios" /></label>' +
        '<label class="campo"><span>Localidad</span><input type="text" id="cf-zona" value="' + esc(c.zona || '') + '" placeholder="' + esc(ruta.zona || 'Ej.: El Pinar') + '" /></label>' +
      '</div>' +
      '<label class="campo"><span>Nota (sale en la hoja)</span><input type="text" id="cf-nota" value="' + esc(c.nota || '') + '" placeholder="Ej.: abre a las 9, una vez por mes" /></label>' +
      '<div class="form-grilla">' +
        '<label class="campo"><span>Teléfono</span><input type="text" id="cf-tel" inputmode="tel" value="' + esc(c.tel || '') + '" /></label>' +
        '<label class="campo"><span>Lugar en la hoja</span><select id="cf-despues">' + opcionesPosicion(clientes, antes, { excluir: cid }) + '</select></label>' +
      '</div>' +
      '<p class="sutil chico">El nombre se guarda con la primera letra de cada palabra en mayúscula.</p>',
    botones: [
      { texto: 'Cancelar', valor: null, clase: 'btn-sec' },
      { texto: cid ? 'Guardar' : 'Agregar', valor: 'ok', clase: 'btn-primario' }
    ],
    alAbrir: (cuerpo) => {
      if (!cid) setTimeout(() => cuerpo.querySelector('#cf-nombre').focus(), 50);
    },
    validar: (cuerpo) => (limpiar(cuerpo.querySelector('#cf-nombre').value) ? null : 'Falta el nombre.')
  });
  if (v !== 'ok') return;
  const d = document.getElementById('dialogo');
  const $ = (s) => d.querySelector(s);
  const datos = datosCliente({
    nombre: $('#cf-nombre').value, direccion: $('#cf-dir').value, zona: $('#cf-zona').value,
    nota: $('#cf-nota').value, tel: $('#cf-tel').value
  });
  const despues = $('#cf-despues').value || '';
  if (cid) {
    await app.escribir(() => app.store.guardarCliente(ruta.id, cid, { ...sinId(c), ...datos }));
    if (despues !== antes) await moverDespues(app, ruta.id, clientes, cid, despues || null);
    toast('Cliente guardado', 'bien');
  } else {
    await insertarCliente(app, ruta.id, clientes, datos, despues || null);
    toast(datos.nombre + ' agregado a la ruta', 'bien');
  }
}

// ── Diálogo de ruta (nueva o editar) ───────────────────────────────────────
export async function editarRuta(app, ruta) {
  const r = ruta || { nombre: '', dias: [], zona: 'Montevideo' };
  const botones = [{ texto: 'Cancelar', valor: null, clase: 'btn-sec' }];
  if (ruta) botones.push({ texto: 'Borrar ruta', valor: 'borrar', clase: 'btn-sec btn-borrar', validar: false });
  botones.push({ texto: ruta ? 'Guardar' : 'Crear ruta', valor: 'ok', clase: 'btn-primario' });
  const v = await dialogo({
    titulo: ruta ? 'Editar ruta' : 'Nueva ruta',
    html:
      '<label class="campo"><span>Nombre</span><input type="text" id="rf-nombre" value="' + esc(r.nombre) + '" placeholder="Ej.: Reparto 1 · Martes" /></label>' +
      '<fieldset class="campo dias-chips"><span>Días que sale</span><div>' +
        [1, 2, 3, 4, 5, 6, 0].map((d) => '<label class="chip"><input type="checkbox" value="' + d + '"' + ((r.dias || []).includes(d) ? ' checked' : '') + ' /><span>' + DIAS[d].slice(0, 3) + '</span></label>').join('') +
      '</div></fieldset>' +
      '<label class="campo"><span>Localidad</span><input type="text" id="rf-zona" value="' + esc(r.zona || '') + '" placeholder="Ej.: Montevideo" /></label>',
    botones,
    validar: (c, valor) => (valor === 'ok' && !limpiar(c.querySelector('#rf-nombre').value) ? 'Falta el nombre.' : null)
  });
  if (!v) return null;
  const cfg = { ...app.config, rutas: app.config.rutas.slice() };
  if (v === 'borrar') {
    const ok = await confirmar('Borrar ruta', '¿Borrar <b>' + esc(ruta.nombre) + '</b> con todos sus clientes? No se puede deshacer.', 'Borrar ruta', 'btn-primario');
    if (!ok) return null;
    cfg.rutas = cfg.rutas.filter((x) => x.id !== ruta.id);
    await app.guardarConfig(cfg);
    await app.escribir(() => app.store.borrarRuta(ruta.id));
    toast('Ruta borrada');
    return 'borrada';
  }
  const d = document.getElementById('dialogo');
  const datos = {
    nombre: limpiar(d.querySelector('#rf-nombre').value),
    dias: [...d.querySelectorAll('.dias-chips input:checked')].map((x) => Number(x.value)),
    zona: nombrePropio(d.querySelector('#rf-zona').value)
  };
  let resultado;
  if (ruta) {
    resultado = { ...ruta, ...datos };
    cfg.rutas = cfg.rutas.map((x) => (x.id === ruta.id ? resultado : x));
  } else {
    resultado = { id: idUnico(cfg.rutas, datos.nombre), ...datos, orden: cfg.rutas.length + 1 };
    cfg.rutas.push(resultado);
  }
  await app.guardarConfig(cfg);
  return resultado;
}

export function idUnico(rutas, nombre) {
  const base = slug(nombre);
  let id = base;
  let i = 2;
  while (rutas.some((r) => r.id === id)) id = base + '-' + i++;
  return id;
}
