// Mismo proyecto de Firebase que el sitio y la app de Cargas (donasol-9255f).
// Las rutas se guardan en colecciones propias ("ruta_…"), así que no tocan
// el catálogo, los precios ni las cargas.
export const firebaseConfig = {
  apiKey:            'AIzaSyB7vslGtZ0p36LNiczI2UBgS5E3cByeQIw',
  authDomain:        'donasol-9255f.firebaseapp.com',
  projectId:         'donasol-9255f',
  storageBucket:     'donasol-9255f.firebasestorage.app',
  messagingSenderId: '432744152923',
  appId:             '1:432744152923:web:15a269af35fd4674d4e47e'
};

export const COL = {
  config: 'ruta_config',   // general: la lista de rutas (nombre, días, localidad)
  rutas: 'ruta_rutas',     // un documento por ruta con todos sus clientes
  pedidos: 'ruta_pedidos'  // un documento por fecha con los pedidos de todas las rutas
};
