import { cargarBanco } from './almacen.js';
import { html, mostrar, enfocarTitulo, $$ } from './ui.js';
import { vistaInicio, vistaExamen, vistaResultado, vistaHistorial, vigilarReloj } from './examen.js';
import { vistaGestor } from './gestor.js';

const VISTAS = { inicio: vistaInicio, examen: vistaExamen, resultado: vistaResultado, historial: vistaHistorial, gestor: vistaGestor };

function navegar() {
  const pedida = location.hash.slice(1);
  const nombre = Object.hasOwn(VISTAS, pedida) ? pedida : 'inicio';
  $$('nav a').forEach((a) => {
    if (a.hash === `#${nombre}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  VISTAS[nombre]();
  enfocarTitulo();
}

try {
  await cargarBanco();
  addEventListener('hashchange', navegar);
  navegar();
  vigilarReloj();
} catch (e) {
  console.error(e);
  mostrar(html`<h1>No se cargaron las preguntas</h1>
    <p>Revisa tu conexión y recarga la página. Para probarlo en tu computadora hace falta un servidor local, como explica el README.</p>`);
}
