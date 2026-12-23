// scripts/comprobaciones/combinacionesSeguridad.js — la seguridad de backtesting_combinaciones (docs/builder.md §426) contra la base de
// VERDAD. No va en comunes.sh. Uso: node scripts/comprobaciones/combinacionesSeguridad.js
// Dos usuarios simulados y anon, en una transacción que SIEMPRE se deshace: ni un usuario ni una fila se quedan.
const path = require('path'), fs = require('fs'), crypto = require('crypto')
const { consulta } = require('../universoNasdaq100')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, '..', '..', '.env.local'), 'utf8').split(/\r?\n/).filter(l => /^[A-Z_]+=/.test(l)).map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')] }))
const A = crypto.randomUUID(), B = crypto.randomUUID(), lit = (s) => `'${String(s).replace(/'/g, "''")}'`, TB = 'public.backtesting_combinaciones'
const prueba = (nombre, cuerpo, espera) => `
  BEGIN ${cuerpo}; GET DIAGNOSTICS filas = ROW_COUNT; res := res || jsonb_build_object('n', ${lit(nombre)}, 'r', 'filas:' || filas, 'e', ${lit(espera)});
  EXCEPTION WHEN OTHERS THEN res := res || jsonb_build_object('n', ${lit(nombre)}, 'r', 'error:' || SQLSTATE, 'e', ${lit(espera)}); END;`
const como = (u) => u ? `PERFORM set_config('role', 'authenticated', true); PERFORM set_config('request.jwt.claims', '{"sub":"${u}","role":"authenticated"}', true);`
  : `PERFORM set_config('role', 'anon', true); PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);`
const upsert = (c, f) => `INSERT INTO ${TB} (clave, fila) VALUES (${lit(c)}, ${lit(f)}::jsonb) ON CONFLICT (user_id, clave) DO UPDATE SET clave = EXCLUDED.clave, fila = EXCLUDED.fila`
;(async () => {
  const q = `DO $prueba$
DECLARE filas bigint; res jsonb := '[]'::jsonb; v text;
BEGIN
  INSERT INTO auth.users (id, aud, role, email) VALUES ('${A}', 'authenticated', 'authenticated', 'a-${A}@prueba.invalid'), ('${B}', 'authenticated', 'authenticated', 'b-${B}@prueba.invalid');
  ${como(A)}
  ${prueba('A guarda una combinación', upsert('e1|ndx_todo', '{"r":[1,2,3]}'), 'filas:1')}
  ${prueba('A la enciende', `UPDATE ${TB} SET en_hoy = true WHERE clave = 'e1|ndx_todo'`, 'filas:1')}
  ${prueba('A la vuelve a calcular', upsert('e1|ndx_todo', '{"r":[4,5,6]}'), 'filas:1')}
  SELECT en_hoy::text || (fila->'r'->>0) INTO v FROM ${TB};
  res := res || jsonb_build_object('n', 'sigue encendida y con las cifras nuevas', 'r', v, 'e', 'true4');
  ${prueba('no admite algo que no sea un objeto', upsert('e2|x', '[]'), 'error:23514')}
  ${prueba('no admite una clave sin lista', upsert('e2x', '{}'), 'error:23514')}
  ${prueba('no admite más de 64 KB', `INSERT INTO ${TB} (clave, fila) VALUES ('e3|x', jsonb_build_object('a', repeat('x', 70000)))`, 'error:23514')}
  ${prueba('A no puede crear una fila a nombre de B', `INSERT INTO ${TB} (user_id, clave, fila) VALUES ('${B}', 'e1|x', '{}')`, 'error:42501')}
  ${como(B)}
  ${prueba('B no ve nada', `PERFORM 1 FROM ${TB}`, 'filas:0')}
  ${prueba('B no cambia lo de A', `UPDATE ${TB} SET en_hoy = false WHERE user_id = '${A}'`, 'filas:0')}
  ${prueba('B no se apropia de lo de A', `UPDATE ${TB} SET user_id = '${B}'`, 'error:42501')}
  ${prueba('B no borra lo de A', `DELETE FROM ${TB} WHERE user_id = '${A}'`, 'filas:0')}
  ${como(A)}
  ${prueba('lo de A sigue ahí y lo puede borrar', `DELETE FROM ${TB}`, 'filas:1')}
  ${como(null)}
  ${prueba('anon no lee', `PERFORM 1 FROM ${TB}`, 'error:42501')}
  ${prueba('anon no crea', upsert('e1|x', '{}'), 'error:42501')}
  ${prueba('anon no cambia', `UPDATE ${TB} SET en_hoy = true`, 'error:42501')}
  ${prueba('anon no borra', `DELETE FROM ${TB}`, 'error:42501')}
  RAISE EXCEPTION 'RESULTADO:%', res;   -- se deshace TODO, a propósito
END $prueba$;`
  let txt = ''
  try { await consulta(q) } catch (e) { txt = String(e.message || e) }
  const m = txt.match(/RESULTADO:(\[.*\])/s)
  if (!m) { console.error('No llegó el resultado:', txt.slice(0, 500)); process.exitCode = 2; return }
  for (const x of JSON.parse(m[1].replace(/\\"/g, '"'))) ok(x.r === x.e, `${x.n} (${x.r})`)
  const [quedan] = await consulta(`SELECT (SELECT count(*) FROM auth.users WHERE id IN ('${A}', '${B}'))::int AS u, (SELECT count(*) FROM ${TB} WHERE user_id IN ('${A}', '${B}'))::int AS f`)
  ok(quedan.u === 0 && quedan.f === 0, 'la transacción se ha deshecho: ni un usuario ni una fila')
  const h = { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, url = `${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/backtesting_combinaciones`
  const r = await fetch(url, { headers: h }), w = await fetch(url, { method: 'POST', headers: h, body: '{"clave":"e1|x","fila":{}}' })
  ok([401, 403].includes(r.status) && [401, 403].includes(w.status), `por HTTP, la clave anon ni lee ni escribe (HTTP ${r.status} y ${w.status})`)
  console.log(fallos ? `combinacionesSeguridad: ${fallos} fallos` : 'combinacionesSeguridad: todas bien')
  process.exitCode = fallos ? 1 : 0
})().catch(e => { console.error('ERROR', e.message || e); process.exitCode = 2 })
