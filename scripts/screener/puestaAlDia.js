// scripts/screener/puestaAlDia.js — el screener se pone al día SOLO (docs/screener.md §47).
//
//   node scripts/screener/puestaAlDia.js             lo que toque (si no toca nada, termina en un segundo)
//   node scripts/screener/puestaAlDia.js --ensayo    dice qué tocaría, sin hacer nada
//   node scripts/screener/puestaAlDia.js --cuentas   hace también las cuentas aunque ya estén las de esta semana
//
// La lanza la tarea de Windows «TradingSimulator - screener» (instalaTarea.ps1) al iniciar sesión y cada hora. Cuándo toca cada cosa
// lo dice lib/screener/puestaAlDia.js; aquí se hace, con los MISMOS scripts que se lanzaban a mano y en este orden:
//   1. cuentas (una vez por semana): cargaScreener.js            2. precios de la última sesión: llenaCachePrecios.js --screener --reciente
//   3. piso técnico: cargaScreener.js --tecnico                  4. fotos semanales que falten: fotosScreener.js
// Un paso solo se da por hecho si la BASE lo confirma (casi todas las empresas con esa fecha), no por lo que diga el script.
// Si la base está apagada, no hace nada. Registro y estado: Documentos\TradingSimulator_screener\_registro.txt y _estado.json.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const { preparaEsm, RAIZ } = require('../guardian/cargaEsm')
const { sqlLocal } = require('../sqlDestino')

const CARPETA = path.join(os.homedir(), 'Documents', 'TradingSimulator_screener')
const REGISTRO = path.join(CARPETA, '_registro.txt'), ESTADO = path.join(CARPETA, '_estado.json')
const ENSAYO = process.argv.includes('--ensayo'), CUENTAS = process.argv.includes('--cuentas')
const MINIMO = 0.95   // para darlo por hecho: de las empresas que se siguen mirando, las que tienen que quedar al día

function apunta(t) {
  const l = `${new Date().toISOString().slice(0, 19).replace('T', ' ')}  ${t}`
  console.log(l)
  if (ENSAYO) return
  fs.mkdirSync(CARPETA, { recursive: true })
  fs.appendFileSync(REGISTRO, l + '\n')
}
const lee = () => { try { return JSON.parse(fs.readFileSync(ESTADO, 'utf8')) } catch (_) { return {} } }
const guarda = (e) => { if (ENSAYO) return; fs.mkdirSync(CARPETA, { recursive: true }); fs.writeFileSync(ESTADO, JSON.stringify(e, null, 1)) }

async function sql(q) {
  const r = await fetch(sqlLocal(), { method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q }) })
  const j = await r.json()
  if (!r.ok || j?.error) throw new Error(j?.error || `HTTP ${r.status}`)
  return j
}
// Un script de los de siempre, en su proceso. Devuelve { codigo, ultima } (su última línea con texto).
const corre = (script, args = []) => new Promise((si) => {
  const h = spawn(process.execPath, [path.join(RAIZ, 'scripts', script), ...args], { cwd: RAIZ, windowsHide: true })
  let cola = ''
  const suma = (b) => { cola = (cola + b).slice(-4000) }
  h.stdout.on('data', suma); h.stderr.on('data', suma)
  h.on('error', e => si({ codigo: 1, ultima: e.message }))
  h.on('close', codigo => si({ codigo, ultima: cola.trim().split(/\r?\n/).pop().trim().slice(0, 300) }))
})
// §426: el aviso de Windows del PEG esperado, una vez por cosa (la misma notificación de las alertas).
const notifica = (a) => new Promise((si) => {
  const datos = Buffer.from(JSON.stringify([{ titulo: a.titulo, texto: a.texto, abre: 'http://localhost:3000/', botones: [] }]), 'utf8').toString('base64')
  const h = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(RAIZ, 'scripts', 'alertas', 'notificacion.ps1'), '-Datos', datos], { windowsHide: true })
  h.on('error', () => si(false)); h.on('close', c => si(c === 0))
})
async function miraPeg(P) {
  const [g] = await sql("SELECT (percentile_disc(0.5) WITHIN GROUP (ORDER BY u))::text AS f FROM (SELECT max(fecha) AS u FROM public.screener_peg GROUP BY simbolo) x WHERE u > current_date - 120")
  const estado = lee(), a = P.avisoPeg({ ultimo: g?.f, avisado: estado.pegAvisado })
  if (!a || ENSAYO) return
  if (await notifica(a)) { guarda({ ...estado, pegAvisado: a.clave }); apunta(`Aviso: ${a.titulo}`) } else apunta('⚠ No ha salido la notificación del PEG: se vuelve a intentar')
}
const VIVAS = '(en_sp500 OR en_ndx OR en_listas)'
const parte = (r) => { const x = r[0]; return { bien: Number(x.bien), total: Number(x.total), vale: Number(x.total) > 0 && Number(x.bien) >= MINIMO * Number(x.total) } }

;(async () => {
  if (!sqlLocal()) { console.log('Solo con la base local (falta SUPABASE_SQL_URL en .env.local).'); return }
  try { await sql('select 1') } catch (_) { console.log('La base está apagada: nada que hacer.'); return }
  await preparaEsm()
  const P = require('../../lib/screener/puestaAlDia')
  const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/SPY?interval=1h&range=5d', { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Accept: 'application/json' } })
  if (!r.ok) throw new Error(`Yahoo HTTP ${r.status}`)
  const sesion = P.sesionObjetivo((await r.json())?.chart?.result?.[0])
  let estado = lee()
  if (CUENTAS) estado = { ...estado, cuentas: null, intentos: { ...(estado.intentos || {}), cuentas: null } }
  const toca = P.queToca({ estado, sesion })
  if (ENSAYO) { console.log('Última sesión:', sesion, '· estado:', JSON.stringify(estado), '· toca:', JSON.stringify(toca)); return }
  if (!toca.cuentas && !toca.precios) { await miraPeg(P); console.log(`Nada que hacer: cuentas del ${estado.cuentas}, precios del ${estado.precios}.`); return }
  let tecnicoHecho = false
  const t0 = Date.now(), seg = () => Math.round((Date.now() - t0) / 1000)

  if (toca.cuentas) {
    estado = P.sumaIntento(estado, 'cuentas'); guarda(estado)
    const x = await corre('cargaScreener.js')
    const c = parte(await sql(`SELECT count(*) FILTER (WHERE actualizada > now() - interval '3 hours') AS bien, count(*) AS total FROM public.screener_empresas WHERE ${VIVAS}`))
    if (x.codigo === 0 && c.vale) { estado = { ...estado, cuentas: new Date().toISOString().slice(0, 10) }; guarda(estado); apunta(`Cuentas: ${c.bien} de ${c.total} empresas (${seg()} s)`) }
    else apunta(`✗ Cuentas: no se han podido cargar (${c.bien} de ${c.total}; ${x.ultima})`)
  }
  if (toca.precios) {
    estado = P.sumaIntento(estado, 'precios'); guarda(estado)
    const x = await corre('llenaCachePrecios.js', ['--screener', '--reciente', '--hasta-sesion', sesion, '--pausa', '200'])
    const c = parte(await sql(`SELECT count(*) FILTER (WHERE p.ultima_fecha >= '${sesion}') AS bien, count(*) AS total FROM public.screener_empresas e LEFT JOIN public.precios_simbolos p USING (simbolo) WHERE ${VIVAS}`))
    // Yahoo a veces tarda en dar la última vela de algunos valores: con la mayoría se sigue adelante, y el paso solo se da por hecho con
    // casi todos (si no, se vuelve a intentar a la hora siguiente; los que ya la tienen se saltan).
    if (c.bien < 0.5 * c.total) apunta(`✗ Precios del ${sesion}: solo ${c.bien} de ${c.total} (${x.ultima})`)
    else {
      const y = await corre('cargaScreener.js', ['--tecnico'])
      const d = parte(await sql(`SELECT count(*) FILTER (WHERE tecnico->>'fecha' >= '${sesion}') AS bien, count(*) AS total FROM public.screener_empresas WHERE ${VIVAS}`))
      if (d.bien < Math.min(c.bien, MINIMO * d.total) * 0.98) apunta(`✗ Piso técnico del ${sesion}: solo ${d.bien} de ${d.total} (${y.ultima})`)
      else {
        tecnicoHecho = true
        if (c.vale) { estado = { ...estado, precios: sesion }; guarda(estado) }
        apunta(`Precios del ${sesion}: ${c.bien} de ${c.total} empresas (${seg()} s)${c.vale ? '' : '; a las demás Yahoo aún no les da esa vela: se vuelve a intentar'}`)
      }
    }
  }
  // §47: si la carga de la semana se quedó sin PEG esperado (Yahoo a ratos no lo da), se vuelve a preguntar una vez al día.
  if (tecnicoHecho) {
    const [g] = await sql("SELECT (max(leido) < now() - interval '7 days') AS viejo FROM public.screener_peg")
    if (g?.viejo) { const x = await corre('cargaScreener.js', ['--peg']); apunta(`${x.codigo === 0 ? '' : '⚠ '}${x.ultima}`) }
  }
  if (tecnicoHecho && !P.queToca({ estado, sesion }).faltanCuentas) {
    const x = await corre('fotosScreener.js')
    apunta(x.codigo === 0 ? `Fotos: ${x.ultima}` : `✗ Fotos: ${x.ultima}`)
  }
  await miraPeg(P)
})().catch(e => { apunta(`✗ ERROR: ${e.message}`); process.exitCode = 1 })
