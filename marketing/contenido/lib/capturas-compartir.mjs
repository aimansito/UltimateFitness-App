// Capturas del post «Comparte tu entreno»: se hace la rutina de verdad en la app local con la cuenta
// de prueba (registrar series y peso, marcar cada ejercicio, completar con foto) y se descarga la
// historia que genera la app. Deja datos en la cuenta de prueba: bórralos después (ver README).
//
//   FOTO=../modelo-strava/espalda.jpeg RUTINA=77 node lib/capturas-compartir.mjs
//
// Salen en assets/app: rutina-dia, registrar-pesos, rutina-completar, rutina-foto, rutina-hecha e historia-app.
import { abrirNavegador } from '../../video-cambio/lib/navegador.mjs';
import { APP, rutaApp } from './capturas.mjs';

const MOVIL = { width: 390, height: 844 };
const ESPERA = 120000;
const RUTINA = process.env.RUTINA || '77';
const FOTO = process.env.FOTO;
const MINUTOS = Number(process.env.MINUTOS || 75);
// Peso y repeticiones de cada ejercicio (por nombre en la app)
const PESOS = {
  'Jalón al pecho': [80, 10],
  'Remo en Máquina Sentado': [90, 8],
  'Jalón al Pecho Agarre Cerrado': [40, 12],
  'Remo con mancuerna': [36, 10],
  'Remo en Polea Baja': [70, 12],
  'Pullover con Mancuerna': [30, 12],
  'Curl bíceps': [20, 20],
};
if (!FOTO) throw new Error('Falta FOTO=ruta/a/la/foto.jpg');

const navegador = await abrirNavegador();
const contexto = await navegador.newContext({ viewport: MOVIL, deviceScaleFactor: 3, isMobile: true, hasTouch: true, acceptDownloads: true });
const pagina = await contexto.newPage();
pagina.on('pageerror', (e) => console.error('  error en la página:', e.message));
await pagina.addInitScript(() => {
  localStorage.setItem('cookie_consent', 'rejected');
  localStorage.setItem('cookie_consent_date', new Date().toISOString());
});
await pagina.goto(`${APP.url}/login`, { waitUntil: 'networkidle', timeout: ESPERA });
await pagina.fill('input[name=email]', APP.usuario);
await pagina.fill('input[name=password]', APP.clave);
await pagina.click('button[type=submit]');
await pagina.waitForURL(/dashboard|calculadora/, { timeout: ESPERA });

const cerrarAvisos = async () => {
  const ahoraNo = pagina.getByRole('button', { name: 'Ahora no' });
  if (await ahoraNo.count()) { await ahoraNo.first().click(); await pagina.waitForTimeout(400); }
};
const foto = async (nombre, opciones = {}) => {
  await pagina.screenshot({ path: rutaApp(nombre), ...opciones });
  console.log(`  captura: ${nombre}`);
};
const abrirRutina = async () => {
  await pagina.goto(`${APP.url}/mis-entrenamientos/${RUTINA}`, { waitUntil: 'networkidle', timeout: ESPERA });
  await pagina.waitForTimeout(1200);
  await cerrarAvisos();
  // Primer día con ejercicios (las pestañas de descanso llevan «(descanso)»)
  const pestanas = pagina.getByRole('tab');
  for (let i = 0; i < await pestanas.count(); i++) {
    const etiqueta = await pestanas.nth(i).getAttribute('aria-label');
    if (!/descanso/i.test(etiqueta || '')) { await pestanas.nth(i).click(); break; }
  }
  await pagina.waitForTimeout(800);
};

// 1. La rutina: días de la semana y ejercicios del día
await abrirRutina();
await foto('rutina-dia');

// 2. Registrar series y peso en cada ejercicio, y marcarlo como hecho
const botones = pagina.getByRole('button', { name: /Registrar series y peso/ });
const total = await botones.count();
for (let i = 0; i < total; i++) {
  await botones.nth(i).scrollIntoViewIfNeeded();
  await botones.nth(i).click();
  const dialogo = pagina.locator('[role=dialog][aria-labelledby=titulo-registro]');
  await dialogo.waitFor();
  await pagina.waitForTimeout(700);
  const titulo = (await dialogo.locator('#titulo-registro').innerText()).trim().toLowerCase();
  const [peso, reps] = Object.entries(PESOS).sort((a, b) => b[0].length - a[0].length).find(([n]) => titulo.includes(n.toLowerCase()))?.[1] ?? [20, 10];
  const filas = dialogo.locator('input[aria-label^="Repeticiones serie"]');
  for (let s = 0; s < await filas.count(); s++) {
    await dialogo.locator(`input[aria-label="Repeticiones serie ${s + 1}"]`).fill(String(reps));
    await dialogo.locator(`input[aria-label="Peso serie ${s + 1}"]`).fill(String(peso));
  }
  await pagina.waitForTimeout(300);
  if (i === 0) await foto('registrar-pesos');
  await dialogo.getByRole('button', { name: /^Guardar$/ }).click();
  await pagina.waitForTimeout(1500);
  // El registro puede quedarse abierto mostrando el historial: se cierra
  if (await dialogo.count()) { await dialogo.getByRole('button', { name: 'Cerrar' }).first().click(); await pagina.waitForTimeout(500); }
  console.log(`  ${titulo}: ${reps} × ${peso} kg`);
}
const marcar = pagina.getByRole('button', { name: /como hecho$/ });
while (await marcar.count()) { await marcar.first().click(); await pagina.waitForTimeout(250); }

// 3. Cronómetro como si el entreno hubiera empezado hace MINUTOS minutos
await pagina.evaluate(({ rutina, minutos }) => {
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith(`uf-sesion-${rutina}-`)) {
      const s = JSON.parse(localStorage.getItem(k));
      localStorage.setItem(k, JSON.stringify({ ...s, inicio: Date.now() - minutos * 60000 }));
    }
  }
}, { rutina: RUTINA, minutos: MINUTOS });
await abrirRutina();
await pagina.mouse.wheel(0, 900);
await pagina.waitForTimeout(800);
await foto('rutina-completar');

// 4. Completar rutina: elegir foto
await pagina.getByRole('button', { name: /Completar/ }).last().click();
await pagina.waitForTimeout(800);
await foto('rutina-foto');
await pagina.getByRole('button', { name: 'Cancelar' }).click();

// 5. Foto de la galería: la app crea la historia, la guarda en el perfil y deja compartirla
await pagina.locator('input[type=file]:not([capture])').last().setInputFiles(FOTO);
await pagina.getByText(/Guardado en tu perfil|Entreno registrado/).waitFor({ timeout: ESPERA });
await pagina.waitForTimeout(1200);
await foto('rutina-hecha');
const [descarga] = await Promise.all([
  pagina.waitForEvent('download', { timeout: ESPERA }),
  pagina.getByRole('button', { name: /Descargar/ }).click(),
]);
await descarga.saveAs(rutaApp('historia-app'));
console.log('  captura: historia-app');

await contexto.close();
await navegador.close();
