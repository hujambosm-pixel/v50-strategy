// scripts/comprobaciones/alertas-notificacion.js — §377: a dónde lleva la notificación de Windows de las alertas
// (lib/alertas/notificacion.js) y que notificacion.ps1 se lee sin errores. Casos a mano. La corre comunes.sh; termina en 0 si todo bien.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'x'
const C0 = require('./cargador'), R = C0.RAIZ, path = require('path'), { spawnSync } = require('child_process')
let fallos = 0
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'MAL '} ${m}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const N = require(R + '/lib/alertas/notificacion.js')
  // 1) Un valor → su gráfico, sin botones.
  const uno = N.enlacesAviso({ simbolos: ['FEIM'] })
  ok(uno.abre === 'http://localhost:3000/?valor=FEIM' && uno.botones.length === 0, `un valor: abre su gráfico (${uno.abre}), sin botones`)
  // 2) Dos valores → la pestaña «Alertas» y «Ver V», «Ver MA».
  const dos = N.enlacesAviso({ simbolos: ['V', 'MA', 'V'] })
  ok(dos.abre === 'http://localhost:3000/?alertas=1' && dos.botones.map(b => b.texto).join('|') === 'Ver V|Ver MA', `dos valores: abre «Alertas» y botones ${dos.botones.map(b => b.texto).join(', ')}`)
  // 3) Cinco valores → 3 botones + «Ver todos».
  const cinco = N.enlacesAviso({ simbolos: ['A', 'B', 'C', 'D', 'E'] })
  ok(cinco.botones.map(b => b.texto).join('|') === 'Ver A|Ver B|Ver C|Ver todos' && cinco.botones[3].url === N.URL_ALERTAS, 'cinco valores: Ver A, B, C y «Ver todos»')
  // 4) Símbolos raros, bien escritos en el enlace; y la app los lee igual.
  ok(N.urlValor('^GSPC') === 'http://localhost:3000/?valor=%5EGSPC' && N.destinoDeUrl('?valor=%5EGSPC').valor === '^GSPC', '^GSPC va y vuelve')
  ok(N.destinoDeUrl('?valor=san.mc').valor === 'SAN.MC', 'SAN.MC (en mayúsculas)')
  ok(N.destinoDeUrl('?alertas=1').alertas === true && N.destinoDeUrl('') === null && N.destinoDeUrl('?valor=<script>') === null, '?alertas=1, nada y un valor raro (no se abre)')
  // 5) Más de 3 avisos → uno que los resume, con todos sus valores (3 botones + «Ver todos»).
  const av = ['A', 'B', 'C', 'D'].map(s => ({ titulo: `${s}: toca`, texto: 't', simbolos: [s] }))
  const r = N.paraNotificar(av, 3)
  ok(r.length === 1 && r[0].titulo === 'Han saltado 4 alertas' && r[0].botones.length === 4, `4 avisos: uno que resume (${r[0]?.titulo}, ${r[0]?.botones.length} botones)`)
  const r2 = N.paraNotificar(av.slice(0, 2), 3)
  ok(r2.length === 2 && r2[0].abre.endsWith('?valor=A') && r2[1].abre.endsWith('?valor=B'), 'dos avisos: dos notificaciones, cada una a su valor')
  ok(N.listaCorta(['V', 'MA', 'NVDA', 'AAPL', 'MSFT']) === 'V, MA, NVDA y 2 más', 'lista corta: ' + N.listaCorta(['V', 'MA', 'NVDA', 'AAPL', 'MSFT']))
  // 6) notificacion.ps1 se lee sin errores de PowerShell (sin mostrar nada).
  const ps1 = path.join(R, 'scripts', 'alertas', 'notificacion.ps1')
  const p = spawnSync('powershell.exe', ['-NoProfile', '-Command', `$e=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('${ps1}',[ref]$null,[ref]$e);$e.Count`], { encoding: 'utf8' })
  ok(p.status === 0 && String(p.stdout).trim() === '0', `notificacion.ps1 sin errores de sintaxis (${String(p.stdout).trim() || p.stderr})`)
  console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
