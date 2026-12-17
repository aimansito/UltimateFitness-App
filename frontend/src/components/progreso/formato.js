// Textos cortos para mostrar registros de series

/** Resumen de una sesión: "60 kg · 10/10/8" (o solo las repeticiones si no hubo peso) */
export function ultimaSesion(u) {
  if (!u) return null;
  const reps = u.series.map((s) => s.repeticiones).join('/');
  return u.pesoMax != null ? `${Number.isInteger(u.pesoMax) ? u.pesoMax : u.pesoMax.toFixed(1)} kg · ${reps}` : `${reps} reps`;
}

/** Objetivo de la próxima sesión: "3×8 · 65 kg" o "3×12 reps" */
export function objetivoTexto(s) {
  const kg = (v) => `${Number.isInteger(v) ? v : String(v).replace('.', ',')} kg`;
  return s.peso != null ? `${s.series}×${s.repeticiones} · ${kg(s.peso)}` : `${s.series}×${s.repeticiones} reps`;
}
