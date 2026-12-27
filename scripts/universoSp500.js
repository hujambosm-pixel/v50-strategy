// scripts/universoSp500.js — miembros HISTÓRICOS del S&P 500 (con sus fechas de entrada y salida), desde Wikipedia (docs/builder.md §463).
//
//   node scripts/universoSp500.js              construye, contrasta y comprueba (no escribe nada)
//   node scripts/universoSp500.js --guardar    además escribe public.universo_miembros (solo las filas de indice 'SP500')
//   node scripts/universoSp500.js --revisa     después de bajar los precios (llenaCachePrecios.js --universo SP500 --desde 2005-01-01): aparta los
//                                              tramos cuyos precios no son los de esa empresa o no están (excluido_motivo «sin precios: …»)
//   opciones: --desde 2010-01-01 · --json fichero.json · --sin-cache · --detalle (todas las discrepancias)
//
// Misma reconstrucción que scripts/universoNasdaq100.js: de los miembros de hoy («List of S&P 500 companies») se deshacen los cambios de
// «Historical components of the S&P 500», y se contrasta con la lista del artículo en la última revisión anterior a cada 1 de enero.
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto')
const N = require('./universoNasdaq100.js')
const args = process.argv.slice(2), opcion = (n, d = null) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d }
const CACHE = path.join(os.tmpdir(), 'v50-universo-sp500'), pausa = ms => new Promise(r => setTimeout(r, ms)), lit = s => s == null ? 'NULL' : "'" + String(s).replace(/'/g, "''") + "'"
async function api(q) {
  const f = path.join(CACHE, crypto.createHash('sha1').update(q).digest('hex') + '.json')
  if (!args.includes('--sin-cache') && fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'))
  let estado = 0
  for (const espera of [1500, 15000, 30000]) {
    await pausa(espera)
    try { const r = await fetch('https://en.wikipedia.org/w/api.php?' + q + '&format=json&formatversion=2', { headers: { 'User-Agent': 'v50-strategy/1.0 (backtester personal)' } }); estado = r.status
      if (r.ok) { const j = await r.json(); fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(f, JSON.stringify(j)); return j } } catch (_) {}
  }
  throw new Error(`Wikipedia HTTP ${estado || 'sin respuesta'}`)
}
// Los tickers van en plantillas ({{NyseSymbol|MMM}}), que la lectura común quita: se dejan en claro.
const claro = s => String(s).replace(/<!--[\s\S]*?-->/g, '').replace(/\{\{\s*[A-Za-z ]+ link\|\s*([A-Z][A-Z0-9.\-]*)[^{}]*\}\}/g, '$1').replace(/\{\{\s*(?:Nyse|NYSE|Nasdaq|NASDAQ|BATS|Bats|Cboe|CboeBZX|NyseAmerican|Amex|AMEX)[A-Za-z ]*\|\s*([A-Z][A-Z0-9.\-]*)[^{}]*\}\}/g, '$1')
const fechaIso = s => { const d = new Date(N.textoPlano(s) + ' UTC'); return isNaN(d) ? null : d.toISOString().slice(0, 10) }
// La tabla de cambios: Fecha | alta | empresa | baja | empresa | motivo | (referencias). Las celdas, una por línea o separadas por ||.
function leeCambiosSp(wt0) {
  const wt = claro(wt0), ini = wt.indexOf('id="changes"'); if (ini < 0) throw new Error('no encuentro la tabla de cambios')
  const tabla = wt.slice(ini, wt.indexOf('\n|}', ini)).replace(/<ref[^>]*\/>/g, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '').replace(/<!--[\s\S]*?-->/g, ''), out = [], raras = []
  for (const f of tabla.split(/\n\|-[^\n]*/).slice(1)) {
    const c = f.split('\n').filter(l => /^\|/.test(l) && !/^\|[-}]/.test(l)).flatMap(l => l.replace(/^\|{1,2}/, '').split('||')).map(x => x.trim()); if (!c.length) continue
    const fecha = fechaIso(c[0]); if (!fecha || c.length < 5) { raras.push(f.trim().slice(0, 120)); continue }
    const t = x => N.textoPlano(x || '').replace(/-/g, '.') || null
    out.push({ fecha, alta: t(c[1]), altaEnlace: N.enlace(c[2]), altaNombre: N.textoPlano(c[2] || '') || null, baja: t(c[3]), bajaEnlace: N.enlace(c[4]), bajaNombre: N.textoPlano(c[4] || '') || null, motivo: N.textoPlano(c[5] || '') })
  }
  return { cambios: out.sort((a, b) => b.fecha.localeCompare(a.fecha)), raras }
}
// Las fotos antiguas no llevan id: su lista es la primera tabla del artículo (detrás puede ir la de cambios).
const soloLista = wt => { const t = claro(wt); if (t.includes('id="constituents"')) return t; const i = t.indexOf('{|'); return i < 0 ? t : t.slice(i, t.indexOf('\n|}', i)) }
// El ticker de la foto → el de hoy, si la empresa sigue siendo la misma (mismo historial de cotización). Solo para el contraste.
const ALIAS = { PKI: 'RVTY', UTX: 'RTX', BBT: 'TFC', HRS: 'LHX', PX: 'LIN', COH: 'TPR', PCLN: 'BKNG', FB: 'META', MYL: 'VTRS', KFT: 'MDLZ', WAG: 'WBA', GCI: 'TGNA', CBS: 'SKYD', VIAC: 'SKYD', PARA: 'SKYD', ANTM: 'ELV', WLP: 'ELV', ABC: 'COR', SYMC: 'GEN', NLOK: 'GEN', HCP: 'DOC', PEAK: 'DOC', RE: 'EG', TMK: 'GL', JEC: 'J', WLTW: 'WTW', BLL: 'BALL', FBHS: 'FBIN', DISCA: 'WBD', LB: 'BBWI', LTD: 'BBWI', CTL: 'LUMN', Q: 'Q', ACE: 'CB', MHP: 'SPGI', MHFI: 'SPGI', TSO: 'ANDV', WPI: 'AGN', ACT: 'AGN', KORS: 'CPRI', FLT: 'CPAY', FISV: 'FI', FI: 'FISV', HCN: 'WELL', WYN: 'WYND', DWDP: 'DD', LUK: 'JEF', HFC: 'DINO', CCE: 'CCEP', ADS: 'BFH', GPS: 'GAP', UA: 'UAA' }
// Filas que la tabla de Wikipedia no trae (cada una, con su motivo).
const e = (destino) => ({ destino, texto: destino })
const FALTAN = [
  { fecha: '2024-07-08', alta: 'SW', altaEnlace: e('Smurfit Westrock'), altaNombre: 'Smurfit Westrock', baja: 'WRK', bajaEnlace: e('WestRock'), bajaNombre: 'WestRock', motivo: 'Smurfit Kappa acquired WestRock: la nueva Smurfit Westrock ocupa su sitio; WRK dejó de cotizar.' },
]
// Salieron del índice y después cambiaron de ticker (misma serie de cotización): su símbolo de Yahoo de hoy.
const YAHOO = { HFC: 'DINO', GPS: 'GAP', ADS: 'BFH', FBHS: 'FBIN', LB: 'BBWI', CTL: 'LUMN', LUK: 'JEF' }
// Yahoo da a veces, con el símbolo de una empresa desaparecida, los precios de OTRA que lo usa hoy (Dell, EMC, Sandisk…), o ha borrado su
// historia (EA, comprada en 2026, solo tiene un día). Un tramo vale si sus precios cubren al menos el 60 % de las sesiones que estuvo en el
// índice. A mano, los que los cubren con otra empresa. t: { simbolo, desde, hasta, velas (en el tramo), sesiones (en el tramo) } → motivo o null.
const OTRA_EMPRESA = { 'EP|2010-01-01': 'El Paso; EP es hoy Empire Petroleum', 'GENZ|2010-01-01': 'Genzyme, comprada por Sanofi en 2011', 'DD|2010-01-01': 'el antiguo DuPont; la serie de DD es la de Dow desde antes de 2017' }
const motivoSinPrecios = t => OTRA_EMPRESA[`${t.simbolo}|${t.desde}`] ? 'sin precios: los de Yahoo son de otra empresa (' + OTRA_EMPRESA[`${t.simbolo}|${t.desde}`] + ')'
  : t.velas > 0 && t.velas >= 0.6 * t.sesiones ? null : t.velas == null ? null : `sin precios: solo ${t.velas} de ${t.sesiones} sesiones de su paso por el índice`
module.exports = { leeCambiosSp, claro, soloLista, ALIAS, FALTAN, motivoSinPrecios }
if (require.main === module && args.includes('--revisa')) (async () => {
  const filas = await N.consulta(`WITH s AS (SELECT fecha FROM public.precios_diarios WHERE simbolo = 'SPY')
SELECT m.id, m.simbolo, m.simbolo_yahoo, m.nombre, m.desde::text AS desde, m.hasta::text AS hasta,
  (SELECT count(*)::int FROM public.precios_diarios p WHERE p.simbolo = m.simbolo_yahoo AND p.fecha >= m.desde AND (m.hasta IS NULL OR p.fecha < m.hasta)) AS velas,
  (SELECT count(*)::int FROM s WHERE s.fecha >= m.desde AND (m.hasta IS NULL OR s.fecha < m.hasta)) AS sesiones
FROM public.universo_miembros m JOIN public.precios_simbolos x ON x.simbolo = m.simbolo_yahoo AND x.velas > 0 WHERE m.indice = 'SP500' ORDER BY m.simbolo;`)
  const fuera = filas.map(t => ({ ...t, m: t.sesiones ? motivoSinPrecios(t) : null })).filter(t => t.m)
  for (const t of fuera) console.log(`  ${t.simbolo} (${t.nombre}) ${t.desde} → ${t.hasta || 'hoy'}: ${t.m}`)
  const r = await N.consulta(`BEGIN; UPDATE public.universo_miembros SET excluido_motivo = NULL WHERE indice = 'SP500' AND excluido_motivo LIKE 'sin precios:%';
${fuera.map(t => `UPDATE public.universo_miembros SET excluido_motivo = ${lit(t.m)} WHERE id = ${+t.id};`).join('\n')}
SELECT count(*)::int AS tramos, count(excluido_motivo)::int AS apartados FROM public.universo_miembros WHERE indice = 'SP500'; COMMIT;`)
  console.log('Revisado:', JSON.stringify(r))
})().catch(e => { console.error('No se ha podido revisar:', e.message); process.exit(1) })
else if (require.main === module) (async () => {
  const DESDE = opcion('--desde', '2010-01-01'), hoy = new Date().toISOString().slice(0, 10), cortes = []; for (let y = +DESDE.slice(0, 4); `${y}-01-01` <= hoy; y++) cortes.push(`${y}-01-01`)
  const [h, l] = [(await api('action=parse&page=Historical_components_of_the_S%26P_500&prop=wikitext|revid')).parse, (await api('action=parse&page=List_of_S%26P_500_companies&prop=wikitext|revid')).parse]
  const actuales = N.leeComponentes(claro(l.wikitext)), { cambios, raras } = leeCambiosSp(h.wikitext)
  console.log(`Cambios: ${cambios.length} (${cambios.at(-1).fecha} → ${cambios[0].fecha}; rev. ${h.revid}) · hoy: ${actuales.size} (rev. ${l.revid}) · filas sin leer: ${raras.length}`); raras.slice(0, 8).forEach(r => console.log('  ?', r.replace(/\n/g, ' ¶ ')))
  const fotos = {}; for (const c of cortes) { const r = (await api(`action=query&titles=List_of_S%26P_500_companies&prop=revisions&rvlimit=1&rvstart=${c}T00:00:00Z&rvdir=older&rvprop=timestamp|ids|content&rvslots=main`)).query.pages[0].revisions?.[0]; const m = r ? N.leeComponentes(soloLista(r.slots.main.content)) : new Map(); if (m.size > 400) fotos[c] = m; else console.log('  sin foto', c, m.size) }
  const destinos = new Set(); for (const [, i] of actuales) destinos.add(i.destino); for (const c of cambios) for (const e of [c.altaEnlace, c.bajaEnlace]) if (e) destinos.add(e.destino); for (const f of Object.values(fotos)) for (const [, i] of f) destinos.add(i.destino)
  const can = new Map(), D = [...destinos]; for (let i = 0; i < D.length; i += 50) { const p = D.slice(i, i + 50), j = await api(`action=query&redirects=1&titles=${p.map(encodeURIComponent).join('|')}`), a = new Map((j.query.normalized || []).map(x => [x.from, x.to])), b = new Map((j.query.redirects || []).map(x => [x.from, x.to])); for (const t of p) { let x = a.get(t) || t; can.set(t, b.get(x) || x) } }
  const canon = d => can.get(d) || d, { entidades, avisos, renombres } = N.reconstruye(actuales, [...cambios, ...FALTAN].filter(c => c.fecha <= hoy), canon)
  console.log(`Entidades: ${entidades.length} · renombres: ${renombres.join(' · ')}`); avisos.filter(a => a >= DESDE).forEach(a => console.log('  ⚠', a))
  console.log('MIEMBROS cada 1 de enero: ' + cortes.map(c => `${c.slice(0, 4)} ${N.miembrosEn(entidades, c).length}`).join(' · '))
  const dis = new Map(); for (const c of cortes) { const f = fotos[c]; if (!f) continue; const rec = N.miembrosEn(entidades, c), ve = new Set(), S = new Set()
    for (const [t, i] of f) { const cn = canon(i.destino), e = rec.find(x => x.tickers.includes(t) && !ve.has(x.id)) || rec.find(x => ALIAS[t] && x.tickers.includes(ALIAS[t]) && !ve.has(x.id)) || rec.find(x => x.canon === cn && !ve.has(x.id) && !x.tickers.some(k => f.has(k))); if (e) ve.add(e.id); else S.add('foto:' + t + ' (' + cn + ')') }
    for (const e of rec) if (!ve.has(e.id)) S.add('rec:' + e.ticker + ' (' + e.canon + ')'); for (const s of S) (dis.get(s) || dis.set(s, []).get(s)).push(c.slice(0, 4)); console.log(`  ${c}: foto ${f.size}, reconstrucción ${rec.length}, distintas ${S.size}`) }
  console.log('DISCREPANCIAS (años):'); for (const [s, a] of [...dis].sort((x, y) => y[1].length - x[1].length).slice(0, args.includes('--detalle') ? 1e9 : 60)) console.log('  ', s, a.join(','))
  const errores = N.compruebaTramos(entidades, cortes, { min: 498, max: 508 }); console.log(errores.length ? '✗ ' + errores.join('\n✗ ') : '✓ Comprobaciones: 498–508 miembros cada 1 de enero, sin tramos solapados.')
  const filas = []; for (const x of entidades) for (const t of x.tramos) { if (t.hasta != null && t.hasta <= DESDE) continue
    filas.push(['SP500', x.ticker, x.tickerReutilizado ? null : (YAHOO[x.ticker] || x.ticker).replace(/\./g, '-'), x.nombre, t.desde == null || t.desde < DESDE ? DESDE : t.desde, t.hasta, t.motivo, `Wikipedia: tabla de cambios (rev. ${h.revid}) y lista actual (rev. ${l.revid})${x.tickers.length > 1 ? '; otros tickers: ' + x.tickers.filter(k => k !== x.ticker).join(', ') : ''}`]) }
  console.log(`${filas.length} tramos de ${new Set(filas.map(x => x[1])).size} valores desde el ${DESDE}`)
  if (opcion('--json')) fs.writeFileSync(opcion('--json'), JSON.stringify(filas))
  if (errores.length) process.exit(1); if (!args.includes('--guardar')) return
  // Las exclusiones a mano (excluido_motivo) se conservan en el tramo con el mismo símbolo y «desde».
  const s = await N.consulta(`BEGIN; CREATE TEMP TABLE ex ON COMMIT DROP AS SELECT simbolo, desde, excluido_motivo FROM public.universo_miembros WHERE indice = 'SP500' AND excluido_motivo IS NOT NULL;
DELETE FROM public.universo_miembros WHERE indice = 'SP500';
INSERT INTO public.universo_miembros (indice, simbolo, simbolo_yahoo, nombre, desde, hasta, motivo_salida, fuente) VALUES ${filas.map(x => '(' + x.map((y, i) => (i === 4 || i === 5) && y ? lit(y) + '::date' : lit(y)).join(', ') + ')').join(',\n')};
UPDATE public.universo_miembros u SET excluido_motivo = ex.excluido_motivo FROM ex WHERE u.indice = 'SP500' AND u.simbolo = ex.simbolo AND u.desde = ex.desde;
SELECT count(*)::int AS filas, count(excluido_motivo)::int AS excluidos FROM public.universo_miembros WHERE indice = 'SP500'; COMMIT;`)
  console.log('Escrito:', JSON.stringify(s))
})().catch(e => { console.error('El universo no ha podido construirse:', e.message); process.exit(1) })
