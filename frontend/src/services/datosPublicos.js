// ============================================
// DATOS PÚBLICOS CON COPIA EN EL NAVEGADOR
// Catálogos de dietas, rutinas y ejercicios (y la semana de cada uno): se enseñan al momento con la
// última copia guardada y se actualizan en cuanto responde el servidor. Así la web no espera al
// servidor, que en el plan gratuito de Render tarda en despertar si lleva un rato sin visitas.
// ============================================
import { useCallback, useEffect, useState } from 'react';
import api from './api';

const PREFIJO = 'uf:datos:';
const VERSION = 1;

// Cada cuenta ve lo suyo (sus rutinas privadas, las de quien sigue): una copia por cuenta
const quien = () => {
  try {
    return JSON.parse(localStorage.getItem('usuario') || 'null')?.id ?? 'anon';
  } catch {
    return 'anon';
  }
};
const claveDe = (clave) => `${PREFIJO}${VERSION}:${quien()}:${clave}`;

function leerCache(clave) {
  try {
    const texto = localStorage.getItem(claveDe(clave));
    return texto ? JSON.parse(texto) : null;
  } catch {
    return null;
  }
}

function guardarCache(clave, datos) {
  const k = claveDe(clave);
  const valor = JSON.stringify({ t: Date.now(), datos });
  try {
    localStorage.setItem(k, valor);
  } catch {
    // Sin espacio: fuera las copias viejas y otra vez
    limpiarDatosGuardados();
    try {
      localStorage.setItem(k, valor);
    } catch {
      /* se sigue sin copia */
    }
  }
}

function borrarCache(clave) {
  try {
    localStorage.removeItem(claveDe(clave));
  } catch {
    /* nada */
  }
}

/** Borra todas las copias (al cerrar sesión) */
export function limpiarDatosGuardados() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIJO))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* nada */
  }
}

// Una sola petición a la vez por dato, aunque lo pidan varias pantallas
const enCurso = new Map();

function pedir(clave, url, extraer) {
  const k = claveDe(clave);
  if (!enCurso.has(k)) {
    enCurso.set(
      k,
      api
        .get(url)
        .then((r) => {
          const datos = extraer ? extraer(r.data) : r.data;
          guardarCache(clave, datos);
          return datos;
        })
        .finally(() => enCurso.delete(k))
    );
  }
  return enCurso.get(k);
}

// Catálogos que se precargan al abrir la web
export const CATALOGOS = {
  dietas: ['/custom/dietas/publicas', (d) => d?.dietas || []],
  rutinas: ['/custom/rutinas/publicas', (d) => d?.rutinas || []],
  ejercicios: ['/custom/ejercicios?limit=300', (d) => d?.ejercicios || []],
};

/** Pide en segundo plano los catálogos cuya copia tenga más de media hora */
export function precargarCatalogos() {
  const MEDIA_HORA = 30 * 60 * 1000;
  Object.entries(CATALOGOS).forEach(([clave, [url, extraer]]) => {
    const copia = leerCache(clave);
    if (!copia || Date.now() - copia.t > MEDIA_HORA) pedir(clave, url, extraer).catch(() => {});
  });
}

const inicial = (clave) => ({ clave, datos: leerCache(clave)?.datos ?? null, error: null });

/**
 * Datos de la API con copia en el navegador.
 * Devuelve { datos, cargando, error, recargar }: `cargando` solo es true si aún no hay nada que
 * enseñar, y `error` solo si no hay copia (con copia se sigue enseñando lo guardado).
 * Un 404 o un 403 borra la copia: lo que ya no existe o ya no es público deja de verse.
 */
export function useDatosApi(clave, url, extraer) {
  const [estado, setEstado] = useState(() => inicial(clave));
  const [intento, setIntento] = useState(0);

  // Otra clave (otra rutina): se parte de su propia copia
  if (estado.clave !== clave) setEstado(inicial(clave));

  useEffect(() => {
    if (!url) return undefined;
    let vigente = true;
    pedir(clave, url, extraer)
      .then((datos) => vigente && setEstado({ clave, datos, error: null }))
      .catch((error) => {
        if (!vigente) return;
        const status = error?.response?.status;
        if (status === 404 || status === 403) {
          borrarCache(clave);
          setEstado({ clave, datos: null, error });
        } else {
          setEstado((e) => ({ ...e, error }));
        }
      });
    return () => {
      vigente = false;
    };
    // `extraer` se define fuera de los componentes: no cambia entre renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, url, intento]);

  const recargar = useCallback(() => {
    setEstado((e) => ({ ...e, error: null }));
    setIntento((n) => n + 1);
  }, []);

  const datos = estado.clave === clave ? estado.datos : null;
  return {
    datos,
    cargando: datos === null && !estado.error,
    error: datos === null ? estado.error : null,
    recargar,
  };
}

/** Uno de los catálogos (dietas, rutinas, ejercicios) */
export function useCatalogo(nombre) {
  const [url, extraer] = CATALOGOS[nombre];
  const r = useDatosApi(nombre, url, extraer);
  return { ...r, datos: r.datos || [] };
}
