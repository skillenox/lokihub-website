/**
 * Fechas "de calendario" en hora local.
 * Nunca usar toISOString().slice(0, 10) para saber el dia: da el dia en UTC
 * (en Colombia, despues de las 7 pm ya es "mañana").
 */

/** Date -> "YYYY-MM-DD" con el dia local */
export const toISODay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const todayISO = () => toISODay(new Date());

/** "YYYY-MM-DD" (o un ISO completo) -> Date a medianoche local de ese dia */
export const parseDay = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/** dia elegido -> ISO completo al mediodia local (asi ninguna zona horaria lo cambia de dia) */
export const dayToISO = (day: string) => {
  const d = parseDay(day);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
};

/** fecha guardada de un movimiento -> "YYYY-MM-DD" del dia local en que cae */
export const isoToDay = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : toISODay(new Date(iso)));

export const fmtDay = (day: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) =>
  parseDay(day).toLocaleDateString("es-ES", opts);
