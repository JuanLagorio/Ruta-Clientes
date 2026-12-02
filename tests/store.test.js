import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalStore } from '../js/store.js';

function memoria() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}
const esperar = () => new Promise((r) => setTimeout(r, 0));

test('modo prueba: clientes y pedidos, con aviso a los que escuchan', async () => {
  const s = new LocalStore(memoria());
  await s.init();
  let ruta = null;
  let pedidos = null;
  const baja1 = s.escucharRuta('r', (r) => { ruta = r; });
  const baja2 = s.escucharPedidos('2026-12-02', (p) => { pedidos = p; });
  await s.agregarClientes('r', { a: { nombre: 'A', orden: 1 }, b: { nombre: 'B', orden: 2 } });
  await s.ordenarClientes('r', { a: 2, b: 1 });
  await esperar();
  assert.equal(ruta.clientes.a.orden, 2);

  await s.guardarCliente('r', 'a', { nombre: 'A2', orden: 2 });
  await s.borrarCliente('r', 'b');
  await esperar();
  assert.deepEqual(Object.keys(ruta.clientes), ['a']);
  assert.equal(ruta.clientes.a.nombre, 'A2');

  await s.guardarPedido('2026-12-02', 'p1', { rutaId: 'r', detalle: 'x' });
  await esperar();
  assert.equal(pedidos.p1.detalle, 'x');
  await s.borrarPedido('2026-12-02', 'p1');
  await esperar();
  assert.deepEqual(pedidos, {});
  baja1(); baja2();
});
