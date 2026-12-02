// ── Datos ──────────────────────────────────────────────────────────────────
// Dos formas de guardar, con la misma interfaz:
//  • FirebaseStore: datos compartidos entre los equipos de la oficina.
//  • LocalStore: "modo prueba", datos de ejemplo solo en este navegador.
//
// Cómo se guarda (Firestore):
//  ruta_config/general   { rutas: [{ id, nombre, dias, zona, orden }] }
//  ruta_rutas/{rutaId}   { clientes: { id: { nombre, direccion, zona, nota, tel, orden, alta, baja } } }
//  ruta_pedidos/{fecha}  { pedidoId: { rutaId, clienteId, nombre, direccion, zona, tel, detalle, despues, creado, por } }

import { firebaseConfig, COL } from './firebase-config.js';

const clonar = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));

export function configVacia() {
  return { rutas: [] };
}

export function completarConfig(cfg) {
  return { ...configVacia(), ...(cfg || {}), rutas: Array.isArray(cfg && cfg.rutas) ? cfg.rutas : [] };
}

// ── Modo prueba (solo este navegador) ──────────────────────────────────────
const CLAVE = 'donasol_ruta_prueba_v2';

export class LocalStore {
  constructor(almacen = globalThis.localStorage) {
    this.modo = 'prueba';
    this.usuario = 'prueba';
    this.almacen = almacen;
    this.oyentes = new Set();
    this.datos = LocalStore.vacio();
  }

  static vacio() {
    return { config: configVacia(), rutas: {}, pedidos: {} };
  }

  async init() {
    try {
      const raw = this.almacen && this.almacen.getItem(CLAVE);
      if (raw) this.datos = { ...LocalStore.vacio(), ...JSON.parse(raw) };
    } catch (e) { /* sin almacenamiento: queda en memoria */ }
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key !== CLAVE || !e.newValue) return;
        try { this.datos = { ...LocalStore.vacio(), ...JSON.parse(e.newValue) }; } catch (err) { return; }
        this.avisar();
      });
    }
  }

  vacio() {
    return !this.datos.config.rutas.length;
  }

  persistir() {
    try { this.almacen && this.almacen.setItem(CLAVE, JSON.stringify(this.datos)); } catch (e) { /* lleno o bloqueado */ }
    this.avisar();
  }

  avisar() {
    queueMicrotask(() => this.oyentes.forEach((o) => o.cb(clonar(o.leer()))));
  }

  escuchar(leer, cb) {
    const o = { leer, cb };
    this.oyentes.add(o);
    queueMicrotask(() => { if (this.oyentes.has(o)) cb(clonar(leer())); });
    return () => this.oyentes.delete(o);
  }

  async borrarTodo() {
    this.datos = LocalStore.vacio();
    this.persistir();
  }

  async cargar(datos) {
    this.datos = { ...LocalStore.vacio(), ...clonar(datos) };
    this.persistir();
  }

  // Config
  async getConfig() { return completarConfig(clonar(this.datos.config)); }
  async saveConfig(cfg) { this.datos.config = clonar(cfg); this.persistir(); }
  async hayRutasGuardadas() { return !this.vacio(); }

  // Rutas y clientes
  rutaDoc(id) { return this.datos.rutas[id] || { clientes: {} }; }
  async getRuta(id) { return clonar(this.rutaDoc(id)); }
  escucharRuta(id, cb) { return this.escuchar(() => this.rutaDoc(id), cb); }
  cambiarClientes(id, fn) {
    const r = this.rutaDoc(id);
    this.datos.rutas[id] = { ...r, clientes: fn({ ...(r.clientes || {}) }) };
    this.persistir();
  }
  async guardarCliente(id, cid, datos) { this.cambiarClientes(id, (cs) => ({ ...cs, [cid]: clonar(datos) })); }
  async agregarClientes(id, mapa) { this.cambiarClientes(id, (cs) => ({ ...cs, ...clonar(mapa) })); }
  async reemplazarClientes(id, mapa) { this.cambiarClientes(id, () => clonar(mapa)); }
  // Cambia solo algunos campos de algunos clientes: { cid: { direccion: '…' } }
  async actualizarClientes(id, cambios) {
    this.cambiarClientes(id, (cs) => {
      Object.entries(cambios).forEach(([cid, campos]) => { if (cs[cid]) cs[cid] = { ...cs[cid], ...clonar(campos) }; });
      return cs;
    });
  }
  async ordenarClientes(id, ordenes) {
    this.cambiarClientes(id, (cs) => {
      Object.entries(ordenes).forEach(([cid, orden]) => { if (cs[cid]) cs[cid] = { ...cs[cid], orden }; });
      return cs;
    });
  }
  async borrarCliente(id, cid) { this.cambiarClientes(id, (cs) => { delete cs[cid]; return cs; }); }
  async borrarRuta(id) {
    delete this.datos.rutas[id];
    this.persistir();
  }

  // Pedidos
  escucharPedidos(fecha, cb) { return this.escuchar(() => this.datos.pedidos[fecha] || {}, cb); }
  escucharPedidosDesde(fecha, cb) {
    return this.escuchar(() => Object.keys(this.datos.pedidos).filter((f) => f >= fecha).sort()
      .map((f) => ({ fecha: f, pedidos: this.datos.pedidos[f] })), cb);
  }
  async guardarPedido(fecha, pid, datos) {
    this.datos.pedidos[fecha] = { ...(this.datos.pedidos[fecha] || {}), [pid]: { ...clonar(datos), por: this.usuario } };
    this.persistir();
  }
  async borrarPedido(fecha, pid) {
    const p = { ...(this.datos.pedidos[fecha] || {}) };
    delete p[pid];
    this.datos.pedidos[fecha] = p;
    this.persistir();
  }
}

// ── Firebase ───────────────────────────────────────────────────────────────
export class FirebaseStore {
  constructor() {
    this.modo = 'firebase';
    this.usuario = '';
  }

  static iniciarApp() {
    const fb = window.firebase;
    if (!fb) throw new Error('No se pudo cargar Firebase (¿sin internet la primera vez?)');
    if (!fb.apps.length) {
      fb.initializeApp(firebaseConfig);
      // Guarda en el equipo: si se corta internet se sigue trabajando.
      fb.firestore().enablePersistence({ synchronizeTabs: true }).catch(() => {});
    }
    return fb;
  }

  async init(user) {
    const fb = FirebaseStore.iniciarApp();
    this.fb = fb;
    this.db = fb.firestore();
    this.FV = fb.firestore.FieldValue;
    this.FP = fb.firestore.FieldPath;
    this.usuario = (user && (user.email || user.uid)) || '';
  }

  doc(col, id) { return this.db.collection(col).doc(id); }

  oir(ref, transformar, cb, alError) {
    return ref.onSnapshot(
      (snap) => cb(transformar(snap)),
      (e) => { console.error(e); if (alError) alError(e); }
    );
  }

  // Config
  async getConfig() {
    const snap = await this.doc(COL.config, 'general').get();
    return completarConfig(snap.exists ? snap.data() : null);
  }
  async saveConfig(cfg) { await this.doc(COL.config, 'general').set(cfg); }
  // Pregunta al servidor (no a la copia del equipo). Sin internet tira error.
  async hayRutasGuardadas() {
    const snap = await this.doc(COL.config, 'general').get({ source: 'server' });
    return snap.exists && Array.isArray(snap.data().rutas) && snap.data().rutas.length > 0;
  }

  // Rutas y clientes
  async getRuta(id) {
    const snap = await this.doc(COL.rutas, id).get();
    return snap.exists ? { clientes: {}, ...snap.data() } : { clientes: {} };
  }
  escucharRuta(id, cb, alError) {
    return this.oir(this.doc(COL.rutas, id), (s) => (s.exists ? { clientes: {}, ...s.data() } : { clientes: {} }), cb, alError);
  }
  async guardarCliente(id, cid, datos) {
    // mergeFields: reemplaza ese cliente entero (si se borró la nota, se borra) y no toca los demás.
    await this.doc(COL.rutas, id).set({ clientes: { [cid]: datos } }, { mergeFields: [new this.FP('clientes', cid)] });
  }
  async agregarClientes(id, mapa) {
    await this.doc(COL.rutas, id).set({ clientes: mapa }, { merge: true });
  }
  async reemplazarClientes(id, mapa) {
    await this.doc(COL.rutas, id).set({ clientes: mapa }, { mergeFields: ['clientes'] });
  }
  // Cambia solo algunos campos de algunos clientes: { cid: { direccion: '…' } }
  async actualizarClientes(id, cambios) {
    if (Object.keys(cambios).length) await this.doc(COL.rutas, id).set({ clientes: cambios }, { merge: true });
  }
  async ordenarClientes(id, ordenes) {
    const clientes = {};
    Object.entries(ordenes).forEach(([cid, orden]) => { clientes[cid] = { orden }; });
    if (Object.keys(clientes).length) await this.doc(COL.rutas, id).set({ clientes }, { merge: true });
  }
  async borrarCliente(id, cid) {
    await this.doc(COL.rutas, id).set({ clientes: { [cid]: this.FV.delete() } }, { merge: true });
  }
  async borrarRuta(id) {
    await this.doc(COL.rutas, id).delete();
  }

  // Pedidos
  escucharPedidos(fecha, cb, alError) {
    return this.oir(this.doc(COL.pedidos, fecha), (s) => (s.exists ? s.data() : {}), cb, alError);
  }
  escucharPedidosDesde(fecha, cb, alError) {
    const q = this.db.collection(COL.pedidos).where(this.FP.documentId(), '>=', fecha).limit(60);
    return this.oir(q, (s) => s.docs.map((d) => ({ fecha: d.id, pedidos: d.data() })), cb, alError);
  }
  async guardarPedido(fecha, pid, datos) {
    await this.doc(COL.pedidos, fecha).set({ [pid]: { ...datos, por: this.usuario } }, { mergeFields: [new this.FP(pid)] });
  }
  async borrarPedido(fecha, pid) {
    await this.doc(COL.pedidos, fecha).set({ [pid]: this.FV.delete() }, { merge: true });
  }
}
