// Verifica el contenido de datos/*.json. Se ejecuta con: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CURSOS, EXAMEN_MINIMO, normalizar, validarPregunta } from '../js/logica.js';

const TEMAS = {
  'aws': ['Modelos de nube y de servicio', 'Infraestructura global', 'Responsabilidad compartida', 'IAM', 'EC2', 'Lambda',
    'Contenedores', 'S3 y sus clases', 'EBS y EFS', 'VPC', 'RDS', 'DynamoDB', 'Balanceo y autoescalado', 'CloudWatch',
    'CloudTrail', 'CloudFormation', 'Precios y soporte', 'Well-Architected Framework'],
  'bigdata': ['Las V del Big Data', 'Tipos de datos', 'ETL/ELT', 'Data warehouse, data lake y lakehouse', 'Hadoop', 'Spark',
    'Hive', 'Kafka', 'Lotes y streaming', 'NoSQL', 'Teorema CAP', 'Formatos Parquet, Avro y ORC', 'Particionamiento',
    'Calidad y gobierno de datos', 'Estadística', 'Tipos de analítica', 'Machine learning básico', 'Visualización'],
  'azure-ia': ['Cargas de trabajo de IA', 'IA responsable', 'Regresión, clasificación y clustering', 'Métricas', 'Sobreajuste',
    'Deep learning', 'Azure Machine Learning', 'Visión', 'OCR', 'Lenguaje', 'Voz', 'Traducción', 'Extracción de documentos',
    'IA generativa', 'Prompts', 'RAG', 'Agentes y modelos generativos en Azure'],
};

const leer = (archivo) => JSON.parse(readFileSync(new URL(`../${archivo}`, import.meta.url), 'utf8'));
const bancos = Object.fromEntries(Object.entries(CURSOS).map(([id, c]) => [id, leer(c.archivo)]));
const todas = Object.values(bancos).flat();
const repetidos = (lista) => lista.filter((x, i) => lista.indexOf(x) !== i);

for (const [curso, banco] of Object.entries(bancos)) {
  const cuantas = (campo, valor) => banco.filter((p) => p[campo] === valor).length;

  test(`${curso}: alcanza para dos exámenes completos sin repetir`, () => {
    assert.ok(banco.length >= 2 * EXAMEN_MINIMO, `tiene ${banco.length}`);
  });

  test(`${curso}: distribución de dificultad 25/45/30`, () => {
    for (const [dificultad, meta] of [['basica', 25], ['intermedia', 45], ['avanzada', 30]]) {
      const real = (cuantas('dificultad', dificultad) / banco.length) * 100;
      assert.ok(Math.abs(real - meta) <= 2, `${dificultad}: ${real.toFixed(1)} % en lugar de ${meta} %`);
    }
  });

  test(`${curso}: distribución de tipos`, () => {
    assert.ok(cuantas('tipo', 'multiple') >= 15, 'faltan preguntas de respuesta múltiple');
    assert.ok(cuantas('tipo', 'vf') <= 10, 'hay más de 10 preguntas de verdadero o falso');
    assert.ok(cuantas('tipo', 'unica') > banco.length / 2, 'opción única debe ser la mayoría');
  });

  test(`${curso}: campos completos, respuestas válidas y temas del curso`, () => {
    for (const p of banco) {
      assert.deepEqual(validarPregunta(p), [], p.id);
      assert.equal(p.curso, curso, p.id);
    }
    assert.deepEqual([...new Set(banco.map((p) => p.tema))].sort(), [...TEMAS[curso]].sort());
  });

  test(`${curso}: la respuesta correcta no se delata por su longitud`, () => {
    const unicas = banco.filter((p) => p.tipo === 'unica');
    const masLarga = unicas.filter((p) => {
      const otras = p.opciones.filter((_, i) => i !== p.correctas[0]).map((o) => o.length);
      return p.opciones[p.correctas[0]].length > Math.max(...otras);
    });
    assert.ok(masLarga.length / unicas.length <= 0.3, `es la más larga en ${masLarga.length} de ${unicas.length}`);
  });
}

test('ids únicos', () => assert.deepEqual(repetidos(todas.map((p) => p.id)), []));

test('enunciados no repetidos', () => assert.deepEqual(repetidos(todas.map((p) => normalizar(p.enunciado))), []));

test('ningún enunciado es casi igual a otro del mismo curso', () => {
  const palabras = (p) => new Set(normalizar(p.enunciado).match(/[\p{L}\d]{4,}/gu));
  for (const banco of Object.values(bancos)) {
    const sacos = banco.map(palabras);
    const parecidas = [];
    for (let i = 0; i < banco.length; i++) for (let j = i + 1; j < banco.length; j++) {
      const comunes = [...sacos[i]].filter((x) => sacos[j].has(x)).length;
      if (comunes / (sacos[i].size + sacos[j].size - comunes) > 0.6) parecidas.push(`${banco[i].id} y ${banco[j].id}`);
    }
    assert.deepEqual(parecidas, []);
  }
});

test('sin «todas las anteriores» ni «ninguna de las anteriores»', () => {
  const malas = todas.filter((p) => p.opciones.some((o) => /(todas|ninguna) (de )?las anteriores/i.test(o)));
  assert.deepEqual(malas.map((p) => p.id), []);
});
