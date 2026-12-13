// Capturas de las funciones de la app para el vídeo de funcionalidades (crear plato, perfil público).
//   node lib/capturas-funciones.mjs            todas
//   node lib/capturas-funciones.mjs perfil     solo esa
import { abrirNavegador } from '../../video-cambio/lib/navegador.mjs';
import { APP, rutaApp } from './capturas.mjs';

const MOVIL = { width: 390, height: 844 };
const ESPERA = 120000;

async function api(ruta, { token, ...op } = {}) {
  const r = await fetch(`${APP.api}${ruta}`, { ...op, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${ruta}: ${r.status} ${JSON.stringify(d).slice(0, 200)}`);
  return d;
}

const pedidas = process.argv.slice(2);
const quiero = (n) => !pedidas.length || pedidas.includes(n);

const login = await api('/login', { method: 'POST', body: JSON.stringify({ email: APP.usuario, password: APP.clave }) });
const idUsuario = login.user?.id ?? login.usuario?.id ?? login.id;

const navegador = await abrirNavegador();
const contexto = await navegador.newContext({ viewport: MOVIL, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const pagina = await contexto.newPage();
await pagina.addInitScript(() => {
  localStorage.setItem('cookie_consent', 'rejected');
  localStorage.setItem('cookie_consent_date', new Date().toISOString());
});
await pagina.goto(`${APP.url}/login`, { waitUntil: 'networkidle', timeout: ESPERA });
await pagina.fill('input[name=email]', APP.usuario);
await pagina.fill('input[name=password]', APP.clave);
await pagina.click('button[type=submit]');
await pagina.waitForURL(/dashboard|calculadora/, { timeout: ESPERA });

const foto = async (ruta, nombre, preparar) => {
  await pagina.goto(`${APP.url}${ruta}`, { waitUntil: 'networkidle', timeout: ESPERA });
  await pagina.waitForTimeout(1200);
  if (preparar) await preparar();
  await pagina.screenshot({ path: rutaApp(nombre), fullPage: true });
  console.log(`  captura: ${nombre}`);
};

if (quiero('crear-plato')) {
  await foto('/mis-platos/crear', 'crear-plato', async () => {
    // Un plato de ejemplo: así se ven los ingredientes con sus gramos y el total de macros
    for (const nombre of [/^Pechuga de pollo/i, /^Arroz integral/i, /^Aguacate|^Aceite de oliva/i]) {
      const b = pagina.locator('button', { hasText: nombre }).first();
      if (await b.count()) await b.evaluate((el) => el.click());
      await pagina.waitForTimeout(300);
    }
    const cantidades = ['150', '80', '10'];
    const campos = pagina.locator('input[type=number]');
    for (let i = 0; i < Math.min(await campos.count(), cantidades.length); i++) await campos.nth(i).fill(cantidades[i]);
    await pagina.waitForTimeout(600);
  });
}
if (quiero('mis-platos')) await foto('/mis-platos', 'mis-platos');
if (quiero('perfil')) await foto(`/perfil/usuario/${idUsuario}`, 'perfil');
// Perfil del dueño de la marca (se ve como perfil público desde la cuenta de prueba): PERFIL_ID=11
if (quiero('perfil-propio') && process.env.PERFIL_ID) await foto(`/perfil/usuario/${process.env.PERFIL_ID}`, 'perfil-propio');
await contexto.close();
await navegador.close();
console.log('usuario', idUsuario);
