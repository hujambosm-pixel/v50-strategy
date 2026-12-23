# scripts/screener/instalaTarea.ps1
#
# Crea (o rehace) la tarea programada de Windows "TradingSimulator - screener" (docs/screener.md, apartado 47):
#   - al iniciar sesion (10 minutos despues, para que Docker haya arrancado) y cada hora;
#   - lanza puestaAlDia.vbs (sin ventana), que solo trabaja si toca y si la base local esta encendida.
# Es del usuario que la instala, sin permisos de administrador.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\screener\instalaTarea.ps1           crea o rehace
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\screener\instalaTarea.ps1 -Quitar   la quita

param([switch]$Quitar)

$nombre = 'TradingSimulator - screener'
$vbs = Join-Path $PSScriptRoot 'puestaAlDia.vbs'
$usuario = "$env:USERDOMAIN\$env:USERNAME"

if (Get-ScheduledTask -TaskName $nombre -ErrorAction SilentlyContinue) {
  Unregister-ScheduledTask -TaskName $nombre -Confirm:$false
}
if ($Quitar) { Write-Output "Tarea quitada: $nombre"; exit 0 }

$accion = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$vbs`"" -WorkingDirectory $PSScriptRoot
$alEntrar = New-ScheduledTaskTrigger -AtLogOn -User $usuario
$alEntrar.Delay = 'PT10M'
$cadaHora = New-ScheduledTaskTrigger -Once -At (Get-Date).Date.AddMinutes(20) -RepetitionInterval (New-TimeSpan -Hours 1)
$ajustes = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Hours 2) -MultipleInstances IgnoreNew
$quien = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $nombre -Action $accion -Trigger @($alEntrar, $cadaHora) -Settings $ajustes -Principal $quien `
  -Description 'Pone al dia el screener de Trading Simulator (scripts/screener/puestaAlDia.js): precios cada dia y cuentas cada semana. Si la base local esta apagada, no hace nada.' | Out-Null

$t = Get-ScheduledTask -TaskName $nombre
Write-Output "Tarea creada: $nombre ($($t.State)); proxima: $((Get-ScheduledTaskInfo -TaskName $nombre).NextRunTime)"
