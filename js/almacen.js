import { CURSOS, aplicarCambios } from './logica.js';

const PREFIJO = 'simulador-senati.'; // En GitHub Pages todos los sitios del usuario comparten localStorage

export function leer(clave, porDefecto) {
  try { return JSON.parse(localStorage.getItem(PREFIJO + clave)) ?? porDefecto; } catch { return porDefecto; }
}

/** Devuelve false si el navegador no pudo guardar (sin espacio o almacenamiento bloqueado). */
export function guardar(clave, valor) {
  try { localStorage.setItem(PREFIJO + clave, JSON.stringify(valor)); return true; } catch { return false; }
}

let original = [];
let banco = [];
const leerCambios = () => leer('cambios', { guardadas: [], eliminadas: [] });

export async function cargarBanco() {
  const listas = await Promise.all(Object.values(CURSOS).map(async ({ archivo }) => {
    const r = await fetch(archivo, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${archivo}: ${r.status}`);
    return r.json();
  }));
  original = listas.flat();
  banco = aplicarCambios(original, leerCambios());
}

export const preguntas = () => banco;

function cambiar(nuevos) {
  if (!guardar('cambios', nuevos)) return false;
  banco = aplicarCambios(original, nuevos);
  return true;
}

export function guardarPreguntas(lista) {
  const { guardadas, eliminadas } = leerCambios(); // Se relee por si otra pestaña guardó algo
  const ids = new Set(lista.map((p) => p.id));
  return cambiar({
    guardadas: [...guardadas.filter((p) => !ids.has(p.id)), ...lista],
    eliminadas: eliminadas.filter((id) => !ids.has(id)),
  });
}

export function eliminarPregunta(id) {
  const { guardadas, eliminadas } = leerCambios();
  return cambiar({ guardadas: guardadas.filter((p) => p.id !== id), eliminadas: [...new Set([...eliminadas, id])] });
}

export const restaurarBanco = () => cambiar({ guardadas: [], eliminadas: [] });
