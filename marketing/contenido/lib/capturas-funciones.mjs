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

// Plan a tu medida: formulario rellenado, resultado y la dieta de 7 días que crea.
// Crea una dieta y una rutina en la cuenta de prueba (sin tocar su perfil): bórralas después.
if (quiero('plan')) {
  await pagina.goto(`${APP.url}/mi-plan-automatico`, { waitUntil: 'networkidle', timeout: ESPERA });
  await pagina.waitForTimeout(800);
  const escribir = async (marcador, valor) => { const c = pagina.locator(`input[placeholder="${marcador}"]`).first(); await c.fill(''); await c.fill(valor); };
  await escribir('70', '82');
  await escribir('175', '176');
  await escribir('25', '29');
  await pagina.locator('select').first().selectOption('masculino');
  const pulsar = async (texto) => pagina.locator('button', { hasText: texto }).first().evaluate((el) => el.click());
  await pulsar(/^Sentado/);
  await pulsar('Perder grasa');
  await pulsar(/^4$/);
  const guardar = pagina.locator('input[type=checkbox]').first();
  if (await guardar.isChecked()) await guardar.uncheck();
  await pagina.waitForTimeout(500);
  await pagina.screenshot({ path: rutaApp('plan-form'), fullPage: true });
  console.log('  captura: plan-form');
  const respuesta = pagina.waitForResponse((r) => r.url().includes('/custom/plan/generar'), { timeout: ESPERA });
  await pagina.locator('button[type=submit]').click();
  const plan = await (await respuesta).json();
  await pagina.waitForTimeout(2500);
  await pagina.evaluate(() => window.scrollTo(0, 0));
  await pagina.waitForTimeout(600);
  await pagina.screenshot({ path: rutaApp('plan-resultado'), fullPage: true });
  console.log('  captura: plan-resultado');
  await foto(`/mis-dietas/${plan.dieta.id}`, 'dieta-semana');
  console.log('  dieta', plan.dieta.id, 'rutina', plan.rutina.id);
}

// Entrenador inteligente: la tarjeta de la próxima sesión al abrir un ejercicio en Mi progreso
if (quiero('sugerencia')) {
  await pagina.goto(`${APP.url}/progreso`, { waitUntil: 'networkidle', timeout: ESPERA });
  await pagina.waitForTimeout(1200);
  await pagina.locator('button.uf-card').first().click();
  await pagina.waitForTimeout(2000);
  await pagina.screenshot({ path: rutaApp('sugerencia'), fullPage: false });
  console.log('  captura: sugerencia');
}
// Registrar el entreno con foto: la ventana de la app (registrar-entreno) y la tarjeta que genera
// para redes (tarjeta-entreno). No se guarda nada: solo se descarga la imagen.
//   FOTO=ruta/a/la/foto.jpg NOMBRE=Aiman RUTINA="Rutina de Espalda" node lib/capturas-funciones.mjs tarjeta-entreno
if (quiero('tarjeta-entreno') && process.env.FOTO) {
  if (process.env.NOMBRE) {
    // El nombre de la tarjeta sale del usuario guardado en el navegador
    await pagina.evaluate((n) => {
      const u = JSON.parse(localStorage.getItem('usuario') || '{}');
      localStorage.setItem('usuario', JSON.stringify({ ...u, nombre: n }));
    }, process.env.NOMBRE);
  }
  await pagina.goto(`${APP.url}/dashboard`, { waitUntil: 'networkidle', timeout: ESPERA });
  await pagina.waitForTimeout(1500);
  // Aviso de bienvenida del plan automático
  const ahoraNo = pagina.getByRole('button', { name: 'Ahora no' });
  if (await ahoraNo.count()) { await ahoraNo.click(); await pagina.waitForTimeout(500); }
  const select = pagina.locator('#rutina-hoy');
  await select.scrollIntoViewIfNeeded();
  const valor = await select.locator('option', { hasText: process.env.RUTINA || 'Rutina de Espalda' }).first().getAttribute('value');
  await select.selectOption(valor);
  await pagina.getByRole('button', { name: /Marcar como completado/ }).click();
  await pagina.waitForTimeout(1500);
  const dialogo = pagina.locator('[role=dialog]').last();
  // Primer día con ejercicios
  const dias = dialogo.locator('select');
  if (await dias.count()) {
    const opciones = await dias.first().locator('option').evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent })));
    const dia = opciones.find((o) => !/descanso/i.test(o.t));
    if (dia) await dias.first().selectOption(dia.v);
    await pagina.waitForTimeout(600);
  }
  await dialogo.locator('input[type=file]:not([capture])').setInputFiles(process.env.FOTO);
  await pagina.waitForTimeout(2500);
  await dialogo.screenshot({ path: rutaApp('registrar-entreno') });
  console.log('  captura: registrar-entreno');
  const [descarga] = await Promise.all([
    pagina.waitForEvent('download', { timeout: ESPERA }),
    dialogo.getByRole('button', { name: /imagen para redes/ }).click(),
  ]);
  await descarga.saveAs(rutaApp('tarjeta-entreno'));
  console.log('  captura: tarjeta-entreno');
}
// Dieta pública de otra persona: copiarla, guardarla o compartirla (DIETA_ID, por defecto la 10)
if (quiero('dieta-publica')) await foto(`/dieta/${process.env.DIETA_ID || 10}`, 'dieta-publica');
if (quiero('perfil')) await foto(`/perfil/usuario/${idUsuario}`, 'perfil');
// Perfil del dueño de la marca (se ve como perfil público desde la cuenta de prueba): PERFIL_ID=11
if (quiero('perfil-propio') && process.env.PERFIL_ID) await foto(`/perfil/usuario/${process.env.PERFIL_ID}`, 'perfil-propio');
await contexto.close();
await navegador.close();
console.log('usuario', idUsuario);
