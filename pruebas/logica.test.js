// Verifica las reglas del simulador: selección, nota, validación e importación.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CURSOS, EXAMEN_CANTIDAD, aplicarCambios, calificar, crearSesion, elegir, esCorrecta, leerImportacion, temasDe, validarPregunta } from '../js/logica.js';

const p = (id, extra = {}) => ({
  id, curso: 'aws', tema: 'IAM', dificultad: 'basica', tipo: 'unica', enunciado: `¿${id}?`,
  opciones: ['a', 'b', 'c', 'd'], correctas: [2], explicacion: 'porque sí', ...extra,
});

for (const [curso, { archivo }] of Object.entries(CURSOS)) {
  test(`${curso}: dos exámenes seguidos traen todos los temas y no repiten preguntas`, () => {
    const banco = JSON.parse(readFileSync(new URL(`../${archivo}`, import.meta.url), 'utf8'));
    const vistas = {};
    const intentos = [1, 2].map(() => {
      const elegidas = elegir(banco, EXAMEN_CANTIDAD, vistas);
      elegidas.forEach((q) => { vistas[q.id] = (vistas[q.id] ?? 0) + 1; });
      assert.equal(elegidas.length, EXAMEN_CANTIDAD);
      assert.deepEqual(temasDe(elegidas), temasDe(banco));
      return elegidas.map((q) => q.id);
    });
    assert.equal(new Set(intentos.flat()).size, 2 * EXAMEN_CANTIDAD);
  });
}

test('elegir incluye un tema aunque ya se haya visto completo', () => {
  const banco = [p('x', { tema: 'VPC' }), ...Array.from({ length: 9 }, (_, i) => p(`n${i}`))];
  assert.ok(elegir(banco, 5, { x: 8 }).some((q) => q.id === 'x'));
});

test('al barajar las opciones se conserva cuál es la correcta', () => {
  for (let i = 0; i < 50; i++) {
    const s = crearSesion({ curso: 'aws', modo: 'examen', minutos: 10, notaMinima: 11, preguntas: [p('x')] }, 0);
    assert.equal(s.preguntas[0].opciones[s.preguntas[0].correctas[0]], 'c');
  }
});

test('respuesta múltiple solo puntúa con la combinación exacta', () => {
  const m = p('m', { tipo: 'multiple', correctas: [0, 2] });
  assert.ok(esCorrecta(m, [2, 0]));
  for (const r of [[], [0], [0, 1], [0, 1, 2]]) assert.ok(!esCorrecta(m, r));
});

test('nota de 0 a 20, por tema y con el tiempo limitado', () => {
  const s = crearSesion({ curso: 'aws', modo: 'examen', minutos: 10, notaMinima: 10, preguntas: [p('x'), p('y', { tema: 'VPC' })] }, 0);
  s.respuestas[0] = [...s.preguntas[0].correctas];
  const r = calificar(s, 99 * 60000);
  assert.equal(r.nota, 10);
  assert.equal(r.aprobado, true);
  assert.equal(r.segundos, 600);
  assert.equal(r.porTema[s.preguntas[0].tema].correctas, 1);
});

test('validarPregunta detecta cada error', () => {
  assert.deepEqual(validarPregunta(p('x')), []);
  const malas = [{ enunciado: ' ' }, { explicacion: '' }, { opciones: ['a', 'A ', 'c'] }, { opciones: ['a', ''], correctas: [0] },
    { correctas: [] }, { correctas: [9] }, { correctas: [0, 1] }, { curso: 'otro' }, { tipo: 'multiple', correctas: [1] },
    { tipo: 'vf' }, { tema: '' }, { dificultad: 'x' }];
  for (const m of malas) assert.notEqual(validarPregunta(p('x', m)).length, 0, JSON.stringify(m));
  for (const v of [null, 3, 'x', []]) assert.notEqual(validarPregunta(v).length, 0);
});

test('la importación es todo o nada', () => {
  for (const malo of ['{', '{}', '[]', '[null]', JSON.stringify([p('x'), p('x')]), JSON.stringify([p('x'), p('y', { correctas: [] })])])
    assert.throws(() => leerImportacion(malo), Error, malo);
  assert.deepEqual(leerImportacion(JSON.stringify([p('x', { sobra: 1 })])), [p('x')]);
});

test('los cambios del gestor se aplican sobre el banco original', () => {
  const r = aplicarCambios([p('a'), p('b'), p('c')], { guardadas: [p('b', { tema: 'nuevo' }), p('z')], eliminadas: ['c'] });
  assert.deepEqual(r.map((q) => [q.id, q.tema]), [['a', 'IAM'], ['b', 'nuevo'], ['z', 'IAM']]);
});
