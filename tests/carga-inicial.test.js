import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalStore } from '../js/store.js';
import { leerDatosIniciales, cargarDatosIniciales, ARCHIVO } from '../js/carga-inicial.js';

function memoria() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

const DATOS = {
  config: { rutas: [{ id: 'reparto-1', nombre: 'Reparto 1 · Lunes', dias: [1], zona: 'Montevideo', orden: 11 }] },
  rutas: { 'reparto-1': { clientes: { c001: { nombre: 'Panaderia La Espiga', direccion: 'Av. Brasil 2810', orden: 1 } } } },
  pedidos: {}
};

test('carga inicial: con la base vacía carga rutas y clientes', async () => {
  const s = new LocalStore(memoria());
  await s.init();
  assert.equal(await cargarDatosIniciales(s, DATOS), 1);
  assert.deepEqual((await s.getConfig()).rutas.map((r) => r.id), ['reparto-1']);
  assert.equal((await s.getRuta('reparto-1')).clientes.c001.nombre, 'Panaderia La Espiga');
});

test('carga inicial: si ya hay rutas no toca nada', async () => {
  const s = new LocalStore(memoria());
  await s.init();
  await s.saveConfig({ rutas: [{ id: 'otra', nombre: 'Otra', dias: [2] }] });
  await s.reemplazarClientes('otra', { x: { nombre: 'X', orden: 1 } });
  assert.equal(await cargarDatosIniciales(s, DATOS), 0);
  assert.deepEqual((await s.getConfig()).rutas.map((r) => r.id), ['otra']);
  assert.deepEqual(Object.keys((await s.getRuta('reparto-1')).clientes), []);
});

test('carga inicial: sin archivo (como en GitHub Pages) no hay nada que cargar', async () => {
  let pedido = null;
  const no = await leerDatosIniciales(async (u) => { pedido = u; return { ok: false }; });
  assert.equal(pedido, ARCHIVO);
  assert.equal(no, null);
  assert.equal(await leerDatosIniciales(async () => { throw new Error('sin red'); }), null);
  assert.equal(await leerDatosIniciales(async () => ({ ok: true, json: async () => ({ config: { rutas: [] }, rutas: {} }) })), null);
  const si = await leerDatosIniciales(async () => ({ ok: true, json: async () => DATOS }));
  assert.equal(si.config.rutas.length, 1);
});
