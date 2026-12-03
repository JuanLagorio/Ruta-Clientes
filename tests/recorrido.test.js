import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armarHoja, resumen, clientesActivos, renumerar, INICIO } from '../js/recorrido.js';
import { hojaHTML } from '../js/hoja.js';

const clientes = {
  a: { nombre: 'A', orden: 1 },
  b: { nombre: 'B', orden: 2, nota: 'Abre a las 9' },
  c: { nombre: 'C', orden: 3, baja: '2026-11-30' },
  d: { nombre: 'D', orden: 4 }
};

test('solo los activos, en orden', () => {
  assert.deepEqual(clientesActivos(clientes).map((c) => c.id), ['a', 'b', 'd']);
});

test('los pedidos de clientes de la lista van pegados al cliente', () => {
  const pedidos = { p1: { rutaId: 'r', clienteId: 'b', nombre: 'B', detalle: '2 lavandinas', creado: 1 }, otro: { rutaId: 'x', clienteId: 'a', detalle: 'no', creado: 2 } };
  const rs = armarHoja({ clientes, pedidos, rutaId: 'r' });
  assert.deepEqual(rs.map((p) => p.key), ['a', 'b', 'd']);
  assert.equal(rs[1].pedidos[0].detalle, '2 lavandinas');
  assert.equal(rs[0].pedidos.length, 0);
});

test('los pedidos de clientes nuevos se meten donde dijo la oficina, en el orden en que se anotaron', () => {
  const pedidos = {
    p1: { rutaId: 'r', clienteId: null, nombre: 'Nuevo 1', despues: 'a', creado: 1 },
    p2: { rutaId: 'r', clienteId: null, nombre: 'Nuevo 2', despues: 'a', creado: 2 },
    p3: { rutaId: 'r', clienteId: null, nombre: 'Al principio', despues: INICIO, creado: 3 },
    p4: { rutaId: 'r', clienteId: null, nombre: 'Al final', creado: 4 },
    p5: { rutaId: 'r', clienteId: 'c', nombre: 'Dado de baja', despues: null, creado: 5 }
  };
  const rs = armarHoja({ clientes, pedidos, rutaId: 'r' });
  assert.deepEqual(rs.map((p) => p.key), ['p3', 'a', 'p1', 'p2', 'b', 'd', 'p4', 'p5']);
  assert.deepEqual(rs.map((p) => p.n), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(rs[2].tipo, 'pedido');
  assert.deepEqual(resumen(rs), { total: 8, conPedido: 5, nuevos: 5 });
});

test('renumerar devuelve solo lo que cambia', () => {
  assert.deepEqual(renumerar(['b', 'a', 'd'], clientes), { b: 1, a: 2, d: 3 });
  assert.deepEqual(renumerar(['a', 'b'], clientes), {});
});

test('la hoja impresa: casilla, número, nota, pedido, columna de comentario; sin razón social ni RUT', () => {
  const pedidos = { p1: { rutaId: 'r', clienteId: 'b', detalle: '2 lavandinas', creado: 1 } };
  const renglones = armarHoja({ clientes, pedidos, rutaId: 'r' });
  const html = hojaHTML({ ruta: { nombre: 'Reparto 1 · Martes' }, fecha: '2026-12-01', renglones });
  assert.equal((html.match(/class="casilla"/g) || []).length, 3);
  assert.equal((html.match(/<td class="h-coment">/g) || []).length, 3);
  assert.match(html, /Abre a las 9/);
  assert.match(html, /PEDIDO: 2 lavandinas/);
  assert.doesNotMatch(html, /Pedidos del día/);
  assert.equal((html.match(/PEDIDO:/g) || []).length, 1);
  assert.match(html, /Martes 1 de diciembre/);
  assert.doesNotMatch(html, /RUT|Raz[oó]n/i);
});

test('la hoja escapa lo que escribe la oficina', () => {
  const renglones = armarHoja({ clientes: { a: { nombre: '<b>x</b>', orden: 1 } }, pedidos: {}, rutaId: 'r' });
  assert.doesNotMatch(hojaHTML({ ruta: { nombre: 'R' }, fecha: '2026-12-01', renglones }), /<b>x<\/b>/);
});

test('hoja impresa: el teléfono no sale, la dirección y la localidad sí', () => {
  const renglones = armarHoja({
    clientes: { a: { nombre: 'Bar Uno', direccion: 'Calle 1', zona: 'El Pinar', tel: '099000005', orden: 1 } },
    pedidos: {}, rutaId: 'r'
  });
  const html = hojaHTML({ ruta: { nombre: 'R' }, fecha: '2026-12-01', renglones });
  assert.match(html, /Calle 1 · El Pinar/);
  assert.doesNotMatch(html, /099000005|Tel\./);
});
