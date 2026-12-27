// Genera las siluetas musculares de la app (frente y espalda) como SVG para los posts.
// Usa los mismos polígonos que react-body-highlighter (MuscleMap.jsx), con lo trabajado en dorado.
// uso: node lib/siluetas.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FUENTE = path.resolve(AQUI, '../../../frontend/node_modules/react-body-highlighter/dist/react-body-highlighter.esm.js');
const SALIDA = path.resolve(AQUI, '../assets');

const ORO = '#CC941A';
const CUERPO = '#2b2b2b';

const codigo = fs.readFileSync(FUENTE, 'utf8');
const tramo = (desde, hasta) => {
  const i = codigo.indexOf(desde);
  const j = codigo.indexOf(hasta, i + desde.length);
  return codigo.slice(i + desde.length, j).trim().replace(/;$/, '');
};
const MuscleType = new Proxy({}, { get: (_, k) => String(k).toLowerCase().replace(/_/g, '-') });
const leer = (txt) => new Function('MuscleType', `return ${txt};`)(MuscleType);
const anterior = leer(tramo('var anteriorData =', 'var posteriorData'));
const posterior = leer(tramo('var posteriorData =', '\nvar '));

// Nombres de la librería que no siguen el patrón MAYUSCULAS -> minúsculas-con-guiones
const ALIAS = { abductor: 'adductor' };

function svg(datos, resaltados) {
  const poligonos = datos.flatMap(({ muscle, svgPoints }) => {
    const nombre = ALIAS[muscle] || muscle;
    const color = resaltados.includes(nombre) ? ORO : CUERPO;
    return svgPoints.map((p) => `<polygon points="${p.trim()}" fill="${color}"/>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 200">${poligonos.join('')}</svg>\n`;
}

const frente = svg(anterior, ['chest', 'front-deltoids', 'biceps', 'abs', 'quadriceps']);
const espalda = svg(posterior, ['trapezius', 'upper-back', 'back-deltoids', 'triceps', 'gluteal', 'hamstring']);
fs.writeFileSync(path.join(SALIDA, 'silueta-frente.svg'), frente);
fs.writeFileSync(path.join(SALIDA, 'silueta-espalda.svg'), espalda);
console.log('siluetas:', anterior.length, 'músculos delante,', posterior.length, 'detrás');
