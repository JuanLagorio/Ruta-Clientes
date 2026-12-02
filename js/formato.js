// ── Formato de lo que ya estaba guardado ───────────────────────────────────
// Nombres, direcciones y localidades van con mayúscula solo en la primera letra
// de cada palabra. Lo nuevo ya se guarda así; esto acomoda lo que se cargó
// antes, una sola vez (queda anotado en config.formato).

import { nombrePropio } from './util.js';

export const FORMATO = 2;
const CAMPOS = ['nombre', 'direccion', 'zona'];

// { cid: { campo: valorNuevo } } solo con lo que cambia.
export function cambiosDeFormato(clientes) {
  const cambios = {};
  Object.entries(clientes || {}).forEach(([cid, c]) => {
    if (!c) return;
    CAMPOS.forEach((k) => {
      if (typeof c[k] !== 'string' || !c[k]) return;
      const nuevo = nombrePropio(c[k]);
      if (nuevo !== c[k]) (cambios[cid] = cambios[cid] || {})[k] = nuevo;
    });
  });
  return cambios;
}

// Devuelve { config, clientes } con la config nueva y cuántos clientes cambió,
// o null si ya estaba hecho.
export async function acomodarFormato(store, config) {
  if ((config.formato || 0) >= FORMATO) return null;
  let clientes = 0;
  for (const r of config.rutas) {
    const doc = await store.getRuta(r.id);
    const cambios = cambiosDeFormato(doc.clientes);
    const n = Object.keys(cambios).length;
    if (n) {
      await store.actualizarClientes(r.id, cambios);
      clientes += n;
    }
  }
  const nueva = {
    ...config,
    rutas: config.rutas.map((r) => (r.zona ? { ...r, zona: nombrePropio(r.zona) } : r)),
    formato: FORMATO
  };
  await store.saveConfig(nueva);
  return { config: nueva, clientes };
}
