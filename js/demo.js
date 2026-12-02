// ── Datos de ejemplo para el modo prueba ───────────────────────────────────
// Clientes inventados (los reales se importan de las planillas, nunca van al código).

import { hoyISO, diaSemana, DIAS, nombrePropio } from './util.js';

const R1 = [
  ['Panadería La Espiga', 'Av. Brasil 2810', '', 'Abre a las 9', ''],
  ['Carnicería Don Tito', 'Benito Blanco 1020', '', '', ''],
  ['Pizzería Bella Napoli', '21 de Setiembre 2900', '', '', ''],
  ['Rotisería El Fogón', 'Ellauri 950', '', '', ''],
  ['Pastas Nonna Rosa', 'Pedro Berro 1100', '', '', '099123456'],
  ['Heladería Polo Sur', 'Rambla Gandhi y Ellauri', '', '', ''],
  ['Café del Puerto', 'José Martí 3200', '', '', ''],
  ['Confitería Las Delicias', 'Bvar. España 2500', '', '1 vez por mes', ''],
  ['Pollería El Gallo', 'Juan Benito Blanco 870', '', '', ''],
  ['Sushi Nami', 'Luis de la Torre 600', '', '', ''],
  ['Parrillada La Brasa', 'Av. Brasil y Libertad', '', '', ''],
  ['Almacén Doña Elena', 'Chucarro 1150', '', 'Después de las 10', ''],
  ['Gimnasio Fuerza', 'Rivera 2900', '', '', ''],
  ['Cantina Club Atlético', 'Gestido 2700', '', '', '']
];
const R2 = [
  ['Panadería San Jorge', '18 de Julio 1500', '', '', ''],
  ['Kiosco El Pasaje', 'Andes 1300', '', '', ''],
  ['Restaurante Lo de Tito', 'Ciudadela 1200', '', 'Entrar por el costado', ''],
  ['Fiambrería Central', 'Colonia 1100', '', '', ''],
  ['Bar Los Amigos', 'Paraguay 1400', '', '', ''],
  ['Heladería Frutal', 'Constituyente 1700', '', '', ''],
  ['Carnicería La Unión', 'Mercedes 1600', '', '', ''],
  ['Pizzería Don Carlo', 'Gaboto 1500', '', '', ''],
  ['Café Tribuna', 'Rondeau 1450', '', '', ''],
  ['Pastas Doña Ana', 'Uruguay 1800', '', '', '']
];
const R3 = [
  ['Panadería Los Pinos', 'Giannattasio km 21', 'Lagomar', '', ''],
  ['Pizzería Del Mar', 'Av. Calcagno y Racine', '', '', ''],
  ['Carnicería La Costa', 'Av. Becú 1500', '', '', ''],
  ['Café Arena', 'Rambla Costanera y Bajada 12', '', '', ''],
  ['Heladería Ola', 'Pérez Butler y Machado', 'El Pinar', '', ''],
  ['Rotisería Pino Verde', 'Pérez Butler 3000', 'El Pinar', 'Cerrado los lunes', ''],
  ['Almacén El Faro', 'Av. Artigas y Costanera', 'El Pinar', '', ''],
  ['Parador Sol', 'Rambla y Bajada 19', 'El Pinar', '', '']
];

function armarClientes(filas, prefijo) {
  const out = {};
  filas.forEach(([nombre, direccion, zona, nota, tel], i) => {
    out[prefijo + (i + 1)] = { nombre: nombrePropio(nombre), direccion: nombrePropio(direccion), zona: nombrePropio(zona), nota, tel, orden: i + 1, alta: '2026-11-01' };
  });
  return out;
}

export function generarDemo() {
  const hoy = hoyISO();
  const dow = diaSemana(hoy);
  const otro = (dow + 2) % 7;
  const dia = (d) => DIAS[d].charAt(0).toUpperCase() + DIAS[d].slice(1);

  const rutas = [
    { id: 'demo-r1', nombre: 'Reparto 1 · ' + dia(dow), dias: [dow], zona: 'Montevideo', orden: 1 },
    { id: 'demo-r2', nombre: 'Reparto 2 · ' + dia(dow), dias: [dow], zona: 'Montevideo', orden: 2 },
    { id: 'demo-r5', nombre: 'Reparto 5 · ' + dia(otro) + ' · Costa de Oro', dias: [otro], zona: 'Ciudad De La Costa', orden: 3 }
  ];

  const c1 = armarClientes(R1, 'd1c');
  const c2 = armarClientes(R2, 'd2c');
  const c3 = armarClientes(R3, 'd5c');

  const pedidos = {
    [hoy]: {
      demoP1: { rutaId: 'demo-r1', clienteId: 'd1c5', nombre: 'Pastas Nonna Rosa', direccion: 'Pedro Berro 1100', zona: '', detalle: '2 lavandinas 5 L y 1 desengrasante 1 L', creado: 1, por: 'ejemplo' },
      demoP2: { rutaId: 'demo-r1', clienteId: null, nombre: 'Bar La Esquina', direccion: 'Ellauri Y Berro', zona: '', tel: '', despues: 'd1c7', detalle: '1 bidón de detergente 5 L', creado: 2, por: 'ejemplo' },
      demoP3: { rutaId: 'demo-r2', clienteId: 'd2c4', nombre: 'Fiambrería Central', direccion: 'Colonia 1100', zona: '', detalle: '3 rollos de papel de cocina', creado: 3, por: 'ejemplo' }
    }
  };

  return {
    config: { rutas },
    rutas: { 'demo-r1': { clientes: c1 }, 'demo-r2': { clientes: c2 }, 'demo-r5': { clientes: c3 } },
    pedidos
  };
}
