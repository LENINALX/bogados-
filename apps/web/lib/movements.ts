/** Movimientos del proceso judicial: tipos y lectura del texto que pega el abogado. */

export const MOVEMENT_KINDS = [
  ["providencia", "Providencia"],
  ["auto", "Auto"],
  ["decreto", "Decreto"],
  ["sentencia", "Sentencia"],
  ["razon", "Razón"],
  ["otro", "Otro movimiento"],
] as const;
export type MovementKind = (typeof MOVEMENT_KINDS)[number][0];

export const MOVEMENT_LIMITS = { textMin: 3, text: 10000, summary: 1000 } as const;

const UNITS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23,
  veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
};
const TENS: Record<string, number> = {
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
};

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** «tres», «treinta y uno», «15» → número; null si no es un número de días. */
export function parseSpanishNumber(words: string): number | null {
  const w = fold(words).trim();
  if (/^\d{1,3}$/.test(w)) return Number(w);
  if (w in UNITS) return UNITS[w];
  if (w in TENS) return TENS[w];
  const m = /^(\w+) y (\w+)$/.exec(w);
  if (m && m[1] in TENS && m[2] in UNITS && UNITS[m[2]] < 10) return TENS[m[1]] + UNITS[m[2]];
  return null;
}

/**
 * «en el término de tres (3) días», «plazo de 10 días», «dentro de cinco días hábiles».
 * Solo días: las horas (p. ej. «cuarenta y ocho horas») no se convierten.
 * Grupo 1: el número (cifra o letras); grupo 2: la cifra entre paréntesis, si la hay.
 */
const TERM_RE =
  /(?:termino|plazo|dentro)\s+(?:legal\s+|perentorio\s+|improrrogable\s+)?(?:del?\s+)?(\d{1,3}|[a-z]+(?: y [a-z]+)?)\s*(?:\(\s*(\d{1,3})\s*\)\s*)?dias?\b/g;

/** Días del primer término que menciona el texto, para proponerlo (el abogado lo confirma). */
export function suggestTermDays(text: string): number | null {
  const t = fold(text).replace(/\s+/g, " ");
  for (const m of t.matchAll(TERM_RE)) {
    // Si el texto trae la cifra entre paréntesis, manda la cifra
    const n = m[2] ? Number(m[2]) : parseSpanishNumber(m[1]);
    if (n && n >= 1 && n <= 90) return n;
  }
  return null;
}

/** Tipo de movimiento según cómo empieza el texto del SATJE; null si no se reconoce. */
export function suggestKind(text: string): MovementKind | null {
  const head = fold(text).slice(0, 200);
  if (/\bsentencia\b/.test(head)) return "sentencia";
  if (/\bauto\b/.test(head)) return "auto";
  if (/\bdecreto\b/.test(head)) return "decreto";
  if (/^\s*razon\b|\brazon:/.test(head)) return "razon";
  if (/\bprovidencia\b/.test(head)) return "providencia";
  return null;
}

/** «Providencia», «Auto»… (mismo texto que la API) */
export function movementLabel(kind: string): string {
  return MOVEMENT_KINDS.find(([k]) => k === kind)?.[1] ?? "Movimiento";
}
