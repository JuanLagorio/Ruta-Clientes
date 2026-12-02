// ── Arranque, ingreso, rutas y guardado ────────────────────────────────────
import { LocalStore, FirebaseStore } from './store.js';
import { generarDemo } from './demo.js';
import { leerDatosIniciales, cargarDatosIniciales } from './carga-inicial.js';
import { acomodarFormato } from './formato.js';
import { ico, toast } from './ui.js';
import * as vistaHoy from './views/hoy.js';
import * as vistaHoja from './views/hoja.js';
import * as vistaPedidos from './views/pedidos.js';
import * as vistaClientes from './views/clientes.js';
import * as vistaImportar from './views/importar.js';
import * as vistaAjustes from './views/ajustes.js';

const CLAVE_MODO = 'donasol_ruta_modo';
const $ = (id) => document.getElementById(id);

function leer(clave) {
  try { return localStorage.getItem(clave); } catch (e) { return null; }
}
function guardar(clave, v) {
  try { v ? localStorage.setItem(clave, v) : localStorage.removeItem(clave); } catch (e) { /* nada */ }
}

// ── Estado de la app ───────────────────────────────────────────────────────
export const app = {
  store: null,
  config: null,
  pendientes: 0,
  error: false,

  rutas() {
    return this.config.rutas.slice().sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99) || a.nombre.localeCompare(b.nombre, 'es'));
  },

  ruta(id) {
    return this.config.rutas.find((r) => r.id === id) || null;
  },

  // Toda escritura pasa por acá: muestra "Guardando…" / "Sin señal" y avisa si falla.
  // Sin señal, Firebase la guarda en el equipo y la promesa recién termina al subirla.
  async escribir(fn) {
    this.pendientes++;
    pintarGuardado();
    try {
      await fn();
      this.error = false;
      return true;
    } catch (e) {
      this.error = true;
      console.error(e);
      toast(mensajeError(e), 'mal');
      return false;
    } finally {
      this.pendientes--;
      pintarGuardado();
    }
  },

  async guardarConfig(cfg) {
    this.config = cfg;
    return this.escribir(() => this.store.saveConfig(cfg));
  },

  alError(e) {
    toast(mensajeError(e), 'mal');
  },

  async salir() {
    if (this.store && this.store.modo === 'prueba') {
      guardar(CLAVE_MODO, null);
      location.hash = '';
      location.reload();
      return;
    }
    await window.firebase.auth().signOut();
    location.hash = '';
    location.reload();
  },

  entrarPrueba() {
    guardar(CLAVE_MODO, 'prueba');
    location.hash = '';
    location.reload();
  }
};

function mensajeError(e) {
  const c = (e && e.code) || '';
  if (c.includes('permission')) return 'Firebase no da permiso para guardar: falta habilitar esta cuenta en las reglas.';
  if (c.includes('unavailable')) return 'Sin señal: se guarda cuando vuelva internet.';
  return 'No se pudo guardar. Probá de nuevo.';
}

// ── Indicador de guardado ──────────────────────────────────────────────────
function pintarGuardado() {
  const el = $('estado-guardado');
  if (!el || !app.store) return;
  let html, clase;
  const online = navigator.onLine;
  if (app.store.modo === 'prueba') {
    html = ico('candado') + '<span>Solo este equipo</span>'; clase = 'neutro';
  } else if (app.pendientes > 0 && !online) {
    html = ico('sin-nube') + '<span>Sin internet · guardado en el equipo</span>'; clase = 'aviso';
  } else if (app.pendientes > 0) {
    html = ico('nube') + '<span>Guardando…</span>'; clase = 'neutro';
  } else if (!online) {
    html = ico('sin-nube') + '<span>Sin internet</span>'; clase = 'aviso';
  } else if (app.error) {
    html = ico('alerta') + '<span>Error al guardar</span>'; clase = 'mal';
  } else {
    html = ico('nube') + '<span>Al día</span>'; clase = 'bien';
  }
  el.className = 'estado-guardado ' + clase;
  el.innerHTML = html;
}
window.addEventListener('online', pintarGuardado);
window.addEventListener('offline', pintarGuardado);

// ── Rutas de la app ────────────────────────────────────────────────────────
const F = '(\\d{4}-\\d{2}-\\d{2})';
const RUTAS = [
  { re: /^#?\/?$/, nav: 'hoy', vista: vistaHoy, params: () => ({}) },
  { re: new RegExp('^#/hoy/' + F + '$'), nav: 'hoy', vista: vistaHoy, params: (m) => ({ fecha: m[1] }) },
  { re: new RegExp('^#/hoja/' + F + '/([^/?]+)$'), nav: 'hoy', vista: vistaHoja,
    params: (m) => ({ fecha: m[1], rutaId: decodeURIComponent(m[2]) }) },
  { re: /^#\/pedidos$/, nav: 'pedidos', vista: vistaPedidos, params: () => ({}) },
  { re: new RegExp('^#/pedidos/' + F + '$'), nav: 'pedidos', vista: vistaPedidos, params: (m) => ({ fecha: m[1] }) },
  { re: /^#\/clientes$/, nav: 'clientes', vista: vistaClientes, params: () => ({}) },
  { re: /^#\/clientes\/([^/?]+)$/, nav: 'clientes', vista: vistaClientes, params: (m) => ({ rutaId: decodeURIComponent(m[1]) }) },
  { re: /^#\/importar$/, nav: 'clientes', vista: vistaImportar, params: () => ({}) },
  { re: /^#\/ajustes$/, nav: 'ajustes', vista: vistaAjustes, params: () => ({}) }
];

let limpiarVista = null;
let generacion = 0;

async function navegar() {
  const hash = location.hash || '#/';
  const ruta = RUTAS.find((r) => r.re.test(hash)) || RUTAS[0];
  const params = ruta.params(hash.match(ruta.re) || []);
  if (limpiarVista) { try { limpiarVista(); } catch (e) { /* nada */ } limpiarVista = null; }
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('activo', a.dataset.ruta === ruta.nav));
  document.body.dataset.vista = ruta.vista.NOMBRE || ruta.nav;
  const main = $('main');
  const gen = ++generacion;
  main.classList.add('recargando');
  try {
    const limpiar = await ruta.vista.render({ app, main, params, sigueVigente: () => gen === generacion });
    if (gen === generacion) limpiarVista = limpiar || null;
    else if (limpiar) limpiar();
  } catch (e) {
    console.error(e);
    main.innerHTML = '<div class="vacio">' + ico('alerta') + '<p>Algo salió mal al abrir esta pantalla.</p><p class="sutil">' +
      (e && e.message ? e.message.replace(/</g, '&lt;') : '') + '</p></div>';
  }
  main.classList.remove('recargando');
  if (gen === generacion) window.scrollTo(0, 0);
}

// ── Inicio ─────────────────────────────────────────────────────────────────
async function arrancar(store) {
  app.store = store;
  try {
    if (store.modo === 'prueba' && store.vacio()) await store.cargar(generarDemo());
    app.config = await store.getConfig();
    if (store.modo !== 'prueba' && !app.config.rutas.length) await cargaInicial(store);
  } catch (e) {
    console.error(e);
    mostrarErrorInicio(e);
    return;
  }
  $('pantalla-ingreso').hidden = true;
  $('app').hidden = false;
  $('aviso-prueba').hidden = store.modo !== 'prueba';
  $('cargando').hidden = true;
  pintarGuardado();
  window.addEventListener('hashchange', navegar);
  navegar();
  // Una sola vez: pasa al formato de la app lo que se guardó antes (sin frenar el arranque).
  acomodarFormato(store, app.config).then((r) => {
    if (!r) return;
    app.config = r.config;
    if (r.clientes) {
      toast('Se acomodó cómo están escritos ' + r.clientes + ' clientes (nombre, dirección y localidad).', 'bien', 6000);
      navegar();
    }
  }).catch((e) => console.error(e));
}

// Base vacía: si está el archivo con los clientes de las planillas, se cargan solos.
async function cargaInicial(store) {
  const datos = await leerDatosIniciales();
  if (!datos) return;
  const cargando = $('cargando');
  const texto = document.createElement('p');
  texto.className = 'cargando-texto';
  texto.textContent = 'Cargando los clientes de las planillas…';
  cargando.appendChild(texto);
  try {
    const n = await cargarDatosIniciales(store, datos);
    if (n) {
      app.config = await store.getConfig();
      setTimeout(() => toast('Listo: se cargaron ' + n + ' clientes en ' + app.config.rutas.length + ' rutas.', 'bien', 6000), 300);
    }
  } catch (e) {
    console.error(e);
  } finally {
    texto.remove();
  }
}

function mostrarErrorInicio(e) {
  $('cargando').hidden = true;
  $('pantalla-ingreso').hidden = true;
  $('app').hidden = false;
  const permiso = e && e.code && String(e.code).includes('permission');
  $('main').innerHTML =
    '<div class="vacio">' + ico('alerta') +
    '<h2>' + (permiso ? 'Esta cuenta todavía no tiene acceso' : 'No se pudo abrir la app') + '</h2>' +
    '<p>' + (permiso
      ? 'El email y la contraseña están bien, pero falta habilitar esta cuenta para la Ruta de clientes. Hay que agregar el email en las reglas de Firebase.'
      : 'Revisá la conexión a internet y volvé a intentar.') + '</p>' +
    '<p><button class="btn btn-sec" id="btn-salir-error">Salir</button></p></div>';
  $('btn-salir-error').onclick = () => app.salir();
}

function mostrarIngreso(errorCarga) {
  $('cargando').hidden = true;
  $('app').hidden = true;
  $('pantalla-ingreso').hidden = false;
  if (errorCarga) {
    $('ingreso-error').textContent = 'No se pudo conectar con Firebase. Revisá internet o probá el modo de ejemplo.';
  }
}

function prepararIngreso() {
  $('btn-prueba').onclick = () => app.entrarPrueba();
  $('btn-salir-prueba').onclick = () => app.salir();
  $('form-ingreso').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('btn-ingresar');
    $('ingreso-error').textContent = '';
    btn.disabled = true;
    btn.textContent = 'Ingresando…';
    try {
      await window.firebase.auth().signInWithEmailAndPassword($('ingreso-email').value.trim(), $('ingreso-clave').value);
    } catch (err) {
      const c = (err && err.code) || '';
      $('ingreso-error').textContent = c.includes('network')
        ? 'Sin conexión. Para entrar la primera vez hace falta internet.'
        : c.includes('unauthorized-domain')
          ? 'Esta dirección no está autorizada en Firebase (Authentication → Settings → Authorized domains).'
          : 'Email o contraseña incorrectos.';
      btn.disabled = false;
      btn.textContent = 'Ingresar';
    }
  });
}

function iniciar() {
  prepararIngreso();
  if (leer(CLAVE_MODO) === 'prueba') {
    const s = new LocalStore();
    s.init().then(() => arrancar(s));
    return;
  }
  let fb;
  try {
    fb = FirebaseStore.iniciarApp();
  } catch (e) {
    mostrarIngreso(true);
    return;
  }
  let arrancado = false;
  fb.auth().onAuthStateChanged(async (user) => {
    if (user && !arrancado) {
      arrancado = true;
      const s = new FirebaseStore();
      await s.init(user);
      arrancar(s);
    } else if (!user) {
      mostrarIngreso(false);
    }
  });
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

iniciar();
