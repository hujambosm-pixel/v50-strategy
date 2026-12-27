// lib/builder/fichas.js — la FICHA de cada condición del catálogo en el Builder (V9.1047; docs/builder.md, §13). Puro.
// El cálculo de cada condición está en lib/condiciones/catalogo.js (id, parámetros con sus rangos, calentamiento y serie); aquí
// solo lo que se enseña, sin tocar la definición guardada de las estrategias:
//   · grupo y nombre corto (el del catálogo);
//   · fila: la plantilla de la fila en una línea, con los números editables («RSI (2) < 15»);
//   · que / ejemplo: qué es cada número y un valor válido, para el mensaje de error («El nivel del RSI va de 0 a 100 (por
//     ejemplo, 15).»); el rango es el del catálogo (el mismo que comprueba la validación al guardar);
//   · nota(r, x): la nota gris, distinta según la tarjeta (filtro, compra, venta o cancelar la orden) y según los números;
//   · frase(r, x): el trozo de «La regla, en una frase»;
//   · explicacion: 2–3 frases en español sencillo con un ejemplo numérico (el «?» del catálogo y el de cada fila);
//   · aplica: 'ambos' (este valor o un índice) o 'valor' (solo este valor, con el motivo en una frase).
// Las velas previas que necesita cada condición son su calentamiento del catálogo (velasPrevias).
// El catálogo en pantalla (CATALOGO) son entradas: una condición con, si hace falta, unos valores de partida y «cruza»; así
// «Cruce de dos medias» es la condición «Una media frente a otra» que se cumple solo la vela del cruce.
import { CONDICIONES_EDITOR } from '../editor/definicion'
import { NOMBRES_HISTOGRAMA, NOMBRES_PRECRUCE, fraseImpulse } from '../condiciones/catalogo'   // §299, §300
// V9.1059: qué es un swing y por qué la línea de su nivel empieza después de la confirmación (en el «?» de cada pieza de swings).
export const QUE_ES_SWING = 'Un máximo de swing es una vela cuyo máximo es más alto que el de las L velas anteriores y el de las R siguientes (con un empate no hay swing); un mínimo de swing, lo mismo con los mínimos. Solo existe a partir del cierre de la vela R posterior: antes nadie lo puede usar.'
// V9.1062: el dibujo en dos tramos (punteado hasta la confirmación, sólido desde que se puede usar).
export const NOTA_LINEA_SWING = 'En el gráfico, el punto va en la vela del swing y su nivel se dibuja en dos tramos: PUNTEADO y tenue desde la vela del swing hasta la que lo confirma (aún nadie lo puede usar) y SÓLIDO desde la vela siguiente, cuando ya se puede usar, hasta la vela cuyo máximo lo supera (un máximo de swing) o cuyo mínimo lo perfora (un mínimo de swing), esa incluida, o hasta que se confirma un swing nuevo, lo que pase antes. Con L = R = 2 y máximos 100, 103, 107, 105, 102, el swing es la vela de 107 (la 3.ª): punteado de la 3.ª a la 5.ª (se confirma a su cierre) y sólido desde la 6.ª. Sin nivel en vigor, no se dibuja nada.'
// V9.1064: qué es el SuperTrend (sale en las fichas de sus condiciones y en la del stop).
export const QUE_ES_SUPERTREND = 'El SuperTrend (N, M) parte del punto medio de cada vela, (máximo + mínimo) / 2, y pone una banda M veces el ATR de N velas por debajo y otra por encima. La de abajo solo sube mientras la tendencia es alcista (si la nueva sale más baja, se queda la anterior, salvo que el cierre anterior ya la rompiera) y la de arriba solo baja. La tendencia cambia a alcista cuando una vela CIERRA por encima de la banda de arriba y a bajista cuando cierra por debajo de la de abajo. La línea es la banda de abajo en tendencia alcista (verde) y la de arriba en bajista (roja). Todo con la vela cerrada.'
const EJEMPLO_SUPERTREND = 'Ejemplo con SuperTrend (10, 3) y un ATR de 2 €: una vela con máximo 104 € y mínimo 100 € (punto medio 102 €) da la banda de abajo en 96 € (102 − 3 × 2) y la de arriba en 108 €. Si la vela siguiente da una banda de abajo de 95 €, se queda en 96 € (no baja). Si después una vela cierra a 95,50 €, por debajo de 96 €, la tendencia cambia a bajista en esa vela.'
// V9.1076: qué es la línea de tendencia bajista (sale en la ficha de su condición, en la orden en la línea y en el dibujo).
export const QUE_ES_LINEA_BAJISTA = 'La línea de tendencia bajista une dos máximos de swing ya confirmados: P, el último de las N últimas velas, y Q (el ancla), el máximo de swing anterior más reciente que sea MÁS ALTO que P y tal que ninguna mecha (el máximo de una vela) entre los dos quede por encima de la recta Q–P; si alguna queda, se prueba con el siguiente más alto hacia atrás. Q también tiene que estar en las N últimas velas. Sin ancla válida no hay línea. Su valor en cada vela es la recta Q–P prolongada. Cuando se confirma un máximo de swing nuevo, la línea se rehace con él. Si el último máximo es más alto que el anterior: con «unir con el anterior más alto», la línea va desde el anterior más alto que cumpla lo de las mechas; con «invalidar la línea», no hay línea hasta que se confirme otro máximo. Cada línea da una sola señal.'
const EJEMPLO_LINEA_BAJISTA = 'Ejemplo con swing 2/2 y N = 120: máximos de swing de 90 € (vela 3) y 80 € (vela 9, que se confirma al cierre de la 11). La línea baja 1,67 € por vela y en la vela 16 vale 68,33 €: la 16 cierra a 72 € → se cumple, y con «Cómo compro» a la apertura, compro a la apertura de la 17. Esa línea ya no da más señales. Si después se confirma un máximo de 84 € más alto que el anterior de 82 €: con «unir con el anterior más alto» la línea pasa a ir del de 90 € al de 84 €; con «invalidar la línea», no hay línea.'
const fmt = (x) => typeof x === 'number' ? (Number.isInteger(x) && Math.abs(x) >= 1000 ? x.toLocaleString('de-DE') : String(x).replace('.', ',')).replace(/^-/, '−') : String(x ?? '')
// El plazo de una media (o de una ventana) en palabras, por las velas que abarca (en semanal, 5 días de mercado por vela).
// §417: con velas de horas o mensuales (Replay), lo que dura cada una en días de mercado (7 velas de 1 hora al día).
const DIAS_VELA = { '15m': 1 / 26, '1h': 1 / 7, '4h': 1 / 2, semanal: 5, mensual: 21 }
const enDias = (n, intervalo) => n * (DIAS_VELA[intervalo] || 1)
// 5 velas diarias: corta; 20: de un mes; 50: de plazo medio; 200: larga, de casi un año.
export function plazo(n, intervalo = 'diario') {
  if (typeof n !== 'number' || !Number.isFinite(n)) return ''
  const d = enDias(n, intervalo)
  return d <= 10 ? 'corta' : d <= 31 ? 'de un mes' : d <= 130 ? 'de plazo medio' : d <= 180 ? 'larga, de medio año' : d <= 260 ? 'larga, de casi un año' : 'muy larga, de más de un año'
}
// Lo que abarcan n velas, en palabras («de un mes», «de unos 3 meses», «de un año»…).
export function duracion(n, intervalo = 'diario') {
  if (typeof n !== 'number' || !Number.isFinite(n)) return ''
  const d = enDias(n, intervalo), meses = d / 21
  if (d < 15) return `de ${fmt(n)} ${n === 1 ? 'vela' : 'velas'}`
  if (meses < 1.5) return 'de un mes'
  if (meses < 10.5) return `de unos ${Math.round(meses)} meses`
  if (meses < 15) return 'de un año'
  return `de unos ${Math.round(d / 252)} años`
}
const ultimas = (n) => n === 1 ? 'la última vela' : `las ${fmt(n)} últimas velas`
const media = (tipo) => tipo === 'EMA' ? 'media exponencial' : 'media'
// Una nota por tarjeta: { filtro, compra, venta, cancelar }; la que falte, la de compra («cancelar» sin texto propio: «cancela si…»).
// «1,5 veces» (con k = 1, sin número: «supera su media»).
const veces = (r, x) => r.k === 1 && x.n('k') !== '[?]' ? '' : `${x.n('k')} veces `
const segun = (t, o) => o[t] ?? (t === 'cancelar' ? `cancela si ${o.compra}` : o.compra)

export const SOLO_VALOR = 'Esta condición solo se puede aplicar a este valor'
const VOLUMEN_INDICE = ' En un índice (QQQ, SPY…) se mira el volumen del fondo; en algunos ETF el volumen de Yahoo no es fiable.'

// ── Las fichas, por id de condición ──
// x: { tarjeta, intervalo, negada, incl, bajo, n: (clave) → número o «[?]» si tiene error, S: el sujeto («el valor» o el
// índice), V: ¿es este valor?, el(nombre, femenino): «su …» o «el … de QQQ», cierre: «el cierre» o «el cierre de QQQ» }.
export const FICHAS = Object.freeze({
  precioVsMedia: {
    grupo: 'precio', nombre: 'Cierre frente a su media',
    fila: ['Cierre', { k: 'lado', tipo: 'op' }, { k: 'tipo', tipo: 'media' }, '(', { k: 'periodo', tipo: 'num' }, ')'],
    que: { periodo: 'El periodo de la media' }, ejemplo: { periodo: 20 },
    explicacion: 'Compara el cierre de cada vela con su media: el promedio de los cierres de las últimas N velas. La SMA es la media simple; la EMA da más peso a las velas recientes y reacciona antes. Ejemplo: con «Cierre > SMA (200)», si la media de los últimos 200 cierres es 95 € y hoy cierra a 100 €, se cumple; si cierra a 90 €, no.',
    nota: (r, x) => { const P = plazo(r.periodo, x.intervalo), a = !x.bajo
      return segun(x.tarjeta, { filtro: a ? `tendencia al alza: sobre su media ${P}` : `tendencia a la baja: bajo su media ${P}`, compra: a ? `va por encima de su media ${P}` : `ha caído bajo su media ${P}`,
        venta: a ? `ha subido por encima de su media ${P}` : `ha perdido su media ${P}`, cancelar: a ? `cancela si sube sobre su media ${P}` : `cancela si pierde su media ${P}` }) },
    frase: (r, x) => x.incl ? `${x.cierre} está en o por ${x.bajo ? 'debajo' : 'encima'} de su ${media(r.tipo)} de ${x.n('periodo')} velas` : `${x.S} cierra ${x.bajo ? 'bajo' : 'sobre'} su ${media(r.tipo)} de ${x.n('periodo')} velas`,
  },
  mediaVsMedia: {
    grupo: 'precio', nombre: 'Una media frente a otra',
    fila: [{ k: 'tipoRapida', tipo: 'media' }, '(', { k: 'periodoRapida', tipo: 'num' }, ')', { k: 'lado', tipo: 'op' }, { k: 'tipoLenta', tipo: 'media' }, '(', { k: 'periodoLenta', tipo: 'num' }, ')'],
    que: { periodoRapida: 'El periodo de la media rápida', periodoLenta: 'El periodo de la media lenta' }, ejemplo: { periodoRapida: 10, periodoLenta: 50 },
    explicacion: 'Compara dos medias del cierre: una rápida (de pocas velas) y una lenta (de muchas). Si la rápida va por encima, los precios recientes son más altos que los de antes: tendencia al alza. Ejemplo: con «EMA (10) > EMA (50)», si la EMA de 10 vale 105 € y la de 50 vale 100 €, se cumple.',
    nota: (r, x) => { const a = !x.bajo, R = plazo(r.periodoRapida, x.intervalo), L = plazo(r.periodoLenta, x.intervalo)
      return segun(x.tarjeta, { filtro: a ? 'tendencia al alza: la media rápida va sobre la lenta' : 'tendencia a la baja: la media rápida va bajo la lenta', compra: a ? `la media ${R} va sobre la ${L}` : `la media ${R} va bajo la ${L}`,
        venta: a ? 'la media rápida vuelve sobre la lenta' : 'la media rápida cae bajo la lenta: la tendencia se gira', cancelar: a ? 'cancela si la media rápida sube sobre la lenta' : 'cancela si la media rápida cae bajo la lenta' }) },
    frase: (r, x) => `${x.el(`${media(r.tipoRapida)} de ${x.n('periodoRapida')} velas`, true)} está ${x.incl ? 'en o ' : ''}por ${x.bajo ? 'debajo' : 'encima'} de la ${media(r.tipoLenta)} de ${x.n('periodoLenta')} velas`,
  },
  mediaPendiente: {
    grupo: 'precio', nombre: 'La media sube o baja',
    fila: [{ k: 'tipo', tipo: 'media' }, '(', { k: 'periodo', tipo: 'num' }, ')', { k: 'lado', tipo: 'op' }, 'la de hace', { k: 'n', tipo: 'num' }, 'velas'],
    que: { periodo: 'El periodo de la media', n: 'El número de velas atrás' }, ejemplo: { periodo: 50, n: 5 },
    explicacion: 'Mira si la media va subiendo o bajando: compara lo que vale hoy con lo que valía hace N velas. Ejemplo: con «SMA (50) > la de hace 5 velas», si hoy la media de 50 vale 102 € y hace 5 velas valía 100 €, la media sube y se cumple; si vale lo mismo, no.',
    nota: (r, x) => { const P = plazo(r.periodo, x.intervalo), a = !x.bajo
      return segun(x.tarjeta, { filtro: a ? `su media ${P} sube: tendencia al alza` : `su media ${P} baja: tendencia a la baja`, compra: a ? `su media ${P} va subiendo` : `su media ${P} va bajando`,
        venta: a ? `su media ${P} ha vuelto a subir` : `su media ${P} ha empezado a bajar`, cancelar: a ? `cancela si su media ${P} sube` : `cancela si su media ${P} baja` }) },
    frase: (r, x) => `${x.el(`${media(r.tipo)} de ${x.n('periodo')} velas`, true)} está ${x.incl ? 'igual o ' : ''}más ${x.bajo ? 'baja' : 'alta'} que hace ${x.n('n')} velas`,
  },
  distanciaMedia: {
    grupo: 'precio', nombre: 'Cierre cerca de su media',
    fila: ['Cierre a menos de', { k: 'pct', tipo: 'num' }, '% de su', { k: 'tipo', tipo: 'media' }, '(', { k: 'periodo', tipo: 'num' }, ')'],
    que: { pct: 'La distancia', periodo: 'El periodo de la media' }, ejemplo: { pct: 3, periodo: 20 },
    explicacion: 'Mide lo lejos que está el cierre de su media, en % de la media, hacia arriba o hacia abajo. Se cumple si está a menos de ese %; justo en el % no cuenta. Ejemplo: con 3 % y la SMA (20) en 100 €, se cumple si cierra entre 97 € y 103 € (sin contar 97 ni 103).',
    nota: (r, x) => { const P = plazo(r.periodo, x.intervalo), d = `${fmt(r.pct)} %`
      return x.negada ? segun(x.tarjeta, { compra: `a un ${d} o más de su media ${P}`, filtro: `alejado de su media ${P}`, venta: `se ha alejado de su media ${P}`, cancelar: `cancela si se aleja un ${d} de su media` })
        : segun(x.tarjeta, { compra: `a menos de un ${d} de su media ${P}`, filtro: `sin alejarse de su media ${P}`, venta: `ha vuelto cerca de su media ${P}`, cancelar: `cancela si vuelve cerca de su media ${P}` }) },
    frase: (r, x) => `${x.cierre} está a ${x.negada ? `un ${x.n('pct')} % o más` : `menos de un ${x.n('pct')} %`} de su ${media(r.tipo)} de ${x.n('periodo')} velas`,
  },
  cambioPrecio: {
    grupo: 'precio', nombre: 'Cierre frente al de hace N velas',
    fila: ['Cierre', { k: 'lado', tipo: 'op' }, 'el de hace', { k: 'n', tipo: 'num' }, 'velas'],
    que: { n: 'El número de velas atrás' }, ejemplo: { n: 5 },
    explicacion: 'Compara el cierre de hoy con el de hace N velas. Ejemplo: con «Cierre > el de hace 5 velas», si hace 5 velas cerró a 100 € y hoy cierra a 101 €, se cumple; si hoy cierra a 100 € justos, no: tiene que ser más alto.',
    nota: (r, x) => { const a = !x.bajo, u = ultimas(r.n)
      return segun(x.tarjeta, { filtro: a ? `ha subido en ${u}` : `ha bajado en ${u}`, compra: a ? `cierra más alto que hace ${fmt(r.n)} velas` : `cierra más bajo que hace ${fmt(r.n)} velas`,
        venta: a ? `ya ha subido en ${u}` : `ha bajado en ${u}`, cancelar: a ? `cancela si sube en ${u}` : `cancela si baja en ${u}` }) },
    frase: (r, x) => `${x.cierre} es ${x.incl ? 'igual o ' : ''}más ${x.bajo ? 'bajo' : 'alto'} que el de hace ${x.n('n')} velas`,
  },
  caidaDesdeMaximo: {
    grupo: 'precio', nombre: 'Caída desde el máximo',
    fila: ['Caída ≥', { k: 'pct', tipo: 'num' }, '% desde el máximo de', { k: 'ventana', tipo: 'num' }, 'velas'],
    que: { pct: 'La caída', ventana: 'El número de velas del máximo' }, ejemplo: { pct: 10, ventana: 252 },
    explicacion: 'Mira el cierre más alto de las últimas N velas y se cumple cuando el precio ha caído al menos un X % desde ahí; sigue cumpliéndose hasta que vuelva a superar ese máximo. Ejemplo: con 10 % y 252 velas (un año en diario), si el máximo fue 200 € y cierra a 180 € o menos, se cumple.',
    nota: (r, x) => { const D = duracion(r.ventana, x.intervalo), d = `${fmt(r.pct)} %`
      return x.negada ? segun(x.tarjeta, { compra: `a menos de un ${d} de su máximo ${D}`, filtro: 'sigue cerca de su máximo', cancelar: `cancela si vuelve cerca de su máximo` })
        : segun(x.tarjeta, { compra: `ha caído al menos un ${d} desde su máximo ${D}`, filtro: `en retroceso: −${d} o más desde su máximo`, venta: `ha caído un ${d} desde su máximo`, cancelar: `cancela si cae un ${d} desde su máximo` }) },
    frase: (r, x) => x.negada ? `${x.S} está a menos de un ${x.n('pct')} % de su máximo de las últimas ${x.n('ventana')} velas` : `${x.S} ha caído al menos un ${x.n('pct')} % desde su máximo de las últimas ${x.n('ventana')} velas`,
  },
  // §192
  caidaDesdeMaximoHistorico: {
    grupo: 'precio', nombre: 'Caída desde el máximo histórico',
    fila: ['Caída ≥', { k: 'pct', tipo: 'num' }, '% desde el máximo histórico'],
    que: { pct: 'La caída' }, ejemplo: { pct: 40 },
    explicacion: 'Mira el cierre más alto desde el primer dato que hay y se cumple cuando el precio ha caído al menos un X % desde ahí; sigue cumpliéndose hasta que cierre por encima de ese máximo. Ejemplo: con 40 %, si el cierre más alto de su historia fue 80 €, se cumple cuando cierra a 48 € o menos (80 × 0,6 = 48); si luego rebota a 60 €, sigue cumpliéndose hasta que cierre por encima de 80 €.',
    nota: (r, x) => { const d = `${fmt(r.pct)} %`
      return x.negada ? segun(x.tarjeta, { compra: 'a menos de un ' + d + ' de su máximo histórico', filtro: 'sigue cerca de su máximo histórico', cancelar: 'cancela si vuelve cerca de su máximo histórico' })
        : segun(x.tarjeta, { compra: `ha caído al menos un ${d} desde su máximo histórico`, filtro: `en retroceso: −${d} o más desde su máximo histórico`, venta: `ha caído un ${d} desde su máximo histórico`, cancelar: `cancela si cae un ${d} desde su máximo histórico` }) },
    frase: (r, x) => x.negada ? `${x.S} está a menos de un ${x.n('pct')} % de su máximo histórico` : `${x.S} ha caído al menos un ${x.n('pct')} % desde su máximo histórico`,
  },
  // §280
  enMaximoHistorico: {
    grupo: 'precio', nombre: 'En su máximo histórico',
    fila: ['En su máximo histórico · margen', { k: 'margen', tipo: 'num' }, '%'],
    que: { margen: 'El margen' }, ejemplo: { margen: 0 },
    explicacion: 'Se cumple el día en que el cierre es el más alto de toda su historia (desde el primer dato que hay): iguala o supera todos los cierres anteriores. Con un margen, también si está a menos de ese % del cierre más alto. Ejemplo: si el cierre más alto fue 500 €, con margen 0 se cumple cuando cierra a 500 € o más; con margen 2 %, desde 490 € (500 × 0,98). Sirve, por ejemplo, para volver a la cartera de siempre cuando el índice se ha recuperado.',
    nota: (r, x) => { const m = Number(r.margen) > 0 ? ` (margen ${fmt(r.margen)} %)` : ''
      return x.negada ? segun(x.tarjeta, { compra: 'no está en su máximo histórico' + m, filtro: 'fuera de su máximo histórico' + m, cancelar: 'cancela si deja su máximo histórico' + m })
        : segun(x.tarjeta, { compra: 'marca un máximo histórico' + m, filtro: 'en su máximo histórico' + m, venta: 'marca un máximo histórico' + m, cancelar: 'cancela si marca un máximo histórico' + m }) },
    frase: (r, x) => Number(r.margen) > 0 ? `${x.S} ${x.negada ? 'no ' : ''}está a menos de un ${x.n('margen')} % de su máximo histórico` : `${x.S} ${x.negada ? 'no ' : ''}está en su máximo histórico`,
  },
  // §438
  alAzar: {   // §461
    grupo: 'calendario', nombre: 'Al azar',
    fila: ['Al azar: una de cada', { k: 'cada', tipo: 'num' }, 'velas · sorteo n.º', { k: 'sorteo', tipo: 'num' }],
    que: { cada: 'Cada cuántas velas sale, de media', sorteo: 'El número de sorteo: otro número, otras fechas' }, ejemplo: { cada: 20, sorteo: 1 },
    explicacion: 'Se cumple por sorteo, sin mirar el precio. Sirve para saber si tu estrategia gana a comprar y vender sin criterio. Ejemplo: con 20, en un año de 250 velas sale unas 12 veces. El mismo número de sorteo da siempre las mismas fechas; cada valor tiene las suyas. En la compra y en la venta pon sorteos distintos: con el mismo número y las mismas velas saldrían a la vez.',
    nota: (r, x) => segun(x.tarjeta, { filtro: 'solo los días que salen en el sorteo', compra: 'compra por sorteo', venta: 'vende por sorteo', cancelar: 'cancela por sorteo' }),
    frase: (r, x) => `${x.negada ? 'no ' : ''}sale en el sorteo n.º ${x.n('sorteo')} (una de cada ${x.n('cada')} velas, de media)`,
  },
  siempre: {
    grupo: 'calendario', nombre: 'Siempre (comprar y mantener)', fila: ['Siempre'], que: {}, ejemplo: {},
    explicacion: 'Se cumple en todas las velas. En «Compro cuando…», compra el primer día que puede; si además no pones venta ni stop, es comprar y mantener. Ejemplo: con un periodo del 1 de enero de 2016 al 31 de diciembre de 2025, compra el 4 de enero de 2016 (la primera sesión) y mantiene hasta el último día.',
    nota: (r, x) => segun(x.tarjeta, { filtro: 'todos los días', compra: 'compra el primer día que puede', venta: 'vende al día siguiente de comprar', cancelar: 'cancela siempre' }),
    frase: (r, x) => x.negada ? 'no se cumple nunca' : 'siempre se cumple',
  },
  primeraVelaPeriodo: {
    grupo: 'calendario', nombre: 'Primera vela del mes, trimestre o año',
    fila: ['Primera vela del', { k: 'cada', tipo: 'opcion' }],
    que: {}, ejemplo: {},
    explicacion: 'Se cumple en la primera vela de cada mes, trimestre o año. Como todas las condiciones, se mira al cierre de esa vela y se actúa a la apertura de la siguiente. Ejemplo: con «año», en velas diarias se cumple el 2 de enero de 2024 (el 1 la bolsa cierra) y se actúa a la apertura del 3 de enero. En velas semanales, la semana cuenta para el periodo en que cae su jueves: la del lunes 29 de diciembre de 2025 es la primera de 2026, así que se actúa el lunes 5 de enero.',
    nota: (r, x) => { const P = r.cada === 'mes' ? 'mes' : r.cada === 'trimestre' ? 'trimestre' : 'año'
      return segun(x.tarjeta, { filtro: `solo en la primera vela de cada ${P}`, compra: `empieza un ${P} nuevo`, venta: `empieza un ${P} nuevo`, cancelar: `cancela al empezar un ${P} nuevo` }) },
    frase: (r, x) => `${x.negada ? 'no ' : ''}es la primera vela de ${r.cada === 'mes' ? 'un mes' : r.cada === 'trimestre' ? 'un trimestre' : 'un año'} nuevo`,
  },
  rsiNivel: {
    grupo: 'osciladores', nombre: 'RSI frente a un nivel',
    fila: ['RSI (', { k: 'periodo', tipo: 'num' }, ')', { k: 'lado', tipo: 'op' }, { k: 'umbral', tipo: 'num' }],
    que: { periodo: 'El periodo del RSI', umbral: 'El nivel del RSI' }, ejemplo: { periodo: 2, umbral: 15 },
    explicacion: 'El RSI mide de 0 a 100 si un valor ha subido o bajado mucho últimamente. Con 2 velas reacciona muy rápido. RSI (2) < 15 significa que en las 2 últimas velas ha caído con mucha fuerza: por ejemplo, un valor que cae un 3 % y luego un 2 %.',
    nota: (r, x) => { const u = ultimas(r.periodo)
      if (x.bajo && r.umbral <= 30) return segun(x.tarjeta, { filtro: `muy castigado en ${u}`, compra: `ha caído mucho en ${u}`, venta: 'se ha desplomado', cancelar: 'cancela si se desploma' })
      if (!x.bajo && r.umbral >= 70) return segun(x.tarjeta, { filtro: `con mucha fuerza en ${u}`, compra: `ha subido mucho en ${u}`, venta: 'ya ha rebotado con fuerza', cancelar: 'cancela si sube con fuerza' })
      return segun(x.tarjeta, x.bajo ? { compra: 'le falta fuerza', venta: 'ha perdido fuerza', cancelar: 'cancela si pierde fuerza' } : { compra: 'tiene fuerza', venta: 'ha recuperado fuerza', cancelar: 'cancela si recupera fuerza' }) },
    frase: (r, x) => x.incl ? `${x.el(`RSI de ${x.n('periodo')} velas`)} está en ${x.n('umbral')} o por ${x.bajo ? 'debajo' : 'encima'}` : `${x.el(`RSI de ${x.n('periodo')} velas`)} ${x.bajo ? 'baja' : 'sube'} de ${x.n('umbral')}`,
  },
  rsiMedia: {   // §300 (P2)
    grupo: 'osciladores', nombre: 'RSI frente a su media',
    fila: ['RSI (', { k: 'periodo', tipo: 'num' }, ')', { k: 'lado', tipo: 'op' }, 'su media de', { k: 'n', tipo: 'num' }, 'velas'],
    que: { periodo: 'El periodo del RSI', n: 'Las velas de la media del RSI' }, ejemplo: { periodo: 14, n: 9 },
    explicacion: 'Compara el RSI con su propia media (la media simple de sus últimos valores, como la «media del RSI» de TradingView). Si el RSI va por encima de su media, la fuerza reciente crece. Ejemplo: con «RSI (9) > su media de 5 velas», si los RSI de las 5 últimas velas son 40, 42, 44, 46 y 48, su media es 44 y el RSI de hoy (48) está por encima: se cumple.',
    nota: (r, x) => !x.bajo ? segun(x.tarjeta, { filtro: 'el RSI va sobre su media', compra: 'el RSI gana fuerza (sobre su media)', venta: 'el RSI vuelve sobre su media', cancelar: 'cancela si el RSI pasa sobre su media' })
      : segun(x.tarjeta, { filtro: 'el RSI va bajo su media', compra: 'el RSI pierde fuerza (bajo su media)', venta: 'el RSI cae bajo su media', cancelar: 'cancela si el RSI cae bajo su media' }),
    frase: (r, x) => `${x.el(`RSI de ${x.n('periodo')} velas`)} está ${x.incl ? 'en o ' : ''}por ${x.bajo ? 'debajo' : 'encima'} de su media de ${x.n('n')} velas`,
  },
  rsiCercaMedia: {   // §300 (P2)
    grupo: 'osciladores', nombre: 'RSI a punto de cruzar su media',
    fila: ['RSI (', { k: 'periodo', tipo: 'num' }, ') a', { k: 'puntos', tipo: 'num' }, 'puntos o menos de cruzar su media de', { k: 'n', tipo: 'num' }, 'velas', { k: 'sentido', tipo: 'opcion' }],
    que: { periodo: 'El periodo del RSI', n: 'Las velas de la media del RSI', puntos: 'La distancia en puntos' }, ejemplo: { periodo: 9, n: 5, puntos: 2 },
    explicacion: '«Pre-cruce»: avisa una vela ANTES de que el RSI cruce su media. Al alza: el RSI está por debajo de su media, a esos puntos o menos, y sube frente a la vela anterior. A la baja: por encima, a esos puntos o menos, y baja. Ejemplo: con 2 puntos al alza, si ayer el RSI valía 39 y hoy 41, y su media vale 43, está a 2 puntos y sube: se cumple; si hoy valiera 40,5 (a 2,5 puntos), no.',
    nota: (r, x) => { const t = r.sentido === 'aLaBaja' ? 'el RSI está a punto de cruzar a la baja su media' : 'el RSI está a punto de cruzar al alza su media'
      return segun(x.tarjeta, { filtro: t, compra: t, venta: t, cancelar: `cancela si ${t}` }) },
    frase: (r, x) => `${x.el(`RSI de ${x.n('periodo')} velas`)} ${x.negada ? 'no ' : ''}está a ${x.n('puntos')} puntos o menos de cruzar ${r.sentido === 'aLaBaja' ? 'a la baja' : 'al alza'} su media de ${x.n('n')} velas`,
  },
  macdSenal: {
    grupo: 'osciladores', nombre: 'MACD frente a su señal',
    fila: ['MACD (', { k: 'rapida', tipo: 'num' }, ',', { k: 'lenta', tipo: 'num' }, ',', { k: 'senal', tipo: 'num' }, ')', { k: 'lado', tipo: 'op' }, 'su señal'],
    que: { rapida: 'La media rápida del MACD', lenta: 'La media lenta del MACD', senal: 'La señal del MACD' }, ejemplo: { rapida: 12, lenta: 26, senal: 9 },
    explicacion: 'El MACD es la diferencia entre una media exponencial rápida (12 velas) y una lenta (26); su señal es la media exponencial de 9 velas del propio MACD. Si el MACD va por encima de su señal, el impulso al alza crece. Ejemplo: con el MACD en 1,5 y la señal en 1,2, se cumple «MACD > su señal».',
    nota: (r, x) => !x.bajo ? segun(x.tarjeta, { filtro: 'impulso al alza', compra: 'el impulso gira al alza', venta: 'el impulso vuelve al alza', cancelar: 'cancela si el impulso gira al alza' })
      : segun(x.tarjeta, { filtro: 'impulso a la baja', compra: 'el impulso se frena', venta: 'el impulso se frena: la subida pierde fuerza', cancelar: 'cancela si el impulso se frena' }),
    frase: (r, x) => `${x.el(`MACD (${x.n('rapida')}, ${x.n('lenta')}, ${x.n('senal')})`)} está ${x.incl ? 'en o ' : ''}por ${x.bajo ? 'debajo' : 'encima'} de su señal`,
  },
  macdCero: {
    grupo: 'osciladores', nombre: 'MACD frente a 0',
    fila: ['MACD (', { k: 'rapida', tipo: 'num' }, ',', { k: 'lenta', tipo: 'num' }, ')', { k: 'lado', tipo: 'op' }, '0'],
    que: { rapida: 'La media rápida del MACD', lenta: 'La media lenta del MACD' }, ejemplo: { rapida: 12, lenta: 26 },
    explicacion: 'El MACD por encima de 0 quiere decir que la media exponencial rápida (12 velas) va por encima de la lenta (26): tendencia al alza. Ejemplo: con la EMA de 12 en 103 € y la de 26 en 100 €, el MACD vale 3, por encima de 0, y «MACD > 0» se cumple.',
    nota: (r, x) => !x.bajo ? segun(x.tarjeta, { filtro: 'tendencia al alza (MACD positivo)', compra: 'MACD positivo: la media rápida va sobre la lenta', venta: 'el MACD vuelve a ser positivo', cancelar: 'cancela si el MACD pasa a positivo' })
      : segun(x.tarjeta, { filtro: 'tendencia a la baja (MACD negativo)', compra: 'MACD negativo: la media rápida va bajo la lenta', venta: 'el MACD pasa a negativo: la tendencia se gira', cancelar: 'cancela si el MACD pasa a negativo' }),
    frase: (r, x) => `${x.el(`MACD (${x.n('rapida')}, ${x.n('lenta')})`)} está ${x.incl ? `en 0 o por ${x.bajo ? 'debajo' : 'encima'}` : `por ${x.bajo ? 'debajo' : 'encima'} de 0`}`,
  },
  macdHistograma: {   // §299 (P3)
    grupo: 'osciladores', nombre: 'Histograma del MACD',
    fila: ['Histograma del MACD (', { k: 'rapida', tipo: 'num' }, ',', { k: 'lenta', tipo: 'num' }, ',', { k: 'senal', tipo: 'num' }, ')', { k: 'estado', tipo: 'opcion' }],
    que: { rapida: 'La media rápida del MACD', lenta: 'La media lenta del MACD', senal: 'La señal del MACD' }, ejemplo: { rapida: 12, lenta: 26, senal: 9 },
    explicacion: 'El histograma es el MACD menos su señal: positivo (verde) si el MACD va por encima de su señal y negativo (rojo) si va por debajo. «Fuerte» si hoy se aleja de 0 frente a la vela anterior y «débil» si se acerca. Ejemplo: ayer 0,8 y hoy 1,1 → verde fuerte; ayer 1,1 y hoy 0,9 → verde débil; ayer −0,5 y hoy −0,7 → rojo fuerte; ayer −0,7 y hoy −0,4 → rojo débil.',
    nota: (r, x) => { const t = { verdeFuerte: 'el impulso al alza crece', verdeDebil: 'el impulso al alza se frena', rojoFuerte: 'el impulso a la baja crece', rojoDebil: 'la caída se frena', crece: 'el histograma crece', decrece: 'el histograma decrece' }[r.estado] || 'el histograma del MACD'
      return segun(x.tarjeta, { filtro: t, compra: t, venta: t, cancelar: `cancela si ${t}` }) },
    frase: (r, x) => `${x.el(`histograma del MACD (${x.n('rapida')}, ${x.n('lenta')}, ${x.n('senal')})`)} ${x.negada ? 'no ' : ''}está ${NOMBRES_HISTOGRAMA[r.estado] || r.estado}`,
  },
  impulse: {   // §443
    grupo: 'osciladores', nombre: 'Impulse MACD',
    fila: ['Impulse MACD (', { k: 'n', tipo: 'num' }, ',', { k: 'senal', tipo: 'num' }, ')', { k: 'estado', tipo: 'opcion' }],
    que: { n: 'Las velas de las medias', senal: 'Las velas de su señal' }, ejemplo: { n: 34, senal: 9 },
    explicacion: 'Un MACD que se queda en 0 cuando el precio no tiene una dirección clara. Compara una media rápida del precio con una banda hecha con las medias de los máximos y de los mínimos: si sale por arriba es positivo, si sale por abajo es negativo y, dentro, 0. «Sube» y «baja» miran su último cambio. Ejemplo: banda de 98 a 102 y media en 105 → vale 3 (positivo); si mañana vale 2, baja; con la media en 100 → vale 0. Con «cruza», se cumple solo la vela en que cambia.',
    nota: (r, x) => { const t = `el Impulse MACD ${fraseImpulse(r.estado)}`; return segun(x.tarjeta, { filtro: t, compra: t, venta: t, cancelar: `cancela si ${t}` }) },
    frase: (r, x) => `${x.el(`Impulse MACD (${x.n('n')}, ${x.n('senal')})`)} ${x.negada ? 'no ' : ''}${fraseImpulse(r.estado)}`,
  },
  macdPendiente: {   // §299 (P3)
    grupo: 'osciladores', nombre: 'La línea del MACD sube o baja',
    fila: ['Línea del MACD (', { k: 'rapida', tipo: 'num' }, ',', { k: 'lenta', tipo: 'num' }, ')', { k: 'lado', tipo: 'op' }, 'la de la vela anterior'],
    que: { rapida: 'La media rápida del MACD', lenta: 'La media lenta del MACD' }, ejemplo: { rapida: 12, lenta: 26 },
    explicacion: 'Mira si la línea del MACD sube o baja frente a la vela anterior. Con «cruza», se cumple solo el día en que GIRA (pasa de bajar a subir, o al revés). Ejemplo: con «Línea del MACD (12, 26) > la de la vela anterior», si ayer valía 1,2 y hoy 1,5, sube y se cumple; si hoy vale 1,0, baja y no.',
    nota: (r, x) => !x.bajo ? segun(x.tarjeta, { filtro: 'la línea del MACD sube', compra: 'la línea del MACD sube', venta: 'la línea del MACD vuelve a subir', cancelar: 'cancela si la línea del MACD sube' })
      : segun(x.tarjeta, { filtro: 'la línea del MACD baja', compra: 'la línea del MACD baja', venta: 'la línea del MACD empieza a bajar', cancelar: 'cancela si la línea del MACD baja' }),
    frase: (r, x) => `${x.el(`línea del MACD (${x.n('rapida')}, ${x.n('lenta')})`, true)} ${x.bajo ? 'baja' : 'sube'}${x.incl ? ' o sigue igual' : ''} frente a la vela anterior`,
  },
  rocNivel: {
    grupo: 'osciladores', nombre: 'ROC: cambio en % en N velas',
    fila: ['Cambio en', { k: 'n', tipo: 'num' }, 'velas', { k: 'lado', tipo: 'op' }, { k: 'umbral', tipo: 'num' }, '%'],
    que: { n: 'El número de velas', umbral: 'El nivel del cambio' }, ejemplo: { n: 10, umbral: 5 },
    explicacion: 'El ROC es lo que ha cambiado el cierre en las últimas N velas, en %. Ejemplo: con «Cambio en 10 velas > 5 %», si hace 10 velas cerró a 100 € y hoy a 106 €, el cambio es +6 % y se cumple; a 105 € justos (+5 %), no. Admite niveles negativos: «< −5 %» es que ha caído más de un 5 %.',
    nota: (r, x) => { const u = ultimas(r.n), v = fmt(Math.abs(r.umbral))
      const s = !x.bajo ? (r.umbral >= 0 ? `ha subido más de un ${v} % en ${u}` : `ha caído menos de un ${v} % en ${u}`) : (r.umbral <= 0 ? `ha caído más de un ${v} % en ${u}` : `ha subido menos de un ${v} % en ${u}`)
      return segun(x.tarjeta, { compra: s }) },
    frase: (r, x) => `${x.V ? 'el cambio' : `el cambio de ${x.S}`} en las ${x.n('n')} últimas velas es ${x.incl ? 'igual o ' : ''}${x.bajo ? 'menor' : 'mayor'} que ${x.n('umbral')} %`,
  },
  bollingerBanda: {
    grupo: 'volatilidad', nombre: 'Cierre frente a una banda de Bollinger',
    fila: ['Cierre', { k: 'lado', tipo: 'op' }, 'banda', { k: 'banda', tipo: 'opcion' }, 'de Bollinger (', { k: 'periodo', tipo: 'num' }, ',', { k: 'desviaciones', tipo: 'num' }, ')'],
    que: { periodo: 'El periodo de las bandas', desviaciones: 'Las desviaciones de las bandas' }, ejemplo: { periodo: 20, desviaciones: 2 },
    explicacion: 'Las bandas de Bollinger se ponen a 2 desviaciones por encima y por debajo de la media de 20 velas: marcan lo que es un movimiento normal, y cerrar fuera es raro. Ejemplo: con la media en 100 € y la desviación en 3 €, la banda inferior está en 94 € y la superior en 106 €; «Cierre < banda inferior» se cumple si cierra por debajo de 94 €.',
    nota: (r, x) => { const inf = r.banda !== 'superior'
      if (inf && x.bajo) return segun(x.tarjeta, { filtro: 'cae con una fuerza poco normal', compra: 'ha caído más de lo normal: posible rebote', venta: 'se ha hundido más de lo normal', cancelar: 'cancela si se hunde bajo su banda inferior' })
      if (!inf && !x.bajo) return segun(x.tarjeta, { filtro: 'sube con una fuerza poco normal', compra: 'sube más de lo normal', venta: 'ha subido más de lo normal: posible techo', cancelar: 'cancela si se dispara sobre su banda superior' })
      return segun(x.tarjeta, { compra: `por ${x.bajo ? 'debajo' : 'encima'} de su banda ${r.banda}`, cancelar: `cancela si queda por ${x.bajo ? 'debajo' : 'encima'} de su banda ${r.banda}` }) },
    frase: (r, x) => `${x.cierre} está ${x.incl ? 'en o ' : ''}por ${x.bajo ? 'debajo' : 'encima'} de la banda ${r.banda} de Bollinger (${x.n('periodo')} velas, ${x.n('desviaciones')} desviaciones)`,
  },
  atrPct: {
    grupo: 'volatilidad', nombre: 'ATR en % del precio',
    fila: ['ATR (', { k: 'periodo', tipo: 'num' }, ') en % del precio', { k: 'lado', tipo: 'op' }, { k: 'umbral', tipo: 'num' }, '%'],
    que: { periodo: 'El periodo del ATR', umbral: 'El nivel del ATR' }, ejemplo: { periodo: 14, umbral: 3 },
    explicacion: 'El ATR es lo que se mueve el precio de media en cada vela (de máximo a mínimo, contando los saltos entre velas) en las últimas N velas. Aquí se pone en % del cierre, para comparar valores caros y baratos. Ejemplo: un ATR de 3 € con el cierre en 100 € es un 3 %; «ATR (14) en % del precio > 2 %» se cumple.',
    nota: (r, x) => !x.bajo ? segun(x.tarjeta, { filtro: 'mercado nervioso', compra: `se mueve mucho: más de un ${fmt(r.umbral)} % por vela`, cancelar: `cancela si se mueve más de un ${fmt(r.umbral)} % por vela` })
      : segun(x.tarjeta, { filtro: 'mercado tranquilo', compra: `se mueve poco: menos de un ${fmt(r.umbral)} % por vela`, cancelar: `cancela si se mueve menos de un ${fmt(r.umbral)} % por vela` }),
    frase: (r, x) => `${x.el(`ATR de ${x.n('periodo')} velas`)} es ${x.incl ? 'igual o ' : ''}${x.bajo ? 'menor' : 'mayor'} que un ${x.n('umbral')} % del cierre`,
  },
  volatilidadAnual: {   // §339
    grupo: 'volatilidad', nombre: 'Volatilidad anualizada',
    fila: ['Volatilidad anualizada de', { k: 'periodo', tipo: 'num' }, 'velas', { k: 'lado', tipo: 'op' }, { k: 'umbral', tipo: 'num' }, '%'],
    que: { periodo: 'Cuántos retornos (de una vela a la siguiente) se miran', umbral: 'El nivel de la volatilidad, en % al año' }, ejemplo: { periodo: 20, umbral: 30 },
    explicacion: 'Cuánto oscila el precio, en % al año. Se toman los cambios de cada vela respecto a la anterior en las últimas N velas, se calcula su desviación estándar y se multiplica por la raíz de 252 (las sesiones de un año). Ejemplo: si en 20 sesiones el cierre se mueve de media un 2 % arriba o abajo cada día, 2 % × 15,87 = 31,7 % al año: «Volatilidad anualizada de 20 velas < 30 %» no se cumple. Pensada para velas diarias.',
    nota: (r, x) => !x.bajo ? segun(x.tarjeta, { filtro: 'mercado nervioso', compra: `oscila mucho: más de un ${fmt(r.umbral)} % al año`, cancelar: `cancela si oscila más de un ${fmt(r.umbral)} % al año` })
      : segun(x.tarjeta, { filtro: 'mercado tranquilo', compra: `oscila poco: menos de un ${fmt(r.umbral)} % al año`, cancelar: `cancela si oscila menos de un ${fmt(r.umbral)} % al año` }),
    frase: (r, x) => `${x.el(`volatilidad anualizada de ${x.n('periodo')} velas`, true)} es ${x.incl ? 'igual o ' : ''}${x.bajo ? 'menor' : 'mayor'} que un ${x.n('umbral')} %`,
  },
  volumenAlto: {
    grupo: 'volumen', nombre: 'Volumen alto',
    fila: ['Volumen >', { k: 'k', tipo: 'num' }, '× su media de', { k: 'n', tipo: 'num' }, 'velas'],
    que: { k: 'Las veces la media', n: 'El número de velas de la media' }, ejemplo: { k: 1.5, n: 20 },
    explicacion: 'Compara el volumen de la vela (las acciones negociadas) con la media del volumen de las N velas anteriores. Ejemplo: con «Volumen > 1,5 × su media de 20 velas», si la media es 1 millón, se cumple con más de 1,5 millones.' + VOLUMEN_INDICE,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'se negocia lo normal o menos' }) : segun(x.tarjeta, { compra: r.k === 1 ? 'se negocia más de lo normal' : `se negocia más de ${fmt(r.k)} veces lo normal` }),
    frase: (r, x) => x.negada ? `${x.el('volumen')} es como mucho ${veces(r, x)}su media de las ${x.n('n')} velas anteriores` : `${x.el('volumen')} supera ${veces(r, x)}su media de las ${x.n('n')} velas anteriores`,
  },
  volumenBajo: {
    grupo: 'volumen', nombre: 'Volumen bajo',
    fila: ['Volumen <', { k: 'k', tipo: 'num' }, '× su media de', { k: 'n', tipo: 'num' }, 'velas'],
    que: { k: 'Las veces la media', n: 'El número de velas de la media' }, ejemplo: { k: 1, n: 20 },
    explicacion: 'Se cumple cuando el volumen de la vela no llega a K veces la media del volumen de las N velas anteriores. Ejemplo: con «Volumen < 1 × su media de 20 velas», si la media es 1 millón, se cumple con menos de 1 millón (con 1 millón justo, no).' + VOLUMEN_INDICE,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'se negocia lo normal o más' }) : segun(x.tarjeta, { compra: r.k === 1 ? 'se negocia menos de lo normal' : `se negocia menos de ${fmt(r.k)} veces lo normal` }),
    frase: (r, x) => x.negada ? `${x.el('volumen')} es al menos ${veces(r, x)}su media de las ${x.n('n')} velas anteriores` : `${x.el('volumen')} no llega a ${veces(r, x)}su media de las ${x.n('n')} velas anteriores`,
  },
  falsaRuptura: {   // §460
    grupo: 'rupturas', nombre: 'Falsa ruptura del mínimo',
    fila: ['Falsa ruptura de un mínimo de hace más de', { k: 'dias', tipo: 'num' }, 'velas (swing', { k: 'izquierda', tipo: 'num' }, '/', { k: 'derecha', tipo: 'num' }, ')'],
    que: { dias: 'Las velas de separación', izquierda: 'Las velas a la izquierda del mínimo', derecha: 'Las velas a la derecha' }, ejemplo: { dias: 3, izquierda: 2, derecha: 2 },
    explicacion: 'La vela baja del último mínimo (un mínimo de swing ya confirmado, de hace más de N velas) pero cierra por encima de él, y es la primera que lo pierde. Ejemplo: el mínimo fue 100 hace 6 velas; hoy baja a 99 y cierra a 101.',
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'no hay falsa ruptura' }) : segun(x.tarjeta, { compra: 'rompe un mínimo en falso' }),
    frase: (r, x) => x.negada ? `no hay falsa ruptura de un mínimo de hace más de ${x.n('dias')} velas` : `rompe en falso un mínimo de hace más de ${x.n('dias')} velas (baja de él y cierra por encima)`,
  },
  velaPequena: {   // §459
    grupo: 'rupturas', nombre: 'Vela pequeña',
    fila: ['Vela pequeña: máximo − mínimo ≤ 1/', { k: 'n', tipo: 'num' }, 'del de la anterior'],
    que: { n: 'En cuántas partes (3 = un tercio)' }, ejemplo: { n: 3 },
    explicacion: 'Se cumple cuando el recorrido de la vela (su máximo menos su mínimo) es pequeño comparado con el de la vela anterior. Sirve para arriesgar poco. Ejemplo: con 3, si la anterior fue de 100 a 109 (9 puntos), la vela puede medir como mucho 3.',
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'la vela no es pequeña' }) : segun(x.tarjeta, { compra: 'vela pequeña: poco riesgo' }),
    frase: (r, x) => x.negada ? `la vela mide más de 1/${x.n('n')} de la anterior` : `la vela mide como mucho 1/${x.n('n')} de la anterior`,
  },
  nuevoMaximo: {
    grupo: 'rupturas', nombre: 'Nuevo máximo de N velas',
    fila: ['Cierre > máximo de las', { k: 'n', tipo: 'num' }, 'velas anteriores'],
    que: { n: 'El número de velas' }, ejemplo: { n: 20 },
    explicacion: 'Se cumple cuando el cierre supera el precio más alto (los máximos de cada vela) de las N velas anteriores, sin contar la de hoy. Ejemplo: con 20 velas, si el máximo de las 20 anteriores fue 50 € y hoy cierra a 50,5 €, se cumple; a 50 € justos, no.',
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'no rompe su máximo reciente' }) : segun(x.tarjeta, { filtro: `en máximos ${duracion(r.n, x.intervalo)}`, compra: `rompe su máximo ${duracion(r.n, x.intervalo)}`, venta: 'ha llegado a máximos' }),
    frase: (r, x) => x.negada ? `${x.S} cierra en o por debajo del máximo de las ${x.n('n')} velas anteriores` : `${x.S} cierra por encima del máximo de las ${x.n('n')} velas anteriores`,
  },
  nuevoMinimo: {
    grupo: 'rupturas', nombre: 'Nuevo mínimo de N velas',
    fila: ['Cierre < mínimo de las', { k: 'n', tipo: 'num' }, 'velas anteriores'],
    que: { n: 'El número de velas' }, ejemplo: { n: 20 },
    explicacion: 'Se cumple cuando el cierre queda por debajo del precio más bajo (los mínimos de cada vela) de las N velas anteriores, sin contar la de hoy. Ejemplo: con 20 velas, si el mínimo de las 20 anteriores fue 40 € y hoy cierra a 39,5 €, se cumple; a 40 € justos, no.',
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'no marca mínimos' }) : segun(x.tarjeta, { filtro: `en mínimos ${duracion(r.n, x.intervalo)}`, compra: `rompe su mínimo ${duracion(r.n, x.intervalo)}`, venta: `pierde su mínimo ${duracion(r.n, x.intervalo)}` }),
    frase: (r, x) => x.negada ? `${x.S} cierra en o por encima del mínimo de las ${x.n('n')} velas anteriores` : `${x.S} cierra por debajo del mínimo de las ${x.n('n')} velas anteriores`,
  },
  // ── V9.1059: los swings confirmados (lib/condiciones/catalogo.js; L y R, de 1 a 20) ──
  minimosCrecientes: {
    grupo: 'swings', nombre: 'Mínimos crecientes',
    fila: ['Mínimos crecientes:', { k: 'n', tipo: 'num' }, 'seguidos · swing', { k: 'izquierda', tipo: 'num' }, '/', { k: 'derecha', tipo: 'num' }],
    que: { n: 'El número de mínimos seguidos', izquierda: 'Las velas a la izquierda del swing', derecha: 'Las velas a la derecha del swing' }, ejemplo: { n: 2, izquierda: 2, derecha: 2 },
    explicacion: `Se cumple cuando los N últimos mínimos de swing ya confirmados son cada uno más alto que el anterior: el precio hace suelos cada vez más altos. ${QUE_ES_SWING} Ejemplo: con N = 2 y swing 2/2, si el último mínimo de swing confirmado es 98 € y el anterior 95 €, se cumple; si el último es 94 €, no. Vale en «Solo opero cuando…» y en «Compro cuando…». ${NOTA_LINEA_SWING}`,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'sus suelos no suben' }) : segun(x.tarjeta, { filtro: 'con suelos cada vez más altos', compra: 'hace suelos cada vez más altos', venta: 'hace suelos cada vez más altos' }),
    frase: (r, x) => `${x.negada ? 'no es verdad que ' : ''}los ${x.n('n')} últimos mínimos de swing (${x.n('izquierda')}/${x.n('derecha')})${x.V ? '' : ` de ${x.S}`} son cada uno más alto que el anterior`,
  },
  // ── V9.1064: el SuperTrend (lib/condiciones/catalogo.js; N velas del ATR y multiplicador M) ──
  supertrendAlcista: {
    grupo: 'supertrend', nombre: 'El SuperTrend está alcista',
    fila: ['SuperTrend (', { k: 'periodo', tipo: 'num' }, ',', { k: 'k', tipo: 'num' }, ') alcista'],
    que: { periodo: 'Las velas del ATR del SuperTrend', k: 'El multiplicador del SuperTrend' }, ejemplo: { periodo: 10, k: 3 },
    explicacion: `Se cumple en cada vela en que la tendencia del SuperTrend es alcista (la línea verde, por debajo del precio). ${QUE_ES_SUPERTREND} ${EJEMPLO_SUPERTREND} Vale en «Solo opero cuando…» y en «Compro cuando…».`,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'con el SuperTrend bajista' }) : segun(x.tarjeta, { filtro: 'con el SuperTrend alcista', compra: 'con el SuperTrend alcista', venta: 'con el SuperTrend alcista' }),
    frase: (r, x) => `${x.negada ? 'no es verdad que ' : ''}el SuperTrend (${x.n('periodo')}, ${x.n('k')})${x.V ? '' : ` de ${x.S}`} está alcista`,
  },
  supertrendCambiaAlcista: {
    grupo: 'supertrend', nombre: 'El SuperTrend cambia a alcista',
    fila: ['SuperTrend (', { k: 'periodo', tipo: 'num' }, ',', { k: 'k', tipo: 'num' }, ') cambia a alcista'],
    que: { periodo: 'Las velas del ATR del SuperTrend', k: 'El multiplicador del SuperTrend' }, ejemplo: { periodo: 10, k: 3 },
    explicacion: `Se cumple solo en la vela en que la tendencia del SuperTrend pasa de bajista a alcista: la que CIERRA por encima de la línea roja. En las siguientes, aunque siga alcista, ya no. ${QUE_ES_SUPERTREND} Ejemplo: con SuperTrend (10, 3), la línea roja está en 105 €; una vela cierra a 106 € → se cumple en esa vela (y se compra como diga «Cómo compro»); la siguiente cierra a 107 €: ya no. Pensada para «Compro cuando…».`,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'sin cambio a alcista del SuperTrend' }) : segun(x.tarjeta, { filtro: 'justo al girar al alza el SuperTrend', compra: 'el SuperTrend gira al alza', venta: 'el SuperTrend gira al alza' }),
    frase: (r, x) => `${x.negada ? 'no es verdad que ' : ''}el SuperTrend (${x.n('periodo')}, ${x.n('k')})${x.V ? '' : ` de ${x.S}`} cambia a alcista en esta vela`,
  },
  supertrendCambiaBajista: {
    grupo: 'supertrend', nombre: 'El SuperTrend cambia a bajista',
    fila: ['SuperTrend (', { k: 'periodo', tipo: 'num' }, ',', { k: 'k', tipo: 'num' }, ') cambia a bajista'],
    que: { periodo: 'Las velas del ATR del SuperTrend', k: 'El multiplicador del SuperTrend' }, ejemplo: { periodo: 10, k: 3 },
    explicacion: `Se cumple solo en la vela en que la tendencia del SuperTrend pasa de alcista a bajista: la que CIERRA por debajo de la línea verde. ${QUE_ES_SUPERTREND} Ejemplo: con SuperTrend (10, 3), la línea verde está en 96 €; una vela cierra a 95,50 € → se cumple en esa vela y, en «Vendo cuando…», se vende a la apertura de la siguiente. Pensada para «Vendo cuando…».`,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'sin cambio a bajista del SuperTrend' }) : segun(x.tarjeta, { filtro: 'justo al girar a la baja el SuperTrend', compra: 'el SuperTrend gira a la baja', venta: 'el SuperTrend gira a la baja' }),
    frase: (r, x) => `${x.negada ? 'no es verdad que ' : ''}el SuperTrend (${x.n('periodo')}, ${x.n('k')})${x.V ? '' : ` de ${x.S}`} cambia a bajista en esta vela`,
  },
  // V9.1062: mínimos crecientes que no se han roto al cierre.
  estructuraAlcista: {
    grupo: 'swings', nombre: 'Estructura alcista',
    fila: ['Estructura alcista:', { k: 'n', tipo: 'num' }, 'mínimos crecientes sin romper · swing', { k: 'izquierda', tipo: 'num' }, '/', { k: 'derecha', tipo: 'num' }],
    que: { n: 'El número de mínimos seguidos', izquierda: 'Las velas a la izquierda del swing', derecha: 'Las velas a la derecha del swing' }, ejemplo: { n: 2, izquierda: 2, derecha: 2 },
    explicacion: `Se cumple cuando los N últimos mínimos de swing ya confirmados son cada uno más alto que el anterior (como «Mínimos crecientes») Y, desde que se confirmó el último, ningún CIERRE ha caído por debajo de él. Si un cierre cae por debajo, deja de cumplirse en esa misma vela (ya cerrada) y no vuelve a cumplirse hasta que se confirmen otra vez N mínimos crecientes. ${QUE_ES_SWING} Ejemplo: con N = 2 y swing 2/2, mínimos de swing confirmados en 10 €, 12 € y 14 € → se cumple. Un día cierra a 13,90 €, por debajo de 14 € → deja de cumplirse ese mismo día. Se confirma un mínimo nuevo en 13 € → sigue sin cumplirse; se confirma otro en 13,50 € → vuelve a cumplirse (13 € y 13,50 €: dos mínimos crecientes nuevos). La diferencia con «Mínimos crecientes»: en el mismo ejemplo, «Mínimos crecientes» sigue cumpliéndose el día que cierra a 13,90 € (sus dos últimos mínimos siguen siendo 12 € y 14 €) y solo deja de cumplirse cuando se confirma el mínimo nuevo de 13 €, al menos dos velas después con swing 2/2; «Estructura alcista» se apaga en cuanto el cierre rompe el último mínimo. Vale en «Solo opero cuando…» y en «Compro cuando…». ${NOTA_LINEA_SWING}`,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'ha perdido su estructura alcista' }) : segun(x.tarjeta, { filtro: 'con suelos que suben y sin romper', compra: 'mantiene su estructura alcista', venta: 'mantiene su estructura alcista' }),
    frase: (r, x) => `${x.negada ? 'no es verdad que ' : ''}los ${x.n('n')} últimos mínimos de swing (${x.n('izquierda')}/${x.n('derecha')})${x.V ? '' : ` de ${x.S}`} son crecientes y ningún cierre ha caído por debajo del último`,
  },
  maximosCrecientes: {
    grupo: 'swings', nombre: 'Máximos crecientes',
    fila: ['Máximos crecientes:', { k: 'n', tipo: 'num' }, 'seguidos · swing', { k: 'izquierda', tipo: 'num' }, '/', { k: 'derecha', tipo: 'num' }],
    que: { n: 'El número de máximos seguidos', izquierda: 'Las velas a la izquierda del swing', derecha: 'Las velas a la derecha del swing' }, ejemplo: { n: 2, izquierda: 2, derecha: 2 },
    explicacion: `Se cumple cuando los N últimos máximos de swing ya confirmados son cada uno más alto que el anterior: el precio hace techos cada vez más altos. ${QUE_ES_SWING} Ejemplo: con N = 2 y swing 2/2, si el último máximo de swing confirmado es 110 € y el anterior 105 €, se cumple; si el último es 104 €, no. Vale en «Solo opero cuando…» y en «Compro cuando…». ${NOTA_LINEA_SWING}`,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'sus techos no suben' }) : segun(x.tarjeta, { filtro: 'con techos cada vez más altos', compra: 'hace techos cada vez más altos', venta: 'hace techos cada vez más altos' }),
    frase: (r, x) => `${x.negada ? 'no es verdad que ' : ''}los ${x.n('n')} últimos máximos de swing (${x.n('izquierda')}/${x.n('derecha')})${x.V ? '' : ` de ${x.S}`} son cada uno más alto que el anterior`,
  },
  cierreSobreSwing: {
    grupo: 'swings', nombre: 'El cierre supera el último máximo de swing',
    fila: ['Cierre > último máximo de swing', { k: 'izquierda', tipo: 'num' }, '/', { k: 'derecha', tipo: 'num' }],
    que: { izquierda: 'Las velas a la izquierda del swing', derecha: 'Las velas a la derecha del swing' }, ejemplo: { izquierda: 2, derecha: 2 },
    explicacion: `Se cumple cuando el cierre de la vela supera el último máximo de swing ya confirmado: una ruptura con la vela cerrada (se compra como diga «Cómo compro»). ${QUE_ES_SWING} Ejemplo: con swing 2/2, si el último máximo de swing confirmado es 52 € y hoy cierra a 52,40 €, se cumple; a 52 € justos, no. ${NOTA_LINEA_SWING}`,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'no rompe su último techo' }) : segun(x.tarjeta, { filtro: 'por encima de su último techo', compra: 'rompe su último techo al cierre', venta: 'rompe su último techo al cierre' }),
    frase: (r, x) => x.negada ? `${x.S} cierra en o por debajo de su último máximo de swing (${x.n('izquierda')}/${x.n('derecha')})` : `${x.S} cierra por encima de su último máximo de swing (${x.n('izquierda')}/${x.n('derecha')})`,
  },
  // V9.1076: la línea de tendencia bajista (lib/condiciones/catalogo.js rompeLineaBajista).
  rompeLineaBajista: {
    grupo: 'swings', nombre: 'Rompe la línea de tendencia bajista',
    fila: ['Rompe la línea bajista · swing', { k: 'izquierda', tipo: 'num' }, '/', { k: 'derecha', tipo: 'num' }, '· máximos de las últimas', { k: 'velas', tipo: 'num' }, 'velas · si el último máximo sube:', { k: 'siSube', tipo: 'opcion' }],
    que: { izquierda: 'Las velas a la izquierda del swing', derecha: 'Las velas a la derecha del swing', velas: 'Buscar máximos en las últimas N velas' }, ejemplo: { izquierda: 2, derecha: 2, velas: 120 },
    explicacion: `Se cumple en la primera vela cuyo CIERRE supera la línea de tendencia bajista vigente (se compra como diga «Cómo compro»: a la apertura de la vela siguiente, o con «Orden en la línea de tendencia bajista», en cuanto el precio la supera, sin esperar al cierre). ${QUE_ES_LINEA_BAJISTA} ${QUE_ES_SWING} ${EJEMPLO_LINEA_BAJISTA} Pensada para «Compro cuando…».`,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'no rompe su línea bajista' }) : segun(x.tarjeta, { filtro: 'al romper su línea bajista', compra: 'rompe su línea de tendencia bajista al cierre', venta: 'rompe su línea de tendencia bajista al cierre' }),
    frase: (r, x) => `${x.negada ? 'no es verdad que ' : ''}${x.V ? 'el cierre' : `el cierre de ${x.S}`} rompe la línea de tendencia bajista (swing ${x.n('izquierda')}/${x.n('derecha')}, máximos de las ${x.n('velas')} últimas velas; si el último máximo sube, ${r.siSube === 'invalidar' ? 'no hay línea' : 'se une con el anterior más alto'})`,
  },
  cierreBajoSwing: {
    grupo: 'swings', nombre: 'El cierre cae bajo el último mínimo de swing',
    fila: ['Cierre < último mínimo de swing', { k: 'izquierda', tipo: 'num' }, '/', { k: 'derecha', tipo: 'num' }],
    que: { izquierda: 'Las velas a la izquierda del swing', derecha: 'Las velas a la derecha del swing' }, ejemplo: { izquierda: 2, derecha: 2 },
    explicacion: `Se cumple cuando el cierre de la vela cae por debajo del último mínimo de swing ya confirmado: el precio pierde su último suelo. Pensada para «Vendo cuando…» (se vende a la apertura siguiente). ${QUE_ES_SWING} Ejemplo: con swing 2/2, si el último mínimo de swing confirmado es 48 € y hoy cierra a 47,60 €, se cumple; a 48 € justos, no. ${NOTA_LINEA_SWING}`,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'no pierde su último suelo' }) : segun(x.tarjeta, { filtro: 'por debajo de su último suelo', compra: 'pierde su último suelo al cierre', venta: 'pierde su último suelo' }),
    frase: (r, x) => x.negada ? `${x.S} cierra en o por encima de su último mínimo de swing (${x.n('izquierda')}/${x.n('derecha')})` : `${x.S} cierra por debajo de su último mínimo de swing (${x.n('izquierda')}/${x.n('derecha')})`,
  },
  cercaMaximo: {
    grupo: 'rupturas', nombre: 'Cierre cerca del máximo de N velas',
    fila: ['Cierre a menos de', { k: 'pct', tipo: 'num' }, '% del máximo de', { k: 'n', tipo: 'num' }, 'velas'],
    que: { pct: 'La distancia', n: 'El número de velas' }, ejemplo: { pct: 5, n: 50 },
    explicacion: 'Mira el precio más alto de las últimas N velas (contando la de hoy) y se cumple si el cierre está a menos de ese % por debajo. Ejemplo: con 5 % y 50 velas, si el máximo fue 100 €, se cumple al cerrar por encima de 95 €; a 95 € justos, no.',
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: `a un ${fmt(r.pct)} % o más de su máximo ${duracion(r.n, x.intervalo)}`, cancelar: `cancela si se aleja un ${fmt(r.pct)} % de su máximo` }) : segun(x.tarjeta, { compra: `a menos de un ${fmt(r.pct)} % de su máximo ${duracion(r.n, x.intervalo)}`, venta: 'ha vuelto cerca de su máximo', cancelar: 'cancela si vuelve cerca de su máximo' }),
    frase: (r, x) => `${x.cierre} está a ${x.negada ? `un ${x.n('pct')} % o más` : `menos de un ${x.n('pct')} %`} del máximo de las ${x.n('n')} últimas velas`,
  },
  baseAjustada: {   // §348
    grupo: 'rupturas', nombre: 'Ruptura de base ajustada',
    fila: ['Base ajustada', { k: 'momento', tipo: 'opcion' }, '· caja de', { k: 'velasMin', tipo: 'num' }, 'a', { k: 'velasMax', tipo: 'num' }, 'velas, ancho ≤', { k: 'ancho', tipo: 'num' },
      '% · techo a menos de', { k: 'cerca', tipo: 'num' }, '% del máx. de 52 semanas · cierre sobre su SMA', { k: 'sma', tipo: 'num' }, '· riesgo ≤', { k: 'riesgo', tipo: 'num' }, '% · volumen ≥', { k: 'volumen', tipo: 'num' }, '× (0 = no se mira)'],
    que: { velasMin: 'Las velas de la caja, como poco', velasMax: 'Las velas de la caja, como mucho', ancho: 'El ancho de la caja', cerca: 'La distancia al máximo de 52 semanas', sma: 'Las velas de la SMA', riesgo: 'El riesgo', volumen: 'El volumen de la ruptura' },
    ejemplo: { velasMin: 5, velasMax: 25, ancho: 8, cerca: 10, sma: 50, riesgo: 8, volumen: 0 },
    explicacion: 'Busca una CAJA: entre 5 y 25 velas seguidas en las que el precio se ha movido poco (del mínimo más bajo al máximo más alto, como mucho un 8 %), con su techo cerca del máximo de 52 semanas y el cierre sobre su SMA 50. «Rompe hoy» se cumple el día en que el precio supera el techo de la caja (la primera vez en 10 velas); «formada, sin romper» se cumple mientras la caja está lista, para dejar la orden puesta. La entrada es el techo (si abre por encima, la apertura), el stop el suelo y el riesgo, la distancia entre los dos. Ejemplo: caja entre 100 € y 108 € (8 ÷ 108 = 7,4 % de ancho), máximo de 52 semanas 112 € (108 está a menos de un 10 %), cierre 107 € sobre su SMA 50 de 101 €: «formada». Al día siguiente llega a 110 €: «rompe hoy», entrada 108 €, stop 100 €, riesgo 8 ÷ 108 = 7,4 %. Si hubiese abierto a 109 €, el riesgo sería 9 ÷ 109 = 8,3 %, más del 8 %: no cuenta.',
    nota: (r, x) => r.momento === 'formada'
      ? (x.negada ? segun(x.tarjeta, { compra: 'no tiene una base ajustada lista' }) : segun(x.tarjeta, { compra: 'tiene una base ajustada lista para romper', filtro: 'con una base ajustada lista', cancelar: 'cancela si forma una base ajustada' }))
      : (x.negada ? segun(x.tarjeta, { compra: 'no rompe una base ajustada' }) : segun(x.tarjeta, { compra: 'rompe una base ajustada cerca de máximos', venta: 'rompe una base ajustada', cancelar: 'cancela si rompe una base ajustada' })),
    frase: (r, x) => r.momento === 'formada'
      ? `${x.S} ${x.negada ? 'no ' : ''}tiene una base ajustada lista (caja de ${x.n('velasMin')} a ${x.n('velasMax')} velas, ancho ≤ ${x.n('ancho')} %, riesgo ≤ ${x.n('riesgo')} %)`
      : `${x.S} ${x.negada ? 'no ' : ''}rompe una base ajustada (caja de ${x.n('velasMin')} a ${x.n('velasMax')} velas, ancho ≤ ${x.n('ancho')} %, riesgo ≤ ${x.n('riesgo')} %)`,
  },
  tazaConAsa: {   // §349
    grupo: 'rupturas', nombre: 'Taza con asa',
    fila: ['Taza con asa', { k: 'momento', tipo: 'opcion' }, '· la taza cae entre', { k: 'profMin', tipo: 'num' }, 'y', { k: 'profMax', tipo: 'num' }, '% · asa de', { k: 'asaMin', tipo: 'num' }, 'a', { k: 'asaMax', tipo: 'num' },
      'velas, ancho ≤', { k: 'anchoAsa', tipo: 'num' }, '% · cierre sobre su SMA', { k: 'sma', tipo: 'num' }, '· riesgo ≤', { k: 'riesgo', tipo: 'num' }, '%'],
    que: { profMin: 'La caída de la taza, como poco', profMax: 'La caída de la taza, como mucho', asaMin: 'Las velas del asa, como poco', asaMax: 'Las velas del asa, como mucho', anchoAsa: 'El ancho del asa', sma: 'Las velas de la SMA', riesgo: 'El riesgo' },
    ejemplo: { profMin: 12, profMax: 45, asaMin: 4, asaMax: 20, anchoAsa: 10, sma: 50, riesgo: 8 },
    explicacion: 'El precio hace un máximo (el borde de la taza), cae entre un 12 % y un 45 %, vuelve a la altura del borde dibujando una «U» (al menos 8 velas bajando y 8 subiendo) y, arriba, hace una caja pequeña: el ASA (de 4 a 20 velas, como mucho un 10 % de ancho, en la mitad alta de la taza). «Rompe el asa hoy» se cumple el día en que el precio supera el techo del asa (la primera vez en 10 velas); «formada, sin romper», mientras está lista. La entrada es el techo del asa (si abre por encima, la apertura) y el stop, su suelo. El borde es el pico más reciente entre 25 y 160 velas antes del asa, a menos de un 10 % de la altura del asa. Ejemplo: borde 100 €, fondo 70 € (cae un 30 %), vuelve y hace un asa entre 92 € y 98 € (6,1 % de ancho; 92 está por encima de 85, la mitad de la taza). Al día siguiente llega a 99 €: rompe, entrada 98 €, stop 92 €, riesgo 6 ÷ 98 = 6,1 %.',
    nota: (r, x) => r.momento === 'formada'
      ? (x.negada ? segun(x.tarjeta, { compra: 'no tiene una taza con asa lista' }) : segun(x.tarjeta, { compra: 'tiene una taza con asa lista para romper', filtro: 'con una taza con asa lista', cancelar: 'cancela si forma una taza con asa' }))
      : (x.negada ? segun(x.tarjeta, { compra: 'no rompe el asa de una taza' }) : segun(x.tarjeta, { compra: 'rompe el asa de una taza', venta: 'rompe el asa de una taza', cancelar: 'cancela si rompe el asa de una taza' })),
    frase: (r, x) => r.momento === 'formada'
      ? `${x.S} ${x.negada ? 'no ' : ''}tiene una taza con asa lista (cae entre un ${x.n('profMin')} y un ${x.n('profMax')} %, asa de ${x.n('asaMin')} a ${x.n('asaMax')} velas)`
      : `${x.S} ${x.negada ? 'no ' : ''}rompe el asa de una taza (cae entre un ${x.n('profMin')} y un ${x.n('profMax')} %, asa de ${x.n('asaMin')} a ${x.n('asaMax')} velas)`,
  },
  banderaAlcista: {   // §359
    grupo: 'rupturas', nombre: 'Bandera alcista',
    fila: ['Bandera alcista', { k: 'momento', tipo: 'opcion' }, '· mástil ≥', { k: 'mastil', tipo: 'num' }, '% en ≤', { k: 'mastilVelas', tipo: 'num' }, 'velas · bandera de', { k: 'banderaMin', tipo: 'num' }, 'a', { k: 'banderaMax', tipo: 'num' },
      'velas · cierre sobre su EMA', { k: 'ema', tipo: 'num' }, '· riesgo ≤', { k: 'riesgo', tipo: 'num' }, '% · volumen ≥', { k: 'volumen', tipo: 'num' }, '× (0 = no se mira)'],
    que: { mastil: 'La subida del mástil', mastilVelas: 'Las velas del mástil, como mucho', banderaMin: 'Las velas de la bandera, como poco', banderaMax: 'Las velas de la bandera, como mucho', ema: 'Las velas de la EMA', riesgo: 'El riesgo', volumen: 'El volumen de la ruptura' },
    ejemplo: { mastil: 20, mastilVelas: 15, banderaMin: 7, banderaMax: 20, ema: 50, riesgo: 8, volumen: 0 },
    explicacion: 'Tras una subida fuerte y rápida (el MÁSTIL: al menos un 20 % en 15 velas o menos), el precio descansa en un canal estrecho, plano o algo hacia abajo (la BANDERA: de 7 a 20 velas). Las dos líneas del canal se apoyan en las mechas: la de arriba sale del pico y pasa por otro máximo sin que ninguna mecha la cruce; la de abajo une dos mínimos sin ninguna mecha por debajo. Paralelas es una bandera; si se juntan, un banderín (valen las dos). El canal mide como mucho la mitad del mástil, el precio lo toca al menos 2 veces arriba y 2 abajo, no devuelve más de la mitad del mástil y el cierre está sobre su EMA 50. «Rompe hoy» se cumple el día en que el precio supera la línea de arriba (la primera vez en 10 velas); «formada, sin romper», mientras está lista. La entrada es la línea de arriba (si abre por encima, la apertura) y el stop, el mínimo de la bandera. Ejemplo: sube de 80 € a 100 € en 10 velas (+25 %); 8 velas de bandera entre 100 € y 94 €, con la línea de arriba bajando de 100 € a 97,90 €. Al día siguiente la línea está en 97,60 € y el precio llega a 98,50 €: rompe, entrada 97,60 €, stop 94 €, riesgo 3,60 ÷ 97,60 = 3,7 %.',
    nota: (r, x) => r.momento === 'formada'
      ? (x.negada ? segun(x.tarjeta, { compra: 'no tiene una bandera alcista lista' }) : segun(x.tarjeta, { compra: 'tiene una bandera alcista lista para romper', filtro: 'con una bandera alcista lista', cancelar: 'cancela si forma una bandera alcista' }))
      : (x.negada ? segun(x.tarjeta, { compra: 'no rompe una bandera alcista' }) : segun(x.tarjeta, { compra: 'rompe una bandera alcista', venta: 'rompe una bandera alcista', cancelar: 'cancela si rompe una bandera alcista' })),
    frase: (r, x) => r.momento === 'formada'
      ? `${x.S} ${x.negada ? 'no ' : ''}tiene una bandera alcista lista (mástil ≥ ${x.n('mastil')} %, bandera de ${x.n('banderaMin')} a ${x.n('banderaMax')} velas)`
      : `${x.S} ${x.negada ? 'no ' : ''}rompe una bandera alcista (mástil ≥ ${x.n('mastil')} %, bandera de ${x.n('banderaMin')} a ${x.n('banderaMax')} velas)`,
  },
  rompeRetroceso: {   // §382
    grupo: 'rupturas', nombre: 'Rompe el retroceso',
    fila: ['Rompe el retroceso', { k: 'momento', tipo: 'opcion' }, '· cae entre', { k: 'retMin', tipo: 'num' }, 'y', { k: 'retMax', tipo: 'num' }, '% en ≥', { k: 'velasMin', tipo: 'num' },
      'velas · techo a menos de', { k: 'cerca', tipo: 'num' }, '% del máx. de 52 semanas · riesgo ≤', { k: 'riesgo', tipo: 'num' }, '% · volumen ≥', { k: 'volumen', tipo: 'num' }, '× (0 = no se mira)'],
    que: { retMin: 'La caída del retroceso, al menos', retMax: 'La caída del retroceso, como mucho', velasMin: 'Las velas del techo al mínimo', cerca: 'La distancia al máximo de 52 semanas', riesgo: 'El riesgo', volumen: 'El volumen del día que salta' },
    ejemplo: { retMin: 8, retMax: 25, velasMin: 8, cerca: 3, riesgo: 12, volumen: 0 },
    explicacion: 'Un valor en tendencia alcista (cierre sobre su EMA 200, EMA 50 subiendo) hace un TECHO cerca de su máximo de 52 semanas (a menos de un 3 %) y retrocede entre un 8 % y un 25 % en al menos 8 velas, haciendo máximos cada vez más bajos. La LÍNEA sale del último máximo más bajo y se apoya en las mechas, sin ninguna por encima (con cada máximo más bajo nuevo se redibuja, más inclinada). La SEÑAL es la primera vela verde que cierra sobre esa línea, con la línea a la altura de la EMA 50 o por encima. Al día siguiente se pone una orden de compra en el MÁXIMO de esa vela, viva 5 velas (se cancela si el precio pierde el mínimo del retroceso); el stop va en el MÍNIMO de la vela de la señal. «Rompe hoy» se cumple el día en que salta la orden; «señal dada, orden puesta», mientras la orden espera. Ejemplo: techo 120 €; retrocede 10 velas hasta 102 € (−15 %) con máximos de 118, 114 y 111 €; la línea está hoy en 108 € y la vela abre a 106 €, cierra a 109,50 € (sobre la línea y sobre su EMA 50 de 105 €) con máximo 110 € y mínimo 105,60 €. Mañana llega a 111 €: entrada 110 €, stop 105,60 €, riesgo 4,40 ÷ 110 = 4 %.',
    nota: (r, x) => r.momento === 'formada'
      ? (x.negada ? segun(x.tarjeta, { compra: 'no tiene la orden de un retroceso puesta' }) : segun(x.tarjeta, { compra: 'da la señal al romper la línea de su retroceso', filtro: 'con la señal de un retroceso dada', cancelar: 'cancela si da la señal de un retroceso' }))
      : (x.negada ? segun(x.tarjeta, { compra: 'no rompe un retroceso' }) : segun(x.tarjeta, { compra: 'rompe el retroceso de una tendencia alcista', venta: 'rompe un retroceso', cancelar: 'cancela si rompe un retroceso' })),
    frase: (r, x) => r.momento === 'formada'
      ? `${x.S} ${x.negada ? 'no ' : ''}tiene la señal de un retroceso dada (cae entre un ${x.n('retMin')} y un ${x.n('retMax')} %, riesgo ≤ ${x.n('riesgo')} %)`
      : `${x.S} ${x.negada ? 'no ' : ''}rompe el retroceso (cae entre un ${x.n('retMin')} y un ${x.n('retMax')} %, riesgo ≤ ${x.n('riesgo')} %)`,
  },
  trianguloAlcista: {   // §404
    grupo: 'rupturas', nombre: 'Triángulo o cuña alcista',
    fila: ['Triángulo o cuña alcista', { k: 'momento', tipo: 'opcion' }, '·', { k: 'tipo', tipo: 'opcion' }, '· techo de', { k: 'velasMin', tipo: 'num' }, 'a', { k: 'velasMax', tipo: 'num' },
      'velas antes · alto ≥', { k: 'altoMin', tipo: 'num' }, '% · riesgo ≤', { k: 'riesgo', tipo: 'num' }, '% · volumen ≥', { k: 'volumen', tipo: 'num' }, '× (0 = no se mira)'],
    que: { velasMin: 'El techo, al menos estas velas antes', velasMax: 'El techo, como mucho estas velas antes', altoMin: 'El alto de la figura al principio', riesgo: 'El riesgo', volumen: 'El volumen del día que salta' },
    ejemplo: { velasMin: 15, velasMax: 60, altoMin: 5, riesgo: 8, volumen: 0 },
    explicacion: 'Un valor sobre su EMA 50 (y la EMA 50 subiendo) hace un TECHO y después las velas se van estrechando entre dos líneas apoyadas en las mechas, sin ninguna mecha fuera: la de arriba sale del techo y la de abajo une dos mínimos. Triángulo ASCENDENTE = arriba plana y abajo sube; SIMÉTRICO = arriba baja y abajo sube; CUÑA DESCENDENTE = las dos bajan y la de abajo más despacio. Las líneas tienen que juntarse (al final, como mucho el 60 % del alto del principio), con al menos 2 toques arriba y 2 abajo. La SEÑAL es la vela que CIERRA por encima de la línea de arriba (un pinchazo con la mecha no vale). Al cierre se pone una orden de compra en el MÁXIMO de esa vela; cada vela que no la toca la BAJA a su máximo si es más bajo. Se compra cuando el precio llega a la orden (o a la apertura si abre por encima). Se cancela si una vela cierra bajo la EMA 50 o si toca el stop; no caduca. El stop va en el último mínimo apoyado en la línea de abajo. Ejemplo: techo 110 €; la línea de arriba baja a 106 € y la de abajo sube de 98 € a 102 € (stop 102 €). Hoy la vela cierra a 107 € con máximo 108 €: orden en 108 €. Mañana su máximo es 107,40 €: la orden baja a 107,40 €. Pasado llega a 108,20 €: compras a 107,40 €, riesgo 5,40 ÷ 107,40 = 5,0 %.',
    nota: (r, x) => r.momento === 'formada'
      ? (x.negada ? segun(x.tarjeta, { compra: 'no tiene la orden de un triángulo puesta' }) : segun(x.tarjeta, { compra: 'cierra sobre la línea de arriba de un triángulo o una cuña', filtro: 'con la señal de un triángulo dada', cancelar: 'cancela si da la señal de un triángulo' }))
      : (x.negada ? segun(x.tarjeta, { compra: 'no rompe un triángulo' }) : segun(x.tarjeta, { compra: 'rompe un triángulo o una cuña alcista', venta: 'rompe un triángulo', cancelar: 'cancela si rompe un triángulo' })),
    frase: (r, x) => r.momento === 'formada'
      ? `${x.S} ${x.negada ? 'no ' : ''}tiene la señal de un triángulo o cuña dada (techo de ${x.n('velasMin')} a ${x.n('velasMax')} velas antes, riesgo ≤ ${x.n('riesgo')} %)`
      : `${x.S} ${x.negada ? 'no ' : ''}rompe un triángulo o cuña alcista (techo de ${x.n('velasMin')} a ${x.n('velasMax')} velas antes, riesgo ≤ ${x.n('riesgo')} %)`,
  },
  cambioEstructura: {   // §406
    grupo: 'rupturas', nombre: 'Cambio de estructura alcista',
    fila: ['Cambio de estructura alcista', { k: 'momento', tipo: 'opcion' }, '· swings de', { k: 'swing', tipo: 'num' }, 'velas · bajada ≥', { k: 'caida', tipo: 'num' },
      '% · riesgo ≤', { k: 'riesgo', tipo: 'num' }, '% · volumen ≥', { k: 'volumen', tipo: 'num' }, '× (0 = no se mira)'],
    que: { swing: 'Las velas a cada lado de un swing', caida: 'La bajada antes', riesgo: 'El riesgo', volumen: 'El volumen del día que salta' },
    ejemplo: { swing: 3, caida: 8, riesgo: 8, volumen: 0 },
    explicacion: 'Tras una bajada (un máximo, un MÍNIMO MÁS BAJO que el anterior y un MÁXIMO MÁS BAJO, cayendo al menos un 8 %), el precio hace un MÍNIMO MÁS ALTO: deja de bajar. La SEÑAL es la primera vela que CIERRA por encima de ese último máximo más bajo: la estructura ha cambiado. Los swings son de 3 velas a cada lado y se conocen 3 velas después. Al cierre se pone una orden de compra en el MÁXIMO de esa vela; cada vela que no la toca la BAJA a su máximo si es más bajo. Se cancela si el precio toca el stop; no caduca. El stop va en el mínimo más alto. Ejemplo: máximo 110 €; cae a 92 € (el mínimo anterior era 96 €): −16,4 %; rebota a un máximo más bajo de 100 € y baja a 95 €. Hoy la vela cierra a 100,80 € con máximo 101,50 €: orden en 101,50 €. Mañana su máximo es 101,10 €: la orden baja a 101,10 €. Pasado llega a 102 €: compras a 101,10 €, stop 95 €, riesgo 6,10 ÷ 101,10 = 6,0 %.',
    nota: (r, x) => r.momento === 'formada'
      ? (x.negada ? segun(x.tarjeta, { compra: 'no tiene la orden de un cambio de estructura puesta' }) : segun(x.tarjeta, { compra: 'cierra sobre el último máximo más bajo tras un mínimo más alto', filtro: 'con la señal de un cambio de estructura dada', cancelar: 'cancela si da la señal de un cambio de estructura' }))
      : (x.negada ? segun(x.tarjeta, { compra: 'no cambia de estructura' }) : segun(x.tarjeta, { compra: 'cambia de estructura bajista a alcista', venta: 'cambia de estructura', cancelar: 'cancela si cambia de estructura' })),
    frase: (r, x) => r.momento === 'formada'
      ? `${x.S} ${x.negada ? 'no ' : ''}tiene la señal de un cambio de estructura alcista dada (swings de ${x.n('swing')} velas, riesgo ≤ ${x.n('riesgo')} %)`
      : `${x.S} ${x.negada ? 'no ' : ''}cambia de estructura bajista a alcista (swings de ${x.n('swing')} velas, riesgo ≤ ${x.n('riesgo')} %)`,
  },
  basePlanaLarga: {   // §407
    grupo: 'rupturas', nombre: 'Base plana larga',
    fila: ['Base plana larga', { k: 'momento', tipo: 'opcion' }, '· de', { k: 'velasMin', tipo: 'num' }, 'a', { k: 'velasMax', tipo: 'num' }, 'velas · toques ≥', { k: 'toques', tipo: 'num' },
      '· hondo', { k: 'hondoMin', tipo: 'num' }, '–', { k: 'hondoMax', tipo: 'num' }, '% · riesgo ≤', { k: 'riesgo', tipo: 'num' }, '% · volumen ≥', { k: 'volumen', tipo: 'num' }, '× (0 = no se mira)'],
    que: { velasMin: 'La base, al menos', velasMax: 'La base, como mucho', toques: 'Los toques al techo', hondoMin: 'La profundidad mínima', hondoMax: 'La profundidad máxima', riesgo: 'El riesgo', volumen: 'El volumen del día que salta' },
    ejemplo: { velasMin: 30, velasMax: 120, toques: 5, hondoMin: 8, hondoMax: 25, riesgo: 8, volumen: 0 },
    explicacion: 'Tras una subida de al menos un 20 %, el precio se para muchas semanas bajo un TECHO PLANO cerca de sus máximos de un año: de 30 a 120 velas, con al menos 5 máximos que llegan a menos de un 3 % del techo (los toques), un fondo de entre un 8 y un 25 % y la mayoría de los cierres en la mitad de arriba (vive cerca del techo, no en el fondo). Al final se aprieta: las 10 últimas velas no bajan de la mitad. La SEÑAL es la primera vela que CIERRA por encima del techo y de su EMA 50. Al cierre se pone una orden de compra en el MÁXIMO de esa vela; cada vela que no la toca la BAJA a su máximo si es más bajo. Se cancela si una vela cierra bajo la EMA 50 o toca el stop; no caduca. El stop va en el mínimo de las 10 últimas velas de la base. Ejemplo: base de 80 velas con techo 100 € y fondo 88 € (12 %), 6 toques; las 10 últimas no bajan de 95 €. Hoy la vela cierra a 101 € con máximo 101,80 €: orden en 101,80 €. Mañana su máximo es 101,40 €: la orden baja a 101,40 €. Pasado llega a 102 €: compras a 101,40 €, stop 95 €, riesgo 6,40 ÷ 101,40 = 6,3 %.',
    nota: (r, x) => r.momento === 'formada'
      ? (x.negada ? segun(x.tarjeta, { compra: 'no tiene la orden de una base plana larga puesta' }) : segun(x.tarjeta, { compra: 'cierra sobre el techo de una base plana larga', filtro: 'con la señal de una base plana larga dada', cancelar: 'cancela si da la señal de una base plana larga' }))
      : (x.negada ? segun(x.tarjeta, { compra: 'no rompe una base plana larga' }) : segun(x.tarjeta, { compra: 'rompe una base plana larga', venta: 'rompe una base plana larga', cancelar: 'cancela si rompe una base plana larga' })),
    frase: (r, x) => r.momento === 'formada'
      ? `${x.S} ${x.negada ? 'no ' : ''}tiene la señal de una base plana larga dada (de ${x.n('velasMin')} a ${x.n('velasMax')} velas, ${x.n('toques')} toques, riesgo ≤ ${x.n('riesgo')} %)`
      : `${x.S} ${x.negada ? 'no ' : ''}rompe una base plana larga (de ${x.n('velasMin')} a ${x.n('velasMax')} velas, ${x.n('toques')} toques, riesgo ≤ ${x.n('riesgo')} %)`,
  },
  vcp: {   // §409
    grupo: 'rupturas', nombre: 'VCP (contracciones de volatilidad)',
    fila: ['VCP', { k: 'momento', tipo: 'opcion' }, '· contracciones ≥', { k: 'contracciones', tipo: 'num' }, '· volumen en la señal ≥', { k: 'volumen', tipo: 'num' }, '× (0 = no se mira) · riesgo ≤', { k: 'riesgo', tipo: 'num' }, '%'],
    que: { contracciones: 'Las contracciones', volumen: 'El volumen del día de la señal', riesgo: 'El riesgo' },
    ejemplo: { contracciones: 2, volumen: 1.3, riesgo: 8 },
    explicacion: 'El patrón de Minervini. Tras una SUBIDA fuerte (al menos un 30 %), con el precio sobre su media de 200 sesiones y la media subiendo, la acción descansa haciendo CONTRACCIONES: caídas cada vez más pequeñas, cada una más o menos la mitad de la anterior (entre ¼ y 0,7 veces), la primera de un 12 a un 40 % y la última de un 8 % como mucho, cada una de al menos 5 velas y con los techos casi al mismo nivel. Así se ve que quedan pocos vendedores. El PIVOTE es el techo de la última contracción. La SEÑAL es la vela que CIERRA por encima del pivote y de su EMA 50 con volumen fuerte (por defecto, al menos 1,3 veces su media de 50 velas). Al cierre se pone una orden de compra en el MÁXIMO de esa vela; cada vela que no la toca la BAJA a su máximo si es más bajo. Se cancela si una vela cierra bajo la EMA 50 o toca el stop; no caduca. STOP: el mínimo de la última contracción. Ejemplo: tras subir de 60 € a 100 €, caídas de 100 € a 80 € (−20 %), de 98 € a 88,20 € (−10 %) y de 97 € a 92,15 € (−5 %): pivote 97 €, stop 92,15 €. Hoy cierra a 97,50 € con el doble de volumen y máximo 98 €: orden en 98 €. Mañana llega a 98,40 €: compras a 98 €, riesgo (98 − 92,15) ÷ 98 = 6,0 %. Cada VCP rompe una vez. Con «compra hoy», la condición se cumple el día en que salta la orden; con «señal dada», mientras la orden está puesta.',
    nota: (r, x) => r.momento === 'formada'
      ? (x.negada ? segun(x.tarjeta, { compra: 'no tiene la orden de un VCP puesta' }) : segun(x.tarjeta, { compra: 'cierra sobre el pivote de un VCP', filtro: 'con la señal de un VCP dada', cancelar: 'cancela si da la señal de un VCP' }))
      : (x.negada ? segun(x.tarjeta, { compra: 'no rompe un VCP' }) : segun(x.tarjeta, { compra: 'rompe un VCP', venta: 'rompe un VCP', cancelar: 'cancela si rompe un VCP' })),
    frase: (r, x) => r.momento === 'formada'
      ? `${x.S} ${x.negada ? 'no ' : ''}tiene la señal de un VCP dada (al menos ${x.n('contracciones')} contracciones, volumen ≥ ${x.n('volumen')}×, riesgo ≤ ${x.n('riesgo')} %)`
      : `${x.S} ${x.negada ? 'no ' : ''}rompe un VCP (al menos ${x.n('contracciones')} contracciones, volumen ≥ ${x.n('volumen')}×, riesgo ≤ ${x.n('riesgo')} %)`,
  },
  pivoteEpisodico: {   // §349
    grupo: 'rupturas', nombre: 'Pivote episódico',
    fila: ['Pivote episódico · abre ≥', { k: 'hueco', tipo: 'num' }, '% sobre ayer · volumen ≥', { k: 'volumen', tipo: 'num' }, '× su media de 50 · cierra a menos de', { k: 'cerca', tipo: 'num' }, '% del máx. de 52 semanas'],
    que: { hueco: 'El hueco de la apertura', volumen: 'Las veces la media del volumen', cerca: 'La distancia al máximo de 52 semanas' }, ejemplo: { hueco: 3, volumen: 2.5, cerca: 2 },
    explicacion: 'Una noticia (resultados, un contrato…) que cambia el valor de golpe: el día en que abre con un hueco de al menos un 3 % sobre el cierre de ayer, negocia al menos 2,5 veces su volumen normal (la media de las 50 velas anteriores) y cierra en máximos de un año (a menos de un 2 % del máximo de las 52 semanas anteriores). Se cumple solo ese día. La entrada es el cierre y el stop, el mínimo de ese día. Ejemplo: ayer cerró a 100 €; hoy abre a 104 € (hueco del 4 %), negocia 3 veces lo normal y cierra a 109 € con el máximo de 52 semanas en 110 € (109 está por encima de 107,80): se cumple; stop en el mínimo del día, 103 €: riesgo 6 ÷ 109 = 5,5 %.' + VOLUMEN_INDICE,
    nota: (r, x) => x.negada ? segun(x.tarjeta, { compra: 'no da un pivote episódico' }) : segun(x.tarjeta, { compra: 'salta con una noticia: hueco, volumen y máximos de un año', venta: 'da un pivote episódico', cancelar: 'cancela si da un pivote episódico' }),
    frase: (r, x) => `${x.S} ${x.negada ? 'no ' : ''}da un pivote episódico (hueco ≥ ${x.n('hueco')} %, volumen ≥ ${x.n('volumen')} veces su media, cierre a menos de un ${x.n('cerca')} % de su máximo de 52 semanas)`,
  },
  fuerzaRelativaPercentil: {
    // V9.1049: en «Osciladores», con el grupo de valores con que se compara. Hoy solo existe el Nasdaq-100 (el campo rsPercentil que
    // calcula el servidor); el selector «comparado con» enseña los grupos de GRUPOS_FUERZA y no se guarda en la definición (no hay
    // parámetro: cuando haya más grupos, se añadirá uno con el Nasdaq-100 por defecto, y las guardadas seguirán igual).
    grupo: 'osciladores', nombre: 'Fuerza relativa', aplica: 'valor',
    motivo: 'la fuerza relativa pone este valor en un ranking frente a los demás valores del grupo elegido; un índice como el QQQ no está dentro de ese ranking.',
    aviso: 'Se puede aplicar a un valor que no sea del Nasdaq-100 (por ejemplo, uno del S&P 500): se compara con los valores del Nasdaq-100. Pero solo si ese valor está en los precios guardados de la app; si no está, no tiene percentil, la condición no se cumple nunca y la estrategia no compra.',
    fila: ['Fuerza relativa', { k: 'lado', tipo: 'op' }, 'percentil', { k: 'umbral', tipo: 'num' }, '· comparado con', { tipo: 'grupoFuerza' }],
    que: { umbral: 'El percentil' }, ejemplo: { umbral: 80 },
    explicacion: 'La fuerza relativa pone este valor en un ranking frente a los demás valores del grupo elegido. Ejemplo: si AAPL ha subido un 40 % en 12 meses, más que 85 de cada 100 valores del Nasdaq-100, su percentil es 85. Por eso solo se puede aplicar a "Este valor": un índice como el QQQ no está dentro de ese ranking.',
    nota: (r, x) => !x.bajo ? segun(x.tarjeta, { compra: `sube más que el ${fmt(r.umbral)} % del Nasdaq-100`, venta: 'sigue entre los que más suben' })
      : segun(x.tarjeta, { compra: `sube menos que el ${fmt(100 - r.umbral)} % del Nasdaq-100`, venta: 'ha dejado de estar entre los que más suben' }),
    frase: (r, x) => `${x.el('fuerza relativa en el Nasdaq-100', true)} está ${x.incl ? 'en o ' : ''}por ${x.bajo ? 'debajo' : 'encima'} del percentil ${x.n('umbral')}`,
  },
})

// ── Los grupos y las entradas del catálogo, en este orden ──
// V9.1049: sin el grupo «Mercado» (la fuerza relativa va con los osciladores); la línea de cómo filtrar por un índice está ahora en
// la tarjeta «Solo opero cuando…» (COMO_FILTRAR_INDICE).
export const GRUPOS_CATALOGO = Object.freeze([
  ['precio', 'Precio y medias'], ['osciladores', 'Osciladores'], ['volatilidad', 'Volatilidad'], ['volumen', 'Volumen'], ['rupturas', 'Rupturas'],
  ['swings', 'Swings'],   // V9.1059
  ['supertrend', 'SuperTrend'],   // V9.1064
  ['calendario', 'Calendario'],   // §192
])
export const AVISO_GRUPO = Object.freeze({})
export const COMO_FILTRAR_INDICE = 'Para filtrar por un índice (QQQ, SPY…), añade cualquier condición a «Solo opero cuando…» y elige el índice en su fila.'
// Los grupos de valores con que se puede comparar la fuerza relativa (hoy, uno).
export const GRUPOS_FUERZA = Object.freeze([{ id: 'NDX', nombre: 'Nasdaq-100' }])
const cruce = (que) => `Se cumple solo en la vela en que ${que}, no en las siguientes.`
// { clave, c (la condición), env? ('cruza'), p? (valores de partida, encima de los del catálogo), nombre, explicacion, buscar }
export const CATALOGO = Object.freeze([
  { clave: 'precioVsMedia', c: 'precioVsMedia', buscar: 'precio cierre media sma ema tendencia encima debajo' },
  { clave: 'cruceCierreMedia', c: 'precioVsMedia', env: 'cruza', p: { tipo: 'EMA', periodo: 20 }, nombre: 'El cierre cruza su media', buscar: 'cruce cruza precio cierre media sma ema',
    explicacion: cruce('el cierre pasa al otro lado de su media') + ' Ejemplo: con «Cierre cruza ↑ EMA (20)», ayer cerró a 98 € con la media en 99 € y hoy cierra a 101 € con la media en 99,5 €: se cumple hoy, y mañana ya no aunque siga por encima. «cruza ↓» es lo mismo hacia abajo.' },
  { clave: 'mediaVsMedia', c: 'mediaVsMedia', p: { periodoLenta: 50 }, buscar: 'media medias sma ema tendencia rapida lenta' },
  { clave: 'cruceMedias', c: 'mediaVsMedia', env: 'cruza', p: { periodoLenta: 50 }, nombre: 'Cruce de dos medias', buscar: 'cruce cruza medias sma ema rapida lenta',
    explicacion: cruce('la media rápida pasa al otro lado de la lenta') + ' Ejemplo: con «EMA (10) cruza ↑ EMA (50)», ayer la de 10 valía 99 € y la de 50, 100 €; hoy la de 10 vale 100,5 € y la de 50, 100,2 €: se cumple hoy, y mañana ya no.' },
  { clave: 'mediaPendiente', c: 'mediaPendiente', buscar: 'media pendiente sube baja tendencia sma ema' },
  { clave: 'distanciaMedia', c: 'distanciaMedia', buscar: 'distancia cerca media porcentaje' },
  { clave: 'cambioPrecio', c: 'cambioPrecio', buscar: 'cierre sube baja hace velas precio cambio' },
  { clave: 'caidaDesdeMaximo', c: 'caidaDesdeMaximo', buscar: 'caida retroceso maximo drawdown precio' },
  { clave: 'caidaDesdeMaximoHistorico', c: 'caidaDesdeMaximoHistorico', buscar: 'caida retroceso maximo historico drawdown precio todo' },   // §192
  { clave: 'enMaximoHistorico', c: 'enMaximoHistorico', buscar: 'maximo historico maximos nuevo recupera recuperado record precio todo' },   // §280
  { clave: 'alAzar', c: 'alAzar', buscar: 'azar aleatorio sorteo random suerte moneda mono' },   // §461
  { clave: 'siempre', c: 'siempre', buscar: 'siempre buy hold comprar y mantener todos los dias' },   // §438
  { clave: 'rsiNivel', c: 'rsiNivel', buscar: 'rsi oscilador sobreventa sobrecompra nivel' },
  { clave: 'rsiCruza', c: 'rsiNivel', env: 'cruza', p: { umbral: 30 }, nombre: 'El RSI cruza un nivel', buscar: 'rsi cruce cruza nivel oscilador',
    explicacion: cruce('el RSI pasa al otro lado del nivel') + ' Ejemplo: con «RSI (14) cruza ↑ 30», ayer el RSI estaba en 28 y hoy en 33: se cumple hoy (deja atrás una caída fuerte); mañana, aunque esté en 35, ya no.' },
  { clave: 'rsiMedia', c: 'rsiMedia', buscar: 'rsi media oscilador fuerza sma' },   // §300
  { clave: 'rsiCruzaMedia', c: 'rsiMedia', env: 'cruza', nombre: 'El RSI cruza su media', buscar: 'rsi cruce cruza media oscilador',
    explicacion: cruce('el RSI pasa al otro lado de su media') + ' Ejemplo: ayer el RSI valía 42 y su media 44; hoy el RSI vale 46 y su media 45: «RSI cruza ↑ su media» se cumple hoy y mañana ya no.' },
  { clave: 'rsiCercaMedia', c: 'rsiCercaMedia', buscar: 'rsi pre cruce precruce cerca media a punto cruzar anticipa' },
  { clave: 'macdSenal', c: 'macdSenal', buscar: 'macd senal oscilador impulso' },
  { clave: 'macdCruce', c: 'macdSenal', env: 'cruza', nombre: 'El MACD cruza su señal', buscar: 'macd cruce cruza senal impulso',
    explicacion: cruce('el MACD pasa al otro lado de su señal: el giro del impulso') + ' Ejemplo: ayer el MACD valía 0,8 y la señal 1,0; hoy el MACD vale 1,1 y la señal 1,0: «MACD cruza ↑ su señal» se cumple hoy y mañana ya no.' },
  { clave: 'macdCero', c: 'macdCero', buscar: 'macd cero tendencia oscilador' },
  { clave: 'macdHistograma', c: 'macdHistograma', buscar: 'macd histograma verde rojo fuerte debil impulso crece decrece barras' },   // §299
  { clave: 'macdPendiente', c: 'macdPendiente', buscar: 'macd linea pendiente sube baja direccion' },
  { clave: 'macdGira', c: 'macdPendiente', env: 'cruza', nombre: 'La línea del MACD gira', buscar: 'macd gira giro cambia pendiente direccion',
    explicacion: cruce('la línea del MACD cambia de dirección') + ' Ejemplo: con «Línea del MACD (12, 26) cruza ↑ la de la vela anterior», hace dos velas valía 1,0, ayer 0,8 (bajaba) y hoy 0,9: hoy pasa a subir y se cumple; mañana, aunque siga subiendo, ya no.' },
  { clave: 'impulse', c: 'impulse', buscar: 'impulse macd impulso lazybear sin tendencia lateral oscilador' },   // §443
  { clave: 'impulseGira', c: 'impulse', env: 'cruza', nombre: 'El Impulse MACD gira o cruza', buscar: 'impulse macd gira giro cruza senal cero',
    explicacion: cruce('el Impulse MACD pasa a estar como dices (empieza a subir, pasa de 0, cruza su señal…)') + ' Ejemplo: con «sube», ayer bajaba de 2 a 1 y hoy vale 1,5: hoy se cumple; mañana, aunque siga subiendo, ya no.' },
  { clave: 'rocNivel', c: 'rocNivel', buscar: 'roc cambio porcentaje momentum subida caida oscilador' },
  { clave: 'fuerzaRelativaPercentil', c: 'fuerzaRelativaPercentil', buscar: 'fuerza relativa rs mercado nasdaq percentil momentum ranking' },
  { clave: 'bollingerInferior', c: 'bollingerBanda', p: { banda: 'inferior', lado: 'debajo' }, nombre: 'Cierre bajo la banda inferior de Bollinger', buscar: 'bollinger banda inferior volatilidad caida' },
  { clave: 'bollingerSuperior', c: 'bollingerBanda', p: { banda: 'superior', lado: 'encima' }, nombre: 'Cierre sobre la banda superior de Bollinger', buscar: 'bollinger banda superior volatilidad subida' },
  { clave: 'atrPct', c: 'atrPct', buscar: 'atr volatilidad movimiento porcentaje' },
  { clave: 'volatilidadAnual', c: 'volatilidadAnual', buscar: 'volatilidad anualizada desviacion estandar oscila nervioso tranquilo vix' },   // §339
  { clave: 'volumenAlto', c: 'volumenAlto', buscar: 'volumen alto negociacion' },
  { clave: 'volumenBajo', c: 'volumenBajo', buscar: 'volumen bajo negociacion' },
  { clave: 'falsaRuptura', c: 'falsaRuptura', buscar: 'falsa ruptura minimo turtle soup reversion rebote barrido' },   // §460
  { clave: 'velaPequena', c: 'velaPequena', buscar: 'vela pequena mini estrecha rango recorrido tercio compresion riesgo' },   // §459
  { clave: 'nuevoMaximo', c: 'nuevoMaximo', buscar: 'ruptura maximo breakout nuevo' },
  { clave: 'nuevoMinimo', c: 'nuevoMinimo', buscar: 'ruptura minimo nuevo caida' },
  { clave: 'cercaMaximo', c: 'cercaMaximo', buscar: 'cerca maximo distancia ruptura' },
  { clave: 'baseAjustada', c: 'baseAjustada', buscar: 'base ajustada caja consolidacion ruptura breakout setup rango estrecho maximos riesgo stop asesor' },   // §348
  { clave: 'tazaConAsa', c: 'tazaConAsa', buscar: 'taza asa cup handle ruptura breakout setup figura u maximos asesor' },   // §349
  { clave: 'banderaAlcista', c: 'banderaAlcista', buscar: 'bandera alcista banderin flag pennant mastil asta canal ruptura breakout setup figura asesor' },   // §359
  { clave: 'rompeRetroceso', c: 'rompeRetroceso', buscar: 'rompe retroceso pullback correccion directriz linea tendencia bajista maximos decrecientes tendencia alcista setup asesor' },   // §382
  { clave: 'trianguloAlcista', c: 'trianguloAlcista', buscar: 'triangulo cuna ascendente simetrico descendente wedge triangle lineas se juntan compresion ruptura breakout setup figura asesor' },   // §404
  { clave: 'cambioEstructura', c: 'cambioEstructura', buscar: 'cambio estructura change of character choch swing minimo mas alto maximo mas bajo giro suelo ruptura setup asesor' },   // §406
  { clave: 'vcp', c: 'vcp', buscar: 'vcp volatility contraction pattern contraccion contracciones volatilidad minervini pivote caidas cada vez menores secado volumen ruptura breakout setup figura asesor' },   // §409
  { clave: 'basePlanaLarga', c: 'basePlanaLarga', buscar: 'base plana larga techo plano flat base meses toques kinross consolidacion lateral ruptura breakout setup figura asesor' },   // §407
  { clave: 'pivoteEpisodico', c: 'pivoteEpisodico', buscar: 'pivote episodico hueco gap noticia resultados volumen maximos ano setup asesor' },   // §349
  // V9.1059: los swings confirmados.
  { clave: 'minimosCrecientes', c: 'minimosCrecientes', buscar: 'swing minimos crecientes tendencia alcista pivote' },
  // V9.1064: el SuperTrend.
  { clave: 'supertrendAlcista', c: 'supertrendAlcista', buscar: 'supertrend super trend tendencia alcista atr banda' },
  { clave: 'supertrendCambiaAlcista', c: 'supertrendCambiaAlcista', buscar: 'supertrend super trend cambia gira alcista compra atr banda' },
  { clave: 'supertrendCambiaBajista', c: 'supertrendCambiaBajista', buscar: 'supertrend super trend cambia gira bajista venta atr banda' },
  { clave: 'estructuraAlcista', c: 'estructuraAlcista', buscar: 'swing estructura alcista minimos crecientes rotura cierre tendencia pivote' },   // V9.1062
  { clave: 'maximosCrecientes', c: 'maximosCrecientes', buscar: 'swing maximos crecientes tendencia alcista pivote' },
  { clave: 'cierreSobreSwing', c: 'cierreSobreSwing', buscar: 'swing maximo ruptura cierre supera pivote' },
  { clave: 'cierreBajoSwing', c: 'cierreBajoSwing', buscar: 'swing minimo cierre cae pierde pivote venta' },
  { clave: 'rompeLineaBajista', c: 'rompeLineaBajista', buscar: 'linea tendencia bajista directriz rotura ruptura swing maximos trendline' },   // V9.1076
  { clave: 'primeraVelaPeriodo', c: 'primeraVelaPeriodo', buscar: 'calendario primera vela mes trimestre ano año nuevo enero periodo rebalanceo' },   // §192
].filter(e => CONDICIONES_EDITOR[e.c] && FICHAS[e.c]).map(e => ({ ...e, grupo: FICHAS[e.c].grupo, nombre: e.nombre || FICHAS[e.c].nombre, explicacion: e.explicacion || FICHAS[e.c].explicacion })))
export const entradaCatalogo = (clave) => CATALOGO.find(e => e.clave === clave) || null

// ── Lo que sale de la ficha ──
export const fichaDe = (id) => FICHAS[id] || null
export const aplicaA = (id) => FICHAS[id]?.aplica || (CONDICIONES_EDITOR[id]?.campo ? 'valor' : 'ambos')
// El aviso de una condición que solo se aplica a este valor: «Esta condición solo se puede aplicar a este valor: …».
export const avisoSoloValor = (id) => aplicaA(id) === 'valor' ? `${SOLO_VALOR}: ${FICHAS[id]?.motivo || 'necesita datos del valor que un índice no tiene.'}` : null
// Las velas previas que necesita (su calentamiento del catálogo) con unos valores.
export const velasPrevias = (id, p) => { try { return CONDICIONES_EDITOR[id].calentamiento(p) } catch (_) { return null } }
// El mensaje de un número fuera de rango, con un ejemplo válido: «El nivel del RSI va de 0 a 100 (por ejemplo, 15).»
export function errorRango(que, v, decl, ej) {
  const ejemplo = ` (por ejemplo, ${fmt(ej)})`
  if (typeof v !== 'number' || !Number.isFinite(v)) return `${que} tiene que ser un número${ejemplo}.`
  if (decl.tipo === 'entero' && !Number.isInteger(v)) return `${que} tiene que ser un número entero${ejemplo}.`
  if ((decl.min != null && v < decl.min) || (decl.max != null && v > decl.max)) {
    if (decl.min != null && decl.max != null) return `${que} va de ${fmt(decl.min)} a ${fmt(decl.max)}${ejemplo}.`
    return decl.min != null ? `${que} tiene que ser ${fmt(decl.min)} o más${ejemplo}.` : `${que} tiene que ser como mucho ${fmt(decl.max)}${ejemplo}.`
  }
  return null
}
export { fmt as fmtFicha }
