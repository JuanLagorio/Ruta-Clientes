// ── Cambios en los clientes de una ruta que se usan desde varias pantallas ──
import { clientesActivos, renumerar, INICIO } from './recorrido.js';
import { idAleatorio, hoyISO, limpiar, esc, nombrePropio } from './util.js';

export function datosCliente(d) {
  return {
    nombre: nombrePropio(d.nombre),
    direccion: nombrePropio(d.direccion),
    zona: nombrePropio(d.zona),
    nota: limpiar(d.nota),
    tel: limpiar(d.tel)
  };
}

// Agrega un cliente a la ruta, después de "despues" (id de cliente, INICIO o nada = al final).
// Devuelve el id nuevo.
export async function insertarCliente(app, rutaId, clientes, datos, despues) {
  const cid = idAleatorio('c');
  const ids = clientesActivos(clientes).map((c) => c.id);
  const i = despues === INICIO ? 0 : despues && ids.includes(despues) ? ids.indexOf(despues) + 1 : ids.length;
  ids.splice(i, 0, cid);
  const conNuevo = { ...clientes, [cid]: { ...datos } };
  const cambios = renumerar(ids, conNuevo);
  const orden = cambios[cid];
  delete cambios[cid];
  await app.escribir(() => app.store.guardarCliente(rutaId, cid, { ...datosCliente(datos), orden, alta: hoyISO() }));
  if (Object.keys(cambios).length) await app.escribir(() => app.store.ordenarClientes(rutaId, cambios));
  return cid;
}

// Mueve un cliente a la posición n (1 = primero) entre los activos.
export async function moverCliente(app, rutaId, clientes, cid, n) {
  const ids = clientesActivos(clientes).map((c) => c.id).filter((x) => x !== cid);
  const i = Math.max(0, Math.min(ids.length, n - 1));
  ids.splice(i, 0, cid);
  const cambios = renumerar(ids, clientes);
  if (Object.keys(cambios).length) await app.escribir(() => app.store.ordenarClientes(rutaId, cambios));
}

export function opcionesPosicion(clientes, elegido, { conInicio = true, excluir = null } = {}) {
  const activos = clientesActivos(clientes).filter((c) => c.id !== excluir);
  return (conInicio ? '<option value="' + INICIO + '"' + (elegido === INICIO ? ' selected' : '') + '>Al principio de la ruta</option>' : '') +
    activos.map((c, i) => '<option value="' + c.id + '"' + (elegido === c.id ? ' selected' : '') + '>Después de ' + (i + 1) + '. ' +
      esc(c.nombre) + '</option>').join('') +
    '<option value=""' + (!elegido ? ' selected' : '') + '>Al final de la ruta</option>';
}

// Mueve un cliente para que quede después de "despues" (id, INICIO o nada = al final).
export async function moverDespues(app, rutaId, clientes, cid, despues) {
  const ids = clientesActivos(clientes).map((c) => c.id).filter((x) => x !== cid);
  const i = despues === INICIO ? 0 : despues && ids.includes(despues) ? ids.indexOf(despues) + 1 : ids.length;
  return moverCliente(app, rutaId, clientes, cid, i + 1);
}

// El cliente que está justo antes (para mostrar "Después de …" al editar).
export function anteriorDe(clientes, cid) {
  const ids = clientesActivos(clientes).map((c) => c.id);
  const i = ids.indexOf(cid);
  return i <= 0 ? INICIO : ids[i - 1];
}
