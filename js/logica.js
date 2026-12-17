// Reglas del simulador sin DOM ni almacenamiento: las usan la aplicación y las pruebas.

export const CURSOS = {
  'aws': { nombre: 'Tecnología Cloud con AWS', corto: 'AWS', archivo: 'datos/aws.json' },
  'bigdata': { nombre: 'Big Data y Análisis de Datos', corto: 'Big Data', archivo: 'datos/bigdata.json' },
  'azure-ia': { nombre: 'Conceptos Básicos de IA en Microsoft Azure', corto: 'IA en Azure', archivo: 'datos/azure-ia.json' },
};
export const DIFICULTADES = { basica: 'Básica', intermedia: 'Intermedia', avanzada: 'Avanzada' };
export const TIPOS = { unica: 'Opción única', multiple: 'Respuesta múltiple', vf: 'Verdadero o falso' };
export const MODOS = { practica: 'Práctica', examen: 'Examen' };

export const PRACTICA_MINIMO = 40;
export const EXAMEN_MINIMO = 101;
export const EXAMEN_CANTIDAD = 105;

export const normalizar = (t) =>
  String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function barajar(lista) {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/**
 * Elige primero las preguntas menos vistas. Incluye al menos una de cada tema (si la cantidad alcanza)
 * y reparte el resto en proporción al tamaño de cada tema.
 */
export function elegir(preguntas, cantidad, vistas = {}) {
  const veces = (p) => vistas[p.id] ?? 0;
  return temasDe(preguntas)
    .flatMap((tema) => {
      const grupo = barajar(preguntas.filter((p) => p.tema === tema)).sort((a, b) => veces(a) - veces(b));
      return grupo.map((p, i) => ({ p, resto: i > 0, veces: veces(p), lugar: (i + Math.random()) / grupo.length }));
    })
    .sort((a, b) => a.resto - b.resto || a.veces - b.veces || a.lugar - b.lugar)
    .slice(0, cantidad)
    .map(({ p }) => p);
}

/** Reparte la cantidad en partes iguales entre los cursos; si a uno le faltan preguntas, las ponen los demás. */
export function elegirExamen(preguntas, cantidad, vistas = {}) {
  const grupos = Object.keys(CURSOS).map((c) => preguntas.filter((p) => p.curso === c)).sort((a, b) => a.length - b.length);
  let faltan = cantidad;
  return grupos.flatMap((grupo, i) => {
    const elegidas = elegir(grupo, Math.ceil(faltan / (grupos.length - i)), vistas);
    faltan -= elegidas.length;
    return elegidas;
  });
}

function barajarOpciones(p) {
  if (p.tipo === 'vf') return p; // Verdadero y Falso conservan su orden habitual
  const orden = barajar(p.opciones.map((_, i) => i));
  return {
    ...p,
    opciones: orden.map((i) => p.opciones[i]),
    correctas: p.correctas.map((i) => orden.indexOf(i)),
  };
}

export function crearSesion({ curso, modo, preguntas, minutos, notaMinima }, ahora = Date.now()) {
  const elegidas = barajar(preguntas).map(barajarOpciones);
  return {
    curso, modo, minutos, notaMinima,
    inicio: ahora,
    limite: modo === 'examen' ? ahora + minutos * 60000 : null,
    actual: 0,
    preguntas: elegidas,
    respuestas: elegidas.map(() => []),
    marcadas: elegidas.map(() => false),
    reveladas: elegidas.map(() => false),
    resultado: null,
  };
}

/** Solo vale la combinación exacta, también en respuesta múltiple. */
export const esCorrecta = (pregunta, respuesta) =>
  respuesta.length === pregunta.correctas.length && pregunta.correctas.every((i) => respuesta.includes(i));

export function calificar(sesion, ahora = Date.now()) {
  const porTema = {};
  let correctas = 0;
  sesion.preguntas.forEach((p, i) => {
    const t = (porTema[p.tema] ??= { curso: p.curso, correctas: 0, total: 0 });
    t.total++;
    if (esCorrecta(p, sesion.respuestas[i])) { t.correctas++; correctas++; }
  });
  const total = sesion.preguntas.length;
  // Se redondea antes de comparar para que la nota mostrada y el veredicto coincidan.
  const nota = Math.round((correctas / total) * 200) / 10;
  const fin = Math.min(ahora, sesion.limite ?? ahora);
  return { nota, aprobado: nota >= sesion.notaMinima, correctas, total, porTema, segundos: Math.round((fin - sesion.inicio) / 1000) };
}

const textoLleno = (v) => typeof v === 'string' && v.trim() !== '';

/** Devuelve la lista de problemas; vacía si la pregunta es válida. */
export function validarPregunta(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return ['No es una pregunta.'];
  const e = [];
  if (!textoLleno(p.id)) e.push('Falta el id.');
  if (!Object.hasOwn(CURSOS, p.curso)) e.push('Elige un curso válido.');
  if (!textoLleno(p.tema)) e.push('Escribe el tema.');
  if (!Object.hasOwn(DIFICULTADES, p.dificultad)) e.push('Elige una dificultad válida.');
  if (!Object.hasOwn(TIPOS, p.tipo)) e.push('Elige un tipo válido.');
  if (!textoLleno(p.enunciado)) e.push('Escribe el enunciado.');
  if (!textoLleno(p.explicacion)) e.push('Escribe la explicación.');

  const opciones = Array.isArray(p.opciones) ? p.opciones : [];
  if (opciones.length < 2) e.push('Agrega al menos dos opciones.');
  if (!opciones.every(textoLleno)) e.push('Hay opciones vacías.');
  else if (new Set(opciones.map(normalizar)).size !== opciones.length) e.push('Hay opciones repetidas.');
  if (p.tipo === 'vf' && (opciones.length !== 2 || opciones[0] !== 'Verdadero' || opciones[1] !== 'Falso'))
    e.push('Las opciones deben ser Verdadero y Falso.');

  const c = Array.isArray(p.correctas) ? p.correctas : [];
  if (c.length === 0) e.push('Marca la respuesta correcta.');
  else if (new Set(c).size !== c.length || !c.every((i) => Number.isInteger(i) && i >= 0 && i < opciones.length))
    e.push('La respuesta correcta no coincide con las opciones.');
  else if (p.tipo === 'multiple' && (c.length < 2 || c.length === opciones.length))
    e.push('En respuesta múltiple marca al menos dos correctas y deja al menos una incorrecta.');
  else if (p.tipo !== 'multiple' && c.length !== 1) e.push('Marca una sola respuesta correcta.');
  return e;
}

/** Lee un archivo exportado. Lanza un error si algo está mal, de modo que se importa todo o nada. */
export function leerImportacion(texto) {
  let datos;
  try { datos = JSON.parse(texto); } catch { throw new Error('El archivo no es un JSON válido.'); }
  if (!Array.isArray(datos) || datos.length === 0) throw new Error('El archivo debe contener una lista de preguntas.');
  const ids = new Set();
  datos.forEach((p, i) => {
    const errores = validarPregunta(p);
    if (ids.has(p?.id)) errores.push(`El id ${p.id} está repetido.`);
    if (errores.length) throw new Error(`Pregunta ${i + 1}: ${errores.join(' ')}`);
    ids.add(p.id);
  });
  return datos.map(({ id, curso, tema, dificultad, tipo, enunciado, opciones, correctas, explicacion }) =>
    ({ id, curso, tema, dificultad, tipo, enunciado, opciones, correctas, explicacion }));
}

/** Banco visible = banco original + cambios del gestor. */
export function aplicarCambios(original, { guardadas, eliminadas }) {
  const propias = new Map(guardadas.map((p) => [p.id, p]));
  const fuera = new Set(eliminadas);
  const ids = new Set(original.map((p) => p.id));
  return [
    ...original.filter((p) => !fuera.has(p.id)).map((p) => propias.get(p.id) ?? p),
    ...guardadas.filter((p) => !ids.has(p.id)),
  ];
}

export function filtrar(preguntas, { texto = '', curso, tema, dificultad, tipo }) {
  const buscado = normalizar(texto);
  return preguntas.filter((p) =>
    (!curso || p.curso === curso) && (!tema || p.tema === tema) &&
    (!dificultad || p.dificultad === dificultad) && (!tipo || p.tipo === tipo) &&
    (!buscado || normalizar([p.id, p.enunciado, ...p.opciones].join(' ')).includes(buscado)));
}

export const temasDe = (preguntas) =>
  [...new Set(preguntas.map((p) => p.tema))].sort((a, b) => a.localeCompare(b, 'es'));
