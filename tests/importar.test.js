// Filas inventadas con las mismas formas que las planillas reales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerPlanilla, sugerirRuta, separarNotas, comoTelefono, sacarTelefono, marcarRepetidos } from '../js/importar.js';
import { nombrePropio } from '../js/util.js';

test('NOMBRE | (vacía) | DIRECCION: el nombre puede estar en A o en B', () => {
  const r = leerPlanilla([
    [null, 'VIERNES REPARTO 1', null, null, null, null, null],
    ['NOMBRE', null, 'DIRECCION', 'RAZON SOCIAL', 'RUT', 'ENTRADA ', 'SALIDA '],
    [null, 'panaderia uno ', 'calle 1234', 'uno srl', 211111110011, null, null],
    ['NOMBRE', 'IMPROPIO', 'otra 55', null, null, null, null],
    ['cafe dos', null, 'calle 99', null, null, null, null],
    ['espacio tres ', 'ESPACIO TRES', 'calle 3', null, null, null, null]
  ], 'reparto 1 VIERNES.xlsx');
  assert.deepEqual(r.clientes.map((c) => c.nombre), ['Panaderia Uno', 'Impropio', 'Cafe Dos', 'Espacio Tres']);
  assert.equal(r.clientes[0].direccion, 'Calle 1234');
  assert.equal(r.avisos.length, 0);
  assert.deepEqual(r.ruta, { nombre: 'Reparto 1 · Viernes', reparto: 1, dias: [5], zona: 'Montevideo' });
});

test('la razón social y el RUT no se importan, pero las notas entre asteriscos sí', () => {
  const r = leerPlanilla([
    ['nombre', 'dirección', 'razón social', 'rut'],
    ['Pizzeria Cuatro', 'calle 4', '*ABRE A LAS 9 HS*', null],
    ['Grazie ** + 10,30HS.**', 'calle 5', 'algo sa', 210000000017],
    ['la cinco', 'calle 6', '** 1 x mes**', null]
  ], 'x.xlsx');
  assert.deepEqual(r.clientes.map((c) => [c.nombre, c.nota]), [
    ['Pizzeria Cuatro', 'ABRE A LAS 9 HS'],
    ['Grazie', '+ 10,30HS.'],
    ['La Cinco', '1 x mes']
  ]);
  assert.ok(r.clientes.every((c) => !JSON.stringify(c).includes('algo sa')));
});

test('localidades anotadas (con o sin asteriscos) van a "localidad"', () => {
  const r = leerPlanilla([
    ['CLIENTE', 'DIRECCION', 'RAZON SOCIAL', 'RUT'],
    ['panaderia seis', 'perez butler y machado', 'EL PINAR ', null],
    ['pizzeria siete *las piedras', 'garibaldi 10', null, null],
    ['burguer ocho', 'SALINAS', null, null]
  ], 'x.xlsx');
  assert.deepEqual(r.clientes.map((c) => [c.nombre, c.direccion, c.zona]), [
    ['Panaderia Seis', 'Perez Butler Y Machado', 'El Pinar'],
    ['Pizzeria Siete', 'Garibaldi 10', 'Las Piedras'],
    ['Burguer Ocho', '', 'Salinas']
  ]);
});

test('teléfonos: en la dirección, entre asteriscos o con el nombre del contacto', () => {
  const r = leerPlanilla([
    ['nombre', 'dirección', 'razón social', 'rut'],
    ['ORIGAMI', 99000004, null, null],
    ['la nueve', 'calle 9', '*099000003*', 'ana 099000001'],
    ['carnes diez', 'calle 10', '*perez099000002*', null]
  ], 'x.xlsx');
  assert.deepEqual(r.clientes.map((c) => [c.direccion, c.tel, c.nota]), [
    ['', '099000004', ''],
    ['Calle 9', '099000003', 'ana 099000001'],
    ['Calle 10', '099000002', 'perez']
  ]);
});

test('dos nombres distintos en A y B: se juntan y se avisa', () => {
  const r = leerPlanilla([
    ['NOMBRE', null, 'DIRECCION'],
    ['otro nombre', 'NOMBRE OFICIAL', 'calle 1']
  ], 'x.xlsx');
  assert.equal(r.clientes[0].nombre, 'Nombre Oficial / Otro Nombre');
  assert.equal(r.avisos.length, 1);
});

test('nombre todo entre asteriscos y apóstrofo escrito con asterisco', () => {
  const r = leerPlanilla([
    ['nombre', 'dirección'],
    ['*Carniceria Once xLa Familia* ', '8 de octubre 4135'],
    ['PIZZERIA LUIGI*S', 'giannattasio y almenara']
  ], 'x.xlsx');
  assert.deepEqual(r.clientes.map((c) => c.nombre), ['Carniceria Once Xla Familia', "Pizzeria Luigi's"]);
});

test('ignora columnas sin encabezado (copias sueltas a la derecha)', () => {
  const fila = ['doce', 'calle 12', null, null, null, null, null, null, 'basura', 'calle 12', 'doce'];
  const r = leerPlanilla([['NOMBRE ', 'DIRECCION', 'RAZON SOCIAL', 'RUT', 'ENTRADA', 'SALIDA '], fila], 'x.xlsx');
  assert.deepEqual(r.clientes, [{ nombre: 'Doce', direccion: 'Calle 12', zona: '', nota: '', tel: '' }]);
});

test('sin encabezado no inventa clientes', () => {
  const r = leerPlanilla([['hola', 'chau']], 'x.xlsx');
  assert.equal(r.clientes.length, 0);
  assert.equal(r.avisos.length, 1);
});

test('nombre de la ruta desde el archivo y el título', () => {
  assert.equal(sugerirRuta('REP.JUEVES COSTA ORO R5.xlsx', 'COSTA DE ORO- JUEVES R5').nombre, 'Reparto 5 · Jueves · Costa de Oro');
  assert.equal(sugerirRuta('REP.JUEVES COSTA ORO R5.xlsx', 'COSTA DE ORO- JUEVES R5').zona, 'Ciudad De La Costa');
  assert.equal(sugerirRuta('reparto 2 LUNES.xlsx', 'REPARTO R2   LUNES (CERRO/CIUDAD VIEJA)').nombre, 'Reparto 2 · Lunes · Cerro/Ciudad Vieja');
  assert.equal(sugerirRuta('reparto 4 PIRIAPOLIS-ATLANTIDA.xlsx', 'REPARTO PIRIAPOLIS -ATANTIDA').nombre, 'Reparto 4 · Piriapolis-Atlantida');
  assert.deepEqual(sugerirRuta('reparto R3 Miércoles.xlsx', 'REPARTO MIERCOLES R3').dias, [3]);
  assert.deepEqual(sugerirRuta('reparto 4 PUNTA DEL ESTE.xlsx', 'REPARTO R4 PUNTA DEL ESTE'),
    { nombre: 'Reparto 4 · Punta del Este', reparto: 4, dias: [], zona: 'Punta Del Este' });
});

test('piezas sueltas', () => {
  assert.deepEqual(separarNotas('perez y fuentes casi precursores *'), { principal: 'perez y fuentes casi precursores', notas: [] });
  assert.equal(comoTelefono('099 123 456'), '099123456');
  assert.equal(comoTelefono('24001234'), '24001234');
  assert.equal(comoTelefono(217380820010), null); // RUT
  assert.deepEqual(sacarTelefono('sin numero'), { tel: null, resto: 'sin numero' });
  const r = marcarRepetidos([{ nombre: 'Café Uno' }, { nombre: 'Dos' }], { a: { nombre: 'CAFE UNO' }, b: { nombre: 'Dos', baja: '2026-01-01' } });
  assert.deepEqual(r.map((c) => c.repetido), [true, false]);
});

test('nombres: minúscula y la primera letra de cada palabra en mayúscula', () => {
  assert.equal(nombrePropio('PANADERIA LUXEMBURGO'), 'Panaderia Luxemburgo');
  assert.equal(nombrePropio('panaderia  luxemburgo '), 'Panaderia Luxemburgo');
  assert.equal(nombrePropio('bar arocena (LA TAHONA)'), 'Bar Arocena (La Tahona)');
  assert.equal(nombrePropio("YUDA'S 2"), "Yuda's 2");
  assert.equal(nombrePropio('CAFÉ ÑANDÚ'), 'Café Ñandú');
  assert.equal(nombrePropio('mariandia/juan stelar'), 'Mariandia/Juan Stelar');
  const r = leerPlanilla([['nombre', 'dirección'], ['PANADERIA LE BRUN', 'BECU Y BELEN']], 'x.xlsx');
  assert.equal(r.clientes[0].nombre, 'Panaderia Le Brun');
  assert.equal(r.clientes[0].direccion, 'Becu Y Belen'); // las direcciones van con el mismo formato que los nombres
});
