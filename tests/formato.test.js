import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalStore } from '../js/store.js';
import { cambiosDeFormato, acomodarFormato, FORMATO } from '../js/formato.js';
import { mayorQueSirve } from '../js/impresion.js';
import { nombrePropio } from '../js/util.js';

function memoria() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('direcciones: mismo formato que los nombres, también después de punto o coma', () => {
  assert.equal(nombrePropio('AV.CALCAGNO'), 'Av.Calcagno');
  assert.equal(nombrePropio('gianatassio y sta, lucia'), 'Gianatassio Y Sta, Lucia');
  assert.equal(nombrePropio('BVAR. ESPAÑA 2500'), 'Bvar. España 2500');
  assert.equal(nombrePropio('calle 23 y Becu'), 'Calle 23 Y Becu');
});

test('formato: solo cambia lo que hace falta', () => {
  const cambios = cambiosDeFormato({
    a: { nombre: 'Panaderia Uno', direccion: 'calle 1', zona: 'EL PINAR', nota: 'ABRE A LAS 9' },
    b: { nombre: 'Bar Dos', direccion: 'Calle 2', zona: '' },
    c: { nombre: 'PIZZERIA TRES', direccion: '', zona: 'Solymar' }
  });
  assert.deepEqual(cambios, {
    a: { direccion: 'Calle 1', zona: 'El Pinar' },
    c: { nombre: 'Pizzeria Tres' }
  });
});

test('formato: acomoda lo guardado una sola vez y no toca notas ni orden', async () => {
  const s = new LocalStore(memoria());
  await s.init();
  await s.saveConfig({ rutas: [{ id: 'r1', nombre: 'Reparto 1 · Lunes', dias: [1], zona: 'ciudad de la costa' }] });
  await s.reemplazarClientes('r1', {
    c1: { nombre: 'Panaderia Uno', direccion: 'AV.CALCAGNO y racine', zona: 'el pinar', nota: 'abre a las 9', orden: 1 },
    c2: { nombre: 'Bar Dos', direccion: 'Calle 2', zona: '', nota: '', orden: 2 }
  });
  const r = await acomodarFormato(s, await s.getConfig());
  assert.equal(r.clientes, 1);
  assert.equal(r.config.formato, FORMATO);
  assert.equal(r.config.rutas[0].zona, 'Ciudad De La Costa');
  const c1 = (await s.getRuta('r1')).clientes.c1;
  assert.deepEqual(c1, { nombre: 'Panaderia Uno', direccion: 'Av.Calcagno Y Racine', zona: 'El Pinar', nota: 'abre a las 9', orden: 1 });
  assert.equal(await acomodarFormato(s, await s.getConfig()), null); // ya está hecho
});

test('hoja oficio: busca el mayor valor que entra', () => {
  // alto de la hoja según la escala: entra si alto * k <= 100
  const k = mayorQueSirve((x) => 160 * x <= 100, 0.4, 1);
  assert.ok(k <= 100 / 160 && k > 100 / 160 - 0.001);
  assert.equal(mayorQueSirve(() => true, 0, 9), 9); // sobra lugar: lo máximo
  assert.equal(mayorQueSirve(() => false, 0.4, 1), 0.4); // ni achicando entra: lo mínimo
});
