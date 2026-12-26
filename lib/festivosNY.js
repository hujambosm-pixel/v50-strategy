// lib/festivosNY.js — los días de diario en que la bolsa de Nueva York cierra todo el día (docs/builder.md §449). Puro, por regla: no hay que
// actualizarlo cada año. No conoce los cierres extraordinarios (duelos nacionales), que no se saben de antemano.
const iso = (d) => d.toISOString().slice(0, 10), dia = (a, m, d) => new Date(Date.UTC(a, m - 1, d))
const nEsimo = (a, m, semana, n) => { const p = dia(a, m, 1), k = (semana - p.getUTCDay() + 7) % 7; return dia(a, m, 1 + k + 7 * (n - 1)) }
const ultimoLunes = (a, m) => { const u = dia(a, m + 1, 0); return dia(a, m, u.getUTCDate() - (u.getUTCDay() + 6) % 7) }
// Domingo de Pascua (algoritmo de Meeus); el Viernes Santo, dos días antes.
const viernesSanto = (y) => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), x = h + l - 7 * m + 114; return dia(y, Math.floor(x / 31), x % 31 + 1 - 2) }
// Los de fecha fija: si caen en domingo, el lunes; en sábado, el viernes (Año Nuevo en sábado no se recupera).
const fijo = (a, m, d) => { const f = dia(a, m, d), s = f.getUTCDay(); return s === 0 ? dia(a, m, d + 1) : s === 6 ? (m === 1 ? null : dia(a, m, d - 1)) : f }
export const festivosNY = (a) => [fijo(a, 1, 1), nEsimo(a, 1, 1, 3), nEsimo(a, 2, 1, 3), viernesSanto(a), ultimoLunes(a, 5), a >= 2022 ? fijo(a, 6, 19) : null, fijo(a, 7, 4), nEsimo(a, 9, 1, 1), nEsimo(a, 11, 4, 4), fijo(a, 12, 25)].filter(Boolean).map(iso)
export const esFestivoNY = (f) => festivosNY(+f.slice(0, 4)).includes(f)
