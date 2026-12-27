// Graba la pantalla del móvil (390x844 @3x) usando la app como lo haría una persona, para el
// tutorial "rutina y dieta gratis" de HyperFrames (marketing/hyperframes/plan-gratis).
//   node lib/grabar-plan.mjs              todo
//   node lib/grabar-plan.mjs progreso     solo ese tramo
// Tramos: plan (formulario -> plan generado -> otro reparto), rutina (sustituir un ejercicio),
// progreso (entrenador inteligente + gráfica, sin guardar nada).
// OJO: "plan" crea una dieta y una rutina en la cuenta de prueba; el script imprime sus ids
// para borrarlas después (no toca el perfil: desmarca "guardar estos datos").
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { abrirNavegador, cerrarNavegador } from '../../video-cambio/lib/navegador.mjs';
import { APP } from './capturas.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SALIDA = path.resolve(AQUI, '../../hyperframes/plan-gratis/assets/grabaciones');
const TEMP = process.env.TEMP_FRAMES || path.join(SALIDA, '.frames');
const ESPERA = 120000;
const pedidos = process.argv.slice(2);
const quiero = (n) => !pedidos.length || pedidos.includes(n);
fs.mkdirSync(SALIDA, { recursive: true });

const navegador = await abrirNavegador();
const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'es-ES' });
const pagina = await contexto.newPage();
await pagina.addInitScript(() => {
  localStorage.setItem('cookie_consent', 'rejected');
  localStorage.setItem('cookie_consent_date', new Date().toISOString());
  // Punto de toque (como "mostrar toques" del móvil) y desplazamiento suave a mano
  window.__toque = (x, y) => {
    const d = document.createElement('div');
    d.style.cssText = `position:fixed;left:${x - 21}px;top:${y - 21}px;width:42px;height:42px;border-radius:50%;background:rgba(255,255,255,0.5);box-shadow:0 0 0 1.5px rgba(255,255,255,0.75);z-index:2147483647;pointer-events:none;opacity:0;transform:scale(0.7);transition:opacity .12s ease-out,transform .12s ease-out`;
    document.documentElement.appendChild(d);
    requestAnimationFrame(() => { d.style.opacity = '1'; d.style.transform = 'scale(1)'; });
    setTimeout(() => { d.style.transition = 'opacity .25s ease-in'; d.style.opacity = '0'; }, 320);
    setTimeout(() => d.remove(), 700);
  };
  const desplazable = (el) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 2) return n;
    }
    return null;
  };
  window.__desliza = (el, frac, ms) => new Promise((listo) => {
    const caja = desplazable(el);
    const r = el.getBoundingClientRect();
    const alto = caja ? caja.clientHeight : innerHeight;
    const arriba = caja ? caja.getBoundingClientRect().top : 0;
    const y0 = caja ? caja.scrollTop : scrollY;
    const max = caja ? caja.scrollHeight - caja.clientHeight : document.documentElement.scrollHeight - innerHeight;
    const y1 = Math.max(0, Math.min(max, y0 + (r.top - arriba) - alto * frac));
    if (Math.abs(y1 - y0) < 4) return listo(0);
    const dur = ms || Math.max(500, Math.min(1300, 380 + Math.abs(y1 - y0) * 0.9));
    const t0 = performance.now();
    document.documentElement.style.scrollBehavior = 'auto';
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      const y = y0 + (y1 - y0) * e;
      if (caja) caja.scrollTop = y; else scrollTo(0, y);
      if (k < 1) requestAnimationFrame(paso); else listo(dur);
    };
    requestAnimationFrame(paso);
  });
});

// ---------- grabador: screencast de Chrome a JPEG de calidad, luego a MP4 a 30 fps ----------
async function grabar(nombre, accion) {
  const dir = path.join(TEMP, nombre);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await contexto.newCDPSession(pagina);
  const cuadros = [];
  const marcas = [];
  let inicio = null;
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const f = path.join(dir, `f${String(cuadros.length).padStart(5, '0')}.jpg`);
    fs.writeFileSync(f, Buffer.from(data, 'base64'));
    cuadros.push({ f, t: metadata.timestamp });
    if (inicio === null) inicio = metadata.timestamp;
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1170, maxHeight: 2532, everyNthFrame: 1 });
  await pagina.waitForTimeout(400);
  const marca = (texto) => { marcas.push({ t: +(Date.now() / 1000 - inicio).toFixed(2), texto }); console.log(`   [${nombre}] ${marcas.at(-1).t}s ${texto}`); };
  await accion(marca);
  await pagina.waitForTimeout(500);
  const fin = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  await cdp.detach();
  const lista = cuadros.map((c, i) => {
    const dur = Math.max(0.001, (i + 1 < cuadros.length ? cuadros[i + 1].t : fin) - c.t);
    return `file '${c.f.replace(/\\/g, '/')}'\nduration ${dur.toFixed(4)}`;
  });
  lista.push(`file '${cuadros.at(-1).f.replace(/\\/g, '/')}'`);
  const txt = path.join(dir, 'lista.txt');
  fs.writeFileSync(txt, lista.join('\n'));
  const mp4 = path.join(SALIDA, `${nombre}.mp4`);
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', txt,
    '-vf', 'fps=30,scale=1170:2532:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-movflags', '+faststart', mp4]);
  fs.writeFileSync(path.join(SALIDA, `${nombre}.marcas.json`), JSON.stringify({ duracion: +(fin - inicio).toFixed(2), marcas }, null, 2));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`  grabado: ${nombre}.mp4 (${(fin - inicio).toFixed(1)} s, ${cuadros.length} cuadros)`);
}

// ---------- gestos ----------
const pausa = (ms) => pagina.waitForTimeout(ms);
const llevar = async (loc, frac = 0.42, ms) => { await loc.waitFor({ state: 'attached', timeout: ESPERA }); const d = await loc.evaluate((el, a) => window.__desliza(el, a[0], a[1]), [frac, ms]); if (d) await pausa(150); };
async function tocar(loc, { frac = 0.45, antes = 250, despues = 450 } = {}) {
  await llevar(loc, frac);
  await pausa(antes);
  const c = await loc.boundingBox();
  await pagina.evaluate(([x, y]) => window.__toque(x, y), [c.x + c.width / 2, c.y + c.height / 2]);
  await pausa(110);
  await loc.evaluate((el) => el.click());
  await pausa(despues);
}
async function escribir(loc, texto) {
  await tocar(loc, { despues: 150 });
  await loc.fill('');
  await loc.pressSequentially(texto, { delay: 120 });
  await pausa(300);
}
const boton = (texto, n = 0) => (n === -1 ? pagina.locator('button', { hasText: texto }).last() : pagina.locator('button', { hasText: texto }).nth(n));

// ---------- sesión ----------
await pagina.goto(`${APP.url}/login`, { waitUntil: 'networkidle', timeout: ESPERA });
await pagina.fill('input[name=email]', APP.usuario);
await pagina.fill('input[name=password]', APP.clave);
await pagina.click('button[type=submit]');
await pagina.waitForURL(/dashboard|calculadora/, { timeout: ESPERA });
const ahoraNo = pagina.getByRole('button', { name: 'Ahora no' });
await pausa(1200);
if (await ahoraNo.count()) await ahoraNo.click();

let plan = null;
const creados = [];
pagina.on('response', async (r) => {
  if (!/\/custom\/plan\/(generar|rutina)$/.test(new URL(r.url()).pathname) || r.request().method() !== 'POST') return;
  const d = await r.json().catch(() => null);
  const datos = d?.data || d;
  if (datos?.rutina?.id) creados.push({ rutina: datos.rutina.id, dieta: datos.dieta?.id ?? null });
});

if (quiero('plan') || quiero('rutina')) {
  await pagina.goto(`${APP.url}/mi-plan-automatico`, { waitUntil: 'networkidle', timeout: ESPERA });
  await pausa(1200);
  const guardar = pagina.locator('input[type=checkbox]').first();
  if (await guardar.isChecked()) await guardar.uncheck();
  await pagina.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 0); });
  await pausa(1200);

  await grabar('plan', async (marca) => {
    marca('inicio');
    await pausa(1300);
    marca('datos');
    await escribir(pagina.locator('input[placeholder="70"]'), '78');
    await escribir(pagina.locator('input[placeholder="175"]'), '178');
    await escribir(pagina.locator('input[placeholder="25"]'), '24');
    const sexo = pagina.locator('select').first();
    await tocar(sexo, { despues: 200 });
    await sexo.selectOption('masculino');
    await pausa(350);
    await tocar(boton(/^Sentado/));
    await tocar(boton('5.000 - 8.000'));
    marca('objetivo');
    await tocar(boton('Ganar músculo'), { despues: 700 });
    marca('entreno');
    await tocar(boton(/^4$/), { frac: 0.35 });
    await tocar(boton(/^60/));
    await tocar(boton(/^Principiante/));
    await tocar(boton(/^Gimnasio/));
    await tocar(boton('Todo por igual'), { despues: 600 });
    marca('alimentacion');
    await tocar(boton('Como de todo'), { frac: 0.4 });
    await tocar(boton(/^4$/, -1), { despues: 600 });
    marca('generar');
    const respuesta = pagina.waitForResponse((r) => r.url().includes('/custom/plan/generar'), { timeout: ESPERA });
    await tocar(pagina.locator('button[type=submit]'), { frac: 0.6, despues: 0 });
    plan = await (await respuesta).json();
    plan = plan.data || plan;
    marca('resultado');
    await pausa(2600);
    marca('cuerpo');
    await llevar(pagina.getByText(/Tu cuerpo y tu gasto/i).first(), 0.12, 1100);
    await pausa(1800);
    marca('dieta');
    await llevar(pagina.getByText(/^Tu dieta/i).first(), 0.12, 1100);
    await pausa(2400);
    marca('rutina');
    await llevar(pagina.getByText(/^Tu rutina/i).first(), 0.1, 1100);
    await pausa(1800);
    await llevar(pagina.getByText(/^Jueves$/).first(), 0.3, 1400);
    await pausa(900);
    marca('repartos');
    await llevar(pagina.getByText(/Otros repartos/i).first(), 0.3, 1100);
    await pausa(900);
    await tocar(boton('Usar este'), { despues: 1800 });
    marca('ajusta');
    await llevar(pagina.getByText(/Tu rutina se ajusta contigo/i).first(), 0.45, 900);
    await pausa(2200);
  });
}

if (quiero('rutina') && plan) {
  await grabar('rutina', async (marca) => {
    marca('ver-rutina');
    await tocar(pagina.locator('a, button', { hasText: /Ver mi rutina/i }).first(), { frac: 0.55, despues: 0 });
    await pagina.waitForURL(/mis-entrenamientos\/\d+/, { timeout: ESPERA });
    await pagina.waitForLoadState('networkidle');
    await pausa(1500);
    marca('dia');
    const lunes = pagina.locator('[role=tablist] [role=tab]').first();
    await tocar(lunes, { frac: 0.3, despues: 900 });
    const sustituir = pagina.locator('button[aria-label^="Sustituir "]').first();
    await llevar(sustituir, 0.5, 900);
    await pausa(1200);
    marca('sustituir');
    await tocar(sustituir, { despues: 1500 });
    const dialogo = pagina.locator('[role=dialog]').last();
    const opciones = dialogo.locator('li > button[aria-pressed]');
    await opciones.first().waitFor({ timeout: ESPERA });
    if (await opciones.count() > 3) { await llevar(opciones.nth(3), 0.5, 900); await pausa(700); }
    marca('elegir');
    await tocar(opciones.nth(Math.min(2, (await opciones.count()) - 1)), { despues: 2200 });
    marca('cambiado');
    await pausa(1800);
  });
}

if (quiero('progreso')) {
  await pagina.goto(`${APP.url}/progreso`, { waitUntil: 'networkidle', timeout: ESPERA });
  await pausa(1500);
  await grabar('progreso', async (marca) => {
    marca('progreso');
    await pausa(1300);
    marca('ejercicio');
    await tocar(pagina.locator('button.uf-card').first(), { frac: 0.45, despues: 2200 });
    marca('sugerencia');
    await pausa(1500);
    const usar = pagina.getByRole('button', { name: /Usar sugerencia/i });
    if (await usar.count()) await tocar(usar.first(), { frac: 0.45, despues: 1200 });
    marca('grafica');
    await llevar(pagina.getByText(/Tu evolución/i).first(), 0.18, 1400);
    await pausa(2600);
  });
}

console.log('creados en la cuenta de prueba:', JSON.stringify(creados));
await cerrarNavegador();
