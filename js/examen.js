import { CURSOS, DIFICULTADES, EXAMEN_CANTIDAD, EXAMEN_MINIMO, MODOS, PRACTICA_MINIMO, crearSesion, calificar, elegir, elegirExamen, esCorrecta, temasDe } from './logica.js';
import { leer, guardar, preguntas } from './almacen.js';
import { html, $, $$, mostrar, enfocarTitulo, avisar, confirmar, duracion, formatoNota, pantallaAncha } from './ui.js';

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
let sesion = leer('sesion', null);
const nombreCurso = (id) => CURSOS[id]?.nombre ?? 'Los tres cursos'; // El examen mezcla cursos
const enCurso = () => sesion && !sesion.resultado;

function guardarSesion() {
  if (!guardar('sesion', sesion)) avisar('El navegador no pudo guardar tu avance. Si recargas la página, lo perderás.');
}

function ir(vista) {
  if (location.hash !== `#${vista}`) { location.hash = vista; return; }
  ({ inicio: vistaInicio, examen: vistaExamen, resultado: vistaResultado })[vista]();
  enfocarTitulo();
}

function empezar(config) {
  sesion = crearSesion(config);
  guardarSesion();
  ir('examen');
}

/* Inicio: configuración */

const burbuja = (tipo, nombre, valor, contenido, marcada) => html`<label class="burbuja ${tipo === 'checkbox' && 'cuadrada'}">
  <input type="${tipo}" name="${nombre}" value="${valor}" ${marcada && 'checked'}><span class="marca"></span><span>${contenido}</span></label>`;

export function vistaInicio() {
  const curso = CURSOS[sesion?.curso] ? sesion.curso : 'aws';
  mostrar(html`
    <h1>Prepara tu examen</h1>
    ${enCurso() && html`<section class="pendiente">
      <p>Tienes un intento sin entregar: ${nombreCurso(sesion.curso)}, ${sesion.preguntas.length} preguntas.</p>
      <a class="boton principal" href="#examen">Continuar intento</a></section>`}
    <form id="config" class="config">
      <fieldset class="solo-practica"><legend>Curso</legend>
        ${Object.entries(CURSOS).map(([id, c]) => burbuja('radio', 'curso', id, c.nombre, id === curso))}
      </fieldset>
      <fieldset class="modos"><legend>Modo</legend>
        ${burbuja('radio', 'modo', 'practica', html`<b>Práctica.</b> Compruebas cada respuesta y lees la explicación al momento.`, true)}
        ${burbuja('radio', 'modo', 'examen', html`<b>Examen.</b> Con cronómetro y más de 100 preguntas de los tres cursos. Los resultados aparecen al entregar.`)}
      </fieldset>
      <fieldset class="solo-practica"><legend>Dificultad</legend><div class="fila niveles">
        ${Object.entries(DIFICULTADES).map(([id, n]) => burbuja('checkbox', 'dificultad', id, n, true))}
      </div></fieldset>
      <fieldset class="solo-practica"><legend class="oculto">Temas</legend>
        <details class="plegable" ${pantallaAncha() && 'open'}><summary id="resumen-temas"></summary>
        <p class="fila"><button type="button" class="enlace" id="todos">Marcar todos</button> <button type="button" class="enlace" id="ninguno">Quitar todos</button></p>
        <div id="temas" class="temas"></div></details>
      </fieldset>
      <fieldset><legend>Extensión y nota</legend><div class="fila cantidades">
        <label>Preguntas <input type="number" name="cantidad" value="${PRACTICA_MINIMO}" required></label>
        <label id="campo-minutos">Minutos <input type="number" name="minutos" min="1" max="600" value="120" required></label>
        <label>Nota mínima <input type="number" name="notaMinima" min="0" max="20" step="0.5" value="${leer('notaMinima', 10.5)}" required></label>
      </div></fieldset>
      <div class="acciones lanzar"><button class="boton principal" id="empezar">Empezar</button><p id="disponibles" role="status"></p></div>
    </form>`);

  const f = $('#config');
  const marcados = (n) => $$(`input[name=${n}]:checked`, f).map((i) => i.value);
  const delCurso = () => preguntas().filter((p) => p.curso === f.curso.value);
  const elegibles = () => {
    if (f.modo.value === 'examen') return preguntas();
    const temas = marcados('tema');
    const dificultades = marcados('dificultad');
    return delCurso().filter((p) => temas.includes(p.tema) && dificultades.includes(p.dificultad));
  };
  const pintarTemas = () => {
    const temas = temasDe(delCurso());
    $('#temas').innerHTML = html`${temas.map((t) => burbuja('checkbox', 'tema', t, t, true))}`;
  };
  const actualizar = () => {
    const n = elegibles().length;
    const examen = f.modo.value === 'examen';
    const minimo = Math.min(n, examen ? EXAMEN_MINIMO : PRACTICA_MINIMO);
    $$('.solo-practica', f).forEach((x) => { x.hidden = examen; });
    $('#resumen-temas').textContent = `Temas (${marcados('tema').length} de ${$$('input[name=tema]', f).length})`;
    $('#campo-minutos').hidden = !examen;
    f.minutos.disabled = !examen;
    f.cantidad.min = Math.max(1, minimo);
    f.cantidad.max = Math.max(1, n);
    $('#disponibles').textContent = !n ? 'Ninguna pregunta coincide. Marca más temas o dificultades.'
      : examen ? `${n} preguntas disponibles, mínimo ${minimo}`
        : n < PRACTICA_MINIMO ? `Solo hay ${n} preguntas con estos filtros. Marca más temas para llegar a ${PRACTICA_MINIMO}.`
          : `${n} preguntas disponibles, mínimo ${minimo}`;
    if (n) f.cantidad.value = Math.min(n, Math.max(minimo, f.cantidad.valueAsNumber || 0));
    $('#empezar').disabled = !n;
  };
  const marcarTemas = (v) => { $$('input[name=tema]', f).forEach((i) => { i.checked = v; }); actualizar(); };

  f.onchange = (e) => {
    if (e.target.name === 'curso') pintarTemas();
    if (e.target.name === 'modo') f.cantidad.value = f.modo.value === 'examen' ? EXAMEN_CANTIDAD : PRACTICA_MINIMO;
    actualizar();
  };
  $('#todos').onclick = () => marcarTemas(true);
  $('#ninguno').onclick = () => marcarTemas(false);
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (enCurso() && !await confirmar('Hay un intento sin entregar. Si empiezas otro, se perderá.', 'Empezar otro')) return;
    const notaMinima = f.notaMinima.valueAsNumber;
    guardar('notaMinima', notaMinima);
    // Se cuenta cuántas veces salió cada pregunta para que los intentos siguientes usen las menos vistas.
    const vistas = leer('vistas', {});
    const examen = f.modo.value === 'examen';
    const elegidas = (examen ? elegirExamen : elegir)(elegibles(), f.cantidad.valueAsNumber, vistas);
    elegidas.forEach((p) => { vistas[p.id] = (vistas[p.id] ?? 0) + 1; });
    guardar('vistas', vistas);
    empezar({
      curso: examen ? 'todos' : f.curso.value, modo: f.modo.value, preguntas: elegidas, minutos: f.minutos.valueAsNumber, notaMinima,
    });
  };
  pintarTemas();
  actualizar();
}

/* Examen */

export function vistaExamen() {
  if (!enCurso()) return ir(sesion ? 'resultado' : 'inicio');
  const i = sesion.actual;
  const p = sesion.preguntas[i];
  const total = sesion.preguntas.length;
  const revelada = sesion.reveladas[i];
  const multiple = p.tipo === 'multiple';
  const porComprobar = sesion.modo === 'practica' && !revelada;

  const opcion = (texto, k) => {
    const elegida = sesion.respuestas[i].includes(k);
    const buena = p.correctas.includes(k);
    const estado = revelada && (buena ? 'bien' : elegida && 'mal');
    return html`<label class="burbuja opcion ${multiple && 'cuadrada'} ${estado}">
      <input type="${multiple ? 'checkbox' : 'radio'}" name="opcion" value="${k}" ${elegida && 'checked'}>
      <span class="marca">${LETRAS[k]}</span><span>${texto}${estado && html`<small>${buena ? 'Correcta' : 'Tu respuesta, incorrecta'}</small>`}</span></label>`;
  };

  mostrar(html`
    <div class="examen">
      <div class="estado">
        ${sesion.limite ? html`<p class="reloj" role="timer" aria-label="Tiempo restante"></p>` : html`<p><b>Práctica</b></p>`}
        <button class="boton" popovertarget="hoja">Hoja <span class="conteo"></span></button>
        <span class="progreso"><i></i></span>
      </div>
      <section>
        <h1 class="numero">Pregunta ${i + 1} de ${total}</h1>
        <p class="meta">${CURSOS[p.curso].corto}, ${p.tema}, dificultad ${DIFICULTADES[p.dificultad].toLowerCase()}</p>
        <form id="respuesta">
          <fieldset ${revelada && 'disabled'}>
            <legend class="enunciado">${p.enunciado}</legend>
            ${multiple && html`<p>Marca ${p.correctas.length} respuestas. Solo puntúa la combinación exacta.</p>`}
            ${p.opciones.map(opcion)}
          </fieldset>
        </form>
        ${revelada && html`<div class="explicacion" id="explicacion" tabindex="-1"><b>${esCorrecta(p, sesion.respuestas[i]) ? 'Acertaste.' : 'No es correcto.'}</b> ${p.explicacion}</div>`}
        <div class="acciones controles">
          <button class="boton" id="anterior" ${i === 0 && 'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Anterior</span></button>
          <button class="boton" id="marcar" aria-pressed="${String(sesion.marcadas[i])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4h11l-2 4 2 4H6"/></svg><span>Marcar para revisar</span></button>
          ${porComprobar && html`<button class="boton principal" id="comprobar">Comprobar</button>`}
          ${i < total - 1 ? html`<button class="boton ${!porComprobar && 'principal'}" id="siguiente">Siguiente</button>`
            : html`<button class="boton ${!porComprobar && 'principal'}" data-entregar>Entregar</button>`}
        </div>
      </section>
      <aside class="hoja" id="hoja" popover aria-label="Hoja de respuestas">
        ${sesion.limite && html`<p class="reloj" role="timer" aria-label="Tiempo restante"></p>`}
        <p class="avance"></p>
        <ol class="mapa">${sesion.preguntas.map((_, k) => html`<li><button data-ir="${k}">${k + 1}</button></li>`)}</ol>
        <div class="acciones"><button class="boton" data-entregar>Entregar ${sesion.modo === 'examen' ? 'examen' : 'práctica'}</button>
          <a class="salir" href="#inicio">Salir sin entregar</a></div>
      </aside>
    </div>`);
  pintarMapa();
  pintarReloj();

  const mover = (k) => { sesion.actual = k; guardarSesion(); vistaExamen(); enfocarTitulo(); };
  $('#respuesta').onsubmit = (e) => e.preventDefault();
  $('#respuesta').onchange = () => {
    sesion.respuestas[i] = $$('#respuesta input:checked').map((x) => Number(x.value));
    guardarSesion();
    pintarMapa();
  };
  $('#anterior').onclick = () => mover(i - 1);
  if ($('#siguiente')) $('#siguiente').onclick = () => mover(i + 1);
  $('.mapa').onclick = (e) => { if (e.target.dataset.ir) mover(Number(e.target.dataset.ir)); };
  $('#marcar').onclick = (e) => {
    sesion.marcadas[i] = !sesion.marcadas[i];
    e.currentTarget.setAttribute('aria-pressed', sesion.marcadas[i]);
    guardarSesion();
    pintarMapa();
  };
  if ($('#comprobar')) $('#comprobar').onclick = () => {
    if (!sesion.respuestas[i].length) return avisar('Elige una respuesta antes de comprobar.');
    avisar('');
    sesion.reveladas[i] = true;
    guardarSesion();
    vistaExamen();
    $('#explicacion').focus();
  };
  const pedirEntrega = async () => {
    const vacias = sesion.respuestas.filter((r) => !r.length).length;
    const marcadas = sesion.marcadas.filter(Boolean).length;
    const texto = [
      vacias && (vacias === 1 ? 'Te queda 1 pregunta sin responder.' : `Te quedan ${vacias} preguntas sin responder.`),
      marcadas && `Tienes ${marcadas} ${marcadas === 1 ? 'marcada' : 'marcadas'} para revisar.`,
      '¿Entregar ahora?',
    ].filter(Boolean).join(' ');
    if (await confirmar(texto, 'Entregar') && enCurso()) entregar();
  };
  $$('[data-entregar]').forEach((b) => { b.onclick = pedirEntrega; });
}

function pintarMapa() {
  $$('.mapa button').forEach((b, k) => {
    const respondida = sesion.respuestas[k].length > 0;
    const marcada = sesion.marcadas[k];
    b.classList.toggle('respondida', respondida);
    b.classList.toggle('marcada', marcada);
    if (k === sesion.actual) b.setAttribute('aria-current', 'step');
    b.setAttribute('aria-label', `Pregunta ${k + 1}, ${respondida ? 'respondida' : 'sin responder'}${marcada ? ', marcada para revisar' : ''}`);
  });
  const hechas = sesion.respuestas.filter((r) => r.length).length;
  const total = sesion.preguntas.length;
  $('.avance').textContent = `${hechas} de ${total} respondidas`;
  $('.conteo').textContent = `${hechas}/${total}`;
  $('.progreso i').style.width = `${(hechas / total) * 100}%`;
}

function pintarReloj() {
  const quedan = Math.ceil((sesion.limite - Date.now()) / 1000);
  $$('.reloj').forEach((r) => {
    r.textContent = duracion(quedan);
    r.classList.toggle('urgente', quedan <= 300);
  });
}

/** El límite es una hora fija, así que el tiempo corre aunque se cierre o recargue la página. */
export function vigilarReloj() {
  const revisar = () => {
    if (!enCurso() || !sesion.limite) return;
    if (Date.now() < sesion.limite) { pintarReloj(); return; }
    // Si se está editando una pregunta no se interrumpe la edición: el examen se entrega igual.
    if (!$('#editor').open) $('#confirmar').close('no');
    entregar();
    avisar('Se acabó el tiempo. El examen se entregó con lo que habías respondido.');
  };
  revisar();
  setInterval(revisar, 500);
}

function entregar() {
  sesion.resultado = calificar(sesion);
  const { curso, modo, inicio, resultado: r } = sesion;
  const historial = leer('historial', []);
  if (!historial.some((h) => h.inicio === inicio)) {
    historial.unshift({ curso, modo, inicio, nota: r.nota, aprobado: r.aprobado, correctas: r.correctas, total: r.total, segundos: r.segundos });
    if (!guardar('historial', historial)) avisar('El navegador no pudo guardar este intento en el historial.');
  }
  guardarSesion();
  if (location.hash !== '#gestor') ir('resultado');
}

/* Resultado */

export function vistaResultado() {
  if (!sesion?.resultado) return ir('inicio');
  const { resultado: r, preguntas: lista, respuestas } = sesion;
  const falladas = lista
    .map((p, i) => ({ p, elegidas: respuestas[i], n: i + 1 }))
    .filter(({ p, elegidas }) => !esCorrecta(p, elegidas));
  const temas = Object.entries(r.porTema).sort(([, a], [, b]) => a.correctas / a.total - b.correctas / b.total);
  // Los resultados guardados antes de mezclar cursos no traen el curso de cada tema.
  const cursos = [...new Set(temas.map(([, v]) => v.curso ?? sesion.curso))].sort();
  const grupos = cursos.map((c) => [c, temas.filter(([, v]) => (v.curso ?? sesion.curso) === c)]);
  const suma = (lista, campo) => lista.reduce((s, [, v]) => s + v[campo], 0);

  const opcion = (p, elegidas) => (texto, k) => {
    const buena = p.correctas.includes(k);
    const elegida = elegidas.includes(k);
    const nota = buena ? (elegida ? 'Correcta, la marcaste' : 'Correcta') : elegida && 'La marcaste, es incorrecta';
    return html`<li class="${buena ? 'bien' : elegida && 'mal'}">${texto}${nota && html`<small>${nota}</small>`}</li>`;
  };

  mostrar(html`
    <h1>Resultado</h1>
    <section class="nota ${r.aprobado ? 'bien' : 'mal'}">
      <p class="cifra">${formatoNota(r.nota)}<span> de 20</span></p>
      <div><p><b>${r.aprobado ? 'Aprobaste' : 'No alcanzaste la nota mínima'}</b> (mínimo ${formatoNota(sesion.notaMinima)})</p>
        <p>${nombreCurso(sesion.curso)}. Acertaste ${r.correctas} de ${r.total} en ${duracion(r.segundos)}.</p></div>
    </section>
    <div class="acciones">
      ${falladas.length > 0 && html`<button class="boton principal" id="repetir">Repetir las falladas (${falladas.length})</button>`}
      <a class="boton" href="#inicio">Preparar otro examen</a></div>
    <h2>Aciertos por tema</h2>
    ${grupos.map(([c, delCurso]) => html`
      ${grupos.length > 1 && html`<h3 class="curso-resultado">${nombreCurso(c)}: ${suma(delCurso, 'correctas')} de ${suma(delCurso, 'total')}</h3>`}
      <ul class="barras">${delCurso.map(([t, v]) => html`
      <li><span>${t}</span><span class="pista"><i style="width:${(v.correctas / v.total) * 100}%"></i></span><span>${v.correctas} de ${v.total}</span></li>`)}</ul>`)}
    <h2>Revisión de errores</h2>
    ${falladas.length === 0 && html`<p>No fallaste ninguna pregunta.</p>`}
    ${falladas.map(({ p, elegidas, n }, orden) => html`<details class="ficha revision" ${orden === 0 && 'open'}>
      <summary><span>${p.enunciado}</span><span class="meta">Pregunta ${n}, ${CURSOS[p.curso].corto}, ${p.tema}</span></summary>
      <ul>${p.opciones.map(opcion(p, elegidas))}</ul>
      ${!elegidas.length && html`<p><b>La dejaste sin responder.</b></p>`}
      <p class="explicacion">${p.explicacion}</p></details>`)}`);

  if (falladas.length) $('#repetir').onclick = () => empezar({
    ...sesion,
    // Se usa la versión actual de cada pregunta, por si se corrigió en datos/.
    preguntas: falladas.map(({ p }) => preguntas().find((q) => q.id === p.id) ?? p),
    minutos: Math.ceil((sesion.minutos * falladas.length) / lista.length),
  });
}

/* Historial */

export function vistaHistorial() {
  const h = leer('historial', []);
  mostrar(html`<h1>Historial de intentos</h1>
    ${h.length === 0 && html`<p>Todavía no entregas ningún examen.</p><a class="boton principal" href="#inicio">Preparar un examen</a>`}
    <ul class="intentos">${h.map((x) => html`<li>
      <p class="cifra ${x.aprobado ? 'bien' : 'mal'}">${formatoNota(x.nota)}<span> ${x.aprobado ? 'aprobado' : 'desaprobado'}</span></p>
      <div><p><b>${nombreCurso(x.curso)}</b></p>
        <p class="meta">${MODOS[x.modo]}. Acertaste ${x.correctas} de ${x.total} en ${duracion(x.segundos)}.</p>
        <p class="meta">${new Date(x.inicio).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' })}</p></div></li>`)}</ul>
    ${sesion?.resultado && html`<p><a href="#resultado">Ver el detalle del último intento</a></p>`}`);
}
