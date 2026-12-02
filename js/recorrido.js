// ── La hoja de un día ──────────────────────────────────────────────────────
// Junta los clientes fijos de la ruta (en su orden) con los pedidos de ese día.
// Un pedido de un cliente de la lista va pegado a ese cliente; un pedido de
// alguien que no está en la lista es un renglón más, puesto después del
// cliente que eligió la oficina (o al final).

export const INICIO = '_inicio';

export function clientesActivos(clientes) {
  return Object.entries(clientes || {})
    .filter(([, c]) => c && !c.baja)
    .map(([id, c]) => ({ ...c, id }))
    .sort((a, b) => (a.orden ?? 1e9) - (b.orden ?? 1e9) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
}

export function clientesDeBaja(clientes) {
  return Object.entries(clientes || {})
    .filter(([, c]) => c && c.baja)
    .map(([id, c]) => ({ ...c, id }))
    .sort((a, b) => String(b.baja).localeCompare(String(a.baja)) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
}

export function pedidosDeRuta(pedidos, rutaId) {
  return Object.entries(pedidos || {})
    .filter(([, p]) => p && typeof p === 'object' && p.rutaId === rutaId)
    .map(([id, p]) => ({ ...p, id }))
    .sort((a, b) => (a.creado || 0) - (b.creado || 0));
}

export function armarHoja({ clientes, pedidos, rutaId }) {
  const lista = clientesActivos(clientes).map((c) => ({ key: c.id, tipo: 'cliente', cliente: c, pedidos: [] }));
  const porId = new Map(lista.map((p) => [p.key, p]));
  const sueltos = [];
  pedidosDeRuta(pedidos, rutaId).forEach((p) => {
    const destino = p.clienteId && porId.get(p.clienteId);
    if (destino) destino.pedidos.push(p);
    else sueltos.push(p);
  });

  // Los pedidos de clientes que no están en la lista se meten donde dijo la oficina,
  // respetando el orden en que se anotaron si hay varios en el mismo lugar.
  const ultimoTras = new Map();
  let alInicio = 0;
  sueltos.forEach((p) => {
    const renglon = {
      key: p.id,
      tipo: 'pedido',
      cliente: { id: null, nombre: p.nombre || 'Pedido', direccion: p.direccion || '', zona: p.zona || '', nota: '', tel: p.tel || '' },
      pedidos: [p]
    };
    if (p.despues === INICIO) {
      lista.splice(alInicio++, 0, renglon);
      return;
    }
    const ancla = p.despues && porId.has(p.despues) ? (ultimoTras.get(p.despues) || p.despues) : null;
    const i = ancla ? lista.findIndex((x) => x.key === ancla) : -1;
    if (i >= 0) {
      lista.splice(i + 1, 0, renglon);
      ultimoTras.set(p.despues, renglon.key);
    } else {
      lista.push(renglon);
    }
  });

  return lista.map((p, i) => ({ ...p, n: i + 1 }));
}

export function resumen(renglones) {
  return {
    total: renglones.length,
    conPedido: renglones.filter((r) => r.pedidos.length).length,
    nuevos: renglones.filter((r) => r.tipo === 'pedido').length
  };
}

// Nuevo orden 1..N para una lista de ids; devuelve solo los que cambian.
export function renumerar(ids, clientes) {
  const cambios = {};
  ids.forEach((id, i) => {
    if (!clientes[id] || clientes[id].orden !== i + 1) cambios[id] = i + 1;
  });
  return cambios;
}
