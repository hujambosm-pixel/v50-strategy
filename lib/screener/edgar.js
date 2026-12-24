// lib/screener/edgar.js — de los «companyfacts» de la SEC (EDGAR) a las filas de public.screener_cuentas (docs/screener.md).
// Lógica PURA: recibe el JSON de https://data.sec.gov/api/xbrl/companyfacts/CIK##########.json y devuelve filas; no habla
// con la red ni con la base (eso lo hace scripts/cargaScreener.js).
//
// CONCEPTOS. Cada concepto nuestro tiene una lista de partidas XBRL por orden de preferencia (las empresas no usan todas la
// misma). Para CADA FECHA DE CIERRE se usa la primera partida de la lista que tenga ese dato: así, si una empresa cambió de
// partida un año (pasa mucho con las ventas en 2018, al llegar la norma ASC 606), la serie no se corta.
//   · tipo 'flujo' (ventas, beneficio, caja generada…): cifras de un periodo con inicio y fin.
//   · tipo 'saldo' (activos, deuda, caja…): cifras de un día (el cierre del ejercicio o del trimestre).
//
// PERIODOS.
//   · 'FY' (anual): flujos de unos 12 meses (entre 350 y 380 días) presentados en un 10-K, 10-K/A, 20-F o 40-F; saldos de esos
//     mismos documentos con fecha igual al fin de uno de esos ejercicios.
//   · 'TTM' (últimos 12 meses) de CADA trimestre presentado en un 10-Q (desde el 26/11/2026; antes, solo del último: docs/
//     screener.md §27): para un flujo, ejercicio anterior + lo que va de año ahora − lo mismo del año anterior (los 10-Q traen
//     «lo que va de año» con inicio en el comienzo del ejercicio); para un saldo, el del trimestre. Si falta una pieza, ese
//     trimestre no tiene TTM de ese concepto. La pantalla de hoy usa el más reciente (si es posterior al último FY); el pasado
//     (lib/screener/enFecha.js), el último que se conocía cada día. `conocido_desde` de un flujo = cuando se conocen sus tres piezas.
//   · Si la misma cifra (mismo inicio y fin) sale en varios documentos (cada 10-K repite los años anteriores, a veces
//     corregidos), vale la del documento MÁS RECIENTE; `conocido_desde` guarda el día del PRIMERO en que apareció.
//
// UNIDADES. Importes en 'USD' (o la moneda de un 20-F: EUR, por ejemplo; las razones no dependen de la moneda); el BPA en
// 'USD/shares'; las acciones en 'shares'.
// Las acciones que una empresa declara en miles o en millones se pasan a acciones sueltas (lib/screener/escala.js).
import { corrigeEscalaAcciones } from './escala'

// Los ingresos de un banco que no da el total: margen de intereses + el resto (comisiones…), del mismo documento y periodo.
const SUMA_BANCOS = 'suma:InterestIncomeExpenseNet+NoninterestIncome'
export const CONCEPTOS = {
  // VENTAS (docs/screener.md §48): el TOTAL. Muchas empresas dan a la vez los contratos con clientes y el total («Revenues»), que suma alquileres,
  // intereses, primas de seguros o coberturas: de las partidas de `mayor` vale la MÁS GRANDE de cada periodo; las demás, solo si no hay ninguna.
  ventas: { tipo: 'flujo', unidad: 'moneda', mayor: ['us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax', 'us-gaap:Revenues', 'us-gaap:SalesRevenueNet', 'us-gaap:RevenuesNetOfInterestExpense', 'us-gaap:RegulatedAndUnregulatedOperatingRevenue', 'us-gaap:OperatingLeaseLeaseIncome', SUMA_BANCOS],
    etiquetas: ['us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax', 'us-gaap:Revenues', 'us-gaap:SalesRevenueNet', 'us-gaap:RevenuesNetOfInterestExpense', 'us-gaap:RegulatedAndUnregulatedOperatingRevenue', SUMA_BANCOS, 'us-gaap:RevenueFromContractWithCustomerIncludingAssessedTax', 'us-gaap:SalesRevenueGoodsNet', 'ifrs-full:Revenue', 'us-gaap:OperatingLeaseLeaseIncome'] },
  beneficio_neto: { tipo: 'flujo', unidad: 'moneda', etiquetas: ['us-gaap:NetIncomeLoss', 'us-gaap:ProfitLoss', 'ifrs-full:ProfitLossAttributableToOwnersOfParent', 'ifrs-full:ProfitLoss'] },
  beneficio_operativo: { tipo: 'flujo', unidad: 'moneda', etiquetas: ['us-gaap:OperatingIncomeLoss', 'ifrs-full:ProfitLossFromOperatingActivities'] },
  beneficio_antes_impuestos: { tipo: 'flujo', unidad: 'moneda', etiquetas: ['us-gaap:IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest', 'us-gaap:IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments', 'us-gaap:IncomeLossFromContinuingOperationsBeforeIncomeTaxesDomestic', 'ifrs-full:ProfitLossBeforeTax'] },
  gasto_intereses: { tipo: 'flujo', unidad: 'moneda', etiquetas: ['us-gaap:InterestExpense', 'us-gaap:InterestExpenseNonoperating', 'us-gaap:InterestExpenseDebt', 'us-gaap:InterestAndDebtExpense', 'ifrs-full:InterestExpense', 'ifrs-full:FinanceCosts'] },
  flujo_operativo: { tipo: 'flujo', unidad: 'moneda', etiquetas: ['us-gaap:NetCashProvidedByUsedInOperatingActivities', 'us-gaap:NetCashProvidedByUsedInOperatingActivitiesContinuingOperations', 'ifrs-full:CashFlowsFromUsedInOperatingActivities'] },
  inversion_capex: { tipo: 'flujo', unidad: 'moneda', etiquetas: ['us-gaap:PaymentsToAcquirePropertyPlantAndEquipment', 'us-gaap:PaymentsToAcquireProductiveAssets', 'ifrs-full:PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities'] },
  bpa_diluido: { tipo: 'flujo', unidad: 'bpa', etiquetas: ['us-gaap:EarningsPerShareDiluted', 'us-gaap:EarningsPerShareBasicAndDiluted', 'ifrs-full:DilutedEarningsLossPerShare'] },
  acciones_diluidas: { tipo: 'flujo', unidad: 'acciones', etiquetas: ['us-gaap:WeightedAverageNumberOfDilutedSharesOutstanding', 'ifrs-full:WeightedAverageNumberOfSharesOutstandingDiluted'] },
  activos: { tipo: 'saldo', unidad: 'moneda', etiquetas: ['us-gaap:Assets', 'ifrs-full:Assets'] },
  pasivo_corriente: { tipo: 'saldo', unidad: 'moneda', etiquetas: ['us-gaap:LiabilitiesCurrent', 'ifrs-full:CurrentLiabilities'] },
  patrimonio: { tipo: 'saldo', unidad: 'moneda', etiquetas: ['us-gaap:StockholdersEquity', 'us-gaap:StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest', 'ifrs-full:EquityAttributableToOwnersOfParent', 'ifrs-full:Equity'] },
  caja: { tipo: 'saldo', unidad: 'moneda', etiquetas: ['us-gaap:CashAndCashEquivalentsAtCarryingValue', 'us-gaap:CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents', 'us-gaap:Cash', 'ifrs-full:CashAndCashEquivalents'] },
  inversiones_corto: { tipo: 'saldo', unidad: 'moneda', etiquetas: ['us-gaap:ShortTermInvestments', 'us-gaap:MarketableSecuritiesCurrent', 'us-gaap:AvailableForSaleSecuritiesDebtSecuritiesCurrent', 'ifrs-full:CurrentInvestments'] },
  deuda_corto: { tipo: 'saldo', unidad: 'moneda', etiquetas: ['us-gaap:DebtCurrent', 'us-gaap:LongTermDebtAndCapitalLeaseObligationsCurrent', 'us-gaap:LongTermDebtCurrent', 'ifrs-full:CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings', 'ifrs-full:ShorttermBorrowings'] },
  papel_comercial: { tipo: 'saldo', unidad: 'moneda', etiquetas: ['us-gaap:CommercialPaper', 'us-gaap:ShortTermBorrowings'] },
  deuda_largo: { tipo: 'saldo', unidad: 'moneda', etiquetas: ['us-gaap:LongTermDebtNoncurrent', 'us-gaap:LongTermDebtAndCapitalLeaseObligations', 'us-gaap:LongTermDebtAndFinanceLeaseObligationsNoncurrent' , 'ifrs-full:NoncurrentPortionOfNoncurrentBorrowings', 'ifrs-full:LongtermBorrowings'] },
}

const FORMULARIOS_ANUALES = new Set(['10-K', '10-K/A', '20-F', '20-F/A', '40-F', '40-F/A'])
const FORMULARIOS_TRIMESTRALES = new Set(['10-Q', '10-Q/A'])
const DIA = 86400000
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DIA)

// Los hechos de una partida 'taxonomía:Nombre' en la unidad del concepto: [{ start?, end, val, form, filed, fy, fp }].
function hechosDe(facts, etiqueta, unidad) {
  const [tax, nombre] = etiqueta.split(':')
  if (tax === 'suma') {
    const [a, b] = nombre.split('+').map(n => facts?.['us-gaap']?.[n]?.units?.USD || []), k = h => `${h.start}|${h.end}|${h.accn}`, otros = new Map(b.map(h => [k(h), h.val]))
    const hechos = a.filter(h => otros.has(k(h))).map(h => ({ ...h, val: h.val + otros.get(k(h)) }))
    return { unidad: hechos.length ? 'USD' : null, hechos }
  }
  const units = facts?.[tax]?.[nombre]?.units
  if (!units) return { unidad: null, hechos: [] }
  let clave
  if (unidad === 'bpa') clave = Object.keys(units).find(u => /\/shares$/.test(u))
  else if (unidad === 'acciones') clave = units.shares ? 'shares' : null
  else clave = units.USD ? 'USD' : Object.keys(units).find(u => /^[A-Z]{3}$/.test(u))
  return clave ? { unidad: clave, hechos: units[clave] } : { unidad: null, hechos: [] }
}

// De varias apariciones de la misma cifra (mismo inicio y fin), la del documento más reciente, con el día del primero.
function unaPorPeriodo(hechos) {
  const m = new Map()
  for (const h of hechos) {
    const k = (h.start || '') + '|' + h.end
    const y = m.get(k)
    if (!y) m.set(k, { ...h, primero: h.filed })
    else {
      if (h.filed > y.filed || (h.filed === y.filed && h.accn > y.accn)) m.set(k, { ...h, primero: y.primero < h.filed ? y.primero : h.filed })
      else if (h.filed < y.primero) y.primero = h.filed
    }
  }
  return [...m.values()]
}

// Los fines de ejercicio de la empresa: las fechas de fin de los flujos anuales de sus 10-K / 20-F (de cualquier partida).
export function finesDeEjercicio(facts) {
  const fines = new Set()
  for (const c of Object.values(CONCEPTOS)) {
    if (c.tipo !== 'flujo' || c.unidad !== 'moneda') continue
    for (const et of c.etiquetas) for (const h of hechosDe(facts, et, c.unidad).hechos) {
      if (FORMULARIOS_ANUALES.has(h.form) && h.start) { const d = dias(h.start, h.end); if (d >= 350 && d <= 380) fines.add(h.end) }
    }
  }
  return fines
}

// Las filas de screener_cuentas de una empresa: [{ cik, concepto, periodo, fin, inicio, anio_fiscal, valor, unidad, etiqueta,
// presentado, conocido_desde }].
export function filasDeEmpresa(companyfacts) {
  const cik = Number(companyfacts?.cik)
  const facts = companyfacts?.facts || {}
  const fines = finesDeEjercicio(facts)
  const filas = []
  for (const [concepto, c] of Object.entries(CONCEPTOS)) {
    const anual = new Map(), antes = new Map()   // fin → fila (antes: la que había puesto una partida anterior de la lista)
    const trimestral = []     // hechos de 10-Q de esta partida y las siguientes: { start, end, val, etiqueta, ... }
    for (const etiqueta of c.etiquetas) {
      const { unidad, hechos } = hechosDe(facts, etiqueta, c.unidad)
      if (!unidad) continue
      // Lo anual, solo de los documentos anuales (un 10-Q repite el balance del cierre del ejercicio y no debe taparlo).
      for (const h of unaPorPeriodo(hechos.filter(h => FORMULARIOS_ANUALES.has(h.form)))) {
        const anualOk = c.tipo === 'flujo'
          ? (h.start && dias(h.start, h.end) >= 350 && dias(h.start, h.end) <= 380)
          : (!h.start && fines.has(h.end))
        const y = anualOk && anual.get(h.end)
        if (anualOk && (!y || (c.mayor?.includes(etiqueta) && y.unidad === unidad && h.val > y.valor))) {
          if (y) antes.set(h.end, antes.get(h.end) || y)
          anual.set(h.end, { cik, concepto, periodo: 'FY', fin: h.end, inicio: h.start || null, anio_fiscal: Number(h.end.slice(0, 4)), valor: h.val, unidad, etiqueta, presentado: h.filed, conocido_desde: h.primero })
        }
      }
      for (const h of unaPorPeriodo(hechos.filter(h => FORMULARIOS_TRIMESTRALES.has(h.form)))) trimestral.push({ ...h, etiqueta, unidad })
    }
    const listaFY = [...anual.values()].sort((a, b) => a.fin < b.fin ? -1 : 1)
    // Una cifra mal declarada (IONQ 2022: 1.235 M$ entre 2 y 22): si la mayor pasa de 10 veces las dos de al lado, vale la de antes.
    listaFY.forEach((x, i) => { const y = antes.get(x.fin), p = listaFY[i - 1], q = listaFY[i + 1]; if (y && p && q && x.valor > 10 * p.valor && x.valor > 10 * q.valor) listaFY[i] = y })
    filas.push(...listaFY)
    filas.push(...doceMesesDe(c, listaFY, trimestral, cik, concepto))
  }
  return corrigeEscalaAcciones(filas)
}

// Los últimos 12 meses de CADA trimestre presentado en un 10-Q (ver la cabecera): una fila por fin de trimestre, en orden.
// La base de cada trimestre es el último ejercicio anual que acaba antes que él. Un FLUJO la necesita (si acaba más de 380 días
// antes, ese trimestre no tiene TTM: falta un ejercicio en medio); un SALDO y las acciones no (son las del propio trimestre), pero
// solo se dan con algún ejercicio anual de ese concepto antes (como hasta ahora).
function doceMesesDe(c, listaFY, trimestral, cik, concepto) {
  if (!listaFY.length || !trimestral.length) return []
  const fines = [...new Set(trimestral.map(h => h.end))].sort()
  const filas = []
  let i = -1
  for (const fin of fines) {
    while (i + 1 < listaFY.length && listaFY[i + 1].fin < fin) i++
    const base = listaFY[i]
    if (!base) continue
    if (c.tipo === 'flujo' && c.unidad === 'moneda' && dias(base.fin, fin) > 380) continue
    const f = doceMesesEn(c, base, trimestral.filter(h => h.end === fin), trimestral, fin, cik, concepto)
    if (f) filas.push(f)
  }
  return filas
}

// Los 12 meses que acaban en `fin` (un fin de trimestre), con `base` = el ejercicio anterior. `delFin` = los hechos de 10-Q que
// acaban ese día; `trimestral` = todos (para buscar el mismo tramo del año anterior). null si falta una pieza.
function doceMesesEn(c, base, delFin, trimestral, fin, cik, concepto) {
  if (c.tipo === 'saldo') {
    const h = delFin.find(h => !h.start)
    return h ? { cik, concepto, periodo: 'TTM', fin, inicio: null, anio_fiscal: null, valor: h.val, unidad: h.unidad, etiqueta: h.etiqueta, presentado: h.filed, conocido_desde: h.primero } : null
  }
  // Acciones (media del periodo): la del trimestre más corto que acaba en `fin` (la más cercana a ese día).
  if (c.unidad === 'acciones') {
    const h = delFin.filter(h => h.start).sort((a, b) => dias(a.start, a.end) - dias(b.start, b.end))[0]
    return h ? { cik, concepto, periodo: 'TTM', fin, inicio: h.start, anio_fiscal: null, valor: h.val, unidad: h.unidad, etiqueta: h.etiqueta, presentado: h.filed, conocido_desde: h.primero } : null
  }
  // El BPA de 12 meses no se suma por trimestres (cambia el número de acciones): lo calcula la pantalla (beneficio ÷ acciones).
  if (c.unidad === 'bpa') return null
  // Flujo: «lo que va de año» = el de inicio más antiguo con ese fin (empieza tras el ejercicio de base).
  const ytd = delFin.filter(h => h.start && dias(base.fin, h.start) >= -3 && dias(base.fin, h.start) <= 10)
  // Las ventas, con la misma partida que el ejercicio de base (la mayor): si no, se sumarían cosas distintas.
  const suyas = c.mayor ? ytd.filter(h => h.etiqueta === base.etiqueta) : ytd
  const actual = suyas.sort((a, b) => a.start < b.start ? -1 : 1)[0]
  if (!actual) return null
  const largo = dias(actual.start, actual.end)
  if (largo >= 350) return null
  // El mismo tramo un año antes: inicio ≈ el del ejercicio de base, mismo largo (± 7 días).
  const previo = trimestral.find(h => h.start && Math.abs(dias(base.inicio || base.fin, h.start)) <= 10 && Math.abs(dias(h.start, h.end) - largo) <= 7 && h.etiqueta === actual.etiqueta)
  if (!previo || base.etiqueta !== actual.etiqueta) return null
  // Se sabe cuando se conocen las tres piezas (el ejercicio y el año anterior casi siempre antes; manda el 10-Q del trimestre).
  const conocido = [base.conocido_desde, actual.primero, previo.primero].filter(Boolean).reduce((m, d) => d > m ? d : m, '')
  return { cik, concepto, periodo: 'TTM', fin, inicio: null, anio_fiscal: null, valor: base.valor + actual.val - previo.val, unidad: actual.unidad, etiqueta: actual.etiqueta, presentado: actual.filed, conocido_desde: conocido || actual.primero }
}
