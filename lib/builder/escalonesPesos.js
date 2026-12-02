// lib/builder/escalonesPesos.js — lo que pinta «Escalones de caída» de una parte Buy&Hold del plan (docs/builder.md §307; boceto
// bocetos/plan-escalones.html, pestaña 1). Puro. Los escalones se guardan en el bloque de pantalla TAL CUAL los entiende el motor
// (lib/planes/pesos.js §306; pesos en FRACCIONES), como las reglas «si… entonces…».
import { fraseFilasRegla, textoPesos, nombreSimbolo } from './reglasPesos'
import { MAX_ESCALONES } from '../planes/pesos'
export { MAX_ESCALONES }

const num = (x) => { const n = Math.round(Number(x) * 100) / 100; return Number.isFinite(n) ? String(n).replace('.', ',') : '…' }
const redondea = (x) => Math.round(x * 1e6) / 1e6
// Los símbolos de partida (sin la liquidez) de una parte de pantalla (pesos en %).
const partida = (b) => (b?.pesos || []).filter(p => p?.simbolo).map(p => ({ simbolo: String(p.simbolo).trim().toUpperCase(), peso: (Number(p.peso) || 0) / 100 }))

// «Rellenar»: n escalones cada `cada` % de caída, moviendo `puntos` puntos más de `de` a `a` en cada uno (desde los pesos de partida).
// Ej.: partida 90 SPY / 10 TQQQ, cada 10 % → 10 puntos de SPY a TQQQ, 3 escalones: −10 % 80/20, −20 % 70/30, −30 % 60/40. Si `de` se
// queda sin peso, se para. `a` puede no estar en la partida (entra con los puntos).
export function rellenaEscalones(b, { cada = 10, puntos = 10, de, a, n = 3 } = {}) {
  const base = partida(b), out = []
  if (!de || !a || de === a || !(cada > 0) || !(puntos > 0)) return out
  for (let k = 1; k <= Math.min(n, MAX_ESCALONES); k++) {
    if (k * cada >= 100) break
    const m = k * puntos / 100, w = Object.fromEntries(base.map(p => [p.simbolo, p.peso]))
    if ((w[de] || 0) - m < -1e-9) break
    w[de] = redondea((w[de] || 0) - m); w[a] = redondea((w[a] || 0) + m)
    out.push({ pct: redondea(k * cada), pesos: Object.entries(w).filter(([, x]) => x > 1e-9).map(([simbolo, peso]) => ({ simbolo, peso })) })
  }
  return out
}
// Los escalones nuevos al pulsar «+ Escalones»: mide el primer símbolo de partida desde su máximo histórico; 3 escalones cada 10 %
// moviendo 10 puntos del primero al segundo (si solo hay uno, a la liquidez); sin «solo cuando»; directo; una vez.
export function escalonesNuevos(b) {
  const ps = partida(b).filter(p => p.simbolo !== 'LIQUIDEZ'), de = ps[0]?.simbolo || 'SPY', a = ps[1]?.simbolo || 'LIQUIDEZ'
  return { mide: { quien: de, desde: 'maxHist' }, pasos: rellenaEscalones(b, { cada: 10, puntos: 10, de, a, n: 3 }), confirma: null, hondo: 'directo', veces: 'una' }
}
// Un escalón más: 10 puntos de caída más que el último, con sus mismos pesos.
export function escalonMas(E) {
  const ult = E.pasos[E.pasos.length - 1]
  const pct = Math.min(99, (ult?.pct || 0) + 10)
  return { ...E, pasos: [...E.pasos, { pct, pesos: (ult?.pesos || [{ simbolo: E.mide.quien, peso: 1 }]).map(p => ({ ...p })) }] }
}
// Los % de un escalón en pantalla y la suma.
export const sumaEscalon = (p) => Math.round((p?.pesos || []).reduce((s, q) => s + (Number(q.peso) || 0), 0) * 1e6) / 1e4

export const HONDO_TEXTO = Object.freeze([['directo', 'Directo al más hondo'], ['uno', 'Un escalón cada vez']])
export const VECES_TEXTO = Object.freeze([['una', 'Una vez, hasta volver'], ['cada', 'Cada vez que vuelva a caer']])
export const DESDE_TEXTO = Object.freeze([['maxHist', 'su máximo histórico'], ['maxN', 'el máximo de las últimas N velas']])
export const CUANDO_TEXTO = Object.freeze([['pasa', 'el día en que pasa a cumplirse'], ['esta', 'cualquier día que se cumpla']])

// «Así se lee» de los escalones (una línea por cosa).
export function fraseEscalones(E, volver) {
  if (!E) return []
  const q = nombreSimbolo(E.mide?.quien), desde = E.mide?.desde === 'maxN' ? `el máximo de sus últimas ${num(E.mide.n)} velas` : 'su máximo histórico'
  const pasos = (E.pasos || []).map(p => `−${num(p.pct)} % → ${p.dar ? `da el ${num((p.dar.pct || 0) * 100)} % de la parte (sale de ${nombreSimbolo(p.dar.de)}) a «${p.dar.estrategia?.name || '…'}» en ${p.dar.activo || '…'}` : textoPesos(p.pesos)}`).join('; ')   // §309
  const conf = E.confirma ? ` Antes de actuar espera a que ${fraseFilasRegla(E.confirma.filas)}${E.confirma.cuando === 'pasa' ? ' (el día en que pasa a cumplirse)' : ''}; si mientras tanto llega a un escalón más hondo, ${E.hondo === 'uno' ? 'va de uno en uno' : 'va directo al más hondo'}.` : ''
  const vuelta = volver?.cada === 'nunca' || !volver?.cada ? 'Nunca vuelve a los pesos de partida (elígelo en «2 · Volver a los pesos»).' : `Al volver a los pesos (lo de «2 · Volver a los pesos»${volver.soloTrasEscalon ? ', solo si viene de un escalón' : ''}) vuelve a los de PARTIDA y los escalones se rearman.`
  const dar = (E.pasos || []).some(p => p.dar) ? ' La estrategia compra con su señal y vende con sus reglas y stops; mientras está fuera, ese dinero espera en el símbolo del que salió; al volver a la partida, lo que tenga dentro vuelve cuando venda.' : ''   // §309
  return [`Escalones: al cierre de cada día se mira cuánto ha caído ${q} desde ${desde}; al llegar a cada escalón, a la apertura siguiente pasa a lo suyo: ${pasos}.${dar}${conf} ${E.veces === 'cada' ? 'Un escalón vuelve a valer cuando el precio sube por encima de su nivel.' : 'Cada escalón, una sola vez hasta volver.'} ${vuelta}`]
}

// §313: la casilla «Solo después de un escalón» de «2 · Volver a los pesos».
export const AYUDA_SOLO_ESCALON = 'Marcada, la parte solo vuelve a sus pesos de partida si viene de un escalón (o si una estrategia de un escalón tiene dinero). Sin marcar, vuelve cada vez que se cumple «Volver a los pesos», aunque no haya caído. '
  + 'Ej.: 90 % SPY + 10 % TQQQ, «volver cuando el SPY está en su máximo histórico». En un año bueno el TQQQ sube más y pasa a pesar el 13 %: sin marcar, en cada máximo nuevo del SPY vende TQQQ para volver al 10 % (muchas órdenes); marcada, lo deja estar y solo vuelve a 90/10 cuando el SPY recupera su máximo tras haber caído hasta un escalón.'
export const AYUDA_ESCALONES = Object.freeze({
  escalones: 'Cada escalón es una caída de un símbolo desde su máximo, con los pesos a los que pasa la parte al llegar. Se mira al cierre (la caída = 1 − cierre ÷ máximo, con el máximo de la vela, igual que el indicador «Niveles de caída desde el máximo») y se compra y vende a la apertura siguiente. '
    + 'Ejemplo: 10.000 € en 90 % SPY + 10 % TQQQ; escalones −10 % → 80/20 y −20 % → 70/30. El SPY cae un 11 % y la parte vale 8.650 €: pasa a 6.920 € de SPY y 1.730 € de TQQQ (vende 730 € de SPY). Cuando «2 · Volver a los pesos» se cumple (por ejemplo, el SPY en su máximo histórico), vuelve a 90/10 y los escalones vuelven a valer.',
  mide: 'De qué símbolo se mide la caída y desde qué máximo: el de toda su historia o el de las últimas N velas (un año ≈ 252 velas). No hace falta que esté en la parte.',
  rellenar: 'Rellena la tabla: cada X % de caída, N puntos más de un símbolo a otro, desde los pesos de partida. Ej.: con 90/10, cada 10 % → 10 puntos de SPY a TQQQ: −10 % 80/20, −20 % 70/30, −30 % 60/40. Luego puedes cambiar cada escalón (sus símbolos y sus %), uno por uno.',
  confirma: 'Opcional. Llegar al escalón lo ARMA; actúa cuando además se cumple esto (cualquier condición del catálogo, de cualquier símbolo). «El día en que pasa a cumplirse»: espera a un cambio (p. ej., el día en que el TQQQ pasa a cerrar sobre su EMA 20). «Cualquier día que se cumpla»: si ya se cumple, actúa enseguida. '
    + 'Ej.: el SPY cae un 11 % el lunes (arma el −10 %) y un 21 % el miércoles (arma el −20 %); el TQQQ cruza su EMA 20 el viernes: con «directo al más hondo» pasa a los pesos del −20 % el lunes siguiente; con «un escalón cada vez», a los del −10 %, y el −20 % espera otro cruce.',
  dar: 'En vez de cambiar los pesos, el escalón aparta un % de la parte (lo que vale ese día) para una estrategia de tarjetas, que lo usa en su valor: compra con su señal de entrada y vende con sus reglas y stops, todas las veces que salgan mientras dure el escalón. Mientras está fuera, ese dinero espera en el símbolo del que sale (por ejemplo, SPY). Una operación que empezó antes del escalón no cuenta: espera a la siguiente señal. '
    + 'Ej.: la parte vale 8.650 € y el escalón da el 10 %: aparta 865 € de SPY. La estrategia compra QLD 11 días después: vende esos SPY (ya valen 804 €) y compra QLD. Al volver a los pesos de partida, si la estrategia sigue dentro, no se le corta la operación: ese dinero vuelve a la parte cuando venda.',
  veces: '«Una vez, hasta volver»: cada escalón actúa una sola vez hasta que se vuelve a los pesos de partida. «Cada vez que vuelva a caer»: si el precio sube por encima del nivel de un escalón y luego vuelve a caer hasta él, actúa otra vez (vuelve a sus pesos). Ej.: escalón −10 % con máximo 100: cae a 89 (actúa), sube a 95 (vuelve a valer), cae a 89 (actúa otra vez).',
})
