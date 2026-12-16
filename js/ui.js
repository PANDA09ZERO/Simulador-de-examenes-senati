class Html {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

const escapar = (v) =>
  v instanceof Html ? v.s
    : Array.isArray(v) ? v.map(escapar).join('')
      : v == null || v === false ? ''
        : String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Plantilla que escapa todo valor insertado: las preguntas importadas no son HTML de confianza. */
export const html = (partes, ...valores) => new Html(partes.reduce((a, p, i) => a + escapar(valores[i - 1]) + p));

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function mostrar(contenido) {
  $('#vista').innerHTML = contenido;
}

/** Lleva el foco al título para que el teclado y los lectores de pantalla sigan el cambio de vista. */
export function enfocarTitulo() {
  const h = $('#vista h1');
  if (!h) return;
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
  scrollTo(0, 0);
}

let temporizador;
export function avisar(texto) {
  const a = $('#aviso');
  a.textContent = texto;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { a.textContent = ''; }, 6000);
}

export function confirmar(texto, accion) {
  const d = $('#confirmar');
  $('#confirmar-texto').textContent = texto;
  $('button[value=si]', d).textContent = accion;
  d.returnValue = 'no';
  d.showModal();
  return new Promise((listo) => {
    d.addEventListener('close', () => listo(d.returnValue === 'si'), { once: true });
  });
}

export const opcionesSelect = (pares, elegido) =>
  pares.map(([valor, nombre]) => html`<option value="${valor}" ${valor === elegido && 'selected'}>${nombre}</option>`);

/** Pantalla ancha: los bloques plegables empiezan abiertos. */
export const pantallaAncha = () => matchMedia('(min-width: 56rem)').matches;

export function duracion(segundos) {
  const s = Math.max(0, segundos);
  const h = Math.floor(s / 3600);
  const mmss = [Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
  return h ? `${h}:${mmss}` : mmss;
}

export const formatoNota = (n) => n.toLocaleString('es-PE', { maximumFractionDigits: 1 });
