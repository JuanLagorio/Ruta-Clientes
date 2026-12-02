// ── Importar las planillas de Excel (oficina) ──────────────────────────────
// Se eligen uno o varios .xlsx de "Salidas Excel"; la app muestra qué entendió
// de cada uno (nombre de la ruta, días, clientes, notas) y recién ahí se importa.
// Los archivos se leen en el navegador: no se suben a ningún lado.

import { leerPlanilla, marcarRepetidos } from '../importar.js';
import { idUnico } from './clientes.js';
import { ico, toast, cargarScript } from '../ui.js';
import { esc, normalizar, DIAS, idAleatorio, hoyISO, plural } from '../util.js';

export const NOMBRE = 'importar';
const SHEETJS = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';

export async function render({ app, main }) {
  let planillas = []; // { archivo, leida, destino: 'nueva' | rutaId, nombre, dias, zona, modo, existentes }

  main.innerHTML =
    '<div class="vista vista-importar">' +
      '<header class="encabezado">' +
        '<div><a href="#/clientes" class="volver">' + ico('atras') + 'Clientes</a><div class="antetitulo">Oficina</div><h1>Importar planillas de Excel</h1></div>' +
      '</header>' +
      '<section class="bloque">' +
        '<p>Elegí las planillas de los repartos (las de la carpeta <b>Salidas Excel</b>). Podés elegir varias juntas. ' +
        'Se toman el <b>nombre</b>, la <b>dirección</b>, la localidad y las notas entre asteriscos (como <i>*ABRE A LAS 9 HS*</i>). La razón social y el RUT no se usan.</p>' +
        '<label class="btn btn-primario btn-archivo">' + ico('subir') + 'Elegir planillas…<input type="file" id="im-archivos" accept=".xlsx,.xls" multiple hidden /></label>' +
        '<p class="sutil chico">Los archivos se leen en este equipo, no se suben a ningún lado. Antes de importar vas a ver qué entendió la app de cada uno.</p>' +
      '</section>' +
      '<div id="im-vista"></div>' +
    '</div>';

  const vista = main.querySelector('#im-vista');

  main.querySelector('#im-archivos').addEventListener('change', async (e) => {
    const archivos = [...e.target.files];
    if (!archivos.length) return;
    vista.innerHTML = '<p class="sutil">Leyendo…</p>';
    try {
      await cargarScript(SHEETJS);
    } catch (err) {
      vista.innerHTML = '<div class="aviso aviso-mal">' + ico('alerta') + '<p>No se pudo cargar el lector de Excel. Hace falta internet para importar.</p></div>';
      return;
    }
    planillas = [];
    for (const f of archivos) {
      try {
        const wb = window.XLSX.read(await f.arrayBuffer(), { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const filas = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: false });
        const leida = leerPlanilla(filas, f.name);
        const existente = app.rutas().find((r) => normalizar(r.nombre) === normalizar(leida.ruta.nombre));
        const p = {
          archivo: f.name, leida,
          destino: existente ? existente.id : 'nueva',
          nombre: leida.ruta.nombre, dias: leida.ruta.dias, zona: leida.ruta.zona,
          modo: 'agregar', existentes: null
        };
        if (existente) p.existentes = (await app.store.getRuta(existente.id)).clientes || {};
        planillas.push(p);
      } catch (err) {
        console.error(err);
        planillas.push({ archivo: f.name, error: true });
      }
    }
    pintar();
    e.target.value = '';
  });

  function clientesAImportar(p) {
    const lista = p.destino !== 'nueva' && p.existentes ? marcarRepetidos(p.leida.clientes, p.existentes) : p.leida.clientes;
    return p.destino !== 'nueva' && p.modo === 'agregar' ? lista.filter((c) => !c.repetido) : lista;
  }

  function pintar() {
    if (!planillas.length) { vista.innerHTML = ''; return; }
    const rutas = app.rutas();
    vista.innerHTML = planillas.map((p, i) => {
      if (p.error) return '<section class="bloque"><h2>' + ico('alerta') + esc(p.archivo) + '</h2><p class="sutil">No se pudo leer este archivo.</p></section>';
      const lista = p.destino !== 'nueva' && p.existentes ? marcarRepetidos(p.leida.clientes, p.existentes) : p.leida.clientes;
      const n = clientesAImportar(p).length;
      return '<section class="bloque planilla-imp" data-i="' + i + '">' +
        '<h2>' + ico('archivo') + esc(p.archivo) + '</h2>' +
        (p.leida.titulo ? '<p class="sutil chico">Título de la hoja: “' + esc(p.leida.titulo) + '”</p>' : '') +
        '<div class="form-grilla">' +
          '<label class="campo"><span>Importar en</span><select data-campo="destino">' +
            '<option value="nueva"' + (p.destino === 'nueva' ? ' selected' : '') + '>Una ruta nueva</option>' +
            rutas.map((r) => '<option value="' + esc(r.id) + '"' + (p.destino === r.id ? ' selected' : '') + '>' + esc(r.nombre) + ' (ya existe)</option>').join('') +
          '</select></label>' +
          (p.destino === 'nueva'
            ? '<label class="campo"><span>Nombre de la ruta</span><input type="text" data-campo="nombre" value="' + esc(p.nombre) + '" /></label>'
            : '<label class="campo"><span>Qué hacer</span><select data-campo="modo">' +
                '<option value="agregar"' + (p.modo === 'agregar' ? ' selected' : '') + '>Agregar los que no están</option>' +
                '<option value="reemplazar"' + (p.modo === 'reemplazar' ? ' selected' : '') + '>Reemplazar toda la lista</option>' +
              '</select></label>') +
        '</div>' +
        (p.destino === 'nueva'
          ? '<div class="form-grilla"><fieldset class="campo dias-chips"><span>Días que sale</span><div>' +
              [1, 2, 3, 4, 5, 6, 0].map((d) => '<label class="chip"><input type="checkbox" data-campo="dia" value="' + d + '"' + (p.dias.includes(d) ? ' checked' : '') + ' /><span>' + DIAS[d].slice(0, 3) + '</span></label>').join('') +
            '</div></fieldset>' +
            '<label class="campo"><span>Localidad</span><input type="text" data-campo="zona" value="' + esc(p.zona) + '" placeholder="Ej.: Montevideo" /></label></div>'
          : '') +
        (p.leida.avisos.length ? '<div class="aviso aviso-sug">' + ico('alerta') + '<div><b>Para revisar después</b><ul class="lista-errores">' +
          p.leida.avisos.map((a) => '<li>' + esc(a) + '</li>').join('') + '</ul></div></div>' : '') +
        '<details><summary><b>' + plural(n, 'cliente', 'clientes') + ' para importar</b>' +
          (p.destino !== 'nueva' && p.modo === 'agregar' ? ' <span class="sutil">(' + (lista.length - n) + ' ya estaban)</span>' : '') +
          (p.destino !== 'nueva' && p.modo === 'reemplazar' ? ' <span class="txt-mal">— se reemplazan los ' + Object.values(p.existentes || {}).filter((c) => !c.baja).length + ' que tiene ahora</span>' : '') +
          '</summary>' +
          '<div class="tabla-scroll"><table class="tabla compacta"><thead><tr><th>#</th><th>Cliente</th><th>Dirección</th><th>Localidad</th><th>Nota / teléfono</th></tr></thead><tbody>' +
          lista.map((c, k) => '<tr' + (c.repetido && p.modo === 'agregar' ? ' class="repetido"' : '') + '><td>' + (k + 1) + '</td><td>' + esc(c.nombre) +
            (c.repetido ? ' <span class="tag">ya está</span>' : '') + '</td><td>' + esc(c.direccion) + '</td><td>' + esc(c.zona) + '</td><td>' +
            esc([c.nota, c.tel].filter(Boolean).join(' · ')) + '</td></tr>').join('') +
          '</tbody></table></div></details>' +
      '</section>';
    }).join('') +
    '<div class="pie-importar"><button type="button" class="btn btn-primario" id="im-importar">' + ico('ok') + 'Importar ' + plural(planillas.filter((p) => !p.error).length, 'planilla', 'planillas') + '</button></div>';

    vista.querySelector('#im-importar').onclick = importar;
  }

  vista.addEventListener('change', async (e) => {
    const t = e.target;
    const sec = t.closest('[data-i]');
    if (!sec || !t.dataset.campo) return;
    const p = planillas[Number(sec.dataset.i)];
    if (t.dataset.campo === 'destino') {
      p.destino = t.value;
      p.existentes = t.value === 'nueva' ? null : (await app.store.getRuta(t.value)).clientes || {};
      pintar();
    } else if (t.dataset.campo === 'modo') {
      p.modo = t.value;
      pintar();
    } else if (t.dataset.campo === 'dia') {
      p.dias = [...sec.querySelectorAll('[data-campo="dia"]:checked')].map((x) => Number(x.value));
    }
  });
  vista.addEventListener('input', (e) => {
    const t = e.target;
    const sec = t.closest('[data-i]');
    if (!sec) return;
    const p = planillas[Number(sec.dataset.i)];
    if (t.dataset.campo === 'nombre') p.nombre = t.value;
    if (t.dataset.campo === 'zona') p.zona = t.value;
  });

  async function importar() {
    const btn = vista.querySelector('#im-importar');
    btn.disabled = true;
    btn.textContent = 'Importando…';
    const cfg = { ...app.config, rutas: app.config.rutas.slice() };
    let total = 0;
    const hechas = [];
    for (const p of planillas) {
      if (p.error) continue;
      let rutaId = p.destino;
      if (rutaId === 'nueva') {
        const nombre = p.nombre.trim() || p.archivo.replace(/\.xlsx?$/i, '');
        rutaId = idUnico(cfg.rutas, nombre);
        cfg.rutas.push({ id: rutaId, nombre, dias: p.dias, zona: p.zona.trim(), orden: (p.leida.ruta.reparto || 9) * 10 + (p.dias[0] ?? 7) });
      }
      const nuevos = clientesAImportar(p);
      const base = p.destino !== 'nueva' && p.modo === 'agregar'
        ? Math.max(0, ...Object.values(p.existentes || {}).map((c) => c.orden || 0))
        : 0;
      const mapa = {};
      nuevos.forEach((c, k) => {
        mapa[idAleatorio('c')] = { nombre: c.nombre, direccion: c.direccion, zona: c.zona, nota: c.nota, tel: c.tel, orden: base + k + 1, alta: hoyISO() };
      });
      const ok = p.destino !== 'nueva' && p.modo === 'agregar'
        ? await app.escribir(() => app.store.agregarClientes(rutaId, mapa))
        : await app.escribir(() => app.store.reemplazarClientes(rutaId, mapa));
      if (ok) { total += nuevos.length; hechas.push(rutaId); }
    }
    await app.guardarConfig(cfg);
    toast(plural(total, 'cliente importado', 'clientes importados') + ' en ' + plural(hechas.length, 'ruta', 'rutas'), 'bien', 5000);
    planillas = [];
    vista.innerHTML = '<div class="aviso">' + ico('ok') + '<p>Listo: ' + plural(total, 'cliente', 'clientes') + ' en ' + plural(hechas.length, 'ruta', 'rutas') + '. ' +
      '<a class="enlace" href="#/clientes">Ver las rutas</a></p></div>';
  }
}
