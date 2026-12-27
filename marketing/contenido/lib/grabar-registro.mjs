// Tutorial "tu rutina y tu dieta gratis con solo registrarte": graba la pantalla del móvil
// (390x844 @3x) y saca las capturas del carrusel, usando la app local como una persona nueva.
//   node lib/grabar-registro.mjs
// Grabaciones -> marketing/hyperframes/registro-plan/assets/grabaciones (registro, bienvenida, plan)
// Capturas    -> marketing/contenido/assets/app (registro-*, regalo-bienvenida, plan-regalo-*)
//
// No crea ninguna cuenta ni envía correos: el POST /register se responde aquí con "cuenta creada",
// y el login va a la cuenta de prueba con los datos que se han escrito en el registro (así el
// formulario del plan sale relleno igual que a alguien que acaba de registrarse).
// OJO: generar el plan crea una dieta y una rutina en la cuenta de prueba; al final se borra la
// rutina por la API y se imprime el id de la dieta para borrarla.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { abrirNavegador, cerrarNavegador } from '../../video-cambio/lib/navegador.mjs';
import { APP, rutaApp } from './capturas.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SALIDA = path.resolve(AQUI, '../../hyperframes/registro-plan/assets/grabaciones');
const TEMP = process.env.TEMP_FRAMES || path.join(SALIDA, '.frames');
const ESPERA = 120000;
fs.mkdirSync(SALIDA, { recursive: true });

// La persona del tutorial (ficticia)
const NUEVO = { nombre: 'Alex', apellidos: 'Martín', email: 'alex@example.com', clave: 'MiPlan2026', edad: '24', peso: '78', altura: '178', objetivo: 'ganancia_muscular', actividad: 'ligero' };

const navegador = await abrirNavegador();
const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'es-ES' });
const pagina = await contexto.newPage();
await pagina.addInitScript(() => {
  localStorage.setItem('cookie_consent', 'rejected');
  localStorage.setItem('cookie_consent_date', new Date().toISOString());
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

// ---------- registro simulado y login a la cuenta de prueba con los datos del registro ----------
await pagina.route(/\/api\/register$/, (r) => r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true }) }));
await pagina.route(/\/api\/login$/, async (r) => {
  const respuesta = await r.fetch({ postData: JSON.stringify({ email: APP.usuario, password: APP.clave }) });
  const d = await respuesta.json();
  if (d.usuario) {
    Object.assign(d.usuario, {
      nombre: NUEVO.nombre, apellidos: NUEVO.apellidos, email: NUEVO.email, edad: Number(NUEVO.edad),
      peso_actual: `${NUEVO.peso}.00`, altura: Number(NUEVO.altura), sexo: 'masculino', objetivo: NUEVO.objetivo, nivel_actividad: NUEVO.actividad, avatar: null,
    });
  }
  await r.fulfill({ response: respuesta, json: d });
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
async function escribir(loc, texto, delay = 85) {
  await tocar(loc, { despues: 120 });
  await loc.fill('');
  await loc.pressSequentially(texto, { delay });
  await pausa(220);
}
async function elegir(loc, valor) {
  await tocar(loc, { despues: 200 });
  await loc.selectOption(valor);
  await pausa(350);
}
const boton = (texto, n = 0) => (n === -1 ? pagina.locator('button', { hasText: texto }).last() : pagina.locator('button', { hasText: texto }).nth(n));
const campo = (nombre) => pagina.locator(`[name=${nombre}]`);
const arriba = () => pagina.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 0); });
const foto = async (nombre, completa = false) => { await pagina.screenshot({ path: rutaApp(nombre), fullPage: completa }); console.log(`  captura: ${nombre}`); };

// Los tres pasos del registro. rapido = rellenar sin gestos (para las capturas)
async function registro(rapido, marca = () => {}) {
  const poner = rapido ? (loc, t) => loc.fill(t) : escribir;
  const sel = rapido ? (loc, v) => loc.selectOption(v) : elegir;
  const pulsar = rapido ? (loc) => loc.evaluate((el) => el.click()) : (loc, o) => tocar(loc, o);
  marca('datos');
  await poner(campo('nombre'), NUEVO.nombre);
  await poner(campo('apellidos'), NUEVO.apellidos);
  await poner(campo('email'), NUEVO.email);
  await poner(campo('password'), NUEVO.clave);
  await poner(campo('passwordConfirm'), NUEVO.clave);
  if (rapido) { await arriba(); await pausa(400); await foto('registro-datos'); }
  await pulsar(boton('Siguiente'), { despues: 700 });
  marca('fisico');
  await sel(campo('sexo'), 'masculino');
  await poner(campo('edad'), NUEVO.edad);
  await poner(campo('peso_actual'), NUEVO.peso);
  await poner(campo('altura'), NUEVO.altura);
  if (rapido) { await arriba(); await pausa(400); await foto('registro-fisico'); }
  await pulsar(boton('Siguiente'), { despues: 700 });
  marca('objetivo');
  await sel(campo('objetivo'), NUEVO.objetivo);
  await sel(campo('nivel_actividad'), NUEVO.actividad);
  await pulsar(campo('aceptaPoliticas'), { despues: 250 });
  await pulsar(campo('consienteSalud'), { despues: 300 });
  if (rapido) { await arriba(); await pausa(400); await foto('registro-objetivo'); }
}

// 1) Capturas del registro (sin enviar)
await pagina.goto(`${APP.url}/register`, { waitUntil: 'networkidle', timeout: ESPERA });
await pausa(1000);
await registro(true);

// 2) Grabación del registro, hasta el aviso de "cuenta creada"
await pagina.goto(`${APP.url}/register`, { waitUntil: 'networkidle', timeout: ESPERA });
await arriba();
await pausa(1200);
await grabar('registro', async (marca) => {
  marca('inicio');
  await pausa(1500);
  await registro(false, marca);
  marca('crear');
  await tocar(boton('Crear Cuenta'), { frac: 0.6, despues: 0 });
  await pagina.waitForURL(/\/login/, { timeout: ESPERA });
  marca('creada');
  await pausa(2600);
});
await foto('registro-hecho');

// 3) Grabación: entra, le sale el regalo de bienvenida y lo acepta
let datosPlan = null;
const creados = [];
pagina.on('response', async (r) => {
  if (!/\/custom\/plan\/(generar|rutina)$/.test(new URL(r.url()).pathname) || r.request().method() !== 'POST') return;
  const d = await r.json().catch(() => null);
  const x = d?.data || d;
  if (x?.rutina?.id) creados.push({ rutina: x.rutina.id, dieta: x.dieta?.id ?? null });
});

await grabar('bienvenida', async (marca) => {
  marca('login');
  await pausa(600);
  await escribir(campo('email'), NUEVO.email, 70);
  await escribir(campo('password'), NUEVO.clave, 70);
  marca('entrar');
  await tocar(pagina.locator('button[type=submit]'), { despues: 0 });
  await pagina.getByText('Regalo de bienvenida').first().waitFor({ timeout: ESPERA });
  marca('regalo');
  await pausa(3000);
  marca('crear');
  await tocar(boton('Crear mi plan gratis'), { despues: 0 });
  await pagina.waitForURL(/mi-plan-automatico/, { timeout: ESPERA });
  await pagina.waitForLoadState('networkidle');
  marca('formulario');
  await pausa(2400);
});

// Captura del regalo (se vuelve a mostrar quitando la marca de "ya visto")
await pagina.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('uf_bienvenida_plan_')).forEach((k) => localStorage.removeItem(k)));
await pagina.goto(`${APP.url}/user/dashboard`, { waitUntil: 'networkidle', timeout: ESPERA });
await pagina.getByText('Regalo de bienvenida').first().waitFor({ timeout: ESPERA });
await pausa(900);
await foto('regalo-bienvenida');

// Captura del formulario ya contestado (página entera)
const formulario = async () => {
  await pagina.goto(`${APP.url}/mi-plan-automatico?bienvenida=1`, { waitUntil: 'networkidle', timeout: ESPERA });
  await pausa(1000);
  const guardar = pagina.locator('input[type=checkbox]').first();
  if (await guardar.isChecked()) await guardar.uncheck();
  await arriba();
  await pausa(600);
};
await formulario();
for (const b of [boton(/^Sentado/), boton('5.000 - 8.000'), boton(/^4$/), boton('Como de todo'), boton(/^4$/, -1)]) await b.evaluate((el) => el.click());
await arriba();
await pausa(500);
await foto('plan-regalo-form', true);

// 4) Grabación del formulario (ya relleno con los datos del registro) hasta el plan
await formulario();
await grabar('plan', async (marca) => {
  marca('inicio');
  await pausa(1600);
  marca('datos');
  await llevar(pagina.locator('input[placeholder="70"]'), 0.3, 1000);
  await pausa(1300);
  await tocar(boton(/^Sentado/));
  await tocar(boton('5.000 - 8.000'));
  marca('objetivo');
  await llevar(boton('Ganar músculo'), 0.45, 900);
  await pausa(1100);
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
  datosPlan = await (await respuesta).json();
  datosPlan = datosPlan.data || datosPlan;
  marca('resultado');
  await pausa(2600);
  marca('cuerpo');
  await llevar(pagina.getByText(/Tu cuerpo y tu gasto/i).first(), 0.12, 1100);
  await pausa(2000);
  marca('dieta');
  await llevar(pagina.getByText(/^Tu dieta/i).first(), 0.12, 1100);
  await pausa(2600);
  marca('rutina');
  await llevar(pagina.getByText(/^Tu rutina/i).first(), 0.1, 1100);
  await pausa(1800);
  await llevar(pagina.getByText(/^Jueves$/).first(), 0.3, 1400);
  await pausa(1200);
});

// Capturas del plan: resultado, la dieta de 7 días y la rutina
await arriba();
await pausa(600);
await foto('plan-regalo-resultado', true);
await pagina.locator('a', { hasText: 'Ver mi dieta' }).first().evaluate((el) => el.click());
await pagina.waitForLoadState('networkidle');
await pausa(1500);
await foto('plan-regalo-dieta', true);
await pagina.goBack({ waitUntil: 'networkidle' });
await pausa(800);
const verRutina = pagina.locator('a', { hasText: 'Ver mi rutina' }).first();
if (await verRutina.count()) {
  await verRutina.evaluate((el) => el.click());
  await pagina.waitForURL(/mis-entrenamientos\/\d+/, { timeout: ESPERA });
  await pagina.waitForLoadState('networkidle');
  await pausa(1500);
  await foto('plan-regalo-rutina', true);
}

// Limpieza: la rutina se borra por la API; la dieta, a mano con su id
const token = await pagina.evaluate(() => localStorage.getItem('token'));
for (const c of creados) {
  const r = await fetch(`${APP.api}/custom/entrenamientos/${c.rutina}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  console.log(`  rutina ${c.rutina} borrada: ${r.status}`);
}
console.log('dietas creadas en la cuenta de prueba (borrar):', JSON.stringify(creados.map((c) => c.dieta)));
console.log('plan:', JSON.stringify({ kcal: datosPlan?.dieta?.kcal ?? null, objetivo: datosPlan?.objetivo ?? null }).slice(0, 300));
await cerrarNavegador();
