// ── Carga inicial de clientes ──────────────────────────────────────────────
// La primera vez que se entra con la base vacía, si al lado de la app está
// datos/clientes-iniciales.json (armado de las planillas de Excel; no se sube a
// GitHub), se cargan esas rutas con sus clientes.
// Nunca pisa nada: solo carga si el servidor confirma que no hay ninguna ruta.

export const ARCHIVO = 'datos/clientes-iniciales.json';

export async function leerDatosIniciales(traer = (u, o) => fetch(u, o)) {
  try {
    const r = await traer(ARCHIVO, { cache: 'no-store' });
    if (!r.ok) return null;
    const d = await r.json();
    return d && d.config && Array.isArray(d.config.rutas) && d.config.rutas.length && d.rutas ? d : null;
  } catch (e) {
    return null;
  }
}

// Devuelve cuántos clientes cargó (0 si ya había rutas y no tocó nada).
export async function cargarDatosIniciales(store, datos) {
  if (await store.hayRutasGuardadas()) return 0;
  let total = 0;
  for (const r of datos.config.rutas) {
    const clientes = (datos.rutas[r.id] && datos.rutas[r.id].clientes) || {};
    await store.reemplazarClientes(r.id, clientes);
    total += Object.keys(clientes).length;
  }
  // La config va al final: si se corta a la mitad, la próxima vez vuelve a intentar.
  await store.saveConfig({ ...datos.config, rutas: datos.config.rutas });
  return total;
}
