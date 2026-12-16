import { CURSOS, DIFICULTADES, TIPOS, filtrar, leerImportacion, temasDe, validarPregunta } from './logica.js';
import { preguntas, guardarPreguntas, eliminarPregunta, restaurarBanco } from './almacen.js';
import { html, $, $$, mostrar, avisar, confirmar, opcionesSelect } from './ui.js';

const NO_GUARDO = 'El navegador no pudo guardar el cambio. Libera espacio o permite el almacenamiento del sitio.';
const pares = (o) => Object.entries(o).map(([id, v]) => [id, v.nombre ?? v]);
const filtros = { texto: '', curso: '', tema: '', dificultad: '', tipo: '' };

export function vistaGestor() {
  mostrar(html`
    <h1>Banco de preguntas</h1>
    <div class="acciones">
      <button class="boton principal" id="nueva">Nueva pregunta</button>
      <button class="boton" id="importar">Importar JSON</button>
      <button class="boton" id="exportar"></button>
      <button class="boton peligro" id="restaurar">Restaurar banco original</button>
      <input type="file" id="archivo" accept=".json,application/json" hidden>
    </div>
    <p id="error-importar" class="errores" role="alert"></p>
    <form id="filtros" class="filtros" role="search">
      <label class="ancho">Buscar <input type="search" name="texto" value="${filtros.texto}" placeholder="Enunciado, opción o id"></label>
      <label>Curso <select name="curso">${opcionesSelect([['', 'Todos'], ...pares(CURSOS)], filtros.curso)}</select></label>
      <label>Tema <select name="tema"></select></label>
      <label>Dificultad <select name="dificultad">${opcionesSelect([['', 'Todas'], ...pares(DIFICULTADES)], filtros.dificultad)}</select></label>
      <label>Tipo <select name="tipo">${opcionesSelect([['', 'Todos'], ...pares(TIPOS)], filtros.tipo)}</select></label>
    </form>
    <p id="total" role="status"></p>
    <ul id="lista" class="lista"></ul>`);

  const f = $('#filtros');
  f.onsubmit = (e) => e.preventDefault();
  f.oninput = () => {
    for (const k in filtros) filtros[k] = f[k].value;
    pintar();
  };
  $('#nueva').onclick = () => editar();
  $('#exportar').onclick = exportar;
  $('#importar').onclick = () => $('#archivo').click();
  $('#archivo').onchange = importar;
  $('#restaurar').onclick = async () => {
    if (!await confirmar('Se borrarán tus preguntas nuevas, editadas e importadas, y volverán las eliminadas. No se puede deshacer.', 'Restaurar banco')) return;
    avisar(restaurarBanco() ? 'Banco original restaurado.' : NO_GUARDO);
    pintar();
  };
  $('#lista').onclick = async (e) => {
    const { editar: idEditar, eliminar: idEliminar } = e.target.dataset;
    if (idEditar) editar(preguntas().find((p) => p.id === idEditar));
    if (idEliminar) {
      const p = preguntas().find((x) => x.id === idEliminar);
      if (!await confirmar(`¿Eliminar esta pregunta? «${p.enunciado}»`, 'Eliminar')) return;
      avisar(eliminarPregunta(p.id) ? 'Pregunta eliminada.' : NO_GUARDO);
      pintar();
    }
  };
  pintar();
}

function pintar() {
  if (!$('#lista')) return; // Se cambió de sección mientras había un diálogo abierto
  const temas = temasDe(preguntas().filter((p) => !filtros.curso || p.curso === filtros.curso));
  if (!temas.includes(filtros.tema)) filtros.tema = '';
  $('#filtros').tema.innerHTML = html`${opcionesSelect([['', 'Todos'], ...temas.map((t) => [t, t])], filtros.tema)}`;
  const visibles = filtrar(preguntas(), filtros);
  $('#total').textContent = visibles.length ? `${visibles.length} de ${preguntas().length} preguntas` : 'Ninguna pregunta coincide con la búsqueda.';
  $('#exportar').textContent = `Exportar ${visibles.length} en JSON`;
  $('#exportar').disabled = !visibles.length;
  $('#lista').innerHTML = html`${visibles.map((p) => html`<li>
    <div><p>${p.enunciado}</p>
      <p class="meta">${CURSOS[p.curso].nombre}, ${p.tema}. ${DIFICULTADES[p.dificultad]}, ${TIPOS[p.tipo].toLowerCase()}. Id: ${p.id}</p></div>
    <div class="acciones"><button class="boton" data-editar="${p.id}" aria-label="Editar ${p.id}">Editar</button>
      <button class="boton peligro" data-eliminar="${p.id}" aria-label="Eliminar ${p.id}">Eliminar</button></div></li>`)}`;
}

function exportar() {
  const json = JSON.stringify(filtrar(preguntas(), filtros), null, 2) + '\n';
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const nombre = `preguntas${filtros.curso && `-${filtros.curso}`}.json`;
  Object.assign(document.createElement('a'), { href: url, download: nombre }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importar(e) {
  const archivo = e.target.files[0];
  const error = $('#error-importar');
  error.textContent = '';
  if (!archivo) return;
  try {
    const texto = await archivo.text();
    e.target.value = ''; // Permite volver a elegir el mismo archivo después de corregirlo
    const nuevas = leerImportacion(texto);
    const ids = new Set(preguntas().map((p) => p.id));
    const reemplazos = nuevas.filter((p) => ids.has(p.id)).length;
    if (!await confirmar(`Preguntas por agregar: ${nuevas.length - reemplazos}. Preguntas que se reemplazarán por tener el mismo id: ${reemplazos}.`, 'Importar')) return;
    if (!guardarPreguntas(nuevas)) throw new Error(NO_GUARDO);
    avisar(`Preguntas importadas: ${nuevas.length}.`);
    pintar();
  } catch (err) {
    error.textContent = `No se importó nada y el banco sigue igual. ${err.message}`;
  }
}

const vacia = () => ({ texto: '', buena: false });

function editar(p) {
  const d = $('#editor');
  const base = p ?? {
    curso: filtros.curso || 'aws', tema: filtros.tema, dificultad: 'basica', tipo: 'unica',
    enunciado: '', opciones: ['', '', '', ''], correctas: [], explicacion: '',
  };
  let tipo = base.tipo;
  let opciones = base.opciones.map((texto, i) => ({ texto, buena: base.correctas.includes(i) }));
  let previas = Array.from({ length: 4 }, vacia); // Opciones que vuelven al salir de verdadero o falso
  let tocado = false;

  d.innerHTML = html`<form id="form-pregunta" novalidate>
    <h2 id="editor-titulo">${p ? 'Editar pregunta' : 'Nueva pregunta'}</h2>
    <div class="filtros">
      <label>Curso <select name="curso">${opcionesSelect(pares(CURSOS), base.curso)}</select></label>
      <label>Tema <input name="tema" list="lista-temas" value="${base.tema}" autocomplete="off"></label>
      <label>Dificultad <select name="dificultad">${opcionesSelect(pares(DIFICULTADES), base.dificultad)}</select></label>
      <label>Tipo <select name="tipo">${opcionesSelect(pares(TIPOS), base.tipo)}</select></label>
    </div>
    <datalist id="lista-temas"></datalist>
    <label>Enunciado <textarea name="enunciado" rows="3">${base.enunciado}</textarea></label>
    <fieldset><legend>Opciones (marca las correctas)</legend><div id="opciones"></div>
      <button type="button" class="enlace" id="agregar">Agregar opción</button></fieldset>
    <label>Explicación <textarea name="explicacion" rows="4">${base.explicacion}</textarea></label>
    <ul class="errores" role="alert"></ul>
    <div class="acciones"><button type="button" class="boton" id="cancelar">Cancelar</button><button class="boton principal">Guardar pregunta</button></div>
  </form>`;
  const f = $('#form-pregunta');

  const pintarOpciones = () => {
    const vf = tipo === 'vf';
    $('#opciones').innerHTML = html`${opciones.map((o, i) => html`<div class="opcion-editor">
      <input type="${tipo === 'multiple' ? 'checkbox' : 'radio'}" name="buena" ${o.buena && 'checked'} aria-label="La opción ${i + 1} es correcta">
      <input type="text" name="texto-opcion" value="${o.texto}" ${vf && 'readonly'} aria-label="Texto de la opción ${i + 1}">
      ${!vf && opciones.length > 2 && html`<button type="button" class="enlace" data-quitar="${i}" aria-label="Quitar la opción ${i + 1}">Quitar</button>`}</div>`)}`;
    $('#agregar').hidden = vf;
  };
  const leerOpciones = () => {
    const buenas = $$('[name=buena]', f);
    opciones = $$('[name=texto-opcion]', f).map((t, i) => ({ texto: t.value, buena: buenas[i].checked }));
  };
  const pintarTemas = () => {
    const temas = temasDe(preguntas().filter((q) => q.curso === f.curso.value));
    $('#lista-temas').innerHTML = html`${temas.map((t) => html`<option value="${t}"></option>`)}`;
  };
  const cerrar = async () => {
    if (!tocado || await confirmar('Perderás los cambios de esta pregunta.', 'Descartar cambios')) d.close();
  };

  f.oninput = () => { tocado = true; };
  f.curso.onchange = pintarTemas;
  f.tipo.onchange = () => {
    leerOpciones();
    if (tipo === 'vf') opciones = previas;
    else if (f.tipo.value === 'vf') {
      previas = opciones;
      opciones = ['Verdadero', 'Falso'].map((texto) => ({ ...vacia(), texto }));
    }
    tipo = f.tipo.value;
    // Al pasar a opción única con varias marcadas, se desmarcan para que la persona elija.
    if (tipo === 'unica' && opciones.filter((o) => o.buena).length > 1) opciones.forEach((o) => { o.buena = false; });
    pintarOpciones();
  };
  $('#agregar').onclick = () => {
    leerOpciones();
    opciones.push(vacia());
    tocado = true;
    pintarOpciones();
    $$('[name=texto-opcion]', f).at(-1).focus();
  };
  $('#opciones').onclick = (e) => {
    if (!e.target.dataset.quitar) return;
    leerOpciones();
    opciones.splice(Number(e.target.dataset.quitar), 1);
    tocado = true;
    pintarOpciones();
    $('#agregar').focus();
  };
  $('#cancelar').onclick = cerrar;
  d.oncancel = (e) => { e.preventDefault(); cerrar(); };
  f.onsubmit = (e) => {
    e.preventDefault();
    leerOpciones();
    const nueva = {
      id: p?.id ?? `${f.curso.value}-${Date.now().toString(36)}`,
      curso: f.curso.value, tema: f.tema.value.trim(), dificultad: f.dificultad.value, tipo,
      enunciado: f.enunciado.value.trim(),
      opciones: opciones.map((o) => o.texto.trim()),
      correctas: opciones.flatMap((o, i) => (o.buena ? [i] : [])),
      explicacion: f.explicacion.value.trim(),
    };
    const errores = validarPregunta(nueva);
    if (!errores.length && !guardarPreguntas([nueva])) errores.push(NO_GUARDO);
    $('.errores', f).innerHTML = html`${errores.map((x) => html`<li>${x}</li>`)}`;
    if (errores.length) return;
    d.close();
    avisar('Pregunta guardada.');
    pintar();
  };
  pintarOpciones();
  pintarTemas();
  d.showModal();
}
