# Simulador de exámenes SENATI

Aplicación web para practicar los exámenes finales de tres cursos y administrar su banco de preguntas: Tecnología Cloud con AWS, Big Data y Análisis de Datos, y Conceptos Básicos de IA en Microsoft Azure. Cada curso tiene 210 preguntas con explicación. Es un proyecto personal, sin relación oficial con SENATI, AWS ni Microsoft.

## Cómo usarlo

Necesita un servidor web, aunque sea local, porque el navegador no carga los JSON si abres `index.html` con doble clic:

```
python -m http.server 8000
```

Luego entra a <http://localhost:8000>.

- **Práctica:** eliges temas y dificultad, desde 40 preguntas. Al comprobar cada respuesta ves la explicación.
- **Examen:** 105 preguntas, 35 de cada curso, de todos los temas y con cronómetro. El mínimo es 101. Si se acaba el tiempo, se entrega solo.
- Cada intento usa primero las preguntas que menos han salido. Los primeros exámenes seguidos de 105 no repiten ninguna.
- Si recargas la página, el intento continúa donde estaba. El reloj sigue corriendo aunque la cierres.

El historial y los cambios del banco se guardan solo en ese navegador. Si borras los datos del sitio, se pierden: exporta el banco de vez en cuando.

## Agregar preguntas

**Solo para ti:** en «Preguntas» puedes consultar el banco con sus respuestas, crear preguntas y eliminarlas. En «Administrar» puedes importar, exportar y restaurar. Desde la página no se edita una pregunta ya guardada, y al importar se agregan solo las que tienen un id nuevo. «Restaurar banco original» borra las que agregaste y recupera las eliminadas.

**Para todos los que usen la página:** filtra por curso, exporta y reemplaza el archivo de ese curso en `datos/`. También puedes editarlo a mano:

```json
{
  "id": "aws-211",
  "curso": "aws",
  "tema": "IAM",
  "dificultad": "basica",
  "tipo": "unica",
  "enunciado": "¿…?",
  "opciones": ["…", "…", "…", "…"],
  "correctas": [2],
  "explicacion": "…"
}
```

- `curso`: `aws`, `bigdata` o `azure-ia`
- `dificultad`: `basica`, `intermedia` o `avanzada`
- `tipo`: `unica`, `multiple` o `vf` (con las opciones `"Verdadero"` y `"Falso"`, en ese orden)
- `correctas`: posiciones de las respuestas correctas, contando desde 0

Después ejecuta la prueba, que necesita Node.js 22 o posterior y no instala nada:

```
npm test
```

Revisa cantidades, distribución, ids, enunciados repetidos, campos y respuestas. Si agregas un tema nuevo, súmalo a la lista de `pruebas/banco.test.js`.

## Publicarlo en GitHub Pages

En el repositorio, entra a **Settings → Pages**, elige **Deploy from a branch**, la rama `main` y la carpeta `/ (root)`. En unos minutos quedará en `https://<usuario>.github.io/Simulador-de-examenes-senati/`.

## Vigencia del contenido

Los datos que cambian se revisaron en la documentación oficial de AWS y Microsoft en diciembre de 2026: límites de Lambda, planes de soporte, clases de S3 y nombres de Microsoft Foundry, entre otros. Los datos técnicos se contrastaron con unas 240 páginas de documentación de AWS, Microsoft, Apache y otras fuentes de referencia. Los casos prácticos no tienen una fuente única y ningún docente ha revisado el banco. Conviene volver a revisarlos cada cierto tiempo.
