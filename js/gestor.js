import { CURSOS, DIFICULTADES, TIPOS, filtrar, leerImportacion, temasDe, validarPregunta } from './logica.js';
import { preguntas, guardarPreguntas, eliminarPregunta, restaurarBanco } from './almacen.js';
import { html, $, $$, mostrar, avisar, confirmar, opcionesSelect, pantallaAncha } from './ui.js';

const NO_GUARDO = 'El navegador no pudo guardar el cambio. Libera espacio o permite el almacenamiento del sitio.';
const pares = (o) => Object.entries(o).map(([id, v]) => [id, v.nombre ?? v]);
const filtros = { texto: '', curso: '', tema: '', dificultad: '', tipo: '' };

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function vistaGestor() {
  mostrar(html`
    <div class="cabecera">
      <h1>Banco de preguntas</h1>
      <button class="boton" id="administrar" aria-expanded="false" aria-controls="panel">Administrar</button>
      <button class="boton principal" id="nueva">Nueva pregunta</button>
    </div>
    <section id="panel" class="panel" aria-label="Administrar banco" hidden>
      <div><button class="boton" id="importar">Importar JSON</button>
        <p>Agrega las preguntas de un archivo. Las que ya tienes no cambian.</p></div>
      <div><button class="boton" id="exportar"></button>
        <p>Descarga las preguntas que ves con los filtros actuales.</p></div>
      <div><button class="boton peligro" id="restaurar">Restaurar banco original</button>
        <p>Borra las preguntas que agregaste y recupera las eliminadas.</p></div>
      <input type="file" id="archivo" accept=".json,application/json" hidden>
    </section>
    <p id="error-importar" class="errores" role="alert"></p>
    <form id="filtros" role="search" autocomplete="off">
      <fieldset class="cursos"><legend class="oculto">Curso</legend>
        ${[['', 'Todos'], ...Object.entries(CURSOS).map(([id, c]) => [id, c.corto])].map(([id, nombre]) => html`<label>
          <input type="radio" name="curso" value="${id}" ${id === filtros.curso && 'checked'}><span>${nombre}</span></label>`)}
      </fieldset>
      <div class="filtros">
        <label class="buscar">Buscar <input type="search" name="texto" value="${filtros.texto}" placeholder="Por ejemplo, bucket o aws-014…"></label>
        <details class="plegable" ${pantallaAncha() && 'open'}><summary id="resumen-filtros"></summary><div>
        <label>Tema <select name="tema"></select></label>
        <label>Dificultad <select name="dificultad">${opcionesSelect([['', 'Todas'], ...pares(DIFICULTADES)], filtros.dificultad)}</select></label>
        <label>Tipo <select name="tipo">${opcionesSelect([['', 'Todos'], ...pares(TIPOS)], filtros.tipo)}</select></label></div></details>
      </div>
    </form>
    <p id="total" class="meta" role="status"></p>
    <div id="lista"></div>`);

  const f = $('#filtros');
  f.onsubmit = (e) => e.preventDefault();
  f.oninput = () => {
    for (const k in filtros) filtros[k] = f[k].value;
    pintar();
  };
  $('#nueva').onclick = crear;
  $('#administrar').onclick = (e) => {
    const panel = $('#panel');
    panel.hidden = !panel.hidden;
    e.currentTarget.setAttribute('aria-expanded', !panel.hidden);
  };
  $('#exportar').onclick = exportar;
  $('#importar').onclick = () => $('#archivo').click();
  $('#archivo').onchange = importar;
  $('#restaurar').onclick = async () => {
    if (!await confirmar('Se borrarán las preguntas que agregaste y volverán las eliminadas. No se puede deshacer.', 'Restaurar banco')) return;
    avisar(restaurarBanco() ? 'Banco original restaurado.' : NO_GUARDO);
    pintar();
  };
  $('#lista').onclick = async (e) => {
    const p = preguntas().find((x) => x.id === e.target.dataset.eliminar);
    if (!p || !await confirmar(`¿Eliminar esta pregunta? «${p.enunciado}»`, 'Eliminar')) return;
    avisar(eliminarPregunta(p.id) ? 'Pregunta eliminada.' : NO_GUARDO);
    pintar();
  };
  pintar();
}

const ficha = (p) => html`<details class="ficha">
  <summary><span>${p.enunciado}</span>
    <span class="meta"><span class="nivel ${p.dificultad}" aria-hidden="true"><i></i><i></i><i></i></span>${DIFICULTADES[p.dificultad]}, ${TIPOS[p.tipo].toLowerCase()}</span></summary>
  <ul>${p.opciones.map((o, i) => html`<li class="${p.correctas.includes(i) && 'correcta'}"><span class="marca">${LETRAS[i]}</span>
    <span>${o}${p.correctas.includes(i) && html`<small>Correcta</small>`}</span></li>`)}</ul>
  <p class="explicacion">${p.explicacion}</p>
  <p class="pie meta"><span translate="no">${p.id}</span>
    <button class="enlace peligro" data-eliminar="${p.id}" aria-label="Eliminar la pregunta ${p.id}">Eliminar</button></p></details>`;

function pintar() {
  if (!$('#lista')) return; // Se cambió de sección mientras había un diálogo abierto
  const temas = temasDe(preguntas().filter((p) => !filtros.curso || p.curso === filtros.curso));
  if (!temas.includes(filtros.tema)) filtros.tema = '';
  $('#filtros').tema.innerHTML = html`${opcionesSelect([['', 'Todos'], ...temas.map((t) => [t, t])], filtros.tema)}`;
  const activos = ['tema', 'dificultad', 'tipo'].filter((k) => filtros[k]).length;
  $('#resumen-filtros').textContent = activos ? `Filtros (${activos})` : 'Filtros';
  const visibles = filtrar(preguntas(), filtros);
  $('#total').textContent = visibles.length ? `${visibles.length} de ${preguntas().length} preguntas. Abre una para ver su respuesta.`
    : 'Ninguna pregunta coincide. Prueba con otra palabra o quita algún filtro.';
  $('#exportar').textContent = `Exportar ${visibles.length} en JSON`;
  $('#exportar').disabled = !visibles.length;
  const grupos = new Map();
  for (const p of visibles) {
    const clave = `${p.curso}/${p.tema}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), p]);
  }
  $('#lista').innerHTML = html`${[...grupos.values()].map((g) => html`<section class="grupo">
    <h2>${g[0].tema} <span class="meta">${!filtros.curso && `${CURSOS[g[0].curso].nombre}, `}${g.length}</span></h2>
    ${g.map(ficha)}</section>`)}`;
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
    // Las preguntas del banco no se editan, así que importar tampoco reemplaza las existentes.
    const faltantes = nuevas.filter((p) => !ids.has(p.id));
    if (!faltantes.length) throw new Error('Todas las preguntas del archivo ya están en el banco.');
    if (!await confirmar(`Preguntas por agregar: ${faltantes.length}. Ya están en el banco y no cambiarán: ${nuevas.length - faltantes.length}.`, 'Importar')) return;
    if (!guardarPreguntas(faltantes)) throw new Error(NO_GUARDO);
    avisar(`Preguntas importadas: ${faltantes.length}.`);
    pintar();
  } catch (err) {
    error.textContent = `No se importó nada y el banco sigue igual. ${err.message}`;
  }
}

const vacia = () => ({ texto: '', buena: false });

function crear() {
  const d = $('#editor');
  let tipo = 'unica';
  let opciones = Array.from({ length: 4 }, vacia);
  let previas = []; // Opciones que vuelven al salir de verdadero o falso
  let tocado = false;

  d.innerHTML = html`<form id="form-pregunta" novalidate>
    <h2 id="editor-titulo">Nueva pregunta</h2>
    <div class="filtros">
      <label>Curso <select name="curso">${opcionesSelect(pares(CURSOS), filtros.curso)}</select></label>
      <label>Tema <input name="tema" list="lista-temas" value="${filtros.tema}" autocomplete="off"></label>
      <label>Dificultad <select name="dificultad">${opcionesSelect(pares(DIFICULTADES))}</select></label>
      <label>Tipo <select name="tipo">${opcionesSelect(pares(TIPOS))}</select></label>
    </div>
    <datalist id="lista-temas"></datalist>
    <label>Enunciado <textarea name="enunciado" rows="3"></textarea></label>
    <fieldset><legend>Opciones (marca las correctas)</legend><div id="opciones"></div>
      <button type="button" class="enlace" id="agregar">Agregar opción</button></fieldset>
    <label>Explicación <textarea name="explicacion" rows="4"></textarea></label>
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
    if (!tocado || await confirmar('Perderás lo que escribiste en esta pregunta.', 'Descartar pregunta')) d.close();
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
      id: `${f.curso.value}-${Date.now().toString(36)}`,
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
