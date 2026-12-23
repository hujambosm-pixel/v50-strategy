' scripts/screener/puestaAlDia.vbs
'
' Lanza puestaAlDia.js SIN VENTANA (la tarea programada llama a wscript.exe con este archivo). Ver docs/screener.md, apartado 47.

Set fso = CreateObject("Scripting.FileSystemObject")
carpeta = fso.GetParentFolderName(WScript.ScriptFullName)
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = carpeta
' 0 = ventana oculta; True = espera a que termine.
codigo = sh.Run("node """ & carpeta & "\puestaAlDia.js""", 0, True)
WScript.Quit codigo
