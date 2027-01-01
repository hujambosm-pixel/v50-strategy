# Builder guiado — inventario y plan

Documento de trabajo (V9.1034, 22/10/2026). El Builder une la creación y la prueba de estrategias en tres pasos:
**1 Crear la estrategia → 2 Probarla contra el azar → 3 Convertirla en plan.** Se construye en tres tandas; este documento
recoge primero lo que hay hoy en la app y después el plan.

---

## 1. Inventario de las pantallas actuales

La navegación principal es la columna de iconos de la izquierda (`pages/index.js`, lista de secciones `sidePanel`):

| Sección | Qué es | Dónde vive |
|---|---|---|
| Estrategias (`config`) | La lista de estrategias (todas: code_js y del editor, con la marca «editor»), el gráfico del activo con el backtest de la estrategia elegida, sus parámetros y filtros. Un clic en una estrategia abre su panel de edición (`components/StrategyEditorPanel.js`): código, parámetros, notas; si es del editor, la regla en castellano y «Abrir en el Editor». «+ Crear estrategia» abre ese mismo panel vacío (el «editor clásico»: escribir code_js) | `pages/index.js` (lista, `openEditStr`, `newStrategy`), `components/StrategyEditorPanel.js` |
| Editor (`editor`) | El editor visual, con tres modos: **Estrategia de un activo** (formularios de parámetros, entrada, filtro de mercado, stops y salidas; plantillas en blanco, 1 V50 y 23; diagrama; la regla en castellano; validación; Guardar, Guardar como nueva, Probar en backtest, Exportar a code_js), **Cartera (QQQ + ETF)** (la regla de una cartera sobre las plantillas de CARTERA_1–3; ejecutar en el laboratorio de cartera) y **Lotes** (declarar y congelar lotes de variantes en `editor_lotes`, ejecutarlos con la prueba A / B del multibacktest y el **laboratorio con calibración**; «Copiar para Claude») | `components/EditorPanel.js`, `EditorCartera.js`, `EditorLotes.js`, `DiagramaEditor.js`; `lib/editor/*` |
| Alertas, Watchlist, Fundamentals | Alarmas y condiciones, listas de valores, ficha fundamental | — (fuera del Builder) |
| Backtesting (`multi`) | El multibacktest: varias estrategias o una sobre una lista o el universo dinámico del Nasdaq-100; modos de reparto; la prueba contra el azar de la cartera (A / B) | `pages/index.js`, `components/AzarCarteraPanel.js`, `components/backtesting/*` (el panel izquierdo, §76) |
| Optimización | Rejilla de parámetros, robustez, walk-forward, azar | `components/OptimizacionPanel.js` |
| **Laboratorio** | Ver §1.1 (**eliminado en §75**) | ~~`components/LaboratorioPanel.js`~~ |
| **Lab. cartera** | Ver §1.2 (**eliminada en §74**) | ~~`components/CarteraPanel.js`~~ |
| TradeLog, Risk Mgmt | El diario real (con aportaciones) y la gestión del riesgo | — (fuera del Builder) |

### 1.1 Laboratorio (señales, salidas y estrategias del catálogo)

> **Eliminado** (05/11/2026, §75): la pantalla, el modo «Lotes» del Editor, su motor, sus lotes y sus pruebas guardadas. La idea vuelve más adelante como «Explorar ingredientes» dentro de Estrategias.

Qué hace: prueba combinaciones del catálogo de señales en los miembros del Nasdaq-100 frente al azar, y lleva el registro
de TODO lo que se prueba (`lab_pruebas`) y los lotes oficiales congelados en el código (LOTE_1, LOTE_2, LOTE_3).
Botones y opciones:
- **Probar:** Entradas / Salidas / Estrategias (tres constructores):
  - *Entradas* (LOTE_1): un disparador y filtros del catálogo, salida fija a N velas.
  - *Salidas* (LOTE_2): entradas al azar (las del lote) o, en las exploratorias, un disparador; una salida del catálogo con
    su tope de tiempo.
  - *Estrategias* (LOTE_3): entrada (disparador y filtros) + salida, frente a la misma estrategia al azar.
- **Velas:** diarias o semanales; periodos (añadir y quitar); la regla en castellano; etiqueta Oficial / Exploratoria (por
  la huella); **▶ Ejecutar prueba** (un periodo por petición, con progreso).
- Resultado: tablas por periodo, por año y por activo, percentil frente al azar, veredicto (con el criterio y la
  calibración del lote), **📋 Copiar para Claude**.
- Lotes: tabla del estado de cada elemento de LOTE_1–3 («Ejecutar pendientes», «Copiar lote completo»), y el historial de
  pruebas registradas (abrir una, ponerla en el constructor).
**Encaja en el paso 2** (Probarla contra el azar): es el mismo tipo de prueba que el laboratorio del editor (que ya reutiliza
su «estrategia al azar» y su calibración). No se toca en estas tandas.

### 1.2 Lab. cartera

> **Eliminada** (05/11/2026, §74): la pantalla, su modo en el Editor y sus pruebas guardadas. Su motor (`lib/laboratorioCartera.js`) sigue: lo usan los planes.

Qué hace: la máquina de estados de una cartera de QQQ + un ETF apalancado (CARTERA_1–3) frente a comprar y mantener, la
mezcla 50/50 y el azar, con impuestos y costes.
Botones y opciones:
- Pestañas **Probar** y **Explorar**.
- *Probar*: la regla (la de Sergi, la simple, la mezcla fija con su rebalanceo, el filtro de tendencia con su media,
  evaluación diaria o semanal y alcance), la caída y la ventana, el ETF (QLD, TQQQ o los sintéticos ×2 / ×3), el cálculo
  (1, el de los lotes; 2, con impuestos en caja y costes por operación), etiqueta Oficial / Exploratoria, **Ejecutar**; el
  resultado (curva frente a las referencias, medidas, ciclos, impuestos, azar y calibración), «Copiar para Claude»; el
  estado de los lotes CARTERA_1–3 («Ejecutar pendientes», «Copiar lote completo») y el historial.
- *Explorar*: curva de riesgo, mapa de sensibilidad, prueba de estrés 1999–2025 con sintéticos (con su validación frente
  a QLD y TQQQ) y mapa de la media.
**Encaja en el paso 3** (Convertirla en plan): es la base del motor de planes (`lib/planes/`, que reutiliza su máquina de
estados). No se toca en estas tandas.

### 1.3 Lo que el Builder usa de lo que ya existe

- Estrategias: la tabla `strategies` (code_js o `definition` del editor) y el editor visual de hoy.
- Lotes: `editor_lotes` (lotes de estrategias del editor y, con `tipo: 'planes'`, de planes).
- Registro: `lab_pruebas` (`editorLote` = prueba A / B de un lote; `editorCalibracion` y `editorLab` = el laboratorio con
  calibración; `planLote` = un lote de planes).
- Planes: el motor (`lib/planes/`) y sus rutas (`/api/plan`, `/api/planes-lote`), sin pantalla todavía.

---

## 2. Plan en tres tandas

| Tanda | Qué | Notas |
|---|---|---|
| **1** | Pestaña **Builder** (la primera de la navegación): la barra de los 3 pasos (indicativa), el recuadro «Siguiente paso» («Empezar en blanco»), cuatro plantillas de estrategia y **Mi trabajo** (todas las estrategias y lotes con paso, estado, resultado y «qué toca ahora»). Abre el editor visual de hoy; enlace al «Editor clásico» | Nada existente se borra; ningún motor se toca |
| 2 | **Confirmar y probar**: la prueba guiada que encadena congelar → calibrar → ejecutar → veredicto (el laboratorio con calibración del modo Lotes), paso a paso y con lo que significa cada resultado | Aquí se integrará el Laboratorio |
| 3 | **Editor por tarjetas**: la estrategia en tarjetas (entrada, filtros, salida, stops) en lugar de formularios largos | Más adelante, «Convertirla en plan» con el Lab. cartera y el motor de planes |

---

## 3. Tanda 1 — detalle

- **Barra de pasos**: Crear la estrategia / Probarla contra el azar / Convertirla en plan; en la tanda 1 resalta el paso 1
  y solo indica.
- **Siguiente paso**: una frase de qué toca hacer y el botón principal «Empezar en blanco» (abre el editor visual con la
  plantilla en blanco).
- **Plantillas** (cada una con su regla en una frase; «Usar esta plantilla» abre el editor visual con una COPIA nueva
  rellenada, que se guarda al pulsar Guardar):
  1. *Comprar retrocesos*: cierre > SMA 200 y RSI de 2 < 10; vende cuando el cierre supera la SMA 5 = la definición de
     «Retroceso líderes RSI2».
  2. *Rupturas*: cierre > máximo de los 100 días anteriores y volumen > su media de 20; stop del 8 %.
  3. *Seguir la tendencia*: la EMA 10 cruza por encima de la EMA 50; vende cuando cruza por debajo.
  4. *Filtro de mercado* (solo opera si QQQ > SMA 200; se añade a otra estrategia): **desactivada**. El editor de hoy pone
     el filtro de mercado DENTRO de una estrategia (sección «Filtro de mercado»), no como pieza suelta que se añada a otra.
     Mientras no exista esa pieza, la tarjeta lo explica: abre tu estrategia y activa el filtro (QQQ, SMA 200).
- **Mi trabajo**: ver §4.
- **Editor clásico**: enlace discreto a «Estrategias» con el panel de «+ Crear estrategia» (code_js), sin cambios.

## 4. Mi trabajo: de dónde sale cada dato

Una fila por estrategia activa (code_js y del editor) y una por lote congelado. Sin tablas nuevas: `strategies`,
`editor_lotes` y `lab_pruebas`.
- **Unión estrategia ↔ lote**: una variante de un lote es una COPIA de la definición con sus valores; se reconoce por la
  huella (la de la definición con sus valores: `huellaDefinicion`). Si la estrategia se cambió después de congelar el lote,
  su huella ya no coincide y la fila no lo enlaza (lo correcto: el lote probó otra cosa).
- **Paso**: 1 si la estrategia no está en ningún lote; 2 si alguna variante de un lote es ella (o es un lote de
  estrategias); 3, los lotes de planes. Las estrategias aún no pasan al 3 (los planes no tienen pieza «estrategia»).
- **Estado** (fiable):
  - *Borrador*: estrategia del editor cuya definición no valida.
  - *Guardada*: estrategia guardada que no está en ningún lote (todas las de code_js).
  - *Congelada*: en un lote aún sin ejecutar.
  - *Supera al azar* / *No supera al azar*: el último veredicto. Si hay laboratorio con calibración (`editorLab` y
    `editorCalibracion` de su huella), manda ese (pasa / no pasa; «Sin veredicto» si la calibración no la acepta); si solo
    hay la prueba A / B del lote (`editorLote`), el de esa (supera al azar en todos los periodos o no).
  - *Calibrando…*: NO se puede saber desde la base (la calibración corre en el navegador y solo se guarda al terminar):
    no se muestra; mientras corre, se ve en el modo Lotes.
- **Resultado**: el resumen del último veredicto (prueba A / B por periodo, laboratorio por periodo y la calibración).
- **Orden**: primero las del editor y los lotes; después las de código.
- **Qué toca ahora**: Terminarla (borrador) · Probarla contra el azar (declarar un lote en el modo Lotes) · Ejecutar el lote ·
  Calibrar y probar en el laboratorio · Convertirla en plan (el paso 3, todavía sin pantalla: se dice) · Revisar la
  estrategia. Las de code_js: «Abrir» (donde se abren hoy) y, para probarlas contra el azar, el multibacktest.

## 5. Estado de la tanda 1 (V9.1035)

Hecho: pestaña **Builder** (la primera de la navegación, a ancho completo), `components/BuilderPanel.js`,
`lib/builder/plantillas.js` y `lib/builder/miTrabajo.js`. El editor visual recibe `abrir` (abre el modo Lotes con un lote
elegido); nada más cambia en él. Plantillas: «Comprar retrocesos» (misma huella que «Retroceso líderes RSI2»), «Rupturas» y
«Seguir la tendencia» funcionan; «Filtro de mercado», desactivada (ver §3). Con los datos reales, «Mi trabajo» da 80 filas
(78 estrategias y 2 lotes); «Retroceso líderes RSI2» sale en el paso 2, unida a RETROCESOS_1 por su huella.
Estados fiables: Borrador, Guardada, Congelada, Supera / No supera al azar y Sin veredicto (de editor_lotes y lab_pruebas).
No fiable y por eso no se muestra: «Calibrando…». Las estrategias de código no tienen veredicto registrado (su prueba contra el
azar del multibacktest no se guarda): salen como «Guardada».

## 6. Tanda 1b: el aspecto del boceto (V9.1036)

Solo estilo y textos del Builder. Un único sitio de estilo, `lib/builder/estilo.js` (tokens `B`, chips de estado `CHIPS` y
estilos montados `S`), para reutilizarlo después en el Laboratorio y el Lab. cartera: letra Inter (con system-ui, Segoe UI…
de respaldo: la app no carga Inter, así que se ve la del sistema salvo que esté instalada), base 14 px, los colores del
boceto, radios 12 / 8 px y 16 px de aire. Pasos con subtítulo; «Siguiente paso» azul con el único botón verde («Empezar en
blanco»); títulos de sección en blanco con su línea explicativa; plantillas con barra verde, la regla en un recuadro con las
partes clave en negrita (`regla` en lib/builder/plantillas.js, con `**`), «Como «…»» y el detalle tras «Ver detalle»;
«Mi trabajo» con chips de estado, resultado en texto normal, acción en azul y el filtro «Editor y lotes / Código / Todo» (por
defecto, «Editor y lotes»). El resto de la app no cambia de letra ni de colores.

## 7. Tanda 1c (V9.1037)

«Mi trabajo» sin el enlace «Actualizar»: se vuelve a leer la base cada vez que el Builder pasa a verse (al entrar en la pestaña
o al volver del editor; la página le pasa `visible`), sin enseñar «Cargando» y sin recalcular si no hay nada nuevo (la firma de
los lotes y las pruebas, `firmaDatos`). Las estrategias llegan de la página, que las recarga al guardar. Los botones del filtro
dicen cuántas filas hay: «Editor y lotes (N)», «Código (N)», «Todo (N)»; «Todo» = las dos, en el orden de siempre (editor y
lotes arriba, código debajo).

## 8. Tanda 2: el paso 2, «Probarla contra el azar» (V9.1038)

Una pantalla del propio Builder (`components/BuilderPrueba.js`, con el estilo de `lib/builder/estilo.js` y el paso 2 activo).
El usuario solo confirma qué se prueba; lo demás va solo y en orden. La lógica, en `lib/builder/pruebaGuiada.js`: lo MISMO que
hace el modo Lotes del editor (congelar, prueba A / B del lote, calibración y laboratorio), copiado sin cambios para no depender
de esa pantalla; guarda lo mismo en `editor_lotes` y `lab_pruebas`, así que «Mi trabajo», el modo Lotes y «Copiar lote completo»
lo leen igual. Sin motores, validación ni huellas nuevos; sin tablas nuevas.
- **Título** «¿Gana «nombre» por algo más que suerte?» y **«Qué se prueba»** (`textoQueSePrueba`, sale de la configuración):
  la prueba del lote (N valores del Nasdaq-100 por regla, periodos, 500 copias, ≥ 95 % en todos) y el laboratorio (todos los
  miembros del Nasdaq-100, calibrado en 50 mercados inventados).
- **Tarjeta A** «Confirma qué vas a probar»: variantes (la estrategia de la que vienes; «+ Añadir variante» con las guardadas
  del editor), valores (Nasdaq-100 momentum / volatilidad × 10 / 20 / 30; por defecto momentum 30), periodos (2016–2020 y
  2021–2025), nombre propuesto y editable, el aviso de por qué no se puede cambiar después, los errores junto a su campo y el
  único botón verde «Confirmar y probar». Lo común es el de un lote nuevo del modo Lotes (concentrado, 4 posiciones por fuerza
  relativa, diario, 10 000, 500 simulaciones). Solo velas diarias: una estrategia semanal lo dice y no deja confirmar.
- **Tarjeta B** «La app lo hace sola», cuatro etapas (Pendiente / En marcha con barra / Hecho / Error): 1 congelar (si ya
  estaba congelado lo mismo, se sigue con ese); 2 calibrar (solo las variantes sin calibración; si ya la tienen, «se salta»;
  mientras corre: «No cierres esta página; tarda unos minutos»); 3 comparar con el azar (la prueba del lote y el laboratorio,
  periodo a periodo; solo lo que falte); 4 veredicto. Se encadenan solas.
- **Reanudar**: lo hecho se lee de la base (`leeHecho`: el lote en editor_lotes; en lab_pruebas, la ejecución del lote por su
  hash, la calibración por la huella de la variante y su versión, y el laboratorio por la huella con los mismos periodos). Si
  falta algo, «Continuar» sigue desde la primera etapa pendiente. Lo que se corta a medias (una calibración o una prueba del
  lote sin terminar) no se guarda y se repite entera.
- **Veredicto**: la regla de «Mi trabajo» (`veredictoVariante`): con laboratorio y calibración, manda el laboratorio (pasa,
  no llega o sin veredicto si la calibración no la acepta); sin calibración, la prueba del lote.
- **Resultados**: por variante y periodo, «Gana a X % de las copias» (el percentil de la prueba que decide; con el
  laboratorio, también el del lote en pequeño), CAGR y caída máxima (de la prueba del lote) y el chip Pasa / No llega; debajo,
  el veredicto en una frase. Un solo «Copiar para Claude» (el texto de «Copiar lote completo»).
- **Siguiente paso**: si pasa, «Convertirla en plan» (próximamente); si no, «Volver al paso 1» y «Crear prueba nueva con otra
  variante».
- **Lotes existentes** (PRUEBA_EDITOR_1, RETROCESOS_1…): se abren aquí en solo lectura con sus etapas y resultados.
  RETROCESOS_1 sale completo; PRUEBA_EDITOR_1 tiene la prueba del lote pero ni calibración ni laboratorio, así que ofrece
  «Continuar» (solo corre si se pulsa).
- **Mi trabajo**: «Probarla contra el azar», «Calibrar y probar en el laboratorio», «Continuar la prueba», «Ver el resultado» y
  «Revisar la prueba» abren esta pantalla (una estrategia fuera de lotes, para confirmar; si no, su lote). Las de código: «—»
  con una nota (no entran en la prueba guiada). Pulsar el nombre sigue abriendo el editor, el código o el modo Lotes. El modo
  Lotes y el Laboratorio no cambian.

### Tanda 2b (V9.1039): retoques del paso 2 (solo presentación y ayuda)

- **Al terminar, resultados arriba**: con el veredicto hecho (también los lotes en solo lectura), debajo del título van
  «Resultados» y «Siguiente paso»; «Qué se prueba», «Lo que se confirmó» y «La app lo hace sola» quedan en un único plegable
  cerrado, «Ver qué se probó y cómo». Mientras la prueba no ha terminado, el orden de siempre.
- **Chips**: en cada fila, «≥ 95 en este periodo» (verde) o «< 95 en este periodo» (gris). «Pasa» / «No llega» solo en el
  veredicto final, como chip grande junto a su frase.
- **Fechas**: los periodos se escriben como dd/mm/aaaa (`components/CampoFecha.js`, el del Laboratorio); lo guardado sigue en
  ISO, así que el lote y su huella son los mismos. Una fecha imposible o un fin anterior al inicio: error junto al campo y
  «Confirmar y probar» desactivado.
- **QQQ sin hacer nada**: columna con el CAGR y la caída máxima de QQQ comprar y mantener de la misma ejecución del lote
  (`refs.qqq`, lo que el texto copiado llama «B&H QQQ»). Un lote sin ello guardado: «—». Solo informativa.
- **Aviso** junto a «Crear prueba nueva con otra variante»: probar muchas variantes hasta que una pase hace que alguna pase por
  suerte.
- **Ayuda**: los textos en `lib/builder/ayuda.js`; el «?» (`components/BuilderAyuda.js`, se abre al pasar el ratón o al
  tocarlo y se cierra al tocar fuera) junto a «Gana a … de las copias», CAGR, caída máxima, QQQ, la calibración, Pasa / No llega
  y «laboratorio · lote»; y el plegable «Cómo leer estos resultados» con todos los textos.

### Tanda 2c (V9.1040): nombres claros y explicaciones de las pruebas (solo textos)

- **Nombres del Builder** (paso 2, «Mi trabajo», etapas, «Qué se prueba», `lib/builder/ayuda.js`): «laboratorio de
  operaciones» (el laboratorio: media por operación en todo el Nasdaq-100), «laboratorio de cartera» (la prueba A / B del
  lote: la cartera real), «verificación de sesgos» (la calibración) y «mercados ficticios» (sus universos sintéticos). La
  línea pequeña de la tabla: «operaciones · cartera: X %». «Lote» queda solo para el grupo congelado. No cambian las pestañas,
  el modo Lotes ni el texto de «Copiar para Claude»; los registros y sus nombres internos (editorLab, editorLote,
  editorCalibracion) son los de siempre.
- **Cómo decide** (lo que hace el código, `veredictoVariante`): con verificación y laboratorio de operaciones, decide este;
  si la verificación no lo acepta, «sin veredicto» (el laboratorio de cartera NO pasa a decidir). Solo sin verificación
  decide el laboratorio de cartera. Los textos de la tanda 2b decían otra cosa y se han corregido.
- **«Cómo funciona esta prueba»**: plegable cerrado debajo de «Cómo leer estos resultados», con tres partes por variante y
  periodo (laboratorio de operaciones, laboratorio de cartera y, por variante, verificación de sesgos) rellenadas con lo ya
  guardado (operaciones, media real y de la copia típica, nº de copias, señales descartadas por no estar entre los elegidos,
  veces por encima de 95 en los mercados ficticios, percentil medio). Sin un dato, la frase va sin él. Las «descartadas» son
  las entradas en valores que ese año no estaban entre los 30 elegidos (no las que no caben por el límite de posiciones, que
  no se guardan).
- **«Guía de las pruebas»** (`components/BuilderGuia.js`, textos en `lib/builder/ayuda.js`): enlace «Cómo funcionan las
  pruebas» arriba a la derecha del Builder y al final de «Cómo funciona esta prueba» (desde ahí se abre sin desmontar la
  prueba). Nueve apartados: para qué sirve, las copias (ejemplo de Apple), el percentil, P5–P95, por qué ≥ 95 en todos los
  periodos, los dos laboratorios, la verificación de sesgos (la báscula; mercados de precios inventados por paseo aleatorio,
  no barajados; 5 de 50; percentil medio), la limitación de los stops y QQQ.
- **Fechas**: lo escrito vive en la pantalla y `revisaFechas` da los errores en el mismo pintado; con una fecha imposible o un
  fin anterior (o igual) al inicio, «Confirmar y probar» queda desactivado sin esperar a ningún efecto.

### Tanda 2d (V9.1041): «lote» → «prueba», guía visible, botón de confirmar claro (solo textos y presentación)

- **Vocabulario.** En lo que ve el usuario del Builder, «lote» desaparece y se llama **prueba**. Definición (la de la guía,
  `QUE_ES_PRUEBA` en `lib/builder/ayuda.js`): «Una prueba es lo que confirmas en el paso 2: qué variantes, en qué valores y en
  qué periodos. Una vez confirmada, ya no se puede cambiar. Ejemplo: PRUEBA_BUILDER_1 es una prueba con 1 variante, los 30
  valores con más momentum del Nasdaq-100 y 2 periodos (2016–2020 y 2021–2025).» «Prueba» se usa SOLO para ese grupo
  confirmado y congelado; donde antes decía «la prueba» por la comparación con el azar ahora dice «la comparación» (verificación
  de sesgos, en la guía y en «Cómo funciona esta prueba»). «Laboratorio de operaciones», «laboratorio de cartera» y
  «verificación de sesgos» no cambian. Por dentro todo sigue igual: `editor_lotes`, `hash_lote`, `tipo: 'lote'`, las rutas, los
  nombres guardados («PRUEBA_BUILDER_1 · 2026-10-22») y el texto de «Copiar para Claude» (ese sí dice «lote»: no se ve en la
  pantalla).
- Cambios: «Tus estrategias y tus pruebas…», «Nombre de esta prueba», «(prueba PRUEBA_EDITOR_1)» y «En la prueba …, sin
  ejecutar» en Resultado, la línea pequeña de la fila («prueba» / «prueba de planes»), el filtro «Del editor (N)», los errores
  («No encuentro esa prueba.», «Esa prueba ya estaba congelada…», «No se pudieron leer las pruebas…»).
- **Guía**: el enlace pequeño pasa a botón secundario «Guía: cómo se prueba una estrategia» (arriba a la derecha y al final
  de «Cómo funciona esta prueba»). La página se titula «Cómo se prueba una estrategia» y empieza por «Qué es una prueba»
  (10 apartados). Desde la prueba, «← Volver a la prueba».
- **«Confirmar y probar»** desactivado: gris de verdad (`S.botonDesactivado`: fondo #59636e, texto #1c2128, not-allowed) y
  debajo «Corrige lo que está en rojo para continuar.» (sin conexión con la base: «no se puede confirmar»).
- **Fechas**: con el inicio posterior al final, «El inicio (dd/mm/aaaa) es posterior al final (dd/mm/aaaa): cámbialas de
  orden.»; el mismo día, «El inicio y el final son el mismo día (…)». En «Qué se prueba», una fecha mala o vacía sale como
  «(fecha por corregir)» (`nombrePeriodo`), nunca un guion suelto.
- **Chips por periodo**: «Operaciones ≥ 95 en este periodo» / «Operaciones < 95 en este periodo» con su «?» (es del
  laboratorio de operaciones, no del de cartera). En las pruebas sin verificación de sesgos (p. ej. PRUEBA_EDITOR_1) decide el
  laboratorio de cartera, y entonces el chip dice «Cartera ≥ / < 95 en este periodo», con su propio «?»: así cada chip dice de
  qué laboratorio sale.
- **Números**: «1.000 copias» también en «Qué se prueba» (antes «1000»). Todos los miles visibles del Builder llevan punto.
- **Menú**: «Lab. cartera» → «Carteras QQQ + ETF con apalancamiento» (y el título de su pantalla, y las dos menciones del
  editor), para no chocar con el «laboratorio de cartera» del Builder. Al desplegar el menú, las etiquetas largas pasan a dos
  líneas en vez de cortarse. No cambia nada de lo que hace.

#### «Lote» que quedan FUERA del Builder (para la tanda de limpieza)

- **Laboratorio (señales)** (`components/LaboratorioPanel.js`): «Oficial · LOTE_x · …», el confirm de «Ejecutar pendientes»
  («… pendientes del lote …»), «📋 Copiar lote completo», «Al azar (fija, la del lote …)», «no coincide … con ningún elemento de
  un lote declarado», «solo se calibran las combinaciones declaradas en un lote», «cada combinación del lote se probó antes…»,
  la tabla de lotes (LOTE_1–3) y la columna Oficial del historial.
- **Carteras QQQ + ETF con apalancamiento** (antes Lab. cartera, `components/CarteraPanel.js`): «Oficial · CARTERA_x · …»,
  el confirm de «Ejecutar pendientes», «Al abrir un resultado (de un lote, …)», «1 · el de los lotes», «📋 Copiar lote
  completo», la tabla de CARTERA_1–3 y el historial. Su texto de «Copiar para Claude» sigue titulándose «Laboratorio de
  cartera».
- **Editor → modo Lotes** (`components/EditorLotes.js`, `EditorPanel.js`): la pestaña «Lotes», «Declarar un lote», «Un lote
  fija de antemano…», «el lote exige superar al azar en TODOS», «cambiar la estrategia después no cambia el lote», «Huella del
  lote», «Congelar…», «Lotes congelados», «Ejecutar el lote», «📋 Copiar lote completo», «este lote es semanal», «cada periodo
  del lote … el universo del lote», «Ese lote ya está congelado…», «No se pudo congelar el lote…», «…no se pueden congelar
  lotes».
- **Editor → Cartera** (`components/EditorCartera.js`): «la prueba es la misma que la del lote (sale «Oficial»)», «1 (el de
  los lotes congelados)», «es la misma prueba que ese elemento del lote».
- **Multicartera y Backtesting** (`pages/index.js`, `components/AzarCarteraPanel.js`): ningún «lote» visible (solo nombres de
  variables y el mensaje «Actualizados N activos», que no lo dice).
- Textos compartidos con el modo Lotes que el Builder solo usa por dentro: `validaLote` («El lote necesita un nombre», que el
  Builder ya traduce a «Ponle un nombre a la prueba.»; «El lote tiene que ser del formato…», que el Builder muestra como «La
  prueba …»), `textoLoteEditor` (el texto de «Copiar para Claude»).

## 9. «Mi trabajo» en dos pestañas e inicio del Builder (V9.1042)

- **Inicio, «¿Desde dónde empiezas?»**: tres tarjetas en fila (en móvil, una debajo de otra). *En blanco* (botón verde
  «Empezar en blanco»), *Desde una plantilla* (las cuatro de siempre; la del filtro de mercado sigue desactivada) y *Desde una de
  mis estrategias* (desplegable con las del editor y «Copiar y editar»: abre una estrategia NUEVA, sin id, llamada «<nombre>
  (copia)»; la original y sus pruebas no cambian; no se escribe nada hasta pulsar Guardar). Sustituye al recuadro «Siguiente
  paso» y a la sección de plantillas.
- **Mi trabajo**: encima, «Una estrategia es una regla de compra y venta. Una prueba es la comprobación contra el azar de una o
  varias estrategias.» Dos pestañas (`lib/builder/misListas.js`), por defecto «Mis estrategias»:
  - *Mis estrategias (N)*: una fila por estrategia, sin pruebas mezcladas. Estrategia (nombre, que la abre; debajo, su
    descripción o, si no tiene, el principio de su regla: así PRUEBA_BUILDER_1 la estrategia no se confunde con la prueba) ·
    Versión · Última prueba (la que la abre; «ninguna» si nunca se probó) · Cómo le fue (chip Pasa / No llega / Sin veredicto /
    Sin resultados todavía / Sin probar / Borrador y la línea «Decide el laboratorio de … · percentil periodo: X») · Qué toca
    ahora. Filtros «Del editor (N)» y «Código (N)».
  - *Mis pruebas (N)*: una fila por prueba congelada. Prueba (abre sus resultados) · Estrategias que incluye (número y
    nombres) · Valores y periodos · Verificación de sesgos (Superada / No superada / No se hizo, prueba antigua / Pendiente) ·
    Veredicto (chip y «Decide el laboratorio de operaciones / de cartera», por estrategia).
  - El veredicto es el MISMO que enseña la prueba al abrirla (`estadoDesde` y `veredictoVariante` de
    `lib/builder/pruebaGuiada.js`). Sin botones «Editar» ni «Copiar» en las filas.
- **Resultados arriba en todas las pruebas terminadas** (punto 6b). Antes iban arriba solo con las cuatro etapas hechas
  (`completo`); PRUEBA_EDITOR_1 es anterior a la verificación de sesgos y al laboratorio de operaciones, así que nunca estaba
  «completa» y salía en el orden de una prueba sin empezar. Ahora van arriba en cuanto todas las variantes tienen veredicto
  (decida el laboratorio de operaciones o el de cartera). Si le falta algo, debajo del siguiente paso lo dice, con «Continuar»
  dentro de «Ver qué se probó y cómo».
- «Mi trabajo» de la tanda 1 (`lib/builder/miTrabajo.js`, `construyeMiTrabajo`) ya no se pinta; se conserva para comparar.

## 10. Paso 1: el editor por tarjetas (V9.1043)

Una pantalla del propio Builder (`components/BuilderEditor.js`; la lógica, pura, en `lib/builder/tarjetas.js` y
`lib/builder/versiones.js`). Es OTRA FORMA DE VER Y EDITAR la misma definición del editor visual (formato 1, motor 1): no hay
formato, motor, validación ni cálculo nuevos. Leer no cambia nada; cada tarjeta reescribe solo su parte. Una estrategia abierta y
guardada sin tocar no se escribe y su definición es la misma, byte a byte (comprobado con las 4 estrategias del editor, las 5
copias guardadas en las 3 pruebas y los ejemplos 1 V50 y 23).
- Se abre desde el inicio (En blanco, plantillas, «Copiar y editar») y al pulsar el nombre de una estrategia del editor en «Mis
  estrategias». «En blanco» abre una definición vacía (`VACIA` en `lib/builder/plantillas.js`): sin condiciones y sin protección.
- **Cabecera**: «← Builder · Mi trabajo», «Paso 1 · Crear la estrategia», «Guía: cómo se prueba una estrategia»; tarjeta con el
  nombre y una línea de estado («Versión N · sin probar todavía», «Versión N · probada en la prueba X», «Estrategia nueva ·
  todavía sin guardar» o «Copia de X. La original y sus pruebas no cambian.»).
- **Izquierda, catálogo**: buscador (sin tildes; abre los grupos con coincidencias y enseña solo esas) y grupos plegables,
  cerrados por defecto, con su número. El catálogo (`lib/condiciones/catalogo.js`) NO tiene grupos ni descripciones cortas: los
  grupos y las notas grises se definen en `lib/builder/tarjetas.js` (`GRUPOS`, `NOMBRES`, `notaFila`). Precio y medias (3: cierre
  frente a una media, una media frente a otra, caída desde el máximo) · Osciladores (1: RSI) · Volumen (1) · Rupturas (1: nuevo
  máximo de N velas) · Mercado (1: fuerza relativa en el Nasdaq-100). Una condición nueva del catálogo sin grupo iría a «Otras».
  El «+» pregunta «¿Añadir a Compro o a Vendo?».
- **Centro**: «Compro cuando…» (azul) = `entrada.senal`, una fila o Y / O de filas; por defecto «se cumplen todas» (Y).
  «Vendo cuando…» (naranja) = las salidas por condición: una salida por fila («basta con una», por defecto: el motor sale con la
  primera que se cumpla) o una sola salida con Y de filas («todas»). El motor admite las dos cosas en las dos tarjetas. Cada fila
  es una condición del catálogo (sola, «empieza a cumplirse» = cruza o «no se cumple» = NO) con sus números editables en la
  fila, la nota gris y la ×. Un número que en la definición es un parámetro (`$nivelRSI`) cambia el VALOR del parámetro (su rango,
  en Avanzado). Errores junto a la fila (borde rojo y la frase con un ejemplo válido): periodos ≥ 1, RSI y percentiles entre 0 y
  100, números, media rápida más corta que la lenta, el rango declarado de un parámetro.
- **Protección**: «Stop de pérdidas» (stop en % bajo el precio de compra), «Objetivo de ganancia» y «Salida por tiempo»; las tres
  en «Ninguno» de entrada, y «Ninguno» = sin protección (como hoy). El objetivo del motor se mide en **veces lo que arriesgas** (la
  distancia hasta el stop: `multiploR`), no en %, y necesita un stop. La salida por tiempo se cuenta en **VELAS**, que es lo que
  cuenta el motor (`tope`: vende a la apertura de la vela N + 1 contando la de entrada, o sea, como mucho N velas dentro), con la
  equivalencia al lado («10 días de mercado, porque esta estrategia usa velas diarias» o semanas). No hacía falta tocar el motor.
- **Avanzado** (plegado): las velas (diarias / semanales), la regla tal como la lee el motor y los formularios del editor de
  siempre (`FormularioDefinicion`, sacado de `components/EditorPanel.js` sin cambiar lo que pinta: Parámetros con defecto / valor /
  de-a, Entrada, Filtro de mercado, Stops con su orden, Salidas). Si la estrategia tiene partes que no caben en las tarjetas, arriba
  «Esta estrategia tiene partes que solo se pueden ver y cambiar en Avanzado.» con la lista (`partesAvanzado`): orden de compra
  stop / límite / al cierre, cancelación de la orden, «el día de la entrada no se miran stops ni salidas», filtro de mercado,
  stops que no son un % (trailing, técnico, ATR, mínimo de N velas), salidas que dependen de un parámetro, combinaciones
  anidadas. De las 4 estrategias del editor, solo «Copia editor 23» tiene partes así (orden stop, cancelación, trailing y el día
  de la entrada); también la 1 V50 y la 23 de ejemplo.
- **Derecha**: «La regla, en una frase» (sale de las tarjetas, compra en azul y venta en naranja; un número con error, «[?]»);
  «Comprobación» (condición de compra, forma de salir, datos suficientes: el calentamiento de la condición más larga frente a las
  velas que carga el backtest, `velasCalentamiento` como `lib/backtestActivo.js`; si faltan, aviso ⚠ que no bloquea; y «✕ N errores
  en …»); «Guardar y pasar al paso 2» verde, o gris de verdad con «Corrige lo que está en rojo para continuar.». Guarda lo mismo que
  el editor de siempre (`/api/strategies`, que vuelve a validar) y abre el paso 2 con esa estrategia.

### Versiones (decisión de Sergi)

Lo que se encontró (auditoría d): una prueba congelada guarda su propia COPIA de cada estrategia (`lote.variantes[].definicion` y
`valores`, con su huella); no guarda el id de la estrategia, y no existía ninguna «versión de la estrategia» (la verificación de
sesgos se hace una vez por HUELLA: definición + valores). Cambiar una estrategia nunca cambiaba lo probado, pero sí la sacaba de su
prueba en «Mi trabajo» (otra huella).
Ahora: si se cambia la REGLA (la huella) de una estrategia que está en alguna prueba congelada, al guardar no se sobrescribe: se
crea una estrategia nueva «<nombre> · versión N» (N = la mayor que exista + 1) y la original sigue igual, enlazada a su prueba. La
pantalla lo avisa antes de guardar: «Esta estrategia ya está en la prueba X. Al guardar se creará la versión 2 («X · versión 2»);
la prueba X seguirá con la versión 1.» Cambiar solo el nombre o la descripción, o una estrategia que no está en ninguna prueba, se
guarda en la misma. La versión se lee del nombre (`partesNombre`): no hay columna ni campo nuevos.

### Pendiente

- Guardar la versión en un campo propio (p. ej. una columna `version` y otra con el id de la estrategia de la que sale) en vez de en
  el nombre, y agrupar las versiones en una sola fila de «Mis estrategias». Cambia cómo se guarda: se deja para cuando Sergi lo decida.
- Objetivo de ganancia en %: el motor solo lo tiene en veces el riesgo. Haría falta un tipo de salida nuevo en el motor.
- Quitar «Editor» y «Estrategias» del menú y el enlace «Editor clásico», cuando Sergi haya usado el editor nuevo.
- El paso 2 sigue solo con velas diarias. La plantilla «Filtro de mercado» sigue desactivada (el filtro va dentro de Avanzado).
- Comprobado con montaje SWC (sin navegador): falta verlo y tocarlo en la app.

## 11. Editor sin «Avanzado», filas en una línea y «Solo opero cuando…» (V9.1044)

### Auditoría (solo lectura)

- **a) Números unidos a un parámetro.** Un valor `'$nombre'` en una condición o un stop es el parámetro `nombre` de la
  estrategia (`parametros.lista`); el motor lo cambia por su valor (`valoresDe`: el guardado en `params` o el defecto) con
  `resuelve`. Así el optimizador puede variarlo. Lo usan las 4: PRUEBA_BUILDER_1 y Retroceso líderes RSI2 (`$nivelRSI`, el nivel
  del RSI) y Copia editor 23 y Prueba editor EMA20 (`$ema`, el periodo de la EMA).
- **b) Anidar.** Sí: una condición es un árbol (`Y`, `O`, `NO`, `cruza`, `histeresis`) que el intérprete y la validación recorren
  enteros. «filtro Y (A o B)» se guarda `{ c: 'Y', de: [filtro, { c: 'O', de: [A, B] }] }`.
- **c) Filtro de mercado.** `filtroMercado: { ticker, si }`: UN solo ticker (cualquier símbolo de Yahoo en mayúsculas: QQQ, SPY,
  ^GSPC…) y una condición del catálogo (que puede ser un árbol) calculada en sus velas y llevada a las fechas del valor. Las de
  universo (fuerza relativa) no sirven ahí. Solo afecta a la ENTRADA. La verificación de sesgos del paso 2 corre en mercados
  ficticios SIN ese ticker: con un filtro de un índice, ahí no compraría nunca (pendiente, ver abajo).
- **d) Stops.** Cinco tipos: `porcentaje` (pct), `minimoVelas` (n), `atr` (k, periodo), `nivel` (el mínimo de expresiones de la
  vela que fija la orden: mínimo, máximo, cierre o una media) y `trailing` (cuando se cumple una condición `si`, sube al mínimo de N
  velas o al cierre − k × ATR; nunca baja). Puede haber varios: se comprueban en su orden y el primero que salta cierra la operación.
  Opciones: `activa` (se enciende con un parámetro), `retiraSiSupera`, `historialAlEntrar`, `soloSobreEntrada`.
- **e) Ejecución.** Por defecto, compra a la apertura de la vela siguiente a la señal, sin cancelación, y se miran stops y salidas
  ya en la vela de la compra. Otras: orden al cierre, orden stop o límite (con nivel y ajuste), cancelación, «no mirar la vela de
  entrada». De las 4, solo **Copia editor 23** usa opciones que no son las de por defecto: orden stop en el máximo de la vela de la
  señal que solo baja, cancelación si cierra bajo la EMA y no mirar stops ni salidas en la vela de la compra.
- **f) «No se cumple».** `{ c: 'NO', de: condición }` (Copia editor 23: «NO (cierre < EMA 20)»).
- **Por qué las filas salían una debajo de otra**: la hoja de estilos de la app (`styles/`) pone `width: 100%` a todos los `select`
  e `input`; ahora los de las filas llevan `width: auto` y la fila no se parte (`flex-wrap: nowrap`).

### Cambios

- **Inicio**: «Desde una plantilla» es un desplegable («Elige la plantilla», sin la no disponible), la regla de la elegida (en velas)
  y «Usar esta plantilla». Las tres tarjetas, de la misma altura. El enlace de arriba pasa a llamarse **«Editor de código»**: «Editor
  clásico» quiere decir ya solo la pestaña «Editor» (el editor visual de formularios).
- **Mis estrategias**: debajo del nombre, la regla completa sin cortar (`reglaDe`, el mismo generador que el editor).
- **Editor** (`components/BuilderEditor.js`, `lib/builder/tarjetas.js`): sin «Avanzado» ni parámetros ni optimizador (siguen en el
  Editor clásico, sin cambios). Velas junto al nombre. Orden: «Solo opero cuando…» (morada) → «Compro cuando…» → «Vendo cuando…» →
  «Protección» → la línea de ejecución. Si la estrategia usa opciones que no son las de por defecto (`opcionesClasico`), aviso arriba
  con la lista en palabras sencillas y «Abrir en el Editor clásico»; al guardar se conservan.
- **«Solo opero cuando…»**: cada fila con «de quién» (QQQ, SPY, ^NDX, ^GSPC, IWM, DIA o «Este valor»); se cumplen todas. Las del
  índice son el filtro de mercado (un solo ticker: cambiarlo en una fila lo cambia en todas). Las de «Este valor» van DELANTE en la
  señal, `Y(filtro…, compra)`, y `diseno.filtrosValor` dice cuántas son (`diseno` no entra en la huella ni en el motor), así siguen
  siendo filtro con «al menos una» en la compra. Comprobado con una serie inventada: las compras calculadas a mano = las del motor.
- **Filas**: en una línea; solo se editan los números, el símbolo (>, <, ≥, ≤, cruza ↑ / ↓) y el tipo de media. Nota gris según la
  tarjeta, «?» con la explicación, menú «…» («Darle la vuelta (NO)» y, sin símbolo, «Solo la vela en que empieza a cumplirse») y ×.
  Una fila dada la vuelta lleva la etiqueta «NO» y se dice en positivo («No (cierre < EMA 20)» → «el cierre está en o por encima de su
  media exponencial de 20 velas»). Un número unido a un parámetro se ve como cualquier otro; si se cambia, queda fijo (el parámetro no
  se borra).
- **Protección**: «Stop de pérdidas» con los cinco tipos (los mismos valores por defecto que el Editor clásico: `lib/editor/piezas.js`),
  cada uno con su ejemplo en euros; varios stops en su orden. El trailing de la casilla es el del motor (sube al mínimo de N velas
  cuando una vela cierra bajo su media), no un trailing en %. «Objetivo de ganancia (según el stop)» desactivado sin stop y con el
  cálculo («Con el stop al 8 %, vende al subir un 16 %»). «Salida por tiempo» en velas con «= N días de mercado…».
- **Textos**: «Hay datos suficientes: la condición más larga necesita N velas previas.»; si faltan, en rojo y explicado. La regla
  empieza por el filtro, va en velas, sin dobles negaciones y termina con «Compro y vendo a la apertura de la vela siguiente a la
  señal» y la protección.

### Pendiente

- La verificación de sesgos (paso 2) no tiene el ticker del filtro de mercado en sus mercados ficticios: una estrategia con filtro
  de un índice no compraría allí y quedaría sin veredicto. Habría que inventar también el índice (cambia el cálculo: decisión de Sergi).
- Trailing en % («sube a 120 € → vende a 108 €»): el motor no lo tiene; haría falta un tipo de stop nuevo.
- Un filtro de mercado con dos índices distintos (QQQ y SPY a la vez): el motor admite uno.

## 12. Índice ficticio, más historia, índices claros y «Cómo compro» (V9.1045)

### Auditoría (solo lectura)

- **a) Mercados ficticios.** `calibraDefinicion` (`lib/editor/laboratorio.js`): 50 mercados de 100 valores, cada uno un paseo
  aleatorio (2 % diario, ligera subida), con 260 velas previas, 5 años y 200 velas después; semilla de la huella. No había índice: una
  estrategia con filtro de índice no compraba nunca ahí → menos del 80 % de mercados con operaciones → «Sin veredicto».
- **b) Velas previas.** No es el mismo número en todos: backtest del editor y laboratorio de cartera (multibacktest) y la ficha de un
  activo: `velasCalentamiento` = máx(3 × la ventana declarada más larga, 250 en diario / 60 en semanal). Laboratorio de operaciones:
  3 años (unas 756 velas; 6 años en semanal). Verificación de sesgos: 260 inventadas. Paso 3 (planes): QQQ y el ETF desde 3 años
  antes; no ejecuta estrategias del editor. Datos guardados de la app (precios_diarios): ^NDX y ^GSPC desde 21/10/1991, SPY desde
  19/10/1998, QQQ desde 10/03/1999; IWM y DIA **no están**; de los 327 valores, 218 tienen datos desde antes de 2013.
- **c) Índices.** El filtro admite cualquier símbolo de Yahoo; ninguna estrategia ni prueba guardada usa ^NDX ni ^GSPC (ni ningún
  filtro de mercado).
- **d) Cómo compro.** Orden: a la apertura siguiente (por defecto), al cierre de la vela de la señal, orden stop o límite en el
  máximo / mínimo / cierre de las N últimas velas, con ajuste (fijo, solo baja, solo sube) y una condición que la cancela. Vigilancia:
  por defecto se miran stops y salidas ya en la vela de la compra; `revisaSalidasEnLaVelaDeEntrada: false`, desde la siguiente.
- **e) Menú «…».** Iba con posición absoluta dentro de la fila, que tiene desplazamiento horizontal (para no partirse): el navegador
  lo recortaba y le ponía scroll. Los desplegables nativos (select) no tienen ese problema.

### Cambios

- **Índice ficticio** (decisión de Sergi, opción a): con filtro de índice, en cada mercado ficticio el filtro mira `indiceFicticio`:
  la media de las rentabilidades diarias de cierre a cierre de sus 100 valores, acumulada desde 100 (apertura, máximo y mínimo = el
  cierre; sin volumen). Sin filtro de índice no se calcula: la verificación es la misma byte a byte (la de PRUEBA_BUILDER_1, completa,
  idéntica a V9.1044 y a la guardada). Las ya hechas no se recalculan. Frase en «Cómo funciona esta prueba» y en la guía.
- **Más historia solo cuando haga falta** (`lib/editor/historia.js`): `velasNecesarias` (la condición más larga y las ventanas de los
  stops); si pasan de lo de siempre, se cargan esas más un margen (máx(20, 10 %)) en el backtest, la ficha, el laboratorio de cartera,
  la verificación de sesgos y, si pasan de sus 3 años, el laboratorio de operaciones. Las que caben no cambian (las 4 estrategias y las
  5 copias en pruebas necesitan 250 o menos). «Comprobación»: «Hay datos suficientes…», «Necesita N velas previas: se cargarán
  automáticamente.» o, si el índice no tiene datos tan atrás (o no está guardado), un aviso en rojo con las fechas.
- **Índices**: «Este valor» · «Nasdaq-100 (QQQ)» · «S&P 500 (SPY)» · «Pequeñas empresas de EE. UU. (IWM)» · «Dow Jones (DIA)», con
  su «?». ^NDX y ^GSPC ya no se ofrecen; si una estrategia los usa, los sigue viendo con nombre claro.
- **«Cómo compro»** (entre «Vendo cuando…» y «Protección»): a la apertura de la vela siguiente (lo normal) o con una orden en el
  máximo de la vela de la señal (o de las N últimas), con «si no llega, la orden se queda / baja / sube» y «Cancelar la orden si…» (una
  fila). Producen la misma definición que el Editor clásico con los mismos valores. En «Protección», «Los stops y las salidas empiezan
  a vigilarse: desde la vela siguiente a la compra / ya en la vela de la compra». La línea de ejecución y la regla lo dicen. Copia
  editor 23 ya no tiene opciones solo del Editor clásico: sin aviso amarillo.
- **Menú «…»** con posición fija y por encima de todo; si no cabe hacia abajo, se abre hacia arriba. «Nombre de la estrategia» con la
  letra del Builder.

### Qué falta para poder quitar el Editor clásico

- Lo que el editor nuevo todavía no tiene: orden límite y compra al cierre; orden en el mínimo o el cierre; stops que se encienden con
  un parámetro, «se retira cuando otro lo supera», «solo por encima de la compra» y el nivel con medias (la 1 V50); el trailing por ATR;
  salidas que dependen de un parámetro; combinaciones anidadas a mano (O dentro de Y en la venta, histéresis); el filtro de mercado
  con «al menos una».
- Parámetros y optimizador (defecto, valor, rangos de-a, restricciones): hoy solo en el Editor clásico; el Builder no los enseña.
- «Exportar a code_js» y «Probar en backtest» (abrir la estrategia en el gráfico) desde el Builder.
- Los modos «Cartera (QQQ + ETF)» y «Lotes» del Editor (el paso 3 y el modo Lotes antiguo).
- (Hecho el 24/10/2026, V9.1046: IWM desde 26/05/2000 y DIA desde 20/01/1998 ya están en los precios guardados, con
  `node scripts/llenaCachePrecios.js --simbolo IWM --anios 30` y lo mismo con DIA; el filtro con ellos funciona también en los
  laboratorios del paso 2.)

## 13. Catálogo de condiciones completo y selector de índice explicado (V9.1047)

### Auditoría (solo lectura)

- **a) Lo que calcula el motor.** `lib/backtester.js`: `calcEMA` (siembra con la SMA de los N primeros), `calcSMA` (la del code_js:
  suma los nulos como 0, a propósito), `calcRSI` (Wilder), `calcATR` (Wilder), `calcBollinger` (media de N y desviación
  poblacional), `calcVolumeAvg` y `calcMACD` (línea = EMA rápida − EMA lenta; señal = EMA de la línea). `lib/indicadores.js`:
  `calcSMAEstricta` (null si falta un dato de la ventana). En el catálogo (`lib/condiciones/indicadores.js`, con caché): media
  (EMA / SMA del cierre), RSI, ATR y el máximo de las N velas anteriores; y la media del volumen de `volumenAlto`. Comparaciones del
  catálogo: estrictas (> y <; `precioVsMedia` y `mediaVsMedia` admiten también ≥), frente a otra media o a un número, y los
  combinadores «cruza» (cruce al alza o a la baja), NO, Y, O e histéresis. **No hay** estocástico ni ADX en ninguna parte del motor.
- **b) A quién.** El filtro de índice (`filtroMercado`) calcula la condición con las velas del índice (`enReferencia`), así que vale
  cualquier condición que salga de las velas. Solo la fuerza relativa no: lee `rsPercentil`, que el servidor calcula para cada valor
  con todo el Nasdaq-100 (un índice no lo tiene).
- **c) Las 7 de antes.** Cálculo en `lib/condiciones/catalogo.js` (`CONDICIONES_NIVEL` + `CONDICIONES_UNIVERSO`); nombres, grupos,
  notas, frases y «?» en `lib/builder/tarjetas.js` (escritos en V9.1043 sin revisar: la media de 20 era «corta», las notas casi no
  cambiaban con la tarjeta).
- **d) Fallos conocidos.** `calcEMA` con un cierre que falta a mitad de la serie: la vela siguiente vale `cierre × k` (el hueco cuenta
  como 0) y el error se arrastra (§7 de `docs/catalogo-condiciones.md`; con datos limpios no ocurre). Afecta a todo lo que usa EMA:
  la media EMA, «Una media frente a otra» con EMA y **el MACD** (se añade, con este aviso). `calcATR`: con un precio que falta, NaN y
  desde ahí «sin dato» (no da valores falsos). `calcBollinger` salta los huecos y alargaría la ventana: la condición nueva pone «sin
  dato» mientras haya un hueco en la ventana. No se arregla nada aquí.

### Cambios

- **Ficha de cada condición** (`lib/builder/fichas.js`): grupo; nombre corto; la fila con sus números; la nota gris según la tarjeta
  (filtro, compra, venta o cancelar la orden) y según los números (plazo de una media: 5 velas «corta», 20 «de un mes», 50 «de
  plazo medio», 200 «larga, de casi un año»; en semanal, cada vela cuenta como 5 días); el trozo de «La regla, en una frase»; la
  explicación con un ejemplo numérico (el «?» del catálogo y el de cada fila); qué es cada número y un ejemplo para el mensaje de
  error («El nivel del RSI va de 0 a 100 (por ejemplo, 15).»; el rango es el del catálogo, el mismo que comprueba la validación al
  guardar); a quién se aplica. Las velas previas son el calentamiento del catálogo. La definición guardada no cambia.
- **Condiciones nuevas** (`lib/condiciones/catalogo.js`, solo con lo que el motor ya calcula; funciones nuevas en
  `lib/condiciones/indicadores.js`: `minimoPrevio`, `maximoHasta`, `macd`, `bollinger`; las de antes no cambian): la media sube o baja,
  cierre cerca de su media, cierre frente al de hace N velas, ROC, MACD frente a su señal, MACD frente a 0, cierre frente a una banda
  de Bollinger, ATR en % del precio, volumen bajo, nuevo mínimo de N velas y cierre cerca del máximo de N velas. Las comparaciones en
  % se escriben sin dividir (justo en el nivel no cuenta, sin depender del redondeo).
- **Entradas del catálogo**: algunas son una condición con «cruza» o con unos valores de partida («El cierre cruza su media», «Cruce
  de dos medias», «El RSI cruza un nivel», «El MACD cruza su señal», y las dos de Bollinger). Grupos plegables con su número, en el
  orden Precio y medias · Osciladores · Volatilidad · Volumen · Rupturas · Mercado; el buscador mira el nombre, unas palabras clave y
  la explicación. Mercado empieza con «Para filtrar por un índice (QQQ, SPY…), añade cualquier condición a «Solo opero cuando…» y
  elige el índice en su fila.»
- **Selector de índice**: con la fuerza relativa, los índices salen en gris y debajo de la fila: «Esta condición solo se puede aplicar a
  este valor: la fuerza relativa compara este valor con los demás del Nasdaq-100; a un índice (QQQ, SPY…) no se le puede aplicar.»
- **Darle la vuelta (NO)**: dos veces seguidas deja la definición igual byte a byte (también las ventas y el filtro de índice, que al
  reescribirse cambiaban el orden de sus claves). Lo que vio Sergi en «Copia editor 23»: la fila «Cierre < EMA (20)» sin NO es la de
  «Cancelar la orden si…», y así está guardada; la compra es «NO Cierre < EMA (20)». Pero había un fallo: en una fila con NO, elegir
  «cruza ↑» en el símbolo le quitaba el NO sin avisar, y al volver a «<» la fila quedaba al revés. Ahora, con NO, los cruces salen en
  gris; con «cruza», «Darle la vuelta» sale en gris y dice por qué.
- **Exportar a code_js**: el motor copiado en el código exportado no tiene las condiciones nuevas; una estrategia que las use dice
  «El exportador todavía no sabe copiar esta condición…» en vez de dar un código que fallaría. Las de antes se exportan igual.

### El catálogo

| Grupo | Condición (en el catálogo) | Fila | Números y rangos | Velas previas que necesita | A quién se aplica |
|---|---|---|---|---|---|
| Precio y medias | Cierre frente a su media | Cierre > SMA (200) | el periodo de la media: 1–1.000 (entero); tipo de la media: EMA / SMA | periodo (con la fila de partida: 200) | este valor o un índice |
| Precio y medias | El cierre cruza su media (= «Cierre frente a su media» con «cruza») | Cierre cruza ↑ EMA (20) | el periodo de la media: 1–1.000 (entero); tipo de la media: EMA / SMA | periodo (con la fila de partida: 20) | este valor o un índice |
| Precio y medias | Una media frente a otra | EMA (10) > EMA (50) | el periodo de la media rápida: 1–1.000 (entero); el periodo de la media lenta: 1–1.000 (entero); tipo de la media rápida: EMA / SMA; tipo de la media lenta: EMA / SMA | la lenta (con la fila de partida: 50) | este valor o un índice |
| Precio y medias | Cruce de dos medias (= «Una media frente a otra» con «cruza») | EMA (10) cruza ↑ EMA (50) | el periodo de la media rápida: 1–1.000 (entero); el periodo de la media lenta: 1–1.000 (entero); tipo de la media rápida: EMA / SMA; tipo de la media lenta: EMA / SMA | la lenta (con la fila de partida: 50) | este valor o un índice |
| Precio y medias | La media sube o baja | SMA (50) > la de hace 5 velas | el periodo de la media: 1–1.000 (entero); el número de velas atrás: 1–500 (entero); tipo de la media: EMA / SMA | periodo + N (con la fila de partida: 55) | este valor o un índice |
| Precio y medias | Cierre cerca de su media | Cierre a menos de 3 % de su SMA (20) | el periodo de la media: 1–1.000 (entero); la distancia: 0,1–100; tipo de la media: EMA / SMA | periodo (con la fila de partida: 20) | este valor o un índice |
| Precio y medias | Cierre frente al de hace N velas | Cierre > el de hace 5 velas | el número de velas atrás: 1–1.000 (entero) | N (con la fila de partida: 5) | este valor o un índice |
| Precio y medias | Caída desde el máximo | Caída ≥ 10 % desde el máximo de 252 velas | el número de velas del máximo: 2–2.000 (entero); la caída: 0–100 | velas del máximo (con la fila de partida: 252) | este valor o un índice |
| Osciladores | RSI frente a un nivel | RSI (14) > 50 | el periodo del RSI: 1–100 (entero); el nivel del RSI: 0–100 | periodo + 1 (con la fila de partida: 15) | este valor o un índice |
| Osciladores | El RSI cruza un nivel (= «RSI frente a un nivel» con «cruza») | RSI (14) cruza ↑ 30 | el periodo del RSI: 1–100 (entero); el nivel del RSI: 0–100 | periodo + 1 (con la fila de partida: 15) | este valor o un índice |
| Osciladores | MACD frente a su señal | MACD (12, 26, 9) > su señal | la media rápida del MACD: 1–500 (entero); la media lenta del MACD: 2–1.000 (entero); la señal del MACD: 1–500 (entero) | lenta + señal (con la fila de partida: 35) | este valor o un índice |
| Osciladores | El MACD cruza su señal (= «MACD frente a su señal» con «cruza») | MACD (12, 26, 9) cruza ↑ su señal | la media rápida del MACD: 1–500 (entero); la media lenta del MACD: 2–1.000 (entero); la señal del MACD: 1–500 (entero) | lenta + señal (con la fila de partida: 35) | este valor o un índice |
| Osciladores | MACD frente a 0 | MACD (12, 26) > 0 | la media rápida del MACD: 1–500 (entero); la media lenta del MACD: 2–1.000 (entero) | lenta (con la fila de partida: 26) | este valor o un índice |
| Osciladores | ROC: cambio en % en N velas | Cambio en 10 velas > 5 % | el número de velas: 1–1.000 (entero); el nivel del cambio: −100–1.000 | N (con la fila de partida: 10) | este valor o un índice |
| Volatilidad | Cierre bajo la banda inferior de Bollinger (= «Cierre frente a una banda de Bollinger») | Cierre < banda inferior de Bollinger (20, 2) | el periodo de las bandas: 2–1.000 (entero); las desviaciones de las bandas: 0,1–10; banda: inferior / superior | periodo (con la fila de partida: 20) | este valor o un índice |
| Volatilidad | Cierre sobre la banda superior de Bollinger (= «Cierre frente a una banda de Bollinger») | Cierre > banda superior de Bollinger (20, 2) | el periodo de las bandas: 2–1.000 (entero); las desviaciones de las bandas: 0,1–10; banda: inferior / superior | periodo (con la fila de partida: 20) | este valor o un índice |
| Volatilidad | ATR en % del precio | ATR (14) en % del precio > 3 % | el periodo del ATR: 1–200 (entero); el nivel del ATR: 0–100 | periodo (con la fila de partida: 14) | este valor o un índice |
| Volumen | Volumen alto | Volumen > 1,5 × su media de 20 velas | las veces la media: 0–100; el número de velas de la media: 1–500 (entero) | N + 1 (con la fila de partida: 21) | este valor o un índice |
| Volumen | Volumen bajo | Volumen < 1 × su media de 20 velas | las veces la media: 0–100; el número de velas de la media: 1–500 (entero) | N + 1 (con la fila de partida: 21) | este valor o un índice |
| Rupturas | Nuevo máximo de N velas | Cierre > máximo de las 20 velas anteriores | el número de velas: 1–1.000 (entero) | N (con la fila de partida: 20) | este valor o un índice |
| Rupturas | Nuevo mínimo de N velas | Cierre < mínimo de las 20 velas anteriores | el número de velas: 1–1.000 (entero) | N (con la fila de partida: 20) | este valor o un índice |
| Rupturas | Cierre cerca del máximo de N velas | Cierre a menos de 5 % del máximo de 50 velas | la distancia: 0,1–100; el número de velas: 1–1.000 (entero) | N (con la fila de partida: 50) | este valor o un índice |
| Mercado | Fuerza relativa en el Nasdaq-100 | Fuerza relativa > percentil 80 | el percentil: 0–100 | 253 (12 meses) (con la fila de partida: 253) | solo este valor |

Las condiciones con «lado» admiten en la fila >, < y «cruza ↑ / ↓» (las de medias, también ≥ y ≤); todas admiten «Darle la vuelta (NO)».
Las de volumen en un índice miran el volumen del fondo (QQQ, SPY…); en algunos ETF el volumen de Yahoo no es fiable.

### Lo que no se pudo añadir (el motor no lo calcula)

- **Estocástico** (por debajo o por encima de un nivel): haría falta su cálculo (%K = posición del cierre entre el mínimo y el máximo
  de N velas, y %D = su media), una función nueva en el motor y su prueba.
- **ADX** (fuerza de la tendencia): haría falta el cálculo de Wilder de +DI, −DI y su media (otra función nueva en el motor).
- **Otras medidas del valor frente al mercado** (por ejemplo, «sube más que el QQQ en 3 meses»): el motor solo da a una condición de
  «Este valor» sus propias velas; las del índice solo llegan al filtro de índice. Habría que pasar también las velas del índice a las
  condiciones del valor (un cambio en el intérprete y en el backtest).

## 14. «Backtest de un valor» y las estrategias de código en el Builder (V9.1048)

Regla (decisión de Sergi, opción A): **el Builder es para «qué es la estrategia»; la pestaña es para «cómo se ejecuta y se ve en
el gráfico».** Dos tipos de estrategia en los textos: «de tarjetas» (una lista de reglas que lee el motor) y «de código» (un programa
en JavaScript con parámetros). No se borra ninguna estrategia, dato ni cálculo; el Editor clásico no cambia.

### Auditoría (solo lectura)

- **a) Lo que hacía la pestaña «Estrategias»**: la lista con ▶/■ (activar o parar la estrategia del backtest de un valor; el selector
  de arriba solo aparece si ya hay una activa), «Condiciones de la simulación» (periodo, capital, temporalidad, comisiones), los
  filtros de mercado y del activo, la búsqueda, «+» (estrategia de código nueva), el panel de edición (nombre, color, capital, % por
  operación, años, temporalidad, descripción con el resumen de la IA, parámetros en JSON, marcadores visuales, código JS, Guardar,
  Clonar, Eliminar) y la tabla ⊞ (métricas del ranking por estrategia, activar o desactivar, cambios a la vez de temporalidad, capital
  y años, Eliminar, Nueva). **Eliminar borra de verdad** (DELETE en la base; no es una papelera).
- **b) Quién lee estrategias de código**: el backtest de un valor, Backtesting (multicartera), Optimización, la ficha del activo, el
  ranking y el guardián entienden las dos clases. **Solo las de tarjetas**: el paso 2 del Builder (las pruebas congeladas guardan
  definiciones de tarjetas y la verificación de sesgos las ejecuta con el intérprete) y, hasta hoy, «Copiar y editar». Coste de que el
  paso 2 admita código: grande (guardar el código en la prueba y ejecutarlo en los mercados ficticios y en los laboratorios); no se
  hace. El Laboratorio y Carteras QQQ + ETF no usan la tabla de estrategias (catálogo de señales propio).
- **c) Las 75 de código**: 47 tienen datos guardados (ranking de la Watchlist; «1 V50 EMA10/11» y «2 V50f1» también en el TradeLog);
  50 están activadas. Ninguna prueba congelada (LOTE_1–3, CARTERA_1–3, RETROCESOS_1, PRUEBA_EDITOR_1, PRUEBA_BUILDER_1) usa una
  estrategia de código. La estrategia activa se guarda en el navegador.
- **d) Enlaces**: no hay rutas (una sola página); se llegaba por el menú lateral, el enlace «Editor de código» del Builder y los
  botones «Probar en backtest» y «Exportar a code_js» del Editor clásico.

### Dónde ha ido cada función

| Función | Ahora |
|---|---|
| Ver una estrategia de código; cambiar sus parámetros (números), nombre, velas y descripción; resumen con la IA | Builder → pulsar su nombre → apartado «Código de la estrategia» (`components/BuilderCodigo.js`, `lib/builder/codigo.js`) |
| Ver el código | Ahí, plegado y solo para leer («Solo para leer. Si hay que cambiarlo, pídelo.») |
| Duplicar | Builder → «Desde una de mis estrategias» → «Copiar y editar» (con las de tarjetas y las de código) |
| Crear una estrategia de código | Ya no se puede: todas las nuevas, de tarjetas («+» quitado; «+ Nueva» de la tabla ⊞ abre el Builder) |
| Pasar al paso 2 | No: botón desactivado con «Las estrategias de código no se pueden probar contra el azar. Para probarla, rehazla en tarjetas.» |
| ▶/■, condiciones de la simulación, filtros, tabla ⊞ (métricas, activar o desactivar, cambios a la vez) | Se quedan en la pestaña, que se llama **«Backtest de un valor»** |
| Color, capital, % por operación, años, temporalidad, marcadores visuales, Eliminar | En la pestaña, botón ⚙ de cada fila (panel sin código, sin JSON, sin descripción y sin «Clonar»; guarda solo lo que cambia) |
| Pulsar una estrategia en la pestaña (o «editar» en la tabla ⊞) | La abre en el Builder (de tarjetas o de código) |
| «Probar en backtest» y «Exportar a code_js» del Editor clásico | Llevan a «Backtest de un valor», con esa estrategia activa |
| Enlace «Editor de código» del Builder | Se llama «Backtest de un valor» y lleva a la pestaña |

Guardar en el apartado de código: abierta y guardada sin tocar, no se escribe nada; con cambios, PUT solo de lo que cambia (params
reescrito cambiando solo esos valores, en su sitio; el código no se manda). Si estuviera en una prueba congelada y cambian sus
parámetros o sus velas, se crea «Nombre · versión N» (POST con el mismo código; `pages/api/strategies.js` acepta ahora code_js en un
POST). El panel completo de antes (`StrategyEditorPanel` sin `soloEjecucion`) queda en el código **sin enlazar**; se borrará en otra
tanda cuando Sergi confirme que no lo echa de menos.

### Los filtros de la pestaña frente a «Solo opero cuando…»

- **Filtros de la pestaña** («Filtros solo para este backtest (no forman parte de la estrategia)»): la estrategia se ejecuta entera y
  después `filtraPorEntrada` (`lib/nucleoBacktest.js`) quita las operaciones cuya entrada cae en un día en que el filtro no deja
  (mirado al cierre anterior). Una operación quitada no se sustituye: la estrategia «estaba dentro» esos días y no buscó otra entrada.
  Son la misma lista en «Backtesting» (multicartera). No entran en la huella ni en el paso 2 (las pruebas van «sin filtros»). Cálculo
  1 (el de siempre): sin dato deja pasar, «≥», EMA sobre la rejilla del activo; el cálculo 2 (catálogo) existe por filtro. Un code_js
  puede además leer `filtroActivo` de cada vela.
- **«Solo opero cuando…»** (Builder): es parte de la regla (`filtroMercado` y las filas de «Este valor» delante de la señal). El
  intérprete no arma la orden ese día y la estrategia queda libre para comprar en cuanto se cumpla; sin dato, no compra; comparaciones
  estrictas; entra en la huella, en el paso 2 y en todos los laboratorios.
- **Se suman**: en el backtest de un valor y en Backtesting, primero decide la regla (con su «Solo opero cuando…») y después el filtro
  de la pestaña quita operaciones. Para unificarlos (otra tanda) habría que decidir si los filtros de la pestaña pasan a ser filas de
  «Solo opero cuando…» (y con ello re-simulan en vez de quitar).

## 15. Editor más claro (V9.1049)

### Auditoría (solo lectura)

- **a) El orden.** En «Solo opero cuando…» y en «Compro cuando…» el orden de las filas no cambia nada: son Y / O de tres valores
  (`lib/condiciones/nucleo.js`), que no dependen del orden. En «Vendo cuando…» con «basta con una» cada fila es una salida aparte y
  el intérprete las mira en orden; todas venden a la apertura de la vela siguiente, así que el día y el precio son los mismos: solo
  cambia el motivo anotado si dos se cumplen en la misma vela. Los **stops sí dependen del orden**: se comprueban uno a uno y el
  primero que salta cierra la operación a su precio (y «se retira cuando otro lo supera» mira al de otro).
- **b) Índices.** El filtro de índice es uno (`filtroMercado: { ticker, si }`): admite varias condiciones del mismo índice (Y), pero
  no dos índices distintos. Las tarjetas ya lo garantizan: cambiar el índice de una fila cambia el de todas.
- **c) Fuerza relativa fuera del Nasdaq-100.** El percentil se calcula frente a los miembros del Nasdaq-100 de ese día y el valor no
  tiene que ser miembro (`lib/fuerzaRelativa.js`). Pero el servidor lee sus velas de los precios guardados de la app: un valor que no
  esté ahí no tiene percentil (null) y la condición no se cumple nunca.

### Cambios

- «La regla, en una frase» por bloques, un párrafo por bloque con la marca de su color: Solo opero cuando… (morado) · Compro cuando…
  (azul) · Cómo compro (gris) · Vendo cuando… (naranja) · Protección (verde azulado `#3dd6c3`, también en el borde y el título de su
  tarjeta). Los bloques vacíos no salen (Protección dice «Sin stop ni objetivo.»). Igual en «Mis estrategias» (`reglaPartes`).
- Buscador: primero las condiciones con la palabra en el nombre; debajo, «Lo mencionan en su explicación», con el trozo y la palabra
  resaltada. Sin acentos ni mayúsculas.
- Añadir: el cuadro «¿Añadir a…?» con «Cancelar», y se cierra al pulsar fuera o con Esc. Cada condición del catálogo se arrastra a
  una tarjeta (las que la admiten se iluminan y una línea marca dónde queda; las demás, en gris). Con «+», al final.
- Ordenar: asa de seis puntos en cada fila (y en los stops) y «Subir» / «Bajar» en el menú «…». Textos: «El orden no cambia el
  resultado: se miran todas a la vez, al cierre de cada vela.» (filtro y compra), el de la venta (solo el motivo) y «Se comprueban
  en este orden; el primero que salta cierra la operación.» (stops). Comprobado: los 12 órdenes posibles de compra y filtro dan las
  mismas operaciones.
- Filtro de índice: con dos o más filas de índice, la nota «Todas las filas de índice tienen que ser del mismo índice (ahora: …).»;
  la línea «Para filtrar por un índice…» va dentro de la tarjeta.
- Sin el grupo «Mercado»: la fuerza relativa va en «Osciladores», con «· comparado con [Nasdaq-100]» (un selector con una sola
  opción, `GRUPOS_FUERZA`; no se guarda: cuando haya más grupos se añadirá un parámetro con el Nasdaq-100 por defecto), su «?» nuevo
  y el aviso de la auditoría (c). La definición guardada no cambia.
- Paso 2 de las de código: «Las estrategias de código no se pueden probar contra el azar aquí, en el Builder. Para probarla aquí,
  rehazla en tarjetas.»

## 16. Dibujo de la regla y señales en el gráfico (V9.1050)

Debajo de las tarjetas del paso 1, a todo lo ancho, un panel con dos pestañas. Los dos se actualizan solos mientras se edita y salen
SIEMPRE de la regla de la pantalla (nunca con IA). Con errores: «Corrige lo que está en rojo para ver el dibujo» (o «las señales»).

- **Dibujo de la regla** (`components/BuilderDibujo.js`): diagrama de flujo horizontal en SVG. Óvalo «Cada vela, al cierre» → rombo
  morado «1 · FILTRO» (si hay) → rombo azul «COMPRO SI (TODAS / AL MENOS UNA)» → con orden en el máximo, rombo gris «¿Llega al máximo de
  la señal?» con el ajuste y la cancelación → «Compro a la apertura de la vela siguiente» (o «en el máximo de la señal») → «Tengo la
  acción» → rombo naranja «VENDO SI (BASTA UNA / TODAS)» con las condiciones de venta y, en verde azulado, la salida por tiempo, los
  stops y el objetivo → óvalo «Vendo a la apertura de la vela siguiente». Ramas «No» (rojo claro) hacia «No compro hoy: espero a la
  siguiente vela» y «Sigo dentro: miro la siguiente vela»; «Sí» en verde; la vuelta discontinua «después de vender, vuelvo a empezar».
  Como mucho 3 condiciones por rombo (cada una en una o dos líneas); «y N más» las despliega. Las condiciones con NO, en positivo
  (las frases de la regla). Scroll horizontal en pantallas estrechas.
- **Señales en el gráfico** (`components/BuilderSenales.js`, cálculo en `lib/builder/senales.js`): valor (los de `precios_simbolos`,
  velas de `leer_velas`, solo lectura) y fechas (por defecto, los 2 últimos años); el precio con las medias de la regla y su
  leyenda, la zona gris del filtro («filtro: no opero»), ▲ verde en la vela de cada compra y ▼ naranja en cada venta, «En este
  periodo: N compras · N ventas»; un panel por oscilador (RSI, MACD, ROC, ATR en %) con su nivel; y una franja por condición del
  filtro y de la compra (pintado = sí). Sin dinero. **Mismo motor**: el calentamiento de `lib/backtestActivo.js` (velasCalentamiento
  con las ventanas declaradas + conHistoria), el mismo recorte y el mismo intérprete; las compras son las entradas del periodo y las
  ventas sus salidas (sin la venta virtual del último día). Comprobado contra el backtest de un valor en AAPL 2020–2021 con
  PRUEBA_BUILDER_1 (28 y 28), Retroceso líderes RSI2 (20 y 20), Copia editor 23 (12 compras y 11 ventas: queda una abierta) y
  PRUEBA_BUILDER_1 con filtro QQQ > SMA (200) (27 y 27). La fuerza relativa no se puede calcular en el navegador (necesita todo el
  Nasdaq-100): sus filas salen sin dato y se avisa.
- **Tiempos** (mediana de 7, en el ordenador de pruebas, con las velas ya leídas): 2 años en diario ≈ 1 ms (con filtro QQQ ≈ 1,2 ms),
  10 años ≈ 1 ms, 16 años con filtro ≈ 2 ms; se recalcula 250 ms después del último cambio. Lo que más tarda es leer las velas la
  primera vez (una lectura por valor, que se recuerda). Si un cálculo pasa de 500 ms, se avisa.

## 17. Curva y copias al azar en los resultados del paso 2 (V9.1051)

### Auditoría (solo lectura)

- **a)** Ninguna prueba guardaba la evolución diaria del dinero ni la distribución de las copias. El laboratorio de cartera guarda
  CAGR, caída y ratio de la estrategia, y por cada prueba A / B la mediana, el 5 y el 95 de cada 100 y el percentil; el laboratorio
  de operaciones, la media, el 5 y el 95 de cada 100 y el percentil de las 1.000 copias.
- **b)** Recalcular al abrir haría falta volver a lanzar los laboratorios en el servidor sobre todo el universo, y si los precios
  guardados cambiaron (correcciones de Yahoo, splits) las cifras podrían no coincidir. Decisión de Sergi (opción A): guardarlo en las
  pruebas nuevas.

### Cambios

- **Sin cambiar ninguna cifra.** `lib/azarCartera.js`: las medidas salen de las mismas métricas (`aMedidas`); `creaPrueba(…, { curvas:
  true })` se queda además con la curva diaria de cada copia y `curvaReal(P)` da la de la cartera real (la de `metricasCartera`).
  `lib/editor/laboratorio.js`: el resultado lleva además `copias.medias` (las 1.000 medias). Comprobado: lo que se guardaba sale
  idéntico byte a byte a V9.1050 (motor real, 18 valores, 2 periodos; laboratorio de operaciones con 40 valores inventados; la
  verificación de sesgos, igual).
- **Qué se guarda** (`lib/builder/curvasPrueba.js`). El registro (`lab_pruebas`) admite como mucho 50 KB por fila (lo comprueba la
  tabla), así que:
  - las curvas van en **filas aparte** (`config.prueba = 'editorCurvas'`, una por variante y periodo): la estrategia y el QQQ día a
    día (en diezmilésimas del dinero inicial) y 40 copias de la prueba A repartidas de peor a mejor por su dinero final, cada 5 días
    (en milésimas; si no cabe, cada más días), todo como texto con diferencias. No cuentan como pruebas en el contador del registro
    (`cuentaPruebas`) ni salen en el historial del Laboratorio. La fila de la prueba (`editorLote`) no cambia;
  - las 1.000 medias, ordenadas y compactas, dentro de la fila del laboratorio de operaciones (`copias`, unos 2 KB por periodo).
- **En «Resultados»** (`components/BuilderCurvas.js`), debajo de la tabla, una pestaña por periodo (y un selector si hay varias
  estrategias). «Cómo creció el dinero, frente al azar» (laboratorio de cartera): la estrategia, el abanico de 40 copias y el QQQ
  (solo referencia), la caída desde el máximo con la máxima marcada, las cifras frente al QQQ y la barra 0–100 con el 95 y la
  estrategia. «Dónde queda tu estrategia entre las 1.000 copias» (laboratorio de operaciones): el histograma, la línea del 95 de
  cada 100 y la estrategia en su valor. Cada subtítulo dice prueba, laboratorio, estrategia, periodo y si decide el veredicto o es
  solo informativo. Las cifras son las guardadas (las mismas de la tabla). Las pruebas antiguas dicen «Esta prueba es antigua: la
  curva no se guardó.» (y «… las copias al azar no se guardaron.») y enseñan sus cifras y la barra.
- **Tamaño** (medido, 2 periodos de 5 años, 1 estrategia): fila de la prueba 4 KB (como antes), curvas unos 76 KB (35 y 41 KB por
  periodo; con el QQQ, unos 5 KB más por periodo), medias unos 2 KB por periodo. Una prueba nueva típica: unos 90 KB por estrategia
  (Postgres además comprime estos textos). La base ocupaba 176 MB el 24/10/2026 (154 MB son precios; `lab_pruebas`, 1 MB).

## 18. Arreglo: las curvas de Equity de «Backtest de un valor» no se veían (V9.1052)

- **Causa**: en V9.992 (contraste del texto secundario) el color de la línea punteada del capital inicial de
  `components/EquityChart.js` pasó de `'#3d5a7a'` a `'var(--text3)'`. lightweight-charts (4.2.0) no entiende variables CSS: la
  serie se crea sin error, pero al pintar lanza «Cannot parse color: var(--text3)» y el lienzo se queda vacío, así que no se veía
  NINGUNA línea (Simple, Compuesta, B&H…) con ninguna estrategia ni valor. No viene de V9.1048–V9.1051: los datos que recibe el
  gráfico son idénticos en V9.1047 y en V9.1052.
- **Arreglo**: ese color pasa a `'#6a8aa8'` (el valor actual de `--text3`). Nada más; ningún cálculo cambia. Era el único color
  `var(--…)` pasado a lightweight-charts en el proyecto.
- **Comprobado**: `/api/datos` real (Yahoo) con «1 V50 EMA10/11» y «23 EMA20 breakouts» sobre AAPL y QQQ, código de V9.1047 y de
  ahora: curvas iguales (315 puntos en cada una; Simple, Compuesta, B&H y SP500). El `EquityChart` real montado en el navegador con
  esas curvas: el de V9.1051 no pinta nada (0 píxeles de las tres líneas, el error de arriba); el de V9.1052 pinta Simple,
  Compuesta y B&H en los cuatro casos, sin errores.

## 19. Arreglos pequeños del paso 1 y de los gráficos del paso 2 (V9.1053)

### Auditoría (solo lectura)

- **Comprobaciones comunes**: los scripts están en el scratchpad de la sesión `0c02b5f9` de Claude Code (`bateria.js`,
  `prueba_cartera1000.js`, `huellas_lab.js`, `cargador.js`, `entorno_cache5.js`) y no en el repositorio; la base se lee con el
  token de `supabase login` (Administrador de credenciales de Windows), siempre en solo lectura. Ejecutados en V9.1052: batería
  52 de 52 y 44 de 44 byte a byte; LOTE_1–3 y CARTERA_1–3, 12 de 12; huellas PRUEBA_EDITOR_1 (a2cdfd85), RETROCESOS_1 (23c5006c) y
  PRUEBA_BUILDER_1 · 2026-10-22 (0d6726ec).
- **«Cambios sin guardar»**: no hay ningún texto con ese nombre; lo que depende de «hay cambios» es el aviso amarillo de versión
  nueva («Al guardar se creará la versión 2…») y si «Guardar» escribe. Fallaba con los números que en la estrategia son un
  parámetro con nombre (por ejemplo `$ema` en «Copia editor 23»): la casilla escribía el número fijo en la fila (`20` en lugar de
  `$ema`), así que al volver a dejarlo como estaba la estrategia ya no era la guardada.
- **«Subir» / «Bajar»**: existen, dentro del menú «…» de cada fila (debajo de «Darle la vuelta»), y solo salen cuando la tarjeta
  tiene más de una fila. Se dejan ahí.
- **Señales con velas semanales**: se dibujaban velas DIARIAS y la regla se calculaba sobre ellas (por ejemplo, PRUEBA_BUILDER_1
  semanal en AAPL 2016–2021: 1.511 velas y 65 compras, cuando el backtest hace 16 sobre 313 semanas).

### Cambios

- Una casilla cuyo número es un parámetro con nombre cambia el valor del parámetro y la fila sigue diciendo `$nombre` (filas de
  las tarjetas, cancelar la orden, stops, velas de la orden, objetivo y salida por tiempo). Si el parámetro salía de su valor por
  defecto y se vuelve a ese valor, se quita otra vez de los valores. Así, volver a dejarlo como estaba = lo guardado, byte a byte:
  sin aviso de versión y «Guardar» no escribe.
- `lib/builder/senales.js`: con velas semanales construye las semanas desde las diarias (`semanalesDesdeDiarias`, como
  `pages/api/datos.js`), del valor y del índice del filtro.
- `components/BuilderCurvas.js`: los dos gráficos se dibujan a su ancho real (1 unidad = 1 píxel, medido con ResizeObserver), con
  todas las letras a 12 px; la curva en escala logarítmica (marcas 1-2-5 en euros y la nota «escala logarítmica»); las etiquetas
  del final de las líneas, al menos 16 px separadas (y, si se salen por abajo, suben); los textos junto a una línea vertical van a
  su izquierda en la mitad derecha. Ninguna cifra cambia.
- Comprobado: las 4 estrategias del editor, cambiar y volver = lo guardado; ida y vuelta sin escribir nada; 4 casos semanales
  (AAPL, MSFT, QQQ) con las mismas compras (fecha y precio) y ventas que `backtestActivo`; gráficos con un caso en que la
  estrategia acaba exactamente donde la peor copia; comprobaciones comunes.

## 20. Nuevo paso 1 con tres pestañas y cifras al momento (V9.1054)

### Auditoría (solo lectura)

- **Precios de 2010–2015**: la caché de la app (`precios_diarios`) tiene 329 valores; 206 tienen 2010–2015 completo. Los que no:
  los que empezaron a cotizar después (TSLA desde 29/06/2010, META 2012, BTC-USD 17/09/2014, ETH-USD 2017…). GC=F está desde
  2006. GLD NO está en la caché: no sale en la lista de valores de la pestaña (la lista son los valores con precios guardados);
  se trae igual que cualquier otro con `node scripts/llenaCachePrecios.js --simbolo GLD --anios 30`, como IWM y DIA (§13).
- **Las cifras de «Backtest de un valor»** salen de `lib/backtestActivo.js` (el núcleo: operaciones, comisiones, capital,
  curvas) y de `calcMetrics` (lib/utils.js) en `pages/index.js`. Las dos son puras y funcionan en el navegador.

### Cómo queda

- El paso 1 tiene tres pestañas: **Tarjetas** (lo de antes, sin el panel de debajo), **Señales en el gráfico** y **Dibujo de la
  regla** (el diagrama a todo el ancho). Con errores en la regla, las otras dos lo dicen («La regla tiene errores: corrígelos en
  «Tarjetas»…»), la pestaña lleva ⚠ y no dibujan.
- **Señales en el gráfico** (`components/BuilderSenales.js`, `lib/builder/ensayo.js`):
  - Fila de arriba: valor; fechas «Ensayo · 2010–2015» (por defecto) u «Otras fechas»; las velas de la estrategia (solo se
    muestran); una casilla por cada número de cada fila de las tarjetas (y de la orden en el máximo, los stops, el objetivo y la
    salida por tiempo), escrita como la fila («Compro: Cierre > máximo de las [20] velas anteriores»). Si el valor tiene menos de
    4 años antes de 2016, el ensayo es la primera mitad de su historia, con un aviso (BTC-USD: 17/09/2014 – 05/10/2020). Si las
    fechas tocan 2016–2025, la nota «Estas fechas incluyen 2016–2025, los años que usa el paso 2 para la prueba contra el azar.»
  - Las casillas son SOLO PARA PROBAR: se aplican a una copia (`aplicaPrueba`, con la misma regla que la casilla de las tarjetas:
    un parámetro con nombre cambia su valor; si no, el número en su sitio). La cambiada sale en ámbar con «(guardado: X)». Solo si
    algo es distinto de lo guardado salen «Volver a los guardados» y «Guardar estos valores en la estrategia» (regla de versiones
    de siempre; después se sigue en esta pestaña con la estrategia guardada). Viven en el editor mientras está abierto; al salir y
    volver a entrar, se empieza con los guardados.
  - Gráfico a todo el ancho que dejan las cifras. Sobre el precio: las medias, el máximo y el mínimo de N velas en escalera
    (`nuevoMaximo`, `nuevoMinimo`, `cercaMaximo`, con las mismas funciones que las condiciones) y las bandas de Bollinger. Los
    osciladores, en paneles debajo, con el eje de la derecha del mismo ancho (72 px) para que queden alineados.
  - Las franjas «Se cumple cada condición» van DENTRO del gráfico de precio (una serie de barras por condición, cada una en su
    banda de altura): comparten exactamente su escala de tiempo, también al hacer zoom o moverse. Su nombre, encima, a la izquierda.
  - A la derecha (como el boceto Paso1MetricasB): la línea «Compuesto: … Comisión: la de «Backtest de un valor».», la tabla «Tu
    regla / Comprar y mantener [VALOR]» (CAGR · Max Drawdown · Win Rate · Factor de beneficio · Operaciones · Ganancia / pérdida
    media · Tiempo invertido, en %), en gris con «Solo N operaciones: puede ser suerte.» si hay menos de 30, y «Cómo habría crecido
    100 (en %, sin euros)». Nada se guarda.
- **Las cifras = «Backtest de un valor»** (`cifrasRegla`): el mismo `backtestActivo` (con el intérprete del editor) sobre las velas
  guardadas, 100 % del capital, 10.000 € (las cifras son en %) y la comisión de «Backtest de un valor» (la página se la pasa al
  Builder); y la misma `calcMetrics` con los mismos argumentos. «Tu regla» es la columna Compuesta (CAGR compuesto y caída de la
  curva compuesta). Los filtros del panel de «Backtest de un valor» no cuentan (no son de la estrategia). Con fechas que llegan a
  hoy, la última vela puede diferir mientras el mercado está abierto (el servidor marca la vela en curso; aquí no hay ese dato).
- Comprobado: «Retroceso líderes RSI2», «Copia editor 23» y «PRUEBA_BUILDER_1» sobre AAPL y QQQ, en 2010–2015 y 2020–2021, contra
  el `pages/api/datos.js` real (con las mismas velas servidas como Yahoo) y las cifras calculadas como `pages/index.js`: las mismas
  operaciones (fechas, precios, % y capital) y las 10 cifras idénticas al bit, con la comisión de 0,36 € y sin ella; las curvas
  de «crecer 100» = las de su gráfico. Ensayo de AAPL y BTC-USD; casillas de las tres estrategias (probar cambia la copia; volver
  = la guardada byte a byte); montaje de las tres pestañas; y en el navegador (página temporal con datos fijos): franjas y canales
  dibujados, casilla resaltada, botones, recálculo y «Volver a los guardados», sin errores en la consola.

## 21. Piezas para la estrategia de las Tortugas (V9.1055)

Toca el motor del editor (lib/editor/interprete.js), pero solo detrás de tipos y campos NUEVOS: una definición que no los usa
hace exactamente lo mismo que antes (comprobado byte a byte con las estrategias del editor, la batería y las huellas).

- **«Cómo compro» · Orden en el nivel de ruptura** (`entrada.orden = { tipo: 'ruptura', nivel: { velas: N } }`): en cada vela sin
  posición, compra en cuanto su máximo SUPERA (estrictamente) el máximo de las N velas ANTERIORES (sin contar la actual; las mismas
  `maximoPrevio` que «Nuevo máximo de N velas»). Precio: ese nivel; si la vela abre ya por encima, a la apertura. No hay orden viva
  entre velas: el nivel se rehace en cada una. La señal («Compro cuando…») pasa a ser opcional (se mira al cierre de la vela
  anterior, con el filtro); sin ninguna fila, la orden está puesta siempre. No admite «cancelar».
- **Stop fijo por ATR** (`{ tipo: 'atrCompra', k, periodo }`): precio de compra − k × ATR (periodo) de la vela ANTERIOR a la compra
  (sin mirar el futuro); se calcula una vez y no se mueve. El de antes (`atr`) usa el ATR de la vela de la señal y no cambia (con
  la compra a la apertura, las dos son la misma vela); en las tarjetas se llama ahora «Según la volatilidad (ATR de la vela de la
  señal)» para que no se confundan.
- **Stop que sube con el mínimo de N velas** (`{ tipo: 'minimoMovil', n }`): el mínimo de las n velas anteriores (sin la actual),
  recalculado en cada vela; solo sube. Al comprar, el de las n velas anteriores a la compra.
- **Con varios stops · «Manda el más alto»** (`stopsModo: 'masAlto'`): en cada vela suben primero los stops que se mueven y el stop
  activo es el mayor; salta dentro de la vela a su precio, o a la apertura si abre ya por debajo. El historial (`stopHistory`) anota
  el stop activo al comprar y cada vez que cambia, y el riesgo del objetivo en R es el del stop activo al comprar. Sin el modo, los
  stops se miran en su orden, como siempre.
- **Dibujo sobre el precio**: el canal de compra (verde) y el mínimo de N velas (naranja) en «Señales en el gráfico» (en escalera)
  y en «Backtest de un valor» (series del intérprete con su color); el stop activo (rojo), solo mientras hay operación: en
  «Backtest de un valor» es la línea de stop de siempre (sale del historial); en «Señales en el gráfico», una línea en escalera.
- **Catálogo**: «Piezas de compra y de stop», debajo de los grupos, con las tres, su «?» con ejemplo y «+» (no son condiciones:
  «+» las pone en «Cómo compro» o en «Protección»). En «Protección», con dos stops o más, «Con varios stops: en su orden / manda el
  más alto» con su «?». **Dibujo de la regla**: el rombo «¿Supera el máximo de las N velas anteriores?», «Compro en el nivel de
  ruptura», y los stops con «manda el más alto». **Casillas de prueba**: la N de la ruptura y los números de los stops nuevos.
- **Calentamiento** (lib/editor/historia.js) y **laboratorio del paso 2** (`calculablesDefinicion`): cuentan la N de la ruptura, el
  ATR de la compra (periodo + 1) y la n del mínimo; sin señal, «siempre». **Exportar a code_js**: con estas piezas lo dice y no
  exporta (el motor copiado no las tiene).
- Comprobado: casos calculados a mano (ruptura dentro de la vela a 12; con el máximo justo en el nivel, no compra; ruptura con
  salto, a la apertura 12,5; stop fijo por ATR que manda al principio en 99 y el mínimo de 3 velas que lo supera, 99,5 → 101 → 102,
  venta a 102 dentro de la vela; la misma con la vela abriendo a 101, venta a la apertura); «Tortugas 20/10 · ATR 14 × 2» hecha con
  las tarjetas sobre AAPL 2020–2021: las mismas 8 operaciones (fechas y precios) en «Señales en el gráfico», en «Backtest de un
  valor» y en el laboratorio del paso 2; las 4 estrategias del editor en AAPL y QQQ, diario y semanal: intérprete, laboratorio y
  calentamiento idénticos a V9.1054; ida y vuelta; montaje de las pantallas; comprobaciones comunes.

## 22. Las comprobaciones comunes, en el repositorio (scripts/comprobaciones/)

Hasta V9.1055 vivían en el scratchpad de una sesión de Claude Code. Ahora están en `scripts/comprobaciones/`, sin ninguna
credencial ni ruta de la máquina:

- `comunes.sh`: lo lanza todo y compara el árbol de trabajo con una copia de la versión anterior (por defecto HEAD; otra con el
  primer argumento) que hace con `git archive` en `scripts/comprobaciones/.viejo/`. Pasos: guardián, build, batería, cartera,
  lotes y huellas; cada salida en `scripts/comprobaciones/salida/<paso>.txt`. Termina en 0 si todo va bien. Unos 15 minutos.
- `bateria.js`: la batería de V9.949, 52 respuestas de /api/multibacktest (13 configuraciones × listas V50 y Degiro × diario y
  semanal) y 44 con `conCandidatos`, byte a byte. `entorno.js` simula Yahoo (fotos) y Supabase (las estrategias de la última
  copia de `backups/`, solo lectura).
- `cartera.js`: CARTERA_1–3 y las cuatro exploraciones, idénticas (21 resultados).
- `lotes.js`: las huellas de LOTE_1–3 y CARTERA_1–3 frente a las de `lib/lotesLab.js`.
- `huellas.js`: las huellas de PRUEBA_EDITOR_1 (a2cdfd85), RETROCESOS_1 (23c5006c) y PRUEBA_BUILDER_1 · 2026-10-22 (0d6726ec),
  frente a las de `editor_lotes`. Lee la base en SOLO LECTURA con `scripts/guardian/lecturaBd.js` (el mismo acceso que el
  guardián y la copia: el token de `supabase login` o `SUPABASE_ACCESS_TOKEN`, y el proyecto de `.env.local`).
- `cargador.js`: carga el código con el SWC de Next, con dos árboles a la vez (antes y ahora).

**Qué hace falta en la máquina** (no está en git): `npm install`; una copia en `backups/` (`npm run backup`), de donde salen las
estrategias con su code_js; `supabase login` para `huellas.js`; y las fotos de precios `foto_v50.json`, `foto_degiro.json`,
`foto_mom.json` y `yahoo_foto.json` (unos 57 MB: demasiado para un repositorio público) en `scripts/comprobaciones/datos/` o en la
carpeta que diga `COMPROBACIONES_DATOS`. Las fotos tienen que ser SIEMPRE las mismas (son la referencia fija de la batería): hoy
están en el scratchpad de la sesión 0c02b5f9 de Claude Code; conviene copiarlas a `scripts/comprobaciones/datos/` y guardarlas.

**Lanzarlo:**

    bash scripts/comprobaciones/comunes.sh
    COMPROBACIONES_DATOS=/ruta/a/las/fotos bash scripts/comprobaciones/comunes.sh

Comprobado en V9.1056 desde la nueva ubicación: el mismo resultado que el arnés de antes (guardián 0, build, batería 52/52 y
44/44 byte a byte, 21 resultados de cartera idénticos, lotes y carteras 12 de 12 (6 con la versión anterior y 6 con la de ahora), las tres huellas).
- **Esperar a lo que se busca, no un tiempo fijo** (`azar-graficos.js` y `tesis-enlaces.js`): con el equipo cargado, las esperas de pocos milisegundos hacían fallar de vez en cuando «si fallan los precios» y «con esa tesis abierta». Ahora `hasta(condición)` mira cada 5 ms, con 20 s como máximo, y el `ok()` de después sigue siendo quien da el veredicto. Quedan esperas fijas solo donde no hay nada que buscar: tras desmontar y para ver que algo NO aparece, siempre después de que hayan llegado los datos.

## 23. Señales en el gráfico: el stop cortado, franjas de las piezas y comisiones pagadas (V9.1057)

### Auditoría (solo lectura)

- **«Tortugas 20/10» en AAPL 2010–2015** (precios de la caché de la app): 30 operaciones, todas cerradas por el stop. Entre la venta
  del 27/09/2012 (23,61) y la compra del 22/03/2013 NO hay operación abierta, y en julio–agosto de 2015 solo del 20 al 22 de julio.
  El motor está bien: el historial del stop de cada operación cae dentro de sus fechas.
- **La causa**: en «Señales en el gráfico» el stop iba en UNA serie con huecos (velas sin valor), y lightweight-charts une los
  puntos de una serie por encima de los huecos: de ahí la línea plana hacia 23,5 hasta abril de 2013 y hacia 31,5 en 2015. En
  «Backtest de un valor» (components/CandleChart.js) cada operación ya tiene su propia línea de stop, de su compra a su venta: en
  el código no hay nada que una dos operaciones.
- **Comisiones**: el núcleo (lib/nucleoBacktest.js) descuenta en la columna compuesta, en cada operación, la comisión de compra
  (fija + % del importe) y la de venta (fija + % del importe de salida), y la anota en `comisionCompuesta` (solo si hay comisión).

### Cómo queda

- **Stop activo**: `calculaSenales` da, además de `valores`, `tramos` (uno por operación: [[índice, nivel], …]) y el gráfico dibuja
  una línea por tramo: solo mientras hay operación abierta, sin unir la venta de una con la compra de la siguiente. Como las flechas,
  solo cuentan las operaciones que empiezan en las fechas elegidas (antes, una que venía del calentamiento pintaba el stop al
  principio del periodo sin estar en la lista).
- **Franjas de las piezas** (`tarjeta: 'pieza'`, con su color, en la misma escala de tiempo que las velas): «Supera el máximo de N
  velas» (con la orden en el nivel de ruptura: el máximo de la vela supera el de las N anteriores, la misma `maximoPrevio` y el
  mismo «>» del motor), «Toca el stop» (con stops: la vela en que el motor vende por un stop; las salidas por stop son las que traen
  su nivel, `stopPx`) y «Con operación abierta» (con la ruptura o con stops: de la compra a la venta, las dos incluidas).
- **«Comisiones pagadas»** en la tabla de cifras: la suma de `comisionCompuesta` de las operaciones (`cifrasRegla` → `comisiones`),
  y su % sobre el capital inicial (10.000 €). Con solo comisión fija por compra: «30 × 0,36 € = 10,80 € · 0,11 % del capital
  inicial»; con venta o porcentaje, la cuenta entera («30 compras × 1,00 € + 30 ventas × 2,00 € + 0,10 % del importe en cada compra
  y en cada venta = …»); sin comisión, «0,00 € · «Backtest de un valor» no tiene comisión».
- Comprobado: Tortugas 20/10 en AAPL 2010–2015: 30 tramos, cada uno de la compra a la venta de su operación, nada en los dos
  tramos del aviso; franjas contadas a mano (266 velas con ruptura, 30 toques, 627 velas con operación abierta; cada compra es una
  vela con ruptura); comisiones: 10,80 € y el capital compuesto final rehecho a mano (25.150,27 frente a 25.165,58 sin comisión), y
  con 1 € + 2 € + 0,1 % la suma a mano (1.226,16 €); las 5 estrategias del editor en AAPL (diario y semanal, 2010–2015 y 2020–2021)
  iguales a V9.1056 salvo lo nuevo (las cifras, idénticas); ida y vuelta; montaje; comprobaciones comunes.

## 24. Buscadores por texto (V9.1058)

### Auditoría (solo lectura)

- El selector «Valor» de «Señales en el gráfico» era un `<select>` con los tickers de `precios_simbolos` (389), sin nombres. El de
  «Backtest de un valor» NO es el mismo componente (allí el valor sale de la lista de la barra lateral): no cambia.
- Nombres: de los 389 valores con precios guardados, 382 tienen nombre en la lista de seguimiento (`watchlist.name`) o en el
  universo (`universo_miembros.nombre`); los 7 que no (DIA, FI, IWM, MYL, QLD, QQQ, RIMM) se buscan por el ticker.

### Cómo queda

- `lib/builder/buscar.js` (puro): `coincide` (sin distinguir mayúsculas ni acentos; cada palabra escrita tiene que estar en alguno
  de los textos), `filtraValores` (primero el ticker igual a lo escrito, luego los que empiezan por ello, luego el resto) y
  `conNombres` (el nombre de la lista de seguimiento y, si no, el del universo).
- **Valor** (`components/BuscadorValor.js`): casilla donde se escribe; la lista se abre debajo con «TICKER  Nombre» y se filtra
  («NVDA», «nvidia», «semi»…). Flechas para moverse, Enter para elegir, Escape para dejarlo como estaba; con el ratón, clic en la
  fila. Mientras no se escribe, enseña el valor elegido y su nombre al lado. `cargaSimbolos` devuelve ahora `{ simbolo, nombre }`
  (BuilderPanel lee también `watchlist` y `universo_miembros`; si fallan, solo tickers).
- **Mi trabajo**: casilla «Buscar por nombre o por la regla…» junto a las pestañas; filtra «Mis estrategias» por nombre y por la
  frase de la regla (la misma que se ve debajo del nombre) y «Mis pruebas» por nombre y por las estrategias que incluyen. Las
  pestañas y los filtros dicen cuántas quedan («3 de 89»); sin ninguna, «Nada con «…»».
- **Desde una de mis estrategias**: casilla encima del desplegable que filtra por nombre; sin ninguna, «Ninguna estrategia con «…»»
  y «Copiar y editar» desactivado.
- Comprobado: `buscar.js` con casos a mano (acentos, mayúsculas, varias palabras, orden); montaje con estado (renderToString con lo
  escrito): el selector con «NVIDIA» deja solo NVDA, con «zzz» lo dice; «Señales en el gráfico» con símbolos sueltos y con nombres;
  «Mi trabajo» con «TORTUGAS», con «stop» (por la regla, en las dos pestañas de filtro) y con algo que no existe; «Mis pruebas» por
  su nombre; el desplegable de copiar con «tortu» y sin nada; comprobaciones comunes. No probado en el navegador: el teclado y el
  ratón del selector.

## 25. Swings confirmados (V9.1059)

Toca el motor del editor, pero solo detrás de condiciones, tipos y campos NUEVOS: una definición que no los usa hace exactamente
lo mismo que antes (comprobado con las 5 estrategias del editor, la batería, las carteras, los lotes y las huellas).

### La definición (sin mirar el futuro)

- **Máximo de swing**: la vela V cuyo máximo es ESTRICTAMENTE mayor que el de las L velas anteriores y que el de las R siguientes;
  **mínimo de swing**, lo mismo con los mínimos (estrictamente menor). Un empate, o un dato que falte en la ventana, no es swing.
  L y R de 1 a 20 (2 y 2 por defecto).
- **Confirmación**: el swing existe a partir del CIERRE de la vela V + R. `swings(velas, lado, L, R)` (lib/condiciones/indicadores.js)
  da la lista y, por vela, el último confirmado hasta su cierre (`porVela[t]`, que solo depende de las velas hasta t).
  `ultimoSwing` (el confirmado hasta el cierre de t: el de las condiciones de la vela t) y `swingPrevio` (el del cierre de t − 1:
  el de las órdenes y los stops, que actúan dentro de la vela t; y la línea del gráfico).

### Piezas nuevas (grupo «Swings» del catálogo)

- Condiciones (lib/condiciones/catalogo.js, con su ficha en lib/builder/fichas.js): **Mínimos crecientes** y **Máximos crecientes**
  (`{ n, izquierda, derecha }`: los n últimos swings confirmados, cada uno más alto que el anterior; con menos de n, sin dato),
  **El cierre supera el último máximo de swing** y **El cierre cae bajo el último mínimo de swing** (`{ izquierda, derecha }`).
- **Orden en el último máximo de swing** (`entrada.orden = { tipo: 'swing', nivel: { izquierda, derecha } }`): compra en cuanto el
  máximo de una vela SUPERA el último máximo de swing confirmado hasta el cierre de la anterior; a ese nivel, o a la apertura si
  abre ya por encima. Cada swing se usa UNA vez: en cuanto el precio lo supera (con compra o sin ella: operación abierta, filtro…)
  queda gastado hasta el swing siguiente (`ordenSwing`, que solo depende del precio). La señal es opcional, como con la ruptura.
- **Stop bajo el último mínimo de swing confirmado** (`{ tipo: 'swingMinimo', izquierda, derecha }`): al comprar, el último mínimo
  de swing confirmado hasta el cierre de la vela anterior; en cada vela se recalcula y solo sube; salta dentro de la vela a su
  precio, o a la apertura si abre por debajo. Funciona con «manda el más alto» (el mismo camino que el stop que sube con el mínimo
  de N velas).
- Calentamiento y laboratorio del paso 2: L + R + 1 velas (la orden y el stop); las condiciones, (L + R + 1) × n.
- **Exportar a code_js**: con cualquiera de estas piezas no exporta y lo explica (el motor copiado no sabe cuándo se confirma un
  swing).

### Dibujo

- Un punto en la vela de cada swing (los máximos arriba, verdes; los mínimos abajo, naranjas) y la línea de su nivel («último
  máximo / mínimo de swing (L/R)»), en escalera, que empieza en la vela SIGUIENTE a la confirmación (V + R + 1), nunca en V. En
  «Señales en el gráfico» con la leyenda «● swing (la línea empieza al confirmarse)» y su «?»; en «Backtest de un valor», las series
  del intérprete (`escalera: true`, que ahora pasa lib/graficoEstrategia.js y pinta CandleChart) y los eventos `swingMax` /
  `swingMin` (puntos sin texto; el detalle, en el tooltip del razonamiento).
- Franjas: las filas de filtro y compra con estas condiciones (como todas), las de «Vendo cuando…» con una condición de swing
  (naranja) y la pieza «Supera el último máximo de swing (L/R)», además de «Toca el stop» y «Con operación abierta».
- Casillas de prueba: L, R y n de cada fila, y L y R de la orden y del stop. Dibujo de la regla: el rombo «¿Supera el último máximo
  de swing (L/R) confirmado?».

### Comprobado

- A mano: (a) máximos 100, 103, 107, 105, 102 con L = R = 2 → swing en 107 (3.ª vela), confirmado al cierre de la 5.ª, usable desde
  la 6.ª (y sin la 5.ª, no existe); (b) empates → sin swing; (c) mínimos crecientes y no crecientes con n = 2 y 3, máximos con
  empate (no crecen), el cierre bajo el último mínimo de swing; (d) la orden dentro de la vela (107), con salto en la apertura (109)
  y con el máximo justo en el nivel (no compra); (e) un mismo swing no dispara dos compras, tampoco si se superó sin comprar;
  (f) el stop bajo el mínimo de swing 90 → 92 (sube en la vela siguiente a la confirmación), con salto en la apertura (vende a 91) y
  dentro de la vela (92), también con «manda el más alto».
- «Swings 2/2» hecha con las funciones de las tarjetas (solo opero con mínimos crecientes; orden en el último máximo de swing; stop
  bajo el último mínimo de swing; NO se ha guardado en la base) sobre AAPL 2020–2021: las mismas operaciones (fechas y precios) en
  «Señales en el gráfico», «Backtest de un valor» y el paso 2; la línea empieza en V + R + 1 en los 64 máximos del periodo; las
  series y los puntos pasan la normalización del gráfico sin avisos.
- No mira el futuro: AAPL 2017–2022 cortado en 5 fechas: las cuatro condiciones (con varios L, R y n), los swings, la orden y las
  operaciones cerradas antes de cada corte, idénticos; la abierta al corte, con la misma entrada.
- Las 5 estrategias del editor (AAPL y QQQ, diario y semanal, 2010–2015 y 2020–2021): intérprete, señales, cifras, laboratorio,
  calentamiento y exportar idénticos a V9.1058; ida y vuelta; montaje del editor, de «Señales en el gráfico» y del dibujo;
  comprobaciones comunes.

## 26. Ajustes de pantalla: buscadores, franjas con su nombre a la izquierda y la columna de cifras (V9.1060)

Solo colocación: ningún cálculo cambia (lib/ no se toca).

- **Mi trabajo**: la casilla «Buscar por nombre o por la regla…» va en la fila de cabeceras de la tabla, a la derecha del título de
  la primera columna («Estrategia» en «Mis estrategias», «Prueba» en «Mis pruebas»). Busca lo mismo que en V9.1058.
- **Desde una de mis estrategias** (`components/BuscadorEstrategia.js`): un solo buscador, como el del catálogo de condiciones, en
  lugar de la casilla + el desplegable. Se escribe y debajo salen las que coinciden por nombre (sin distinguir mayúsculas ni
  acentos), agrupadas «De tarjetas» / «De código»; flechas, Enter y Escape (vuelve a la elegida), o clic. Con la casilla vacía (o con
  el nombre de la elegida) y al pulsar en ella, salen todas. Al elegir una, su nombre queda escrito y se activa «Copiar y editar»;
  hasta entonces, o si se escribe otra cosa, está desactivado; sin ninguna, «Ninguna estrategia con «…»». La tarjeta deja de cortar
  lo que sobresale (la lista no se recorta en su borde).
- **Señales en el gráfico · franjas**: los nombres («Supera el máximo de 20 velas · 266 velas»…) van en una columna fija de 250 px a
  la izquierda del gráfico (en pantallas estrechas encoge hasta 120), uno por fila, con su color y a la altura de su franja; los
  osciladores dejan el mismo hueco para seguir alineados con las velas. Para que la franja caiga justo en su fila, el gráfico se
  crea con el alto de la zona de dibujo + el eje de fechas (28 px) y, si el eje mide otra cosa, se corrige al momento
  (`paneSize`). Sin el logo de lightweight-charts (`attributionLogo: false`, tapaba las franjas): el enlace a TradingView que pide su
  licencia va en la línea de debajo del gráfico.
- **Comisiones pagadas**: solo el importe («30 × 0,36 € = 10,80 €»), sin el % del capital inicial.
- **Columna de cifras** (tabla + «Cómo habría crecido 100»): empieza a la altura de la fila de controles (Valor / fechas / casillas);
  la fila, los avisos y el gráfico ocupan el ancho restante. Si no caben las dos (menos de unos 1.040 px de ancho útil), la columna
  baja debajo del gráfico.
- Comprobado: montaje SWC (renderToString con estado) de «Mi trabajo» (las dos pestañas, la casilla en la cabecera, el mismo
  filtrado con «TORTUGAS», «stop» y «v50» en los dos filtros), del buscador de copiar («v50» y «V50»: las 14 de código; «tortu» y
  «TÓRTU»: Tortugas 20/10; «zzqq no existe»: el aviso y el botón desactivado; vacía y pulsada: las 88; elegida: activo) y de
  «Señales en el gráfico»; con «Tortugas 20/10» en AAPL 2010–2015, las señales, las franjas (266, 30 y 627 velas) y las cifras
  idénticas a V9.1059, la tabla igual salvo la fila de comisiones. En el navegador (los componentes compilados, sin la app): a
  1440 px la columna de cifras empieza en la misma línea que los controles y nada se sale; a 1280, igual; a 1024 y 768 la columna
  baja; cada franja (12 px) centrada en su etiqueta (18 px); teclado y ratón del buscador de copiar. Las 5 estrategias del editor
  (AAPL y QQQ, diario y semanal) idénticas a V9.1059; ida y vuelta; comprobaciones comunes.

## 27. Señales en el gráfico más grande y Dibujo de la regla que cabe en pantalla (V9.1061)

Solo pantalla: ningún cálculo cambia (lib/ no se toca; las señales, las flechas, las franjas y las cifras, idénticas a V9.1060).

- **Gráfico**: usa todo el ancho de su columna (a la izquierda de la de cifras) y el alto que queda libre en la pantalla: el
  contenedor que hace scroll menos lo que hay encima del gráfico y lo que va debajo (franjas, eje, osciladores y la línea de
  debajo); como mínimo, 300 px de velas. Se vuelve a medir al cambiar el tamaño de la ventana.
- **Nombres de las franjas**: cada uno en una línea fina de texto (11 px) justo ENCIMA de su franja, alineado a la izquierda y con su
  color; ya no en una columna aparte (V9.1060): las velas, las franjas y los osciladores empiezan en el mismo borde izquierdo y en la
  misma escala de tiempo. Cada fila: 14 px de nombre + 10 px de franja + 2 px de aire.
- **Zona gris del filtro**: mucho más suave (`rgba(139,155,173,0.045)`) y DETRÁS de las velas (se crea antes que ellas). En la leyenda,
  una casilla «filtro: no opero» la enseña u oculta sin rehacer el gráfico (por defecto, enseñada). La franja del filtro, igual.
- **Puntos de swing**: puntitos de 2 px un poco por encima del máximo (o por debajo del mínimo) de su vela, en una serie de puntos sin
  línea; las marcas de lightweight-charts no bajan de un tamaño mínimo y tapaban las velas.
- **Dibujo de la regla** (`colocaDibujo`, pura): cada rombo, a la medida de su texto (la línea a dy del centro tiene sitio para
  W · (1 − 2(|dy| + 7) / H); se prueban varios altos) y el título partido en líneas («¿Supera el último máximo de swing / (2/2)
  confirmado?» ya no se sale); cajas y óvalos, a lo ancho de su texto. Se mide el ancho de la tarjeta y se prueba: una fila; dos
  filas partidas antes de «Compro» (la compra arriba; comprar, tener la acción, vender y los stops abajo) o antes de «Tengo la
  acción»; menos hueco entre formas; textos más estrechos (40, 32, 26 y 22 letras). Entre las dos filas, una flecha más gruesa que
  baja por la derecha y entra en la primera forma de abajo; la vuelta discontinua al principio va por debajo y sube por el borde
  izquierdo. Si nada cabe, se encoge hasta el 80 % y, más estrecho, hace scroll.
- Comprobado: montaje SWC (renderToString con estado) de «Señales en el gráfico» con «Tortugas 20/10» y «Swings 2/2» en AAPL
  2010–2015 (señales, cifras, compras y ventas idénticas a V9.1060; los nombres encima de su franja; la casilla de la zona, marcada
  por defecto y desmarcada con `verZonaInicial`) y del dibujo de las 6 estrategias del editor a 1.350 y 930 px de tarjeta (nunca más
  ancho; cada línea dentro de su forma). En el navegador (los componentes compilados, sin la app): a 1440 y a 1024 px, sin
  desplazamiento horizontal; el gráfico llega al pie de la pantalla (y a 300 px de velas en pantallas bajas); cada franja, pintada
  en los 10 px de debajo de su nombre; con zoom (7 px por vela), 564 de 564 (Swings 2/2) y 363 de 363 (Tortugas) marcas de franja
  en la x de su vela, del color que toca; la casilla quita y pone la zona sin rehacer el gráfico; el dibujo de Swings 2/2 (1.330 ×
  634 px a 1440) y el de Tortugas, con TODO el texto dentro de su rombo o su caja (medido con getBBox), también a 1024. Las 6
  estrategias del editor (AAPL y QQQ, diario y semanal) idénticas a V9.1060; ida y vuelta; comprobaciones comunes.

## 28. Swings: «Estructura alcista» y dibujo en tramos (V9.1062)

Toca el motor solo detrás de una condición NUEVA y de funciones nuevas: «Mínimos crecientes» y el resto no cambian (las 6 estrategias
del editor, «Swings 2/2» y «Tortugas 20/10» incluidas, con las mismas operaciones y cifras).

### La condición «Estructura alcista» (grupo «Swings»)

- `estructuraAlcista` (lib/condiciones/catalogo.js; `{ n, izquierda, derecha }`, K = n de 2 a 10, por defecto 2/2/2) sobre
  `estructuraAlcistaSwing(velas, L, R, K)` (lib/condiciones/indicadores.js): en la vela t, los K últimos mínimos de swing confirmados
  hasta su cierre son cada uno más alto que el anterior Y los K se confirmaron DESPUÉS de la última **rotura** (la última vela cuyo
  CIERRE quedó por debajo del último mínimo de swing confirmado entonces; un cierre igual no rompe). Así una rotura la apaga en esa
  misma vela (cerrada) y no vuelve hasta que se confirmen otra vez K mínimos crecientes: un solo mínimo nuevo, aunque sea más alto
  que el roto, no basta. Con menos de K mínimos confirmados en total, sin dato. Solo mira las velas hasta t.
- Ficha y «?» (lib/builder/fichas.js) con el ejemplo 10, 12, 14 → cierre a 13,90 → mínimo de 13 → 13,50, y la diferencia con
  «Mínimos crecientes» (que sigue cumpliéndose al cerrar a 13,90 y se apaga solo al confirmarse el 13). Vale en «Solo opero cuando…»
  y en «Compro cuando…». Calentamiento (L + R + 1) × K. Está en `CONDICIONES_SWING`: no se exporta a code_js (el mensaje la nombra).

### El dibujo de los swings

- Sin las líneas en escalera del «último máximo / mínimo de swing». `lineasSwing(velas, lado, L, R)` da, por vela, dos niveles:
  **punteado** (tenue, `rgba(…, 0.55)`) de la vela del swing a la que lo confirma (V … V + R) y **sólido** desde la vela siguiente
  (V + R + 1) hasta la vela cuyo máximo lo supera (un máximo de swing) o cuyo mínimo lo perfora (un mínimo), esa incluida, o hasta la
  confirmación del swing siguiente, lo que llegue antes. Sin nivel en vigor, nada. El punteado se dibuja hacia atrás desde la
  confirmación a propósito (como el punto); el sólido solo depende de las velas hasta cada vela.
- **Stop activo** (rojo): como antes, solo con operación abierta. Donde coincide con el mínimo de swing en vigor, el naranja no se
  pinta (se ve solo el rojo): en «Señales en el gráfico» con su línea del stop; en «Backtest de un valor», `stopPorVela`
  (lib/editor/interprete.js), con la misma regla que el gráfico (el último nivel del historial con fecha hasta la vela).
- Cómo se pinta (lightweight-charts une los puntos de una serie por encima de los huecos): `tramosLinea` (lib/graficoPaneles.js)
  parte la línea en rachas de velas seguidas con el mismo nivel; el último punto de cada tramo va transparente (el trozo que sale de
  un punto lleva su color) y un tramo de una sola vela va en su propia serie (una rayita del ancho de la vela). En «Backtest de un
  valor» llegan como dos series por lado del intérprete (`swingMax2_2p` punteada y `swingMax2_2` sólida) con `tramos: true` y
  `punteada: true`, que ahora pasan lib/graficoEstrategia.js y pinta CandleChart.
- Leyenda de «Señales en el gráfico»: «┈┈ máximo de swing (L/R), sin confirmar» y «— … en vigor» de cada lado, y «● swing · ┈ hasta
  confirmarse · — desde que se puede usar» con su «?» (el dibujo y el stop rojo).
- El interruptor «filtro: no opero» de la leyenda, en línea y con la letra del resto (el estilo global de `label` lo ponía en
  columna y en monoespaciada).

### Comprobado

- A mano (L = R = 2, K = 2): mínimos 10, 12, 14 confirmados → se cumple; un cierre a 13,9 → deja de cumplirse en esa vela
  («Mínimos crecientes» sigue); un mínimo nuevo de 13 confirmado → sigue sin cumplirse («Mínimos crecientes» se apaga entonces);
  13 y 13,5 (dos mínimos crecientes nuevos) → vuelve a cumplirse; tras la rotura, un solo mínimo nuevo más alto (14,5) no basta, con
  el segundo (14,8) sí. Tramos: punteado del 10 en las velas 2–4, sólido de la 5 a la 9; el del 14, de la 15 a la 17 (la que lo
  perfora); nada hasta el 13 en vigor.
- No mira el futuro: AAPL 2017–2022 cortado en 5 fechas: la condición (K, L, R = 2/2/2, 3/3/2, 2/1/4, 4/5/5), el tramo sólido y las
  operaciones cerradas de una regla con «Estructura alcista» en la compra y en la venta, idénticos; la abierta, con la misma entrada.
- Las 6 estrategias del editor (AAPL, diario y semanal, 2010–2015, 2020–2021 y jul–oct 2010): señales, flechas, franjas, zona del
  filtro, puntos de swing, medias, el stop y el resto de canales, intérprete (operaciones, posición abierta, series que no son de
  swing, eventos, órdenes), cifras y exportar idénticos a V9.1061; ida y vuelta byte a byte. Las series nuevas pasan el normalizador
  sin descartes. Montaje SWC con estado de «Señales en el gráfico», del editor (la fila, el catálogo con «estruct») y del dibujo.
- En el navegador (los componentes compilados, sin la app) a 1440 px con «Swings 2/2» en AAPL jul–oct 2010: cada sólido empieza
  en la vela siguiente a la confirmación y acaba en la rotura o en el swing siguiente; los punteados, del swing a la confirmación;
  ninguna escalera salvo el stop; el naranja no se pinta donde coincide con el rojo (ago. y oct.); sin desplazamiento horizontal;
  el interruptor del filtro, en línea. Comprobaciones comunes.

## 29. Operaciones en «Señales en el gráfico» y letras resaltadas en los buscadores (V9.1063)

Solo pantalla: ningún cálculo del motor cambia (lo demás de «Señales en el gráfico», idéntico a V9.1062).

- **Operaciones en «Señales en el gráfico»**: cada operación, una línea de la entrada a la salida, verde si gana y roja si pierde,
  con la MISMA función que «Backtest de un valor» (`lineaOperacion` en lib/graficoPaneles.js; CandleChart la usa ahora, sin cambiar
  lo que pinta). `calculaSenales` da `operaciones`: las de las flechas (compra y venta en el periodo) y la abierta hasta el cierre
  de la última vela; `pnlPct` sin comisión, solo para el color. En la leyenda, la casilla «╱ gana · ╲ pierde» las enseña u oculta
  sin rehacer el gráfico (por defecto, enseñadas; `verOpsInicial` para el montaje).
- **Buscadores** («Mi trabajo», «Desde una de mis estrategias» y «Valor»): según se escribe, en cada resultado las letras que
  coinciden salen resaltadas con el color del buscador del catálogo de condiciones, sin distinguir mayúsculas ni acentos
  (`trozosResaltados` en lib/builder/buscar.js, que marca cada palabra de lo escrito donde aparezca, y components/Resaltado.js). En
  «Mi trabajo»: el nombre, la frase de la regla cuando sale como texto (las de tarjetas salen por bloques y no se resaltan) y, en
  «Mis pruebas», el nombre y las estrategias que incluye. En «Valor»: el ticker y el nombre.
- Comprobado: `trozosResaltados` a mano («tortu» y «TÓRTU» → [Tortu]gas, «lideres rsi» → [líderes] [RSI]2, «osc» → [Ósc]ar, vacío
  sin marcas); las 6 estrategias del editor (AAPL, diario y semanal, 3 periodos): todo lo demás de «Señales en el gráfico» idéntico a
  V9.1062 y cada línea con las fechas y los precios de sus flechas (557 operaciones); montaje SWC con estado de «Señales en el
  gráfico» (casilla marcada y desmarcada), de los dos buscadores y de «Mi trabajo» (las dos pestañas). En el navegador (los
  componentes compilados, sin la app) a 1440 px con «Swings 2/2» en AAPL jul–oct 2010: una línea roja (21/07 → 11/08) y una verde
  (la abierta, 11/10 → 29/10); la casilla las quita y las pone sin rehacer el gráfico; «NVÍ» y «inc» en «Valor», resaltados; sin
  desplazamiento horizontal. Comprobaciones comunes.

## 30. Indicador SuperTrend en el editor por tarjetas (V9.1064)

Toca el motor del editor, pero solo detrás de condiciones, un tipo de stop y funciones NUEVAS: lo de antes no cambia (las 6
estrategias del editor, con todo idéntico a V9.1063).

### La definición (la de TradingView, `ta.supertrend`)

- `supertrend(velas, N, M)` (lib/condiciones/indicadores.js): con el ATR de Wilder de N velas (`atr`, el mismo `calcATR` de
  lib/backtester.js que ya usaba el motor: TR de la primera vela = máximo − mínimo, semilla con la media de los N primeros TR y luego
  (ATR anterior × (N − 1) + TR) / N, como `ta.atr`), las bandas básicas (máximo + mínimo) / 2 ∓ M × ATR; la inferior final toma la
  básica si es mayor que la final anterior o si el cierre anterior cayó bajo la final anterior (si no, se queda: solo sube en
  tendencia); la superior, lo simétrico. Tendencia: en la primera vela con ATR, bajista (como TradingView); después, de bajista a
  alcista cuando el cierre supera la superior final, y de alcista a bajista cuando cae bajo la inferior final. Línea: la inferior en
  alcista, la superior en bajista. Con la vela cerrada; sin ATR o con un dato que falte, null y vuelve a empezar.
- `supertrendPrevio`: la línea al cierre de la vela anterior (la del stop, que actúa dentro de la vela).

### Piezas nuevas (grupo nuevo «SuperTrend» del catálogo)

- Condiciones (`{ periodo: N, k: M }`, 10 y 3 por defecto; N de 1 a 200, M de 0,1 a 20), con ficha y «?» con ejemplo en euros:
  **El SuperTrend está alcista** («Solo opero cuando…» y «Compro cuando…»), **El SuperTrend cambia a alcista** (solo en la vela del
  cambio; sin dato si la anterior no tiene SuperTrend) y **El SuperTrend cambia a bajista** (para «Vendo cuando…»; con su franja
  naranja, como las de swing). Calentamiento 4 × N (lo que tarda la media de Wilder en olvidar el principio).
- **Stop en la línea del SuperTrend** (`{ tipo: 'supertrend', periodo, k }`; pieza del grupo y tipo del desplegable de «Protección»,
  con sus dos casillas): al comprar, la línea al cierre de la vela anterior; en cada vela se recalcula y solo sube; salta dentro de
  la vela a su precio, o a la apertura si abre por debajo. Funciona con «manda el más alto» (el camino de los stops que suben). Si al
  comprar el SuperTrend está bajista, la línea va por encima del precio y vende en la apertura siguiente (lo dice su «?»).
- Casillas de prueba de N y M en la fila de arriba de «Señales en el gráfico» (las filas y el stop). **Exportar a code_js**: no exporta
  y explica por qué (el motor copiado no tiene el cálculo).

### Dibujo

- En «Señales en el gráfico» y en «Backtest de un valor», la línea sobre el precio en dos series: verde (`#3fb950`, la banda
  inferior) en tendencia alcista y roja (`#f85149`, la superior) en bajista, cortadas en cada cambio: `tramosLinea(…, seguidos)`
  (lib/graficoPaneles.js) parte por velas seguidas con valor aunque el valor cambie; en «Backtest de un valor» llegan del intérprete
  como `supertrend10_3a` / `supertrend10_3b` con `tramos` y `seguidos` (que pasa lib/graficoEstrategia.js). Leyenda: las dos líneas y
  «SuperTrend: alcista · bajista» con su «?». El stop rojo (#ff7b72) va un escalón por detrás de la línea (es la de la vela anterior).

### Comprobado

- A mano, 14 velas de 2 € de máximo a mínimo (ATR (3) = 2 desde la 3.ª), M = 1: bandas finales inferior 100, 101, 102, 103, 103, 103,
  103 (en las velas 6–8 la básica baja a 102,5 / 102,2 / 101,5 y la final no), 100…; superior 104, 104, 104, 107 (el cierre anterior
  104,5 la superó), 106,5…; tendencia bajista al empezar, alcista en la 4 (cierra 104,5 > 104), bajista en la 8 (102,8 < 103),
  alcista en la 12 (103,6 > 103); «cambia a alcista» solo en 4 y 12, «a bajista» solo en 8. Stop: compra a 105, stop 102 → 103 (no
  baja); la vela 8 abre a 104 y toca 103 → vende a 103; si abre a 102,9 → vende a 102,9; igual con «manda el más alto».
- AAPL 2015–2022: la tendencia, idéntica a la cuenta de `ta.supertrend` escrita aparte (10/3 y 7/2,5). No mira el futuro: 5 cortes,
  bandas, tendencia y línea (10/3, 7/2,5, 14/1,5) y las operaciones cerradas iguales; la abierta, con la misma entrada.
- «SuperTrend 10/3» hecha con las tarjetas (compro cuando cambia a alcista; vendo cuando cambia a bajista; stop en la línea; NO se ha
  guardado en la base), AAPL 2020–2021: las mismas operaciones (fechas y precios) en «Señales en el gráfico», «Backtest de un valor»
  y el paso 2 (6, la última abierta al final); verde siempre bajo el cierre y roja siempre encima, nunca las dos en una vela; el
  normalizador del gráfico la acepta sin descartes.
- Las 6 estrategias del editor (AAPL, diario y semanal, 2010–2015 y 2020–2021): señales, intérprete (con su gráfico), cifras,
  exportar y calentamiento idénticos a V9.1063; ida y vuelta byte a byte. Montaje SWC con estado del editor (las filas, el stop con
  sus casillas, el catálogo con el grupo y su pieza), de «Señales en el gráfico» (leyenda, franjas, 6 compras · 5 ventas) y del
  dibujo de la regla. Comprobaciones comunes.

## 31. Ajustes de pantalla: buscadores, ventanas «?», casillas de la leyenda y la fila del crecimiento (V9.1065)

Solo pantalla: ningún cálculo cambia (lib/ no se toca; las cifras, idénticas a V9.1064).

- **La «×» de los buscadores** (components/LimpiarBusqueda.js: `ConLimpiar`, que envuelve la casilla, y `BotonLimpiar`, para las
  que ya van en un contenedor con position: relative): dentro de la casilla, a la derecha, solo con texto; al pulsarla se vacía y
  vuelve la lista completa, con el foco en la casilla. La misma en los 13 buscadores de la app: catálogo de condiciones, «Mi
  trabajo», «Desde una de mis estrategias» y «Valor» (Builder); el de condiciones (ConditionsManager) y el de estrategias
  (StrategiesManager), el del panel de estrategias (StrategyManager), el de la lista de seguimiento (WatchlistManager), el de los
  activos de la optimización (OptimizacionPanel) y, en pages/index.js, el de estrategias de la configuración, el de la lista de
  seguimiento lateral, el del universo manual de la multicartera y «Filtrar activo…» de sus operaciones. Las «✕» propias que tenían
  cuatro de ellos, cambiadas por la común. «Mi trabajo» pasa de type="search" a texto (role="searchbox"), sin la × del navegador.
- **Al volver a entrar en el Builder** (BuilderPanel, cada vez que `visible` pasa a verse después de la primera): las búsquedas de
  «Mi trabajo» y «Desde una de mis estrategias» vacías (y ninguna elegida para copiar); `entradaBuilder` se lo dice al editor (el
  catálogo, vacío) y a «Señales en el gráfico» (`entrada`: todo enseñado otra vez). «Valor» ya salía vacío. Si se ve la lista (sin
  editor, prueba ni guía), la pestaña «Mis estrategias» y el cursor en su casilla de búsqueda.
- **Ventanas «?»** (components/BuilderAyuda.js, la única «?» de la app; el «ⓘ» de components/Tip.js no se toca): van en un portal
  (document.body, posición fija: ninguna tarjeta las recorta). Se miden con su texto en una copia invisible: debajo del «?» si
  caben, si no encima; si no caben en ninguno de los dos lados, se ensanchan (300, 420 y hasta 560 px, o lo que deje la pantalla
  con 12 px de margen) y, si aun así no caben, van al lado con más sitio con desplazamiento vertical dentro. Se cierran al pulsar
  fuera, con Escape, al desplazar la página o al cambiar el tamaño (desplazar el texto de la ventana no la cierra); al salir el ratón
  hay 180 ms para pasar a la ventana.
- **Casillas de la leyenda de «Señales en el gráfico»**, una por elemento, todas marcadas al entrar: flechas de compra y venta,
  líneas de operación, cada media, cada canal (máximo / mínimo de N velas; las dos bandas de Bollinger juntas; los dos tramos de
  cada swing por separado; las dos líneas del SuperTrend juntas; el stop activo), puntos de swing, zona gris del filtro, franjas
  (todas, con sus nombres) y cada panel de oscilador. Cada serie se crea una vez, apuntada con la clave de su casilla, y solo cambia
  su `visible`; las flechas (marcas de las velas) se quitan y se vuelven a poner; los nombres de las franjas y los paneles de
  osciladores, con display. Así no se rehace el gráfico ni se mueve el zoom. Lo oculto no se guarda (`ocultosIniciales`, para el
  montaje).
- **La fila del crecimiento** de la tabla de cifras: «CAGR (5,99a)» con los años del periodo (`metricas.anios` de calcMetrics, como
  «Backtest de un valor»). Con menos de un año, «Rentabilidad del periodo (0,33a)» sin anualizar en las dos columnas (lo que creció
  el dinero: el final de las curvas de «Cómo habría crecido 100», la compuesta de la regla y la de comprar y mantener), con la nota
  «periodo de menos de un año: no se anualiza» y su «?» (de 100 a 121 en 4 meses = +21 %; anualizado, +77 %).
- Comprobado: montaje SWC con estado (la «×» con texto y sin ella en los cuatro del Builder y en ConditionsManager y
  StrategiesManager; la ventana abierta; las casillas de «Swings 2/2» y de una regla con medias, Bollinger, máximo de 20 velas, RSI,
  MACD y SuperTrend; ocultos el RSI, las franjas y las flechas). «Swings 2/2» en AAPL 01/07–31/10/2010: «Rentabilidad del periodo
  (0,33a)», regla −1,81 %, comprar y mantener +21,13 % (antes, CAGR −5,40 % y +79,22 %); 2010–2015: «CAGR (5,99a)» (del 04/01/2010 al
  31/12/2015), +10,98 % y +22,93 %, cifras idénticas a V9.1064. En el navegador (los componentes compilados, sin la app) a 1440 px:
  al cargar, el cursor en «Mi trabajo»; la «×» de «Mi trabajo», «Desde una de mis estrategias» y «Valor» sale solo con texto, dentro
  de la casilla, y al pulsarla vacía la búsqueda, vuelve la lista entera y deja el foco; las tres, iguales; salir y volver a entrar
  deja las búsquedas vacías y el cursor en «Mi trabajo»; la «?» de «Estructura alcista» abajo a la izquierda, abajo a la derecha y
  dentro de una tarjeta que recorta, entera (420 px, encima o debajo) y una el triple de larga junto al borde derecho, entera con
  desplazamiento (560 px); se cierran con Escape y al pulsar fuera; cada casilla de la leyenda oculta y enseña sus series sin crear
  ninguna nueva ni rehacer el gráfico. Ida y vuelta; comprobaciones comunes.

## 32. Fechas al revés, protección de los paneles, stop del SuperTrend en el dibujo y zoom que se mantiene (V9.1066)

El motor no cambia (sin pedir el historial de la posición abierta, `interpreta` da exactamente lo mismo que antes).

- **Fechas**: con «Otras fechas», si la de inicio es posterior a la de fin sale junto a las fechas «La fecha de inicio es posterior a
  la de fin.»; con una fecha vacía o a medio escribir, «Escribe las dos fechas completas (dd/mm/aaaa) para ver las señales.»; en los
  dos casos no se calcula nada (ni gráfico ni cifras). Sin velas en el periodo (antes o después de los datos del valor, o un fin de
  semana) sale solo el aviso «No hay velas de este valor en esas fechas.». Antes, en esos casos, `r.velas[0].date` tumbaba la app
  entera («Application error: a client-side exception has occurred»). Con 1 o 2 velas se dibuja normal.
- **Protección de los paneles** (components/ProteccionPanel.js, un límite de errores de React): «Señales en el gráfico», «Dibujo de
  la regla», el editor por tarjetas, el de código, «Probarla contra el azar», la guía y el Builder entero (pages/index.js). Si algo
  falla al pintar, sale dentro del panel «No se pudo enseñar «…»», el detalle y el botón «Volver a intentar» (vuelve a montarlo).
- **Auditoría del stop del SuperTrend** («SuperTrend 10/3», AAPL 2020–2021, precios guardados): el MOTOR estaba bien (la línea del
  SuperTrend de la vela anterior, solo sube). (a) En julio–agosto de 2021 la propia línea del SuperTrend se queda en 140,52 del 14/07
  al 12/08 (la banda inferior final no baja y las básicas salían más bajas) y el stop la sigue con una vela de retraso (142,27 el
  13/08 → stop 142,27 el 16/08). (b) Desde el 20/10/2021, la operación abierta al final se dibujaba entera con el stop del ÚLTIMO
  día (167,16): una línea plana por encima del precio. Ahora `interpreta(…, { historialAbierta: true })` (solo lo pide «Señales en el
  gráfico») añade a la posición abierta su `stopHistory` y se dibuja vela a vela (139,56 → 167,16): el rojo es, en cada vela, el
  stop del motor (0 velas distintas en 2020–2021). Pendiente: «Backtest de un valor» dibuja la abierta con el mismo defecto (el
  núcleo la cierra el último día solo con `stopPx`); arreglarlo cambia la respuesta del backtest.
- Donde el stop activo ES la línea del SuperTrend de la vela anterior (el stop en su línea), no se pinta el rojo (quedaban dos líneas
  casi pegadas y una vela desplazadas): solo la línea del SuperTrend. El rojo queda donde el stop va por otro sitio; la leyenda dice
  «stop activo (donde no es la línea del SuperTrend)» con su «?». Con un mínimo de swing en vigor bajo el stop sigue mandando el stop
  real (V9.1062).
- **Zoom**: `Graficos` guarda el rango visible (con la llave valor | desde | hasta | velas) y, al rehacer el gráfico por un número,
  una opción o una fila, lo vuelve a poner en vez de reajustar a todo el periodo; con otra llave, se reajusta.
- Comprobado: montaje SWC con estado (V9.1065 se rompía con «Desde» posterior a «Hasta», fuera de los datos y con 0 velas; ahora,
  sus avisos; 1 y 2 velas, dibujadas); el motor idéntico; el stop dibujado = el del motor vela a vela; «SuperTrend 10/3» con las
  mismas 6 compras y 5 ventas; las 7 estrategias del editor iguales salvo el stop de la abierta (y, en «Swings 2/2» 2020–2021, el
  mínimo de swing que se quita bajo él) y el rojo tapado por el SuperTrend. En el navegador (los componentes compilados, sin la app)
  a 1440 px: un panel que falla enseña su aviso y «Volver a intentar» lo recupera sin tocar el resto; fechas al revés, a medias,
  vacías, fuera de los datos y de una vela tecleadas: sus avisos, sin pantalla en negro; con el gráfico REAL en pantalla, zoom en las
  velas 300–360, cambiar el multiplicador de compra y luego el del stop rehace el gráfico y deja 300,24–360; cambiar la fecha de
  inicio reajusta (0–401). Ida y vuelta; comprobaciones comunes.

## 33. Parámetros enlazados, «Cómo compro» para probar, señal y compra por separado y velas semanales en el paso 1 (V9.1067)

Toca el motor solo detrás de un tipo de orden NUEVO (`'supertrend'`): las estrategias que no lo usan dan exactamente lo mismo.

- **Parámetros enlazados** (lib/builder/enlaces.js, puro). Un «uso» es cada sitio que usa un indicador con números: una fila de «Solo
  opero cuando…» (del valor), «Compro cuando…» o «Vendo cuando…», un stop o la orden. Familias: SuperTrend (N, M), swing (L / R),
  cada tipo de media (su periodo), ATR, RSI, Bollinger y MACD. Los usos de la misma familia con los MISMOS números van enlazados
  (`gruposDe`): en el editor, cambiar un número de uno lo cambia en todos los de su grupo (`propagaEnlaces`, dentro de `setDef`; solo
  si cambia UN número de UN uso y la forma es la misma: añadir, quitar o mover filas no propaga) y se dibuja una sola línea. Cada
  uso enlazable lleva un 🔗 con su «?» (el ejemplo de entrar con 10/3 y salir con 10/5): pulsarlo lo suelta (números propios, su línea
  aparte con su leyenda); volver a pulsarlo lo enlaza y le pone los números del grupo de su familia (`enlazaUso`). En «Señales en el
  gráfico», una sola casilla por grupo («SuperTrend ( 10 , 3 ) · compra, venta y stop»; campo `{ tipo: 'grupo', miembros }`, que
  escribe en todos); en las filas de sus miembros esos números salen como «🔗». NO se guarda nada nuevo: al abrir una estrategia, los
  usos con los mismos números salen enlazados y los distintos, sueltos (lo guardado no cambia ni un byte). Lo soltado vive solo en la
  pantalla (`sueltos`; si se suelta una fila y se deja con los mismos números, al volver a abrir sale enlazada).
- **«Cómo compro» en las casillas de arriba**: un desplegable con apertura de la vela siguiente, orden en el máximo de la vela de la
  señal, orden en el nivel de ruptura, orden en el último máximo de swing y la NUEVA orden en la línea del SuperTrend (campo
  `{ tipo: 'modoOrden' }`, que se aplica antes que los números), con los números de cada una (las velas del máximo o de la ruptura,
  L / R del swing, N / M del SuperTrend; la orden no tiene un «cuántas velas espera»: no existe en el motor). Como las demás
  casillas: solo para probar, en ámbar con «(guardado: …)», y se guarda con «Guardar estos valores en la estrategia».
- **Orden en la línea del SuperTrend** (`entrada.orden = { tipo: 'supertrend', nivel: { periodo, k } }`; también en la tarjeta
  «Cómo compro»): con el SuperTrend bajista al cierre de la vela anterior, compra en cuanto el máximo de la vela TOCA su línea (la
  roja, por encima): a ese nivel, o a la apertura si abre ya por encima. Con el SuperTrend alcista no hay orden; se rehace en cada
  vela; la señal es opcional (como con la ruptura). Al elegirla toma los números del SuperTrend que ya use la estrategia. Calentamiento
  4 × N; no se exporta a code_js.
- **Señal y compra por separado** («Señales en el gráfico»): un punto en la vela de la SEÑAL de cada compra (verde, en el cierre) y de
  cada venta (naranja), y la flecha en la vela en que se compra o se vende. Compra: la última «señal» del motor hasta la compra (con
  apertura siguiente, la vela de antes; con una orden en un nivel, la vela en que se puso o en que el precio la tocó). Venta: por una
  condición o por tiempo a la apertura, la vela anterior; por un stop o un objetivo, la misma. En la leyenda, «● ● señal» con su
  casilla y su «?». («Backtest de un valor» no se toca: es otro dibujo.)
- **Velas semanales en el paso 1**: el editor ya dejaba elegir «Semanales» (arriba, junto al nombre). Ahora «Señales en el gráfico»
  tiene el desplegable «Velas: [diarias ▾]» para probar (`cambios.intervalo`, se guarda con «Guardar estos valores»), y el gráfico y
  las cifras van en semanal con el mismo núcleo que «Backtest de un valor». Aviso: «El paso 2 (prueba contra el azar) aún no admite
  velas semanales.»; con la estrategia semanal, «Guardar y pasar al paso 2» queda desactivado (con ese motivo) y sale «Guardar» aparte.
- Comprobado: la orden nueva a mano (las 14 velas de V9.1064: la 4.ª toca 104 → compra a 104; si abre a 104,2 → a 104,2; sin tocarla,
  no; alcista, no); no mira el futuro (5 cortes); las 7 estrategias del editor iguales a V9.1066 (señales, intérprete, cifras y
  exportar, diario y semanal), abren sin cambios y su ida y vuelta, byte a byte; enlazados: «SuperTrend 10/3» abre con un grupo
  (compra, venta y stop), el multiplicador de «Vendo» a 5 cambia los tres y queda una línea, soltada y a 5 deja 3 / 5 / 3 y dos
  líneas, volver a enlazarla la pone en 3; la casilla única cambia los tres; cada opción de «Cómo compro» probada en la casilla (con
  «SuperTrend 10/3»: apertura 6 compras; máximo 6; ruptura 3; swing y línea del SuperTrend, 0, porque su fila «cambia a alcista»
  pide lo contrario que la orden en la misma vela: con esas órdenes las filas de compra son opcionales); los puntos de señal en la
  vela de antes de cada compra y en la misma de cada venta por stop; «Swings 2/2» y «SuperTrend 10/3» en semanal 2010–2015 con las
  mismas operaciones que «Backtest de un valor» semanal. Montaje SWC con estado (el editor con sus 🔗 y su «?», el paso 2 bloqueado en
  semanal, la tarjeta de la orden nueva; «Señales en el gráfico» con sus casillas, desplegables, ámbar y leyenda). En el navegador, el
  editor real: 3 / 3 / 3 → «Vendo» a 5 → 5 / 5 / 5; 🔗 la suelta; a 4 → 5 / 4 / 5; 🔗 la enlaza → 5 / 5 / 5. Comprobaciones comunes.

## 34. El stop de la operación abierta en «Backtest de un valor» (V9.1068)

Lo pendiente de §32: en «Backtest de un valor», la operación que sigue abierta al final del periodo se dibujaba entera con el stop
del ÚLTIMO día (el núcleo la cierra el último día con un cierre ficticio que solo llevaba `stopPx`), una línea plana por encima del
precio. Ahora lib/backtestActivo.js pide al intérprete el historial de la abierta (`historialAbierta`, como «Señales en el gráfico»)
y lib/nucleoBacktest.js lo pasa al cierre ficticio (`stopHistory`, solo si la estrategia lo da: las de código, igual que antes).
CandleChart ya dibujaba `stopHistory` vela a vela. Las cifras no cambian (el cierre ficticio sigue siendo el mismo).
La multicartera (pages/api/multibacktest.js) tiene su propio cierre ficticio y no se toca: su «stop inicial» (lib/prioridadCartera.js)
sigue leyendo lo mismo.

- Comprobado: «SuperTrend 10/3», AAPL 2020–2021 (precios guardados): la abierta desde el 20/10/2021 lleva 20 niveles (139,56 →
  167,16) y, vela a vela, es el stop del motor y el de «Señales en el gráfico» (antes, toda a 167,16); las cifras, las curvas y las
  demás operaciones, idénticas a V9.1067; las 7 estrategias del editor (AAPL, diario y semanal, 2010–2015 y 2020–2021), iguales
  salvo el historial de la abierta. Comprobaciones comunes.

## 35. Max Drawdown vela a vela en el paso 1 y en «Backtest de un valor» (V9.1069)

El Max Drawdown de «Señales en el gráfico» salía de calcMetrics (lib/utils.js, `ddComp`), que solo mira el dinero de las
operaciones CERRADAS: «SuperTrend 10/9» en AAPL 2010–2015 (una operación, ganadora) daba 0,00 %. Ahora (lib/ddVelaAVela.js,
`curvasVelaAVela` y `caidaMaxima`) la curva de la regla se calcula vela a vela, con la operación abierta marcada a mercado al cierre
de cada vela y las mismas cuentas que buildTrades (capital compuesto que deja la anterior, comisión de compra, acciones; el día de la
venta, su `capitalTras`). Una operación de 100 → 120 → 90 → vende a 110 da −25 %, no 0.

- Paso 1 (lib/builder/ensayo.js, cifrasRegla): la fila «Max Drawdown (vela a vela)» y la línea de la regla de «Cómo habría crecido
  100» (antes, a escalones y con ~300 puntos; ahora una por vela, y el último valor es el mismo).
- «Backtest de un valor» (pages/index.js): la fila «Max Drawdown (vela a vela)», en Compuesta y en Simple, con la misma función, y ya
  no depende del interruptor «Flotante» (que sigue mandando en el gráfico). Antes, con «Flotante», la compuesta era una aproximación
  (la curva muestreada y las acciones de la simple).
- NO cambian: calcMetrics (`ddComp`/`ddSimple`, que usan el ranking, la optimización y las carteras), el Max Drawdown de
  comprar y mantener (el de siempre), los laboratorios, la multicartera, la batería V9.949, las huellas ni CARTERA_1–3.
- Antes → después (AAPL 2010–2015, comisión 0,36 €, compuesta): «SuperTrend 10/9» 0,00 → 14,67 %; «Tortugas 20/10» 10,25 → 15,67 %
  («Flotante» en «Backtest de un valor»: 13,01 %); «Swings 2/2» 9,76 → 15,56 % (12,72 %). «SuperTrend 10/3» AAPL 2020–2021: 12,37 →
  19,10 % (19,08 %); las demás cifras, iguales.

## 36. Marcas más separadas y aviso de combinación imposible (V9.1070)

- **Marcas en «Señales en el gráfico»** (lib/builder/marcas.js, `colocaMarcas`, puro; components/BuilderSenales.js las dibuja). Las
  flechas de lightweight-charts 4.2 («aboveBar» / «belowBar») van pegadas a la vela y no dejan elegir el hueco, y el punto de la
  señal iba en el cierre, encima del cuerpo. Ahora cada marca tiene su precio, en carriles fuera de la vela: por encima del máximo,
  de abajo arriba, el punto de swing de máximos, el de la señal de compra, el de la señal de venta y la flecha de venta; por debajo
  del mínimo, el punto de swing de mínimos y la flecha de compra. Solo ocupan carril las marcas de esa vela; el primero, a medio ATR
  (14) de la vela, y cada uno a 0,7 ATR del anterior (sin ATR, el rango de la vela). Las flechas son marcas «inBar» (centradas en el
  valor del punto) sobre una serie invisible. Los puntos de swing pasan de un 0,6 % fijo a medio ATR. «Backtest de un valor» no se
  toca: es otro dibujo (CandleChart).
- **Combinaciones que nunca compran** (lib/builder/tarjetas.js, `combinacionesImposibles`): filas de «Compro cuando…» (o de «Solo
  opero cuando…» del valor) que piden en la vela de la señal lo contrario que la forma de comprar. Aviso en ámbar junto a la fila,
  en «Comprobación» del editor y encima del gráfico de «Señales en el gráfico» (con «Cómo compro» de las casillas). No bloquea
  guardar. Una fila con «NO» no cuenta; con «basta con una», solo si todas sus filas lo son.
  - Nunca: orden en la línea del SuperTrend (N, M) con «El SuperTrend cambia a alcista» o «está alcista» con los mismos N y M (la
    orden pide el SuperTrend bajista al cierre de la vela anterior); orden en el último máximo de swing (L / R) con «El cierre supera
    el último máximo de swing» con los mismos L / R (ese cierre ya lo superó y cada swing se usa una vez: 0 compras en 30 años de
    AAPL, NVDA, SAN.MC y ^GSPC con 6 pares L / R).
  - Casi nunca (otro texto): orden en el último máximo de swing con «El SuperTrend cambia a alcista». NO es imposible: con 10/3 y
    swing 2/2, 8 compras posibles en 30 años de AAPL (64 con 10/1); en 2010–2015 con 10/3, 0. Con otros N / M en la orden y en la
    fila, sí compra (48 veces en AAPL con orden 10/3 y fila 10/2): sin aviso.
- Comprobado: montaje SWC (el editor con la orden en el SuperTrend: un aviso junto a la fila y uno en «Comprobación»; guardada, sin
  aviso; los casos de arriba, con NO, con «basta con una», con otros números y en el filtro); carriles a mano (ATR 4, vela 98–102:
  104 · 106,8 · 109,6 · 112,4 arriba; 96 · 93,2 abajo); ida y vuelta 7 de 7. Comprobaciones comunes.

## 37. El paso 1 con los mismos precios que «Backtest de un valor» (V9.1071)

- **Por qué.** El paso 1 leía las velas solo de la caché de Supabase (`rpc/leer_velas` desde 1990, components/BuilderPanel.js): sin
  la vela de hoy, con el retraso de cada valor según cuándo se usó por última vez en un backtest (el 28/10/2026, QQQ llegaba al 26/10)
  y sin los valores que no están en la caché (SAN.MC, que además no salía en la lista). «Backtest de un valor» terminaba el 20/10 por
  otra cosa: su periodo guardado está en «Fechas» con fin 20/10/2026 (no es un fallo de precios; los ajustes no se tocan).
- **pages/api/velas.js** (nuevo, GET `?simbolo=`, con sesión): `diariasConCache` (lo guardado más lo último de Yahoo, guardando lo
  cerrado que falte; si la caché falla, la descarga de Yahoo de siempre), la última vela marcada en curso con `marcaDiariaEnCurso`, y
  `semanaAbierta` (el lunes de la semana que aún no ha cerrado, con `semanaEnCurso`). Ordenadas y sin fechas repetidas (`ordenaUnicas`).
  Ventana de 40 años (desde 1986, antes que cualquier vela guardada) con **`tramoAnterior: false`** (opción nueva de `diariasConCache`,
  por defecto true: los backtests no cambian): devuelve lo guardado desde donde empiece y no descarga ni guarda años antiguos. Un valor
  que no está en la caché se descarga entero y se guarda, como haría un backtest.
- **El paso 1**: `cargaVelas` pide /api/velas; la lista de valores suma la lista de seguimiento y el universo a los de la caché.
  Semanales: `calculaSenales` y `cifrasRegla` aceptan `semanasAbiertas` ({ símbolo: lunes }): esa semana va en curso, como en
  `fetchAVDetalle`. Las señales no deciden con una vela en curso (`soloCerradas`, como el núcleo); el gráfico sí la dibuja.
- Comprobado: última vela del paso 1, antes → después: ^GSPC 27/10 → 28/10, AAPL 27/10 → 28/10, NVDA 27/10 → 28/10, SAN.MC no
  estaba → 28/10, QQQ 26/10 → 28/10; lo guardado, idéntico byte a byte a lo que daba `leer_velas`. Ensayo 2010–2015 con AAPL (Tortugas
  20/10, Swings 2/2, SuperTrend 10/3; diarias y semanales): cifras, curvas y señales idénticas a antes. SuperTrend 10/3, AAPL: paso 1
  = «Backtest de un valor» en 2020–2021 (CAGR 26,43 %, 6 operaciones) y en los últimos 5 años (CAGR 7,81 %, 20 operaciones).
  Sintéticas a mano (una ruptura en la última vela compra si está cerrada y no si está en curso; la semana abierta en curso;
  `ordenaUnicas`). Montaje SWC idéntico a antes. Supabase, simulado en las pruebas (solo lectura). Comprobaciones comunes.

## 38. Avisos de fecha final en «Backtest de un valor» y en el paso 1 (V9.1072)

- **lib/avisoFechaFinal.js** (`avisoFechaFinal`, puro): un aviso ámbar encima del gráfico, con su «?» (components/BuilderAyuda.js).
  Solo avisa. Dos casos que no se mezclan:
  - «El periodo termina el 20/10/2026 porque elegiste Fechas.»: el periodo está en «Fechas» (en el paso 1, «Otras fechas») y la
    fecha final es anterior a la última sesión esperada. La «?» explica que en «Fechas» el final no avanza solo y que «Últimos N años»
    siempre llega a hoy.
  - «Faltan velas: los precios de QQQ llegan hasta el 26/10/2026.»: el periodo pide llegar a hoy y la última vela es más antigua que
    la última sesión esperada.
  - Última sesión esperada: el último día de lunes a viernes ANTERIOR a hoy (la de hoy no se exige: puede no haber abierto). Fines de
    semana sí; festivos no (un festivo puede dar un aviso de más, aceptado). En semanal, la última semana cerrada (la de esta semana
    si hoy es sábado o domingo; si no, la anterior), comparada con el lunes de la última vela.
- **Dónde**: «Backtest de un valor» (pages/index.js, encima del gráfico, con el periodo del panel y las velas del resultado; no con
  «Probar en backtest», que usa las fechas de la optimización). Paso 1, «Señales en el gráfico»: solo con «Otras fechas» (el ensayo
  tiene fechas fijas).
- Comprobado: a mano (miércoles 28/10/2026 → sesión 27/10 y semana del 19/10; lunes 02/11 y domingo 01/11 → viernes 30/10; sábado
  31/10 → semana del 26/10; los dos textos y los casos sin aviso); montaje SWC del paso 1 (Otras fechas hasta 31/12/2025 → «fechas»;
  hasta hoy con velas hasta el 20/10 → «faltan»; el ensayo y velas al día → sin aviso). Comprobaciones comunes.

## 39. Paso 1: barra arriba, colores comunes, stop visible, etiquetas por operación y caída máxima en la curva (V9.1073)

**Parte A · la barra de arriba y la tabla de cifras**
- **Barra** (components/BuilderEditor.js), en la fila del título «Paso 1 · Crear la estrategia» (fija al desplazarse), a la izquierda
  de «Guía: cómo se prueba una estrategia», en las tres pestañas:
  - El estado: «✓ Sin cambios: ves la estrategia guardada»; «● Probando cambios sin guardar: …» (ámbar) con la lista corta de lo
    cambiado, en las tarjetas o en las casillas de prueba (las 3 primeras y «y N más»; todas, al pasar el ratón); con una estrategia
    nueva, «● Estrategia nueva: todavía sin guardar».
  - «Volver a los guardados»: siempre visible, desactivado sin cambios. Deshace las tarjetas Y las casillas: la estrategia queda byte
    a byte como está guardada (estadoDe(fila), sin casillas, sin usos soltados).
  - «Guardar en la estrategia»: siempre visible, desactivado sin cambios o con errores. Es guardaValores (las tarjetas con las
    casillas, la misma regla de «· versión N»; el aviso de la versión, en su título) y se sigue en la pestaña donde se estaba
    (BuilderPanel.js alGuardar, info.pestana).
  - Se quitan los botones de abajo de «Señales en el gráfico» y el «Guardar» de las velas semanales. «Guardar y pasar al paso 2» se queda.
- **lib/builder/barraCambios.js** (puro): conCasillas (las casillas sobre las tarjetas; unas velas iguales a las de las tarjetas no
  son un cambio), hayCambios (definición, valores, velas —sin escribir son diarias—, nombre y descripción, en JSON canónico) y
  listaCambios («SuperTrend · Periodo: 12 (guardado 10)», «fila nueva: Compro: RSI», «fila quitada: …», «velas semanales (guardado
  diarias)», «nombre …»; si cambia otra cosa, «otros cambios en la regla»).
- **lib/coloresCifras.js**: las reglas de color de la tabla RESUMEN de «Backtest de un valor» (buildUnifiedRows), que ahora las usa
  de ahí sin cambiar ningún color, y también las cifras del paso 1, en las dos columnas: CAGR verde/rojo por el signo, Max Drawdown
  rojo, Win Rate verde desde el 50 %, Factor de beneficio verde desde 1, Operaciones y Tiempo invertido amarillos.
- «Max Drawdown (vela a vela)» pasa a «Max Drawdown» en las dos pantallas, con su «?» (AYUDA_MAX_DD). La línea de encima de las
  cifras del paso 1 («Compuesto…») pasa al «?» del título de la tabla, con un ejemplo.
- Comprobado: montaje SWC (barra sin cambios en las tres pestañas; con una casilla cambiada; con tarjetas y casilla; semanales sin
  «Guardar»; estrategia nueva); «Volver» deja la definición y los valores byte a byte como los guardados; los colores comunes dan lo
  mismo que las fórmulas de antes para negativos, cero, umbrales, NaN y null. Comprobaciones comunes.

**Parte B · «Señales en el gráfico»: el stop y las etiquetas (V9.1074)**
- **El stop activo, siempre** (lib/builder/senales.js): mientras hay operación abierta, rojo punteado, vela a vela, también donde
  coincide con la línea del SuperTrend (va encima: se crea después). Se revierte el ocultado de V9.1066; la leyenda dice «stop
  activo» y su «?» (AYUDA_STOP) explica que va una vela por detrás de la línea. senales.js devuelve `stopFinal`: el stop de la
  operación que sigue abierta en la última vela; el gráfico lo pone como etiqueta roja en el eje de precios («Stop 154,64», una
  createPriceLine sin línea) y se oculta con la casilla del stop.
- **Una etiqueta por operación** (components/BuilderSenales.js, dibujaEtiquetas): «+0,8 %», «−1,6 %», la abierta con «(abierta)» y el
  cierre de la última vela; % = (salida / entrada − 1) × 100, como CandleChart.js, con su dibujo (recuadro verde o rojo arriba,
  línea punteada a la mitad de la operación) y sin número de operación. Van en una franja de 3 filas que la escala de precios deja
  libre (scaleMargins), así que no tapan las velas, los puntos ni las flechas. Casilla «% por operación» en la leyenda.
- Ningún cálculo cambia: solo el dibujo.
- Comprobado: montaje SWC con los precios guardados (SuperTrend 10/3 con compra «cambia a alcista» y stop en la línea): NVDA
  2024–07/2025 (5 operaciones, la última abierta: «+56,1 % (abierta)», «Stop 154,64» = stop de la última vela; el stop coincide con
  la línea en 146 velas y se dibuja en todas) y AAPL 2010–2015 (24 operaciones); cada % comprobado a mano; la casilla oculta las
  etiquetas. Comprobaciones comunes.

**Parte C · la caída máxima en «Cómo habría crecido 100» (V9.1075)**
- La curva de equity de «Backtest de un valor» ya marca la caída máxima (EquityChart.js addDD: una línea del máximo previo al
  mínimo con su etiqueta), así que se usa ese dibujo: en la curva de «Tu regla» (solo esa), una línea roja del máximo previo al
  mínimo y, en el punto más bajo, la etiqueta roja con la cifra («−21,45 %»). La cifra es EXACTAMENTE el Max Drawdown de la tabla
  (cifras.regla.maxDD); tramoCaida (components/BuilderSenales.js) solo busca dónde dibujarla, con la misma regla que caidaMaxima (el
  máximo empieza en 100). Ningún cálculo cambia.
- Comprobado: a mano (100 → 120 → 90 → 110: del 120 al 90; 98 → 80: desde la base 100); con cifrasRegla, SuperTrend 10/3 en AAPL
  2010–2015 (−21,45 %, mínimo el 29/09/2015) y NVDA 2024–07/2025 (−35,60 %, el 21/04/2025): el mínimo marcado es el de caidaMaxima,
  la caída dibujada es la de la tabla y la etiqueta de la curva dice lo mismo que la tabla. Comprobaciones comunes.

## 40. Línea de tendencia bajista y stop en el mínimo de la vela que cierra bajo la EMA (V9.1076)

**Auditoría (solo lectura, antes de tocar nada)**
- Los swings de V9.1059 (lib/condiciones/indicadores.js swings: L / R, estrictamente mayor, confirmado al cierre de v + R) sirven tal
  cual para los máximos de la línea; la «orden en el último máximo de swing» (ordenSwing y su rama del intérprete) es el modelo de la
  orden en la línea. «Cómo compro» (leeOrden / ponModoOrden) admite un modo más sin tocar los demás.
- «Stop inicial en el mínimo de la vela de señal»: ya existía (`nivel` con `de: [{ campo: 'low' }]`, «Mínimo de la vela de la señal»).
- «Stop en el mínimo de la vela que cierra bajo la EMA N»: el `trailing` de siempre lo hace con «en su orden», pero **con «manda el
  más alto» el motor no lo mueve** (en esa rama solo suben minimoMovil, swingMinimo y supertrend): el trailing se queda vacío toda la
  operación. Arreglarlo cambiaría una pieza existente (y las cifras de cualquier estrategia guardada con trailing + «manda el más
  alto»), así que NO se toca: hay un stop nuevo, `emaMinimo`, que entra por el mismo camino que los stops que suben y funciona en los
  dos modos.

**La regla de la línea (lib/condiciones/indicadores.js lineaBajista; para la vela k, con lo conocido al cierre de k)**
- P = el último máximo de swing confirmado dentro de las N últimas velas (v ≥ k − N + 1). Q (el ancla) = el máximo de swing anterior
  a P más reciente con máximo > el de P tal que ninguna mecha de las velas entre Q y P quede por encima de la recta Q–P (si alguna
  queda, el siguiente más alto hacia atrás); Q también dentro de las N velas. Sin Q, no hay línea. El ancla de cada P no depende de
  k: se calcula una vez por P.
- «Si el último máximo sube»: «unir con el anterior más alto» (por defecto: lo de arriba) o «invalidar la línea» (si el máximo de P ≥
  el del máximo de swing anterior, no hay línea).
- Valor en la vela k: la recta Q–P. Señal (la condición «Rompe la línea de tendencia bajista», `rompeLineaBajista`, grupo «Swings»):
  el primer CIERRE por encima de la línea vigente; cada línea (el par Q–P) da una sola señal, con operación abierta o sin ella (solo
  depende del precio). Sin línea, false; antes de L + R velas, null.
- «Cómo compro»: «apertura de la vela siguiente» (lo de siempre) u «Orden en la línea de tendencia bajista» (orden `lineaBajista`,
  { nivel: { izquierda, derecha, velas, siSube } }): en la vela i, la línea vigente al cierre de i − 1 proyectada a i; compra si el
  máximo la SUPERA (a ese nivel, o a la apertura si abre por encima). Cada línea se usa una vez: la primera vela cuyo máximo la supera
  la gasta, con compra o sin ella. Las filas de «Compro cuando…» pasan a ser opcionales. Con la fila «Rompe la línea…» y la orden con
  los mismos números, aviso «casi nunca compra» (el cierre que la rompe ya la ha superado con su máximo).
- Al elegir la orden en la línea (o con su «+» del catálogo), toma los números de la fila «Rompe la línea…» si la hay; los dos usos van
  enlazados (familia «Línea bajista»: L, R y N).

**El stop `emaMinimo` (lib/editor/interprete.js; lib/condiciones/indicadores.js minimoBajoMedia)**
- { periodo } (10 por defecto): con la operación abierta (velas desde la de la compra), cada vela que CIERRA bajo su EMA de N propone su
  mínimo; desde la vela siguiente el stop es el mayor entre el actual y ese mínimo: nunca baja. Empieza vacío. Salta dentro de la vela
  a su precio, o a la apertura si abre por debajo. Vale con «en su orden» y con «manda el más alto». La EMA es la del motor (calcEMA:
  arranca con la SMA de los N primeros cierres).
- En las tarjetas: «En el mínimo de la vela que cierra bajo la EMA (solo sube)», con su casilla del periodo, su «?» y su pieza en el
  catálogo (enlazada con las filas de la EMA del mismo periodo). Motivo de salida: trailing_exit, como el de la 1 V50.

**Lo demás**
- Formato (lib/editor/definicion.js): TIPOS_ORDEN + 'lineaBajista', TIPOS_STOP + 'emaMinimo', con su validación y sus frases.
  Calentamiento: N para la condición y la orden; el periodo de la EMA para el stop (historia.js, laboratorio.js). El exportador a
  code_js no las copia y dice por qué. Funciona igual en diario y en semanal (son velas).
- Solo detrás de una condición, una orden y un stop nuevos: lo de antes no cambia (la opción con nombre de los desplegables de las
  filas —«unir con el anterior más alto»— es nueva; las opciones de antes no tienen nombre y se ven igual).
- Comprobado (pruebas sintéticas de Sergi, L/R 2/2, N = 120, «unir», a la apertura):
  - E1: máximos 3 (90) y 9 (80, conocido en la 11); línea 3–9; señal en la 16 (72 > 68,33); compra en la 17 a 72,5. ✓
  - E2: máximos 3, 8 y 14 (conocido en la 16); 3–8 hasta la 15 y 8–14 desde la 16; señal en la 18 (65 > 63,67); compra en la 19 a 65,5. ✓
  - E3: máximos 3, 9 y 13 (conocido en la 15); 3–9 hasta la 14 y 9–13 desde la 15; sin señal en la 17 (69 < 72); señal en la 18
    (73 > 71); compra en la 19 a 73,5. ✓
  - E4: máximos 3 (90), 8 (82) y 12 (84, conocido en la 14); 3–8 hasta la 13; con «unir», 3–12 desde la 14, señal en la 18 (82 > 80),
    compra en la 19 a 82,5; con «invalidar», sin línea desde la 14 y sin compra. ✓
  - E5: compra a la apertura de la 5 (66,5) con stop inicial 62 (mínimo de la 4). Con la EMA10 del motor (SMA de los 10 primeros
    cierres = 68,4 en la vela 9), la 12 cierra a 71,5 con la EMA en 71,114: NO cierra bajo ella (con la EMA iniciada en el primer
    cierre valdría 72,243 y sí). La primera vela por debajo es la 17 (75 < 75,118) → stop 74 desde la 18; la 18 abre a 75 y baja a
    71 → sale en la 18 a 74. Igual que lo esperado (sale en la 18 a 74); solo cambia que el stop pasa de 62 a 74 sin el paso por 70.
    Igual con «manda el más alto» y con «en su orden».
  - Extra: un cierre bajo la EMA con un mínimo más bajo que el stop vigente no lo baja (con la operación abierta solo puede pasar en la
    vela de la compra sin vigilar: stop 92, la vela de la compra baja a 90 y cierra bajo su EMA → sigue en 92 y sale después a 92).
    Y uno que sube: 100 → 100,5 → 100,6.
  - Sin mirar el futuro: señal, línea y orden en todos los cortes de E1–E4 (unir e invalidar) y en ~60 cortes de AAPL en diario y en
    semanal; en E1 el máximo de la 9 no forma línea en la 10 (sin confirmar) y, cortado en la 10, no hay ninguna línea.
  - La orden en la línea en E1: compra en la 16 a 68,33 (la línea; abre a 67). Tarjetas: «+» de la orden y del stop, leeOrden, aviso
    «casi nunca». Montaje SWC con estado (las tres pestañas, con la compra a la apertura y con la orden en la línea). Comprobaciones
    comunes.

**Parte B · el dibujo (V9.1077)**
- «Señales en el gráfico» (lib/builder/senales.js, lineasBajistasDe y calculaSenales; components/BuilderSenales.js):
  - Línea AMARILLA: la vigente en la última vela y cada una que se rompe, desde su ancla Q hasta la última vela o la de la rotura.
    GRISES y discontinuas: las que se rehacen con un máximo nuevo o se invalidan sin romperse, de Q a su última vela vigente. Cada
    línea es un tramo de dos puntos (una recta en la escala de las velas); solo lo que cae en el periodo.
  - Puntos ÁMBAR en los dos máximos de swing de cada línea (marcas.js: carril «lineaMax», justo encima del de los swings).
  - Recuadro ÁMBAR en cada vela de rotura (un SVG encima del gráfico, redibujado al mover el zoom como las etiquetas): la primera vela
    que cierra por encima o, con «Orden en la línea», la primera cuyo máximo la supera (lineaBajista da ahora también roturaOrden).
  - «Stop EMA (N)»: rojo punteado y en escalera, por operación, con la cuenta del motor (solo sube); el stop activo (el mayor, con
    «manda el más alto») sigue aparte, encima. La EMA del stop, como media.
  - Leyenda: casillas de «línea bajista vigente o rota», «líneas bajistas anteriores», «stop EMA», «máximos de la línea» y «vela de
    rotura», con un «?» que lo explica. Con la orden en la línea, franja «Supera la línea bajista».
- «Dibujo de la regla» (components/BuilderDibujo.js): la fila dice siempre qué pasa si el último máximo sube («se une con el anterior
  más alto» o «no hay línea»); con la orden en la línea, su rombo («¿Supera la línea de tendencia bajista…?») y «Compro en la línea de
  tendencia bajista». Los stops, con sus frases de las tarjetas.
- Ningún cálculo cambia: solo el dibujo (lineaBajista anota además roturaOrden).
- Comprobado: E2 a mano (3–8 gris de la 3 a la 15; 8–14 amarilla de la 8 a la 18, en 63,67; puntos en 3, 8 y 14; recuadro en la 18);
  E5 (stop EMA 74 en la 18; activo 62 de la 5 a la 17 y 74 en la 18); orden en la línea en E1 (franja y recuadro en la 16); AAPL
  2010–2015 en diario (60 compras, 69 amarillas, 51 grises, 68 roturas) y semanal (9 compras); montaje SWC con velas y con las casillas
  ocultas; las pruebas de la parte A siguen igual. Comprobaciones comunes.

**Parte C · la estrategia «Línea bajista + EMA10» (V9.1078)**
- Creada en la app (v50-strategy.vercel.app, V9.1077, con la sesión de Sergi) desde el Builder: «Empezar en blanco», nombre, «Rompe la
  línea de tendencia bajista» del catálogo en «Compro cuando…» (2/2, 120, unir con el anterior más alto), «Cómo compro» a la apertura de
  la vela siguiente, stops «Mínimo de la vela de la señal» y «En el mínimo de la vela que cierra bajo la EMA (solo sube)» (10), «Con
  varios stops: manda el más alto», y «Guardar y pasar al paso 2» (POST /api/strategies). Nada más escrito en Supabase (sin pruebas).
  id 3d3eb031-c3f0-40cf-8669-05feb89db500; params {"intervalo":"diario"}.
- Ida y vuelta: leída de Supabase (solo lectura), valida, abrirla (estadoDe) da la definición byte a byte y guardarla sin tocar no
  escribe nada (planGuardado → ninguno); sus params son los que pone el servidor (preparaGuardado).
- Cifras del ensayo 2010–2015, diario, sin comisión (cifrasRegla del paso 1; AAPL y NVDA de los precios guardados de las
  comprobaciones, GC=F de Yahoo), solo informativas:
  - AAPL: 60 operaciones · CAGR 7,21 % · Max Drawdown 19,11 % · Win Rate 31,67 % · Factor de beneficio 1,76 · Tiempo invertido
    28,72 % (comprar y mantener: CAGR 22,93 %, Max DD 43,03 %).
  - NVDA: 59 operaciones · CAGR −1,68 % · Max Drawdown 37,76 % · Win Rate 23,73 % · Factor 1,04 · Tiempo invertido 19,80 % (comprar y
    mantener: CAGR 10,14 %, Max DD 54,42 %).
  - GC=F: 65 operaciones · CAGR 3,56 % · Max Drawdown 10,80 % · Win Rate 35,38 % · Factor 1,56 · Tiempo invertido 29,86 % (comprar y
    mantener: CAGR −0,88 %, Max DD 43,40 %).
- Comprobaciones comunes.

## 41. El trailing con «manda el más alto» (V9.1079) y «Últimos N años» en el paso 1 (V9.1080)

**Parte A · el trailing con «manda el más alto» (V9.1079)**
- La causa (lib/editor/interprete.js): con «manda el más alto», cada vela solo subían los stops que tienen una serie que sube
  (subeStop: mínimo de N velas, swing, SuperTrend, EMA); el cálculo del trailing estaba solo en la rama de «en su orden». Así el trailing
  se quedaba vacío toda la operación y mandaban los demás stops (si no había otro, la operación no se cerraba nunca por stop).
- A quién afecta (Supabase, solo lectura, el 29/10/2026): a nadie. De 92 estrategias (84 activas), solo 2 usan «manda el más alto»
  («Línea bajista + EMA10» y «Tortugas 20/10») y ninguna tiene trailing; las de código no tienen esa opción. Ningún lote congelado
  (editor_lotes, 4), ninguna prueba del laboratorio (lab_pruebas, 59) ni backtest_results guarda «manda el más alto».
- El arreglo: el cálculo del trailing pasa a subeTrailing (el mismo código) y la rama de «manda el más alto» lo llama también, como a
  los demás stops que suben. Con «manda el más alto» el historial es el del stop activo (lo anota esa rama); con «en su orden», el
  trailing hace exactamente lo de antes.
- La prueba (scripts/comprobaciones/sinteticas.js, que corre comunes.sh): compra a 100; stop fijo del 8 % (92); trailing «cierre −
  1 × ATR (1)» mirado en cada vela, con candidatos 90,5, 94, 96, 95 y 98 → manda 92, 94, 96, 96 (el 95 no lo baja) y 98; la vela que
  baja a 97 vende a 98, y la que abre a 97,50, a 97,50. (Con el trailing de siempre, el del mínimo de la vela, un candidato más bajo
  que el stop vigente no puede darse sin que la vela toque el stop; por eso la prueba usa el de «cierre − k × ATR».) Antes del
  arreglo: ninguna venta (el stop se quedaba en 92). Después: todo como a mano.
- Comprobado: nada congelado cambia (batería, CARTERA, lotes y huellas iguales). Comprobaciones comunes.

**Parte B · «Últimos N años» en el paso 1 (V9.1080)**
- Auditoría: «Backtest de un valor» pide `years` al servidor (pages/api/datos.js → lib/backtestActivo.js), que lo traduce con
  normalizaPeriodo (lib/periodo.js): inicio = hoy − N años, fin = hoy; las velas, las del valor, recortadas a ese periodo con su
  calentamiento. El `modo` que devuelve solo sale en el registro. Se reutiliza tal cual, sin tocarla.
- «Señales en el gráfico» (components/BuilderSenales.js): entre «Ensayo · 2010–2015» y «Otras fechas», el botón «Últimos N años» con
  su casilla (5 por defecto, de 1 a 50), las fechas que salen («del 29/10/2021 al 29/10/2026») y su «?» con el ejemplo. Las fechas son
  normalizaPeriodo({ years: N }) y van al cálculo de siempre (calculaSenales y cifrasRegla), con las velas de /api/velas. Llega a hoy,
  así que sale el aviso «Faltan velas…» (lib/avisoFechaFinal.js, modo 'hoy') si la última vela es anterior a la última sesión. Por
  defecto sigue el ensayo; la elección vive solo en pantalla: no se guarda en la estrategia y «Volver a los guardados» no la toca.
- Comprobado: la prueba 2 de scripts/comprobaciones/sinteticas.js (velas inventadas de 2012 a ayer, «Línea bajista + EMA10»): las dos
  pantallas, del 29/10/2021 al 29/10/2026, primera vela 29/10/2021 y última 28/10/2026, 97 operaciones, el mismo CAGR, el mismo Max
  Drawdown y el mismo comprar y mantener. Montaje SWC con estado (por defecto el ensayo; con N = 5 en AAPL: del 29/10/2021, 45
  operaciones y «Faltan velas…», porque los precios guardados de las pruebas llegan al 07/10/2026; con N = 0, el aviso de la casilla y
  sin cálculo; «Otras fechas» igual que antes). Comprobaciones comunes.

## 42. Paso 2 · azar con stops: diagnóstico (parte 1, sin cambiar la app)

**Auditoría.** Ninguna de las copias al azar que hay hoy re-simula las reglas de salida: todas reutilizan las DURACIONES de las
operaciones reales.
- `lib/azar.js` (la de «Probarla contra el azar» de hoy, y `lib/azarCartera.js`): por activo, las mismas k operaciones con sus
  duraciones en velas, en orden barajado y en huecos al azar sin solaparse (`colocaAlAzar`, «barras y estrellas»); cada una compra a
  la apertura de su vela y vende a la apertura de la vela entrada + duración (`pctAlAzar`). Ejemplo: 1.260 velas y tres operaciones
  de 3, 40 y 12 velas → quedan 1.205 velas libres repartidas al azar en 4 huecos; una copia puede ser «compra en la vela 210, vende
  en la 250; compra en la 600, vende en la 612; compra en la 1.001, vende en la 1.004». CAGR simple de la suma y percentil del real.
- LOTE_2 (`lib/laboratorioSalidas.js`): el «re-simulado» (`sorteaSecuencial`) usa las mismas señales y una duración sacada de las
  reales en cada una que se abre; la permutación y el «hueco», también duraciones. LOTE_3 y el laboratorio del editor
  (`preparaAzarEstrategia`): mismas duraciones en fechas al azar, con la calibración en paseos aleatorios (criterio 8, ≤ 10 %).
- Los stops del motor de tarjetas (`lib/editor/interprete.js`) encajan con lo descrito: `atrCompra` (precio de compra − k × ATR de
  la vela anterior, fijo), `trailing` con `nivel.atr` (cierre − k × ATR de cada vela cerrada; empieza en la vela de entrada con la
  anterior), `minimoMovil` (mínimo de las n velas anteriores), `stopsModo: 'masAlto'` y `supertrend` (línea al cierre de la vela
  anterior). Ninguno baja nunca. Se vende dentro de la vela al nivel del stop, o a la apertura si abre por debajo.

**Experimento** (`scripts/comprobaciones/azar-stops.js`, no está en comunes.sh; unos 3 minutos). 200 mercados ficticios por manera
con los días de QQQ (2005–2026) barajados: (a) día a día, (b) por bloques de 20 días. Cada día se guarda como cocientes (salto de la
apertura sobre el cierre anterior, máximo, mínimo y cierre sobre la apertura) y se encadena desde 100: el OHLC es el de un día real,
coherente por construcción (0 incoherentes). 60 velas de calentamiento + 1.260 medidas. «Estrategia» sin ventaja: señal al azar
(1/20 por vela), compra a la apertura siguiente, una operación a la vez, con el INTÉRPRETE de la app tal cual (la señal entra como
«volumen alto» sobre un volumen inventado). Medida: CAGR compuesto, sin comisiones. 1.000 copias por mercado. Aprobado falso: gana
al ≥ 95 % de las copias. Copias:
- *resim*: entradas al azar (1/20) y la MISMA salida aplicada desde cada entrada. La salida desde cada vela de entrada posible sale
  del intérprete (varias pasadas) y se comprueba que rehace la estrategia exactamente (2.400 de 2.400 casos).
- *resimP*: igual, con la tasa de entradas medida en la estrategia: operaciones / velas sin posición.
- *durac*: `lib/azar.js` (`colocaAlAzar` + `pctAlAzar`), la de hoy.
- *lote2*: el re-simulado de LOTE_2 en velas (mismas señales, duraciones sacadas de las reales).

| Mercados | Salida | resim | resimP | durac (hoy) | lote2 |
|---|---|---|---|---|---|
| día a día | S1 stop fijo ATR(14)×2 | 4,0 % [2,0–7,7] | 3,0 % [1,4–6,4] | 1,0 % [0,3–3,6] | 7,0 % [4,2–11,4] |
| día a día | S2 trailing ATR(14)×3 | 2,5 % [1,1–5,7] | 3,0 % [1,4–6,4] | 1,5 % [0,5–4,3] | 5,5 % [3,1–9,6] |
| día a día | S3 mínimo de 10 velas | 4,0 % [2,0–7,7] | 4,5 % [2,4–8,3] | 3,0 % [1,4–6,4] | 4,5 % [2,4–8,3] |
| día a día | S4 manda el más alto S1/S3 | 4,0 % [2,0–7,7] | 3,5 % [1,7–7,0] | 2,5 % [1,1–5,7] | 4,5 % [2,4–8,3] |
| día a día | S5 SuperTrend 10/3 | 2,5 % [1,1–5,7] | 3,0 % [1,4–6,4] | 1,0 % [0,3–3,6] | 4,5 % [2,4–8,3] |
| día a día | S6 control: 20 velas | 6,0 % [3,5–10,2] | 7,0 % [4,2–11,4] | 6,5 % [3,8–10,8] | 0,0 % [0,0–1,9] |
| bloques 20 | S1 | 7,5 % [4,6–12,0] | 6,0 % [3,5–10,2] | 3,0 % [1,4–6,4] | **10,5 % [7,0–15,5]** |
| bloques 20 | S2 | 4,0 % [2,0–7,7] | 5,5 % [3,1–9,6] | 1,5 % [0,5–4,3] | 4,5 % [2,4–8,3] |
| bloques 20 | S3 | 6,5 % [3,8–10,8] | 6,0 % [3,5–10,2] | 0,5 % [0,1–2,8] | 1,0 % [0,3–3,6] |
| bloques 20 | S4 | 4,5 % [2,4–8,3] | 5,0 % [2,7–9,0] | 0,0 % [0,0–1,9] | 0,5 % [0,1–2,8] |
| bloques 20 | S5 | 3,0 % [1,4–6,4] | 3,0 % [1,4–6,4] | 1,0 % [0,3–3,6] | 3,5 % [1,7–7,0] |
| bloques 20 | S6 | 4,0 % [2,0–7,7] | 3,0 % [1,4–6,4] | 3,0 % [1,4–6,4] | 0,0 % [0,0–1,9] |

Percentil medio (lo neutral es 50): resim y resimP 46–53 en todo; durac 40–48 con stops (39–40 en S3/S4 por bloques) y 49–50 en S6.

**Causa.** Una duración con stop no es neutral: la decide el camino del precio (corta = cayó hasta el stop; larga = subió y el stop
lo fue siguiendo). Copiar las duraciones a fechas al azar las separa del camino que las produjo, y además cambia el precio de salida
(el stop vende dentro de la vela a su nivel o en un hueco a la baja; la copia, a una apertura) y dónde se está fuera (con rachas de
volatilidad, los stops salen en los tramos agitados; las copias, en cualquier sitio). El sesgo que queda depende del mercado y de la
medida: en LOTE_2 (media por operación, paseos aleatorios) daba aprobados falsos (stops 12–26 %); aquí (CAGR, QQQ barajado) hace la
prueba demasiado DURA con stops y deja pasar de más con la de LOTE_2 (S1 por bloques, 10,5 %). Ejemplo: S3 por bloques, CAGR medio de
la estrategia 3,9 %; las copias re-simuladas, mediana 3,5 %; las de duraciones, 5,4 %, con los mismos días invertidos: el listón
está 1,5 puntos al año más alto de lo que corresponde a una estrategia sin ventaja, y casi nunca se aprueba (0,5 %), aunque la
estrategia tuviera algo. Re-simular la regla de salida desde entradas al azar no tiene ese problema: si la estrategia no tiene
ventaja, ella misma es una copia más, y sale en el 5 % con cualquier salida y cualquier manera de crear los mercados.

**Para la parte 2** (sin implementar): copia re-simulada con la tasa de entradas de la estrategia (resimP). Una función en lib que dé
la operación que abre cada vela de entrada con el propio intérprete (mejor con una opción de `interpreta` para forzar las señales
que con el volumen inventado del script) y otra que haga las copias (entradas al azar con la tasa operaciones / velas sin posición,
salida de la tabla, CAGR); la comprobación en mercados ficticios se mantiene antes de dar el veredicto.

## 43. Paso 2 · azar re-simulado en lib

La parte 2 de §42, en `lib/azarReglas.js`, **sin pantalla todavía**. `lib/azar.js` y todas las pantallas siguen igual.

**Intérprete.** `interpreta(def, velas, params, ctx)` admite `ctx.entradasForzadas` (algo con `.has(i)`, p. ej. un `Set` de índices de
vela): sin posición, compra a la apertura de cada vela del conjunto sin mirar la señal, la orden, la cancelación ni el filtro de
mercado; los stops y las salidas son los de la definición (los que se fijan con la vela de señal, como el mínimo de la vela de señal,
con la vela anterior a la compra). Sustituye al volumen inventado de `azar-stops.js`. Sin la opción, el resultado es el de siempre
(batería, lotes, huellas y sintéticas iguales).

**`lib/azarReglas.js`**
- `tablaSalidas(velas, estrategia, { desde, hasta })`: para cada vela de entrada posible del periodo, la operación que abriría
  comprando a su apertura (vela de salida, precio de venta, motivo; `velasDe(e)`), con el intérprete y entradas forzadas, por
  pasadas (en cada una se fuerzan todas las velas que faltan). Una operación que sigue abierta al final se valora al cierre de la
  última vela del periodo. No mira velas más allá de `hasta`.
- `tasaDeEntradas(velas, operaciones, { desde, hasta })`: operaciones que entran en el periodo ÷ velas sin posición (la vela de una
  entrada cuenta como libre; las velas siguientes hasta la de la venta, no).
- `copiasReSimuladas(velas, estrategia, operacionesReales, { n: 1000, semilla })`: cada copia entra al azar con esa tasa en las velas
  sin posición (saltos geométricos, lo mismo que sortear vela a vela), una operación a la vez, compra SIEMPRE a la apertura de la vela
  (decisión 1), sin el filtro de mercado (decisión 2) y sale como dice la tabla. Por copia: CAGR compuesto (años de las fechas: vale
  igual con velas semanales), caída máxima vela a vela (la abierta marcada al cierre de cada vela, la venta a su precio; todo el
  capital, sin comisiones) y operaciones. Resumen: percentil de la estrategia (`percentilDe`: copias con CAGR menor, empates la
  mitad) y mediana de las copias. La estrategia se mide igual, con sus operaciones reales (su precio de compra, sea cual sea la orden).
- `fiabilidad(velas, estrategia, { mercados: 200, bloque: 20, semilla })`: 200 mercados ficticios con los días del propio activo
  (cocientes, como en §42) barajados por bloques de 20 y encadenados desde la primera vela real, con las mismas fechas. En cada uno,
  una «estrategia» sin ventaja (entradas al azar a la tasa de la real) contra 1.000 copias re-simuladas con la tasa medida en ella. %
  de aprobados falsos (gana al ≥ 95 %) e intervalo de Wilson del 95 %.
- `REGLA_AZAR_REGLAS` (la regla, una sola vez) y `veredicto({ aprobadosFalsos, periodos })`: «Sin veredicto» si los aprobados falsos
  son ≥ 9 %; si no, «Pasa» si gana al ≥ 95 % de las copias en 2016–2020 y en 2021–2025, y si no «No pasa». Aviso «pocas operaciones»
  si un periodo tiene < 30. Con varias fiabilidades (una por periodo), manda la peor. Nota: con 200 mercados, el intervalo de Wilson
  queda entero por encima del 5 % ya con 17 (8,5 %: 5,4–13,2); con 16 (8 %) toca el 5 % (5,0–12,6). El umbral es el 9 % decidido.
- Semilla fija (texto o número): el mismo resultado cada vez con los mismos datos.

**Pruebas** (solo velas inventadas o mercados ficticios).
- `sinteticas.js` §3, a mano con 15 velas y entradas en las velas 2 y 9 (ATR de 1 vela, mínimo de 3 velas): S1 stop fijo ATR × 2 →
  vela 14 a 94 (abre por debajo del 95) y vela 11 a 98; S3 → vela 6 a 101 y vela 12 a 97,8; S4 manda el más alto → vela 6 a 101 (manda
  S3) y vela 11 a 98 (manda S1). La tabla y `interpreta` con las entradas forzadas dan esas cifras exactas; con fechas semanales, la
  misma tabla. Tasa: 4 operaciones con 80 velas sin posición → 0,05.
- El experimento de §42 con una columna más, *lib* (`azar-stops.js`): la tabla de `tablaSalidas` es la del volumen inventado, la tasa
  es la misma y el percentil de `copiasReSimuladas` (con la semilla de resimP) es idéntico en **2.400 de 2.400** casos, así que los
  aprobados falsos son exactamente los de la columna resimP de §42 (de 3,0 a 7,0 % día a día y de 3,0 a 6,0 % por bloques). Solo
  cambia la mediana de las copias, unas décimas más alta: el script cuenta 5 años fijos y la librería los años de las fechas (los 1.260
  días laborables inventados son 4,8 años); el orden, y por tanto el percentil, no cambia.
- Tiempo de `fiabilidad()` con 200 mercados × 1.000 copias en 1.260 velas diarias inventadas: 2–3 s con S4, 9–10 s con SuperTrend, 11–13 s
  con S1 (operaciones largas: más pasadas para la tabla). Por debajo de los 20 s; no hace falta recortar.
- `azar-reglas.js` (en comunes.sh): la versión corta (8 mercados, 200 copias, semilla fija) de S1, S4, S5 y S4 semanal sobre un paseo
  aleatorio inventado, con la huella de todo el resultado (`3ee29dbc`). Con `--mercados 200 --copias 1000`, la de verdad y sus tiempos.

**Pendiente** (partes siguientes): la pantalla del paso 2 y de dónde salen las velas, las operaciones reales y los periodos.

## 44. Paso 2 · registro congelado y la función que ejecuta la prueba (sin pantalla)

**Tablas** (`sql/pruebas_azar.sql`, creadas el 30/10/2026 con la Management API en una transacción). Las dos, como `editor_lotes`:
`user_id = auth.uid()`, RLS «dueño», **solo SELECT e INSERT** (sin políticas ni permisos de UPDATE ni DELETE: una prueba no se cambia ni
se borra; `anon`, nada).
- `pruebas_azar`: id, user_id, creada_en, estrategia_id (uuid, sin clave ajena: borrar una estrategia no toca sus pruebas),
  estrategia_nombre, estrategia_foto (el JSON exacto al confirmar: `{ id, name, definition, params }`, params como objeto),
  estrategia_huella (sha256 del JSON canónico de la foto, `lib/lotesLab.js huella`), valor, velas (`'diarias' | 'semanales'`),
  periodos (`[[desde, hasta], …]`), regla (copia de `REGLA_AZAR_REGLAS`), semilla (entero de 0 a 2³² − 1, nuevo al confirmar),
  version_app.
- `pruebas_azar_resultados`: id, prueba_id (clave ajena, **única**: como mucho un resultado por prueba), user_id, creado_en, resultado,
  version_app. Solo se puede insertar en una prueba propia (la política de INSERT lo comprueba).

**`lib/pruebaAzar.js`**
- `ejecutarPrueba(prueba, precios, alProgresar)`: usa solo lo guardado (la foto, la semilla, el valor, las velas, los periodos y la
  regla), nunca la estrategia de ahora; si la regla guardada no es la de esta versión, no calcula. `precios`: `{ símbolo: diarias }`
  (el valor y los índices del filtro de mercado, `tickersDe`). Cada periodo, como el paso 1 con «Otras fechas»: las semanales se hacen
  con las diarias cerradas; el calentamiento que pide la regla antes de la primera vela y nada después de la última
  (`preparaPeriodo`). Etapas: `'fiabilidad'` (200 mercados por periodo, de uno en uno con `fiabilidad(…, { mercados: 1, primero: m })`
  y cediendo el control entre ellos), `'comparar'` (`copiasReSimuladas`, 1.000 copias) y `'veredicto'` (`veredicto` con la fiabilidad
  de cada periodo: manda la peor). Semillas: `pruebaAzar|<semilla>|<desde>|fiabilidad` y `…|copias`.
- **resultado** (formato 1): por periodo, fechas y velas, calentamiento, CAGR y caída máxima de la estrategia (todo el capital, sin
  comisiones, como sus copias), operaciones, tasa de entradas, percentil y si gana, mediana de las copias, la «copia típica» (la del
  medio por CAGR: su CAGR, caída y operaciones), aviso de pocas operaciones, aprobados falsos y su fiabilidad (aprobados, sin
  operaciones, intervalo de Wilson) y los 1.000 CAGR de las copias (para el histograma); además el veredicto, su texto, el aviso, la
  huella de la estrategia, la semilla y la de los precios usados (las velas OHLC de la primera de calentamiento a la última del
  segundo periodo). Unos 39 KB.
- `comprobarPrecios(foto, precios, valor, velas)`: si los precios del valor (y de los índices del filtro) cubren los dos periodos con
  su calentamiento (y si no, qué tramo falta) y cuántas operaciones haría en cada periodo con el motor del paso 1, sin azar.
- `nuevaPrueba`, `confirmarPrueba` (inserta en `pruebas_azar` y devuelve la fila), `guardarResultado` (inserta con `on_conflict=prueba_id`
  y «ignore-duplicates»: si ya había uno, no hace nada y devuelve el que había), `listarPruebas(estrategia_id)` (con el veredicto de
  cada una o `resultado: null` si está sin terminar), `leerResultado`, `fotoDe`, `huellaEstrategia` y `textoParaClaude`.
- `lib/azarReglas.js`: solo una opción nueva en `fiabilidad`, `primero` (el índice del primer mercado; por defecto 0, así que todo lo de
  antes da lo mismo: la huella `3ee29dbc` de `azar-reglas.js` no cambia). La lógica no cambia.

**Tiempo.** Con «Prueba editor EMA20» en AAPL, velas diarias (foto de precios de las comprobaciones), una prueba entera tarda **unos
7 s** en Node (5,8 s con semanales): casi todo es la fiabilidad (los 400 mercados); las 2 × 1.000 copias, décimas. Resultado de
ejemplo (semilla 12345): 2016–2020, 57 operaciones, CAGR 32,9 % contra una mediana de 17,8 %, gana al 98,7 %, aprobados falsos 5,5 %;
2021–2025, 66 operaciones, CAGR 6,9 % contra 13,8 %, gana al 10,7 %, 7,5 % → «No pasa». Las operaciones de `comprobarPrecios` (57 y 66;
semanales 12 y 18) son las de `calculaSenales` del paso 1.

**Pruebas** (`scripts/comprobaciones/prueba-azar.js`, en comunes.sh; unos 40 s; no escribe en la base).
- A mano: 300 velas planas y dos tramos iguales de 9 velas (una cada 30 días), «cierre por encima del máximo de las 2 anteriores» con
  stop fijo del 8 %: 2 operaciones, tasa 2/7, CAGR (0,92 × 96,5 / 94)^(365,25/240) − 1 = −8,33 % y caída 1 − 0,92 / (103/102) = 8,89 %
  en los dos tramos, con 250 velas de calentamiento y el aviso de pocas operaciones.
- `fiabilidad` mercado a mercado suma lo mismo que de una vez. «Sin veredicto» con aprobados falsos ≥ 9 % en un periodo aunque el
  percentil sea 99 (y «Pasa» con 8,5 %).
- Determinismo: la misma foto y la misma semilla, dos veces, dan un resultado idéntico byte a byte (diarias y semanales, en un paseo
  aleatorio inventado de 2014 a 2026); con otra semilla, otro. Huella de los resultados: `03313d2c`.
- Acceso con un fetch simulado (lo que se inserta; «si ya existe, no hace nada»; solo GET y POST). Las políticas, leídas de la base en
  solo lectura: RLS activa, solo SELECT e INSERT del dueño, permisos de `authenticated` solo INSERT y SELECT, `anon` nada.

## 45. Paso 2 · pantalla «Probarla contra el azar» (opción A del boceto)

`components/BuilderAzar.js`, con el estilo del paso 1 (`lib/builder/estilo.js`). **Se entra desde la barra de pasos**: `BarraPasos`
admite `onPaso(n)` y `desactivados`; los pasos 1 y 2 que no son el actual son botones (el 3, todavía no). En «Mi trabajo», el paso 2
abre la pantalla con la primera estrategia de tarjetas; en el editor por tarjetas (paso 1, la barra va ahora encima del título), con
la estrategia abierta **tal como está guardada** (una nueva, sin guardar: el paso 2 no se pulsa, «Guárdala primero»). «Guardar y
pasar al paso 2» y `components/BuilderPrueba.js` (el paso 2 de los lotes) no cambian.

- **Cabecera**: «¿Gana «[nombre]» por algo más que suerte?» y «Tú eliges dónde probarla y confirmas. Lo demás lo hace la app sola, en orden.»
- **Tarjeta A «Elige qué vas a probar»**: estrategia (solo las de tarjetas, por nombre) con «Se prueba tal como está guardada…»; ¿Dónde?:
  «Un valor» (activo) y «Una lista de valores» (desactivado, «Llegará más adelante»), el buscador de valor del paso 1 (`BuscadorValor`,
  la misma lista: caché de precios, lista de seguimiento y universo; §37) y su «?»; velas Diarias / Semanales (por defecto, las de la
  estrategia); periodos fijos 2016–2020 y 2021–2025 con su «?»; «Para pasar», fijo.
- **Tarjeta B «Antes de empezar, la app comprueba»** (`comprobarPrecios`, se recalcula al cambiar el valor o las velas; las velas, por
  `/api/velas` como el paso 1): precios en verde con sus fechas, o en rojo cada tramo que falta (el calentamiento antes del 01/01/2016
  o el final hasta el 31/12/2025, también de los índices del filtro); operaciones por periodo con el motor del paso 1; amarillo si
  alguna es < 30; rojo si alguna es 0. Con rojo, «Confirmar y probar» desactivado. El aviso de que la prueba se congela; «Volver al
  paso 1» abre la estrategia en el editor.
- **Columna derecha**: «¿Qué se prueba?» con el ejemplo; «La app lo hace sola», las 4 etapas que se iluminan (hecha ✓, la de ahora
  resaltada, con «N de 400 mercados») y la barra de progreso (congelar 1 %, fiabilidad hasta el 95 %, comparar hasta el 99 %, veredicto
  100 %); «Pruebas anteriores de esta estrategia» (`listarPruebas`): fecha y hora, valor, velas y veredicto con «Ver», o «Sin terminar»
  con «Terminar el cálculo» (`ejecutarPrueba` con lo guardado: el mismo resultado) y «La estrategia ha cambiado desde esta prueba.» si
  la huella de la estrategia de ahora no es la de la prueba.
- **Al confirmar**: `confirmarPrueba` → `ejecutarPrueba` (cediendo el control entre mercados) → `guardarResultado` → el bloque
  **provisional** del resultado (la pantalla completa es la tanda 3b): veredicto en grande; por periodo «Gana al P % de las copias»,
  CAGR de la estrategia / mediana de las copias, operaciones y el aviso si < 30, y «¿La prueba era fiable? En 200 mercados ficticios
  aprobó por error X veces (X/2 %).»; «Copiar para Claude» (`textoParaClaude`: configuración, foto, huellas, semilla y cifras). Si
  algo falla a medias, la prueba ya está congelada: se termina desde la lista. Mientras corre, no se puede cambiar nada.
- Comprobado: montaje SWC (renderToString con estado, con «Prueba editor EMA20» y los precios de AAPL de la foto) vacía, con pruebas
  (una sin terminar y una con otra huella), sin precios, pocas operaciones (semanales: 12 y 18), ninguna operación (un valor plano), en
  curso (fiabilidad, 120 de 400 → 30 %), terminada (No pasa: 98,7 % y 10,7 %; 11 y 15 aprobados falsos), error a medias; la barra
  de pasos en «Mi trabajo», en el editor (guardada y nueva) y `vistaInicial: { azar }`. Comprobaciones comunes.


## 46. Paso 2 · pantalla «Resultado de la prueba» (V9.1085, opción A del boceto)

`components/BuilderAzarResultado.js` (la pantalla) y `lib/resultadoAzar.js` (las cifras y los textos). **Se dibuja solo con lo
guardado** (la fila de `pruebas_azar` y su resultado de `pruebas_azar_resultados`, formato 1, §44): nunca recalcula. Auditoría previa:
el resultado guardado ya trae, por periodo, los 1.000 CAGR de las copias (`cagrCopias`) y la copia típica (CAGR, caída y operaciones).
- **Se abre** al terminar una prueba (sustituye al bloque provisional de §45, que se quita) y con «Ver» en «Pruebas anteriores»;
  `BuilderAzar` guarda `viendo = { fila, resultado }` y, mientras está, pinta esta pantalla en lugar de la de confirmación. «← Volver»
  vuelve a la de confirmación. «Volver al paso 1» abre en el editor la estrategia de la prueba (por su id; si ya no está, la elegida).
- **«Guardar y pasar al paso 2»** (`BuilderPanel` `alGuardar`) lleva ahora a la pantalla nueva del paso 2 (`BuilderAzar`) con esa
  estrategia. La pantalla vieja de los lotes (`components/BuilderPrueba.js`) no se borra: se sigue abriendo desde «Mi trabajo» (los
  nombres de las pruebas en «Mis pruebas», «Última prueba» en «Mis estrategias» y la acción «prueba» de las filas). Con una estrategia
  semanal ese botón sigue desactivado como antes (`AVISO_SEMANAL_PASO2`), aunque la barra de pasos sí lleva al paso 2.
- **Contenido**: línea superior «[nombre] · Prueba confirmada el [fecha] · [valor] · velas [..] · congelada», título y subtítulo; la caja
  del veredicto (verde / roja / gris) con el texto automático de `textosResultado` (casos `pasa`, `unoPasa`, `ningunoPasa`,
  `sinVeredicto`: en este, el periodo con más aprobados falsos de los que llegan al límite) y un aviso por periodo con < 30
  operaciones; una tarjeta por periodo (dos columnas, una en móvil) con «Pasa / No pasa este periodo», «Gana a [P] % de las copias», el
  histograma y la tabla «Tu estrategia / Copia típica» (CAGR, caída máxima, operaciones); con «Sin veredicto», «Solo informativo: la
  prueba no es fiable» en cada tarjeta; «¿La prueba era fiable?» (Sí si todos los periodos quedan por debajo de 9 %) con una línea por
  periodo; «¿Y ahora?» con «Volver al paso 1», «Copiar para Claude» (`textoParaClaude`, como en §45) y «Paso 3 · Convertirla en plan»
  siempre desactivado.
- **Histograma** (`histogramaCopias`, SVG con `role="img"` y un `aria-label` que lo resume): 30 barras iguales de anchas de la mínima a
  la máxima (la última incluye la máxima), marcas en mínimo, mediana y máximo, «% al año». **Listón del 95 %** = la copia número
  ⌈0,95 · n⌉ de menor a mayor (con 1.000, la 950.ª): con `percentilDe` (empates, la mitad), una estrategia por encima de esa cifra gana a
  ≥ 95 % y una por debajo, no, así que «a la derecha del listón» es pasar. La línea de la estrategia, verde si P ≥ 95 y naranja si no;
  fuera del rango, pegada al borde con una flecha.
- Comprobado (montaje SWC con renderToString): pasa; no pasa con un periodo bueno; con ninguno; sin veredicto; pocas operaciones (12 y
  29); la prueba real «Prueba editor EMA20 · AAPL · diarias · semilla 867154936» leída de la base en solo lectura (99,2 % y 11,3 %;
  CAGR 32,89 % / 18,02 % y 6,87 % / 13,92 %; operaciones 57 / 47 y 66 / 54; 9 y 14 de 200; fiable Sí; caso `unoPasa`; las barras suman
  1.000); `BuilderAzar` con `inicial.viendo` (la pantalla con «← Volver») y sin él (la de confirmación, ya sin bloque provisional).
  Histograma a mano con 10 copias (1 … 10): con 3 barras, 3 / 3 / 4; con 30, suman 10; mediana 5,5; listón = 10 (la 10.ª, borde
  derecho); estrategia 12 → pegada a la derecha; 5,5 → en medio; con 20 copias, listón 19 en 18/19 y estrategia 0 → a la izquierda; con
  1.000, justo por encima del listón gana al ≥ 95 % y justo por debajo no. Los 4 textos del veredicto, exactos. Comprobaciones comunes.


## 47. Paso 3 · parte 3a: la estrategia de tarjetas como pieza de un plan (sin pantalla) y los histogramas del paso 2

**Parte 1 · GLD en la caché y los histogramas de «Resultado de la prueba».**
- **GLD** en la caché de precios con el mecanismo de siempre (`node scripts/llenaCachePrecios.js --simbolo GLD --anios 25`: velas
  diarias de Yahoo, `guardar_velas`, sin SQL nuevo): 5.521 velas del 18/11/2004 al 29/10/2026. Sirve de dinero ocioso de un plan.
- **Histogramas** (`Histograma` de `components/BuilderAzarResultado.js`): antes el SVG tenía `viewBox` y `width: 100%`, así que los
  textos escalaban con el ancho y salían enormes. Ahora va SIN `viewBox`, con alto fijo (`ALTO_HISTOGRAMA` = 172 px): las x en % del
  ancho (barras, líneas y textos; la flecha de «fuera del rango», en un `<svg>` anidado en la x de la línea) y las y en píxeles. Textos
  de tamaño fijo: 12 px (eje, «% al año», «Listón del 95 %») y 13 px («Tu estrategia …»). **«Listón del 95 %» va al LADO de su línea**
  (`ladoListon`: en el lado contrario a la línea de tu estrategia si hay sitio, ≥ 32 % del ancho; si no, en el otro), una fila por
  debajo de «Tu estrategia», así que no se pisan. Ningún cálculo cambia (`lib/resultadoAzar.js` no se toca).
- Comprobado: montaje SWC (renderToString) con casos «pasa» y «no pasa» (sin `viewBox`, `font-size` 12 y 13, alto 172) y en el
  navegador a 508, 386 y 306 px de ancho: textos de 12 px, la etiqueta del listón nunca encima de su línea, nunca encima de «Tu
  estrategia» ni cruzando su línea, y nada fuera del SVG. Comprobaciones comunes.

**Parte 2 · la pieza «estrategia» en `lib/planes` (V9.1087; docs/planes-inversion.md §10).** Una estrategia de tarjetas sobre una
acción como pieza de un plan, sin pantalla. Archivos: `lib/planes/estrategia.js` (las operaciones, que son las del paso 1 y el
paso 2, los precios y el sintético ×2 / ×3), `lib/planes/descorrelacion.js` (las 5 peores caídas de la estrategia sola frente al
ocioso), `lib/planes/plan.js` (el motor: un tipo de pieza más y los símbolos nuevos al final de la lista de la persona, de modo que
un plan sin la pieza suma en el mismo orden que antes), `lib/planes/evalua.js` (dos referencias más y la descorrelación) y
`lib/planes/datosServidor.js` (carga las velas que hagan falta). Prueba nueva en las comprobaciones comunes:
`scripts/comprobaciones/planes-estrategia.js` (a mano, planes de siempre idénticos a la versión anterior y coherencia con el paso 1).
- Ejecución real de ejemplo (precios de la caché): EMA20 en AAPL, 2016–2025, 10.000 € + 300 €/mes, ocioso GLD, sin apalancar,
  España (base del ahorro), 0,1 % de comisión: aportado 45.700 €, final neto 114.340,91 €, TWR 15,84 % (neto 15,74 %), TIR
  14,50 %, peor caída −34,02 %, impuestos 17.128,13 €, comisiones 28.990,63 € (623 órdenes: cada entrada y salida mueve todo el
  dinero de la pieza dos veces). Con el ocioso en liquidez: 91.548,97 €, TWR 13,04 %; comprar y mantener AAPL: 201.921,87 €,
  TWR 26,63 %.


## 48. Paso 3 · parte 3b: la pantalla «Convertirla en plan» (opción A del boceto, versión 2) y guardar planes

**Parte 1 · la pantalla (sin guardar todavía).** `components/BuilderPlan.js` (la pantalla) y `lib/builder/planPantalla.js` (los
ajustes, el plan que sale de ellos, las cifras leídas de la respuesta, los tramos, los textos de los «?», «Copiar para Claude» y el
temporizador). El motor (`lib/planes/`) no cambia: todas las cifras son las suyas.
- **Se entra** desde el paso 3 de la barra de pasos (`BarraPasos`: ahora se pulsa cualquier paso que no sea el actual) en «Mi
  trabajo», en el editor (guardada y de velas diarias; nueva: «Guárdala primero») y en las dos pantallas del paso 2; y desde «Paso 3 ·
  Convertirla en plan» del resultado del paso 2, **siempre activo** (verde si pasa, gris si no; el texto de «¿Y ahora?» ya no dice que
  el paso 3 solo se abre con una prueba que pase). `BuilderPanel`: `vistaInicial: { plan: { estrategiaId } }`.
- **Norma de esta pantalla**: las explicaciones no ocupan sitio fijo. Cada término lleva su «?» (`BuilderAyuda`, 26 en la pantalla
  con resultado) con un ejemplo con números (`AYUDA_PLAN`); a la vista, títulos, cifras y avisos de una línea.
- **Avisos**: rojo si la estrategia no tiene una prueba del paso 2 que pase **con su huella de ahora** («…NO ha superado al azar…» si
  las hay y no pasan, «…no tiene prueba contra el azar…» si no hay ninguna con esa huella; una que pasa con otra huella no cuenta);
  su «?», con las cifras de la prueba (`leerResultado`: gana al X % en 2016–2020 y al Y % en 2021–2025). Con una que pasa, una línea
  verde. Amarillo siempre: «Acción elegida a mano, sabiendo cómo le fue».
- **Izquierda · Bloques**: un bloque con Estrategia (las de tarjetas; las semanales, desactivadas en la lista), «Dónde se aplica»
  (Una acción + el buscador de valor; Una lista, desactivada), «Parte de tu dinero» 100 % fija y «Modo de asignación» desactivado;
  «+ Añadir bloque» desactivado. **Tu dinero**: periodo (2016–2025, solo 2016–2020, solo 2021–2025, otras fechas), dinero inicial
  10.000 €, aportación mensual 300 € fija o «Sube cada año» (3 % al elegirla), dinero ocioso (liquidez, QQQ, GLD u otro símbolo de la
  caché: el buscador solo enseña los de la caché, porque `/api/plan` solo lee la caché), aportación con la operación abierta
  (`espera` por defecto / `compra`), apalancamiento (no, ×2, ×3), impuestos (España · base del ahorro / sin impuestos) y comisión por
  operación (0,1 %, sin mínimo ni horquilla).
- **El plan** (`planDe`): una pieza `estrategia` con la foto de la estrategia (`fotoDe`), peso 1, aportaciones mensuales
  (`crecimientoAnual` 0 si son fijas), reparto con los pesos y sin rebalanceo. Se valida con `validaPlan` antes de pedirlo (los
  errores, en rojo). **Recalcula solo** (`creaCalculador`): 600 ms después del último cambio; si hay un cálculo en marcha, manda el
  último (la respuesta de uno anterior se descarta); mientras, «Calculando…» sin borrar el resultado anterior.
- **`/api/plan` con `curvas: true`** (solo añade, no cambia nada de lo que ya devolvía): con una pieza estrategia, el patrimonio y el
  VL diarios de las referencias `OCIOSO_LIQUIDEZ` y `ACTIVO` (las medidas de `evaluaPlan` no traen las series), ejecutadas con el
  mismo motor y los mismos datos. Sin `curvas`, la respuesta es la de antes (comprobado byte a byte).
- **Derecha · resultado**: 6 cifras (Has aportado · Tienes al final con la ganancia neta · Peor caída en % sobre el VL y en € sobre el
  patrimonio, con la fecha del valle · «CAGR de la estrategia» = TWR · «Rentabilidad de tu dinero (TIR)» · impuestos y comisiones);
  «Cómo crece tu dinero» (escala logarítmica; tu plan continua, con el ocioso en liquidez a puntos, comprar y mantener la acción a
  rayas, lo aportado escalonado a raya y punto; debajo, la franja dentro de la acción / en el ocioso, de `estrategias.e.dentro`);
  «Tu plan frente a las alternativas» (tu plan, ocioso en liquidez, la acción, QQQ, SPY y liquidez: final, CAGR de la estrategia, TIR,
  peor caída, impuestos y comisiones); «¿Es estable? Por tramos» (`cagrTramo`: el TWR del VL del mismo cálculo en 2016–2020 —desde el
  VL 1 de la primera apertura— y en 2021–2025 —desde el último cierre de 2020—; «—» si el periodo no cubre el tramo; «el ocioso
  añadió» = el del plan − el del plan con el ocioso en liquidez, en puntos); «Cuando tu estrategia cae, ¿qué hace el ocioso?» (las 5
  peores caídas de `descorrelacion` y «En N de las 5 peores caídas, el ocioso subió»); «Copiar para Claude» (ajustes, prueba, huella,
  las cifras, las tablas y el plan en JSON) y «Volver al paso 2».
- Comprobado (montaje SWC con renderToString y la ruta de verdad, sin el JWT, con los precios de la caché leídos en solo lectura): sin
  datos; con un resultado (ajustes por defecto y ocioso GLD: aportado 45.700,00 €, final 114.340,91 €, ganancia neta 68.640,91 €,
  peor caída −34,02 %, CAGR de la estrategia 15,84 %, TIR 14,50 %, impuestos 17.128,13 € y comisiones 28.990,63 €, las de la ejecución
  de ejemplo de §47; ocioso en liquidez 91.549 €, AAPL 201.922 €; tramos 27,05 % / 5,63 % con −0,08 y +5,10 puntos del ocioso, y los
  dos tramos juntos dan el VL final; 4 de las 5 peores caídas con el oro subiendo); con un error (con y sin resultado anterior); los
  avisos sin prueba, no pasa (99,2 % y 11,3 % en su «?») y pasa; una prueba que pasa con otra huella no cuenta; la semanal desactivada;
  el temporizador (tres cambios en 400 ms → un solo cálculo, con el último, a los 600 ms del último; con uno en marcha, manda el
  último); la barra de pasos y el botón del resultado que no pasa, activo. Comprobaciones comunes.

**Parte 2 · guardar planes.** Tabla nueva `planes_inversion` (`sql/planes_inversion.sql`, creada el 30/10/2026 con la Management API
en una transacción) y `lib/builder/planesGuardados.js` (leer, crear, cambiar y borrar por PostgREST, y la comparación de la
estrategia).
- **Tabla**: id, user_id (`auth.uid()`), nombre (1–200), plan (jsonb, el formato 1 con la foto de la estrategia en su pieza; `tipo`
  = 'plan', ≤ 200 KB), huella (`huellaPlan`: sin contar el nombre), created_at, updated_at (lo pone un disparador al cambiar). RLS
  «dueño» con las cuatro políticas: cada usuario lee, crea, cambia y borra SOLO lo suyo. Los planes **no se congelan**. Permisos por
  columnas: al crear y al cambiar, solo nombre, plan y huella (ni el dueño ni las fechas); `anon`, nada.
- **Pestañas arriba**: una por plan guardado (por orden de creación) y los nuevos sin guardar («Plan nuevo · sin guardar»); «+ Añadir
  plan» copia los ajustes de ahora en uno nuevo sin guardar (con la estrategia de ahora); «Comparar planes», visible y desactivado con
  su «?» (parte 3c). Al cambiar de pestaña, lo que se estaba tocando se queda en esa pestaña; un plan ya calculado se enseña sin
  repetir el cálculo.
- **Guardar**: «Guardar este plan» pide el nombre la primera vez (campo en la misma línea, Intro para guardar, Escape para cancelar);
  uno guardado tiene «Guardar cambios» (solo con cambios: el plan sin el nombre, en JSON canónico, distinto del guardado),
  «Guardar como plan nuevo» (pide el nombre, «… (copia)» de partida) y «Borrar» con confirmación («¿Borrar «…»? No se puede
  deshacer.»).
- **La estrategia ha cambiado**: si la huella de la foto guardada no es la de la estrategia de ahora (`comparaEstrategia`), una línea
  amarilla «La estrategia ha cambiado desde que guardaste este plan» con su «?» y «Usar la versión guardada» (por defecto: el plan se
  calcula con la foto) / «Usar la versión actual» (con la de ahora; al guardar los cambios, la foto se actualiza). Si la estrategia ya
  no está, se usa la guardada y lo dice.
- Comprobado: **RLS** con dos usuarios de prueba creados en `auth.users` dentro de UNA transacción de la Management API que se deshace
  entera al final (la excepción final da el resultado): A crea, ve, cambia y borra lo suyo y no puede cambiar el dueño ni created_at;
  B no ve, no cambia y no borra el plan de A, ni crea uno a nombre de A, y solo ve el suyo; los CHECK rechazan un plan que no es de
  tipo plan; `anon` no puede leer; después, 0 usuarios de prueba y 0 planes. `planesGuardados` con un fetch falso (nombre limpio, huella
  sin el nombre, sin user_id, PATCH y DELETE de esa fila, error si no existe; la comparación: igual, con otra EMA y sin la estrategia).
  `ajustesDe(planDe(x)) = x`. Montaje SWC (renderToString): sin guardados, pidiendo el nombre, dos guardados con sus ajustes, sin
  cambios, confirmación de borrar, estrategia cambiada (con la guardada elegida) y borrada, sin conexión. Las pruebas de la parte 1
  siguen igual. Comprobaciones comunes.


## 49. Paso 3 · arreglos de la pantalla del plan

`components/BuilderPlan.js`, `lib/builder/planPantalla.js`, `lib/builder/planesGuardados.js` (una lectura más) y, en «Mi trabajo»,
`lib/builder/misListas.js`, `lib/builder/miTrabajo.js` y `components/BuilderPanel.js`. El motor de planes no cambia.
- **Auditoría.** La lista de estrategias del paso 3 es la misma que la del paso 2 desde todos los sitios que lo abren (barra de pasos,
  «Mi trabajo», editor, resultado del paso 2): la de la página (`strategies?active=eq.true`) más las recién guardadas
  (`estrategiasEf` de `BuilderPanel`). En la base hay 8 de tarjetas, todas diarias y activas (Copia editor 23, Línea bajista + EMA10,
  Prueba editor EMA20, PRUEBA_BUILDER_1, Retroceso líderes RSI2, SuperTrend 10/3, Swings 2/2, Tortugas 20/10), y la pantalla montada con
  esas filas enseña las 8 en los dos pasos: la falta de «Prueba editor EMA20» no se reproduce con el código. La pestaña «Plan nuevo 2»
  solo la creaba «+ Añadir plan» (el número seguía al del primero, aunque ya no estuviera). El motor ya acepta la comisión fija
  (`comisionPct` 0 con `comisionMinEur`) y el % con mínimo: cada orden paga max(% × importe, mínimo).
- **Desplegable «Estrategia»**: todas las de tarjetas (las semanales, desactivadas) y, entre paréntesis, «pasa el azar», «no pasa» o
  «sin prueba» (`estadosPrueba`: la huella de ahora de cada una frente a las pruebas del paso 2 de TODAS, leídas una vez con
  `listarPruebasUsuario`; una prueba con otra huella no cuenta). El aviso de la estrategia abierta sale de esa misma lectura.
- **Pestañas**: al entrar se abre el plan guardado más reciente de la estrategia con la que se entra (sin estrategia, el más reciente
  de todos); sin ninguno, UN plan nuevo con ella (hace falta uno para trabajar; lo mismo al borrar el último). Otro plan nuevo, solo con
  «+ Añadir plan» («Plan nuevo», «Plan nuevo 2»…: el primer nombre libre, `nombreNueva`). Los nuevos llevan una × (no la última
  pestaña): sin cambios desde que se crearon se cierran; con cambios, «¿Cerrar «…» sin guardar? Se pierden sus cambios.»
  (`conCambios`, `trasCerrar`).
- **Espacio**: una fila arriba con las pestañas, «+ Añadir plan», los botones de guardar (y sus diálogos en la misma fila) y «Comparar
  planes»; la fecha de guardado va en el título de «Guardar cambios». Los dos avisos en una línea, uno al lado del otro (en el móvil, por
  debajo de 700 px, uno debajo del otro), con «Calculando…» a la derecha; los errores, debajo. Las dos columnas empiezan a la misma
  altura: a la derecha, directamente las 6 cifras (de 150 px de ancho mínimo) y el gráfico (250 px de alto en lugar de 280). En
  escritorio (≥ 1000 px), la columna de ajustes es `sticky` con su propia barra (alto máximo, el de la página que se desplaza); en el
  móvil, nada fijo.
- **Comisión por operación**: «%» (0,1 % por defecto), «€ fijos por operación» (2 € de partida) y «% con mínimo» (0,1 % con mínimo de
  1 €), cada una con su «?» y un ejemplo con números (`costesDe`: `comisionPct` y `comisionMinEur`, sin horquilla; `ajustesDe` lo
  deshace). Con «%» el plan es el mismo de antes (la misma huella).
- **Cifras**: euros grandes sin céntimos (114.341 €); «Peor caída» con el % grande y debajo «fecha del valle · caída en €» (las fechas
  de las dos caídas, en su «?»); «Impuestos y comisiones» en dos líneas, «Impuestos 17.128 €» y «Comisiones 28.991 € (623 órdenes)».
- **Ocioso en liquidez**: sin la fila «El mismo plan con el dinero ocioso en liquidez» (es el mismo plan) ni su línea en el gráfico,
  sin la columna «El ocioso añadió» y, en lugar de la tabla de caídas, «Con el dinero ocioso en liquidez no hay nada que comparar:
  elige QQQ, oro u otro símbolo para ver si te protege en las caídas».
- **Mi trabajo**: «Convertirla en plan (paso 3)» ya no dice «próximamente» y abre el paso 3 con esa estrategia (acción `plan`).
- Comprobado (montaje SWC con renderToString): el desplegable con una que pasa, una que no, una sin prueba (y una con otra huella), una
  semanal y una de código (fuera); al entrar sin planes, con planes de la estrategia (el más reciente), sin estrategia y con una sin
  planes; las × (la última no), cerrar la abierta o otra, y la confirmación con cambios; la fila de arriba; ocioso en liquidez y en GLD;
  las tres comisiones en pantalla y en el plan; por defecto con GLD, 114.341 € en pantalla (114.340,91 € del motor), 15,84 % y 14,50 %,
  con la misma huella que en V9.1088. A mano, en el caso inventado de `planes-estrategia.js` (compra a 105, vende a 114, ocioso plano a
  50): con 2 € fijos, (10.000 − 6) / 105 × 114 − 6 = 10.844,628571 € y 12 € de comisiones; con 0,1 % y mínimo de 1 €, 536,60 € con 500 €
  (6 × 1 €) y 10.792,162640 € con 10.000 € (62,411359 €), iguales que el motor. Las pruebas de §48 siguen bien. Comprobaciones comunes.
  No comprobado en el navegador: el gráfico entero sin bajar a 1920 × 1080 y la columna fija.

## 50. Paso 3 · arreglos rápidos (sesión caducada, comas, columna fija, botones, gráfico)

`components/BuilderPlan.js`, `lib/builder/planPantalla.js`, `lib/supabase.js` y, para la sesión, `components/BuilderAzar.js`. El motor de
planes no cambia: ninguna cifra se mueve (comprobado con el motor antes y después, abajo).
- **Sesión caducada al guardar («HTTP 401: JWT expired»).** Causa: BuilderPlan y BuilderAzar memorizaban al montar
  `ctx = { url, headers: getSupaH() }`, así que el token quedaba congelado y caducaba con la pestaña abierta unas horas. Ahora
  `ctxConSesion()` (lib/supabase.js) da un `ctx` cuyo `fetch` pone en cada llamada el token VIGENTE y, ante 401/403, renueva la sesión y
  reintenta una vez: `fetchConSesion`, el mismo de `apiFetch` (sin otro mecanismo). Lo usan todas las llamadas a la base de las dos
  pantallas (listar, crear, cambiar y borrar planes; listar pruebas; leer resultados; confirmar y guardar pruebas del azar). `deps.ctx`
  sigue para las pruebas. **Con el mismo patrón y sin tocar**: `components/BuilderPrueba.js` (línea ~69, `useMemo` con
  `headers: getSupaH()` dentro de `deps`, que solo se rehace si cambian `depsPrueba`, `apiFetch` o `version`). Las demás que usan
  `getSupaH()` lo llaman en cada petición (token vigente, pero sin reintento ante 401).
- **Comas**: dinero inicial, aportación mensual, subida anual, comisión %, mínimo € y € fijos son campos de texto con
  `inputMode="decimal"` (`CampoNumero`, el patrón de `components/CondicionesSimulacion.js`): aceptan «0,1» y «0.1» (`numeroEs` de
  lib/utils.js), el texto que se escribe es estado del campo y lo que va a los ajustes es siempre un número; se enseñan con coma y sin
  punto de miles (`textoCampo`: 10000, 0,1, 0,36). La misma huella con «0,1» que con 0.1.
- **Columna de ajustes fija al bajar.** Por qué no iba el `sticky`: en la app se desplaza la ventana, pero entre la columna y la
  ventana hay tres contenedores con `overflow` que nunca se desplazan (la propia página, `S.pagina` con `overflowY: auto`; `.content`
  con `overflow-y: auto` y `.main` con `overflow: hidden`, en pages/index.js y styles/globals.css), y un sticky se pega al más cercano.
  Arreglo, solo en esta pantalla (sin tocar index.js ni el CSS global, así que no cambia ninguna otra pestaña): en escritorio
  (≥ 1000 px) la página del plan tiene el alto de la ventana menos lo que tiene encima (`--bp-arriba`, medido: la cabecera y, si sale,
  el aviso de configuración) y es ella la que se desplaza; la columna izquierda queda pegada arriba, con su propia barra si es más alta
  que la ventana. En el móvil, una columna y la ventana como antes.
- **Botones**: «Guardar cambios» no sale sin cambios; con un cambio, sale en verde. «Guardar como plan nuevo» se llama «Duplicar» (lo
  mismo: el plan de ahora con sus cambios, con el nombre «… (copia)»).
- **Gráfico «Cómo crece tu dinero»**: todas las líneas continuas y finas: Tu plan #58a6ff (2), Buy&Hold #d0d7de (1,5), ocioso en
  liquidez #f0883e (1,5), lo aportado #6e7681 (1, en escalones); la leyenda, con las mismas muestras. Al final de cada línea, su nombre
  y su importe final, el de la tabla (`finalesDe`: tras venderlo todo y pagar comisiones e impuestos; por eso Buy&Hold acaba en
  201.922 € aunque su línea llegue a 247.457 € antes de la venta final): «Tu plan 114.341 €», «Buy&Hold AAPL 201.922 €», «Ocioso en
  liquidez 91.549 €», «Lo aportado 45.700 €», separadas con `separaEtiquetas` (16 px) y con 200 px de margen a la derecha. «Comprar y
  mantener X» pasa a «Buy&Hold X».
- **Tabla**: título «Sin estrategia: el mismo dinero en…»; filas «Buy&Hold AAPL», «Buy&Hold QQQ», «Buy&Hold S&P 500 (SPY)», «En liquidez
  (0 %)» (`nombreAlternativa`: el motor guarda sus nombres de siempre); «El mismo plan con el dinero ocioso en liquidez», igual. Su «?»:
  «Responde a: ¿mi estrategia aporta algo frente a no hacer nada?…» con el ejemplo 114.341 € frente a 201.922 €.
- **Desplegable «Estrategia»**: al final, gris y sin poder elegirse, «Las estrategias de código (N) no se pueden usar aquí: rehazlas en
  tarjetas.» (N: las de código entre las estrategias de la página, `esDeCodigo`; hoy 76 activas). Sin ninguna, no sale.
- Comprobado: con el motor, antes y después, idénticos: «Prueba editor EMA20» · AAPL · 2016–2025 · 10.000 € + 300 €/mes · GLD ·
  espera · sin apalancamiento · España · 0,1 % → 114.341 € (114.340,91), TWR 15,84 %, TIR 14,50 %, peor caída −34,02 %, 623 órdenes;
  con liquidez, 91.549 €; Buy&Hold AAPL, 201.922 €; «Copia editor 23» · 10.000 € sin aportación · GLD · 0,36 € fijos → 88.075 €,
  24,33 %. Sesión caducada simulada (401 «JWT expired» con el token viejo, 200 tras renovar): el plan se guarda sin error, un solo
  reintento con el mismo cuerpo y las mismas cabeceras; sin sesión que renovar, una llamada y el error de siempre. Comas: «0,1» y 0.1,
  la misma huella (la del motor); ida y vuelta plan → ajustes → plan en las tres comisiones y con subida anual, byte a byte e igual que
  la versión anterior; los 2 planes guardados y las 8 estrategias de tarjetas de la base, iguales byte a byte con las dos versiones.
  Montaje SWC con renderToString y con estado: las etiquetas e importes del gráfico sin solaparse, las cuatro líneas sin rayas con sus
  colores y grosores, la leyenda, la tabla, los botones con y sin cambios, la línea gris del desplegable, los campos con coma y las 6
  cifras y la tabla iguales que antes. Comprobaciones comunes. No comprobado en el navegador: la columna fija a 1920 × 1080.

## 51. Paso 3 · retoques de textos y de la tabla (CAGR del plan, órdenes por fila, comas al teclear)

`components/BuilderPlan.js`, `lib/builder/planPantalla.js` y `pages/api/plan.js`. El motor de planes (`lib/planes/`) no cambia y ninguna cifra
se mueve (comprobado antes y después, abajo).
- **Tarjeta**: «CAGR de la estrategia» pasa a «CAGR del plan», también en «Copiar para Claude». El texto de su «?» (`AYUDA_PLAN.twr`) no
  decía «de la estrategia» y se queda igual.
- **Tabla «Sin estrategia: el mismo dinero en…»**: columnas «, Final, CAGR, TIR, Peor caída, Impuestos, Comisiones, Órdenes». Sin la fila
  «En liquidez (0 %)» (fuera de `ORDEN_ALTERNATIVAS` y de `nombreAlternativa`, así que tampoco sale en «Copiar para Claude»; el motor
  sigue calculando esa referencia). «El mismo plan con el dinero ocioso en liquidez» se queda.
- **Órdenes de cada fila**: `evaluaPlan` ejecuta las referencias pero solo devuelve sus medidas, sin `costes.ordenes`. Por eso
  `/api/plan`, con `curvas: true` y una pieza «estrategia», ejecuta también QQQ y SPY (OCIOSO_LIQUIDEZ y ACTIVO ya se ejecutaban para las
  curvas) y añade `ordenesReferencias: { id: costes.ordenes }`; el resto de la respuesta, igual byte a byte. Dos ejecuciones más por
  recálculo: unos 10–25 ms de cálculo en esta máquina. Lo que cuenta el contador del motor (y dice el «?» de «Órdenes»): todas las
  compras y ventas, también las de mover el ocioso, SIN la venta final del último día (se cobra aparte, `costes.ventaFinal`).
- **Sin comisión** el motor no cuenta órdenes (`costeOrden` sale antes de contar y el contador queda en 0): `cifrasPlan` da `ordenes: null`
  (en el plan y en cada fila), la tabla enseña «—», la tarjeta solo «Comisiones 0 €» y «Copiar para Claude», «—». Con comisión, la tarjeta
  sigue como antes: «Comisiones 28.991 € (623 órdenes)».
- **Comas al teclear** (`CampoNumero`, `conComa`): todo punto se ve al momento como coma. Se cambia en el propio campo y se deja el cursor
  donde estaba (misma longitud; React no reescribe el valor si ya coincide, así que no lo manda al final). `numeroEs` lee lo mismo que antes:
  «0.1» → «0,1» y 0,1; «0,36» igual; «10000» igual; «-2.5» en «Cuánto sube cada año» → «-2,5» y −2,5; «1.5.2» sigue sin ser un número.
- Comprobado: `/api/plan` real (manejador con la sesión y `leer_velas` simulados y velas de la caché) con la versión anterior y esta, en 5
  casos (GLD, sin comisión, liquidez, € fijos, % con mínimo): la respuesta, idéntica byte a byte salvo `ordenesReferencias`, y las filas,
  iguales salvo LIQUIDEZ y las órdenes. «Prueba editor EMA20» · AAPL · 2016–2025 · 10.000 € + 300 €/mes · GLD · espera · España · 0,1 % →
  114.341 €, TWR 15,84 %, TIR 14,50 %, −34,02 %. Órdenes: tu plan 623, con el ocioso en liquidez 257, Buy&Hold AAPL, QQQ y SPY 120 cada
  uno (1 compra + 119 aportaciones); Buy&Hold AAPL, 201.922 €. Los 2 planes guardados: ida y vuelta y huellas iguales con las dos versiones
  y las de la base. Montaje SWC con renderToString, con y sin comisión: columnas, filas, «?», tarjetas. `CampoNumero` real en un navegador
  (Chromium, el texto metido con `insertText` porque la ventana estaba oculta y no admitía teclas): los 4 casos y un punto en medio
  («12345» con el cursor tras el 2 → «12,345», cursor en 3; un 9 → «12,9345»). No comprobado con teclado físico ni en la pantalla entera
  con sesión. Comprobaciones comunes.

## 52. Paso 3 · el contador de órdenes (con o sin comisión y con la venta final)

`lib/planes/plan.js`, `lib/builder/planPantalla.js` y `components/BuilderPlan.js`. Corrige lo que §51 dejó dicho sobre el contador. SOLO cambia el número de órdenes.
- **Motor**: `costeOrden` cuenta cada compra o venta de un símbolo que no sea LIQUIDEZ con importe > 0, haya o no costes (antes salía antes de contar si
  `costes` era null). La liquidación final suma una orden por cada símbolo con posición el último día, la misma condición (`u > 0`) con la que ya cobraba
  su comisión. El cálculo de la comisión y los euros, igual.
- **Pantalla**: fuera `conComision` / `ordenesDe` y los «—»: la columna «Órdenes», la tarjeta («Comisiones 0 € (N órdenes)») y «Copiar para Claude» enseñan
  siempre el número. El «?» de «Órdenes» dice que incluye la venta final.
- **Por qué no sube siempre**: la venta final solo cuenta si queda algo que vender. Con el ocioso en liquidez y la estrategia fuera el último día, todo está en
  liquidez: no hay orden. «Prueba editor EMA20» · 2016–2025 · 10.000 € + 300 €/mes · GLD · España · 0,1 %: tu plan 623 → 624 (vende GLD), ocioso en liquidez
  257 → 257 (fuera de AAPL el 31/12/2025), Buy&Hold AAPL, QQQ y SPY 120 → 121. Con 10.000 € sin aportación y comisión 0: Buy&Hold AAPL 2. En 2016–2020 el ocioso
  en liquidez sí sube, 117 → 118 (dentro de AAPL el último día).
- **Cuadre**: con comisión fija, comisiones = órdenes × comisión exacto, cosa que antes no daba: 2 € × 624 = 1.248 €; los planes guardados, 0,37 € × 326 = 120,62 €
  y 0,37 € × 163 = 60,31 €.
- `scripts/comprobaciones/planes-estrategia.js`: el caso a mano pasa de 5 a 6 órdenes (las 5 de durante el plan y la venta final del ocioso); y la comparación con la
  versión anterior ignora solo la clave `ordenes`, que es lo único que este cambio mueve (euros, fechas, huellas e inicios rodantes siguen byte a byte).
- Comprobado: `/api/plan` real (sesión y `leer_velas` simulados, velas de la caché leídas en solo lectura) con la versión anterior y esta, en 12 casos (GLD, liquidez, QQQ,
  sin comisión, € fijos, % con mínimo, sin impuestos, ×2 con «compra», 2016–2020, sin aportación y los 2 planes guardados): respuesta y cifras de pantalla idénticas byte a
  byte salvo las órdenes. Planes guardados: ida y vuelta y huellas iguales con las dos versiones y las de la base. Montaje SWC con renderToString, con y sin comisión: las
  únicas diferencias del HTML son las órdenes y la tarjeta. No comprobado en la pantalla entera con sesión. Comprobaciones comunes.

## 53. Paso 3 · la norma de cierre en la tabla y el gráfico

**Norma de Sergi: TODO se mide como si se vendiera todo el último día** (comisión, impuestos y la orden de venta contada). `lib/builder/planPantalla.js` (`cifrasPlan`, `conCierre`, los «?») y el comentario de `components/BuilderPlan.js`. El motor no cambia: `twrNeto` y `valorNeto` ya salían de `lib/planes/medidas.js`.
- **CAGR de todas las filas y la cifra «CAGR del plan»**: `twrNeto`, antes `twr` (el VL del último cierre, antes de vender).
- **Último punto de cada línea del gráfico** (plan, Buy&Hold, ocioso en liquidez): el `valorNeto` de su fila (`conCierre`). Línea, etiqueta y tabla dicen lo mismo; por eso una línea puede bajar de golpe el último día.
- **Se aparta de la regla de oro del encargo, decidido por Sergi el 03/11/2026**: el encargo pedía que el CAGR del plan no cambiara, porque en su captura ya coincidía. Solo coincidía en ese plan, sin impuesto final pendiente. Con impuesto o comisión final, el CAGR del plan también baja (tabla). Se aplicó la norma a todas las filas para comparar plan y Buy&Hold con la misma vara. Final, TIR, caída, impuestos, comisiones y órdenes no cambian en ninguna fila (`planes-pantalla.js` lo compara con la versión anterior).
- **Tramos («CAGR de tu plan» por tramo): NO cumplen la norma, y no se han tocado.** Son el VL de cada mitad, del mismo cálculo: no venden al final de cada tramo. Para cumplirla habría que simular cada tramo aparte, con sus propios impuestos. Su «?» lo dice.

| Plan (cifras de hoy) | Final | CAGR del plan | CAGR Buy&Hold acción | Fin de la línea Buy&Hold |
|---|---|---|---|---|
| Prueba editor EMA20 · AAPL · 2016–2025 · 10.000 € + 300 €/mes · GLD · 0,1 % | 114.340,91 € (igual) | 15,84 % → 15,74 % | 26,63 % → 24,08 % | 247.456,87 € → 201.921,87 € |
| Plan 4, «Copia editor 23 / gold» | 197.917,32 € (igual) | 24,55 % → 24,55 % | 26,64 % → 24,10 % | 247.525,86 € → 202.152,60 € |
| Plan 6, «SuperTrend 10/3 / gold» | 75.122,81 € (igual) | 22,98 % → 22,37 % | 26,65 % → 23,89 % | 105.974,05 € → 85.019,73 € |
| Plan 7, «Prueba editor EMA20» | 64.625,48 € (igual) | 20,81 % → 20,54 % | 26,65 % → 23,89 % | 105.974,05 € → 85.019,73 € |

- Comprobado: a mano, en `scripts/comprobaciones/planes-pantalla.js` (en `comunes.sh`): 10.000 € sin aportación, de 100 a 114 en 10 años: 1.400 € de ganancia, 19 % = 266 €, quedan 11.134 €; CAGR = (11.134 / 10.000)^(1/años) − 1 = 1,0801 %, igual a su TIR. Tabla de arriba con los precios reales de la caché, en solo lectura. Planes guardados: ida y vuelta y huellas iguales. No comprobado en la pantalla entera con sesión.

## 54. Paso 3 · la cabecera B y las pestañas de planes (boceto «Paso 3 · cabecera B»)

`components/BuilderPlan.js`, `components/BuilderPestanas.js` (nuevo), `components/VentanaPregunta.js` (nuevo: la ventana y la papelera de Tesis, compartidas), `lib/builder/pestanasPlan.js` (nuevo, puro), `lib/builder/planesGuardados.js`, `components/BuilderPanel.js`, `pages/index.js` y `sql/builder_pestanas.sql`. Deja atrás la fila de pestañas de §48–§50.
- **Cabecera B** (`CabeceraPasos`, en `BuilderPanel.js`): en los pasos 1, 2 y 3, una línea con «Builder › Mi trabajo › <estrategia>» y los pasos en círculos pequeños (✓ los hechos, verde el actual). En el paso 3, el 2 solo lleva ✓ si la estrategia tiene prueba. Quita las tres cajas, el título «Convierte…» y su subtítulo. Lo desactivado sigue con su motivo en el tooltip; con una prueba en marcha no se pulsa nada. «Mi trabajo» lleva a esa sección de la página. **La portada del Builder sigue con las tres cajas** (`BarraPasos`): no es un paso y allí explican el recorrido.
- **Pestañas**: una por plan abierto, con nombre recortado y entero en el tooltip, duplicar, papelera ROJA (borra de la base, con ventana) y × (solo de la vista). ● amarillo con cambios. Un plan nuevo no lleva papelera y su pestaña dice «sin guardar» («sin guardar: se perderá al recargar» en el tooltip y en la línea de avisos). Se puede cerrar la última: «Ningún plan abierto».
- **Cambios sin guardar**: «Guardar cambios» y «Descartar cambios» solo con cambios. Al cambiar de pestaña, cerrarla, ir a otro paso, a «Mi trabajo», a otra pantalla, al logo o a «Salir»: la ventana Guardar / Salir sin guardar / Cancelar (`salida`, el mismo camino que Tesis, por `salirDeTesis` de `pages/index.js`). Si guardar falla, se queda abierta con el error. Un plan nuevo pide el nombre en la propia ventana y «Salir sin guardar» lo cierra.
- **Duplicar**: uno guardado pide el nombre («… (copia)») y crea un plan guardado al lado; el abierto se copia con sus cambios y el original queda como estaba. Uno nuevo: otro nuevo al lado.
- **«+ Añadir plan ▾»**: «Crear nuevo plan» (con los ajustes de ahora) y todos los guardados: nombre, «Tienes al final X €» si ya se ha calculado en esta visita (los planes no guardan su resultado), fecha y ✓ en los abiertos. Con más de 6, buscador con ✕, sin distinguir mayúsculas ni acentos. **«+N ▾»**: las que no caben; cuánto cabe se estima por el nombre (`anchoPestana`, `repartePestanas`), sin medir en el navegador, y la abierta se ve siempre.
- **Guardado en la base** (`builder_pestanas`: una fila por usuario, `planes bigint[]` en orden; RLS dueño, anon nada; reversión en el SQL). Un plan que ya no existe se ignora. Quien aún no tiene fila abre todos sus planes. Al entrar con una estrategia se abre su plan más reciente (se añade si no estaba); sin estrategia, el más reciente de los abiertos. El orden es el de apertura: **no se pueden arrastrar**, porque el boceto no lo pedía.
- **Línea de avisos**: «✕ No pasa el azar · Ver la prueba», «Sin prueba · Probarla ahora» o «✓ Pasa el azar · Ver la prueba»; «⚠ Acción elegida a mano»; a la derecha, guardar y «Comparar planes» desactivado («Próximamente»). Los dos primeros llevan su «?».
- Comprobado: `planes-pantalla.js` (piezas puras con cuentas a mano, fetch falso y montaje con 0, 1, 3 y 12 pestañas, la ventana, duplicar, borrar y los avisos); `scripts/comprobaciones/pestanasSeguridad.js` contra la base de verdad (no va en `comunes.sh`): dos usuarios simulados en una transacción deshecha, B no lee ni cambia ni borra lo de A, anon nada; en un navegador de verdad con una página temporal y una base falsa en memoria (no subida): los caminos de la ventana, guardar que falla, duplicar, borrar, cerrar todas, añadir, crear, recargar y el orden leído, «+N» y el buscador. **No comprobado**: la pantalla entera con sesión, ni el aspecto a ancho de móvil (la pestaña del navegador estaba oculta y no pintaba a ese ancho; la fila pasa a varias líneas).

## 55. Paso 3 · «Abrir» un plan desde una tesis

`components/TesisPanel.js`, `pages/index.js` (`abrirPlanEnBuilder`), `components/BuilderPanel.js` (`abrir: { planId, n }`) y `BuilderPlan` (`planId`, `eligeEntrada`). «Abrir» en la ficha de un plan de «Relacionado» lleva al paso 3 con ese plan como pestaña activa, añadida al final si no estaba (y guardada, como cualquier otra). Con cambios sin guardar en la tesis, antes pregunta (`conGuardia`). El Builder no puede tener cambios sin guardar en ese momento: al salir de él ya se preguntó.
- **Si el plan ya no existe**: en la tesis se ve «(borrado)», sin «Abrir». Si se borró después de entrar en Tesis (la lista de la tesis es la de entonces), el paso 3 avisa en una línea, «Ese plan ya no existe: se ha borrado.», y abre lo de siempre.
- Comprobado: `tesis.js` y `planes-pantalla.js` (la ficha, el plan que existe, el que no y el aviso) y `eligeEntrada` a mano. No comprobado en la pantalla entera con sesión.

## 56. Paso 3 · arreglos de lo comprobado por Sergi el 03/11/2026 (círculos con nombre, miles y «Abrir» un plan)

`components/BuilderPanel.js`, `components/BuilderPlan.js`, `lib/builder/planPantalla.js`, `scripts/comprobaciones/domFalso.js` y `planes-montaje.js` (nuevos, en `comunes.sh`). Ninguna cifra cambia; los planes guardados, tampoco.
- **Círculos de la cabecera B con su nombre** (`CabeceraPasos`, `PASOS_CORTOS`): «✓ Crear —— ✓ Probar contra el azar —— ③ Convertirla en plan». Hechos: ✓ con borde verde y texto apagado. Actual: círculo verde relleno, su número y texto en negrita blanca. Pendientes: número y texto apagados. Se pulsan como antes y lo desactivado sigue con su motivo en el tooltip. Por debajo de 900 px el texto se oculta y queda en el tooltip.
- **Punto de miles en los campos de euros** (`CampoNumero enEuros`, `textoEuros`): «Dinero inicial», «Aportación mensual», «Mínimo en euros» y «Euros por operación». Fuera del campo, 10.000; al entrar, 10000, y se teclea como dice §51 (un punto tecleado es coma). A los ajustes va el mismo número: entrar y salir no crea cambios y la huella del plan es la misma.
- **«Abrir» un plan desde una tesis (§55): el fallo NO se ha podido reproducir y por eso no se ha cambiado ese camino.** Sergi vio la pestaña «Copia editor 23 / gold» activa en lugar de «SuperTrend 10/3 / gold». `planes-montaje.js` monta de verdad el Builder, con estado y efectos, con los planes y el orden reales de la base (4, 7, 6; el 4 es el más reciente) y sale SuperTrend en todos los casos: plan abierto y no primero; plan no abierto; Builder sin montar; Builder ya en el paso 3; las pestañas leídas antes y después que los planes; y la cadena entera desde la ficha de la tesis. La sospecha de la carrera con `builder_pestanas` no se sostiene: `eligeEntrada` recibe el plan pedido y las pestañas guardadas a la vez, tras leer las dos cosas. **Dato de la base** (solo lectura, 03/11/2026): la tesis «Prueba adjuntos», guardada por última vez a las 18:11, solo tiene enlazada la ESTRATEGIA «SuperTrend 10/3», no el plan; esa ficha lleva al paso 1. **No comprobado**: la pantalla entera con sesión en un navegador. Si vuelve a pasar con una ficha «Plan · …», hay que mirar en ese momento qué ficha era y qué versión de la app estaba cargada.
- `domFalso.js`: un DOM mínimo (sin dependencias nuevas) para montar componentes con `react-dom/client` en Node. Hasta ahora las pruebas solo pintaban una vez con `renderToString`, sin efectos.

## 57. Paso 3 · gráfico más alto, casillas de las líneas, tiempo en el ocioso y «Año a año» (boceto «Paso 3 · cabecera B con iconos, gráfico y año a año»)

`components/BuilderPlan.js`, `lib/builder/planPantalla.js` y `pages/api/plan.js`. El motor (`lib/planes/`) no cambia y ninguna cifra se mueve: las de referencia de docs/planes-inversion.md, iguales byte a byte.
- **Gráfico**: 375 px (antes 250).
- **Casillas en la leyenda**: Tu plan (siempre, sin casilla), Buy&Hold del valor (sí), Buy&Hold SPY (no), Buy&Hold QQQ (no), ocioso en liquidez (sí), lo aportado (sí). Cada línea visible lleva su nombre e importe final con la norma de cierre (§53) y `separaEtiquetas` las mantiene a 16 px como mínimo. La escala se ajusta a las líneas visibles. Lo marcado se recuerda en este navegador (`builder_paso3_lineas`, con try/catch; bloqueado, las de por defecto).
- **SPY y QQQ en `/api/plan`**: `curvas` añade su patrimonio. Ya se ejecutaban desde §51 para contar sus órdenes, así que **no hay más cálculo**: la respuesta pasa de unos 690 a 780 KB. El resto de la respuesta, idéntico byte a byte con la versión anterior en los 3 planes guardados.
- **Tarjeta «En el ocioso»**: `parteOciosa`, velas con 0 en la franja `dentro` sobre las del periodo (plan 4: 35,3 %; 6: 49,0 %; 7: 36,2 %). Con liquidez, igual: el tiempo fuera de la acción.
- **Tabla «Año a año»** (`anioAnio`), bajo el gráfico. La rentabilidad, por VL, así que las aportaciones no cuentan como ganancia. El último año incluye la venta final: su último VL es el último × (lo que queda tras vender / patrimonio), el mismo de `twrNeto`. Por eso el producto de (1 + cada año) = (1 + CAGR)^años.
- **Decisión tomada aquí: la peor caída del año NO incluye la venta final.** Es un coste, no una caída del precio. Si contara, Buy&Hold marcaría una caída del 18 % el último día por los impuestos y la tabla contradiría a «Peor caída». Se mide de pico a valle dentro del año, desde el VL con el que empieza, así que puede ser menor que la global si esa cruza de un año a otro (plan 6: −24,37 % frente a −25,49 %).
- **Tarjeta «Impuestos y comisiones»**: en una línea, «39.785 € · 165 €»; las órdenes, en el tooltip y en su «?».
- «Copiar para Claude» lleva también el ocioso y el año a año.
- Comprobado, a mano en `planes-pantalla.js`: dos años naturales (729 días, 1,996 años): Buy&Hold +14 % y −2,3333 % (11.400 € → 11.134 € con la venta), tu plan +8,5714 % y −1,5 %; caída de 120 a 113 (−5,8333 %); 5 de 12 velas en el ocioso; el producto = (1 + CAGR)^años exacto y, a menos de un 0,1 %, (1 + CAGR)^2; con aportaciones, lo mismo. Las 6 etiquetas sin montarse. `planes-montaje.js`, con estado: marcar, desmarcar, recordar al volver y almacén bloqueado. Con el manejador real de `/api/plan` y los precios de la caché en los 3 planes guardados: el producto da el CAGR en plan y Buy&Hold (diferencia < 1e-15). **No comprobado**: la pantalla entera con sesión en un navegador.

## 58. «Mi trabajo» compacto (boceto «Mi trabajo compacto»)

`components/BuilderPanel.js`, `lib/builder/misListas.js` y la exportación de `IconoDuplicar` de `components/BuilderPestanas.js`. Ninguna cifra cambia. Mirar y navegar no escribe nada.
- **Arriba a la derecha**: «Nueva estrategia: En blanco / Desde una plantilla ▾» (desplegable opaco; la regla de cada plantilla, en su tooltip). Fuera el bloque «¿Desde dónde empiezas?» y «Desde una de mis estrategias»: lo hace el icono de duplicar. La frase «Una estrategia es…», tras el «?» de «Mi trabajo». **La barra de los tres pasos de la portada sigue**: el encargo no la nombra.
- **Una línea por estrategia**, de tarjetas y de código; la regla, en el tooltip del nombre. Columnas: Estrategia · Versión · Prueba contra el azar · Planes · Qué toca ahora · iconos. Filtros «De tarjetas» y «De código», como en el boceto. La pestaña «Mis pruebas» sigue igual.
- **Prueba contra el azar**: sale de `pruebas_azar` (la del paso 2), con la huella de la estrategia de ahora: si la regla ha cambiado, «Sin probar». «No pasa · 30/10 · AAPL · Ver»; «Ver» abre el paso 2. **Cambia de fuente**: antes la fila leía las pruebas de lotes, que siguen en «Mis pruebas». Una estrategia con solo lotes dice «Sin probar» hasta que se pruebe en el paso 2, como en el boceto. Si `pruebas_azar` no se puede leer: «—» y la acción de antes.
- **Planes**: los guardados con la foto de esta estrategia. Cuántos, nombres en el tooltip, «Abrir» al paso 3 con ese plan activo; con varios, desplegable opaco y fijo a la ventana (la tabla tiene barra propia y lo cortaría).
- **Qué toca ahora**: borrador, «Terminarla»; sin prueba, «Probarla contra el azar»; con prueba, pase o no, «Convertirla en plan» (§48: siempre activo), salvo las semanales, «—» con su motivo en el tooltip.
- **Iconos**: duplicar (dos hojas) abre una copia en el paso 1, sin guardar; papelera ROJA con el aviso de hoy, «¿Eliminar esta estrategia?», en la ventana de la app. Si la usan planes lo dice: siguen con su versión guardada. Se comprueba lo borrado: si la base no borra nada, lo dice y la fila sigue. **El boceto decía que los planes se borran con ella; no es así**: el plan lleva su foto, y el encargo pedía «el aviso que hay hoy».
- **Buscador con ✕** a la altura de las pestañas, sin distinguir mayúsculas ni acentos; vale también en «Mis pruebas».
- **Arreglo de §57, encontrado al mirarlo en un navegador**: una regla global de `styles/globals.css` (`label { flex-direction: column }`) apilaba cada casilla de la leyenda, y la última tarjeta dejaba hueco a su derecha. Ahora van en fila y las tarjetas ocupan todo el ancho.
- Comprobado: `planes-montaje.js`, con estado y efectos (columnas, los cuatro casos de la prueba, planes, buscador, desplegables, papelera con cancelar, fallo y borrado, abrir, duplicar, ir al paso 2, las de código y «Mis pruebas»). En un navegador de verdad, con una página temporal y la base simulada (no subida): portada, «Abrir» de «SuperTrend 10/3 / gold» (activa ella), círculos con nombre y ocultos a 760 px, «10.000», gráfico con las 6 líneas, leyenda y «Año a año». **No comprobado**: la pantalla entera con sesión y datos reales.

## 59. Un solo sistema de pruebas: fuera las pruebas antiguas de lotes

Decidido por Sergi el 03/11/2026. Ninguna cifra cambia. La prueba es la del paso 2 (`pruebas_azar`).
- **Retirado de la app**: `components/BuilderPrueba.js`, `components/BuilderCurvas.js` («Cómo le fue»), la pestaña «Mis pruebas», «No llega», y lo que solo usaban ellos: `lib/builder/pruebaGuiada.js`, `curvasPrueba.js` y `miTrabajo.js`. `marcasLog` y `separaEtiquetas`, que usa el paso 3, pasan a `lib/builder/escalaGrafico.js`. Secciones anteriores que hablan de esas pantallas quedan como historia.
- **Borrado de la base**, por la Management API y con guardia por nombre y tipo de prueba: las 4 filas de `editor_lotes` (PRUEBA_EDITOR_1, RETROCESOS_1, PRUEBA_BUILDER_1 · 2026-10-22, PANTALLA_CURVA · 2026-10-27) y sus 14 ejecuciones en `lab_pruebas` (ids 262–275: `editorLote`, `editorLab`, `editorCalibracion` y `editorCurvas`). Sin DROP: las tablas siguen. **Copia antes de borrar**: `backups/lotes_retirados_20261103.json` (las filas enteras) y `backups/datos_completos_20261103-2015`.
- **Lo que se queda, decidido por Sergi**: las 45 filas de LOTE_1–3, CARTERA_1–3 y exploración de `lab_pruebas` (las leen «Laboratorio» y «Cartera»). El modo «Lotes» del Editor clásico (`components/EditorLotes.js`) sigue y sale vacío. La guía «Cómo se prueba una estrategia» (`lib/builder/ayuda.js`, `GUIA`) no se ha tocado y **aún explica los laboratorios antiguos**.
- **Efecto en otra cifra**: el contador de pruebas de «Laboratorio» (`cuentaPruebas`, `lib/registroLab.js`) baja 12: contaba esas ejecuciones.
- **Efecto en el paso 1 (arreglado en §63)**: cambiar la regla de una estrategia solo creaba «versión 2» si estaba en un lote (`enPrueba`). Ya no hay lotes, así que hoy se guarda sobre la misma, y la prueba del paso 2 pasa a «Sin probar» por su huella. La frase del paso 2 «será “… · versión 2”» ya no se cumple; no se ha cambiado porque el encargo no la nombra.
- **Comprobaciones**: `huellas.js` leía los tres lotes de referencia de la base; ahora de `scripts/comprobaciones/lotes-congelados.json`, con las mismas huellas (a2cdfd85, 23c5006c, 0d6726ec). `lotes.js` y `cartera.js` no leían la base: LOTE_1–3 y CARTERA_1–3 están en `lib/lotesLab.js`.

## 60. Se puede borrar todo: pruebas y estrategias

`sql/pruebas_azar_borrar.sql` (aplicado), `components/BorrarPrueba.js` (nuevo), `lib/pruebaAzar.js`, `BuilderAzar.js`, `BuilderAzarResultado.js`, `BuilderPanel.js` y `BuilderPlan.js`. Ninguna cifra cambia.
- **La base**: política de DELETE solo para lo propio en `pruebas_azar`. El resultado se va con la prueba (`ON DELETE CASCADE`), en la misma operación; sigue sin poderse cambiar nada. `scripts/comprobaciones/pruebasAzarSeguridad.js`, con usuarios simulados en una transacción que se deshace: B no borra lo de A, anon nada, A borra lo suyo. **Esto cambia la decisión de §44** de que una prueba no se borra: lo decidió Sergi.
- **Papelera roja en cada prueba**: resultado del paso 2, «Pruebas anteriores» y fila de «Mi trabajo». Ventana «¿Borrar esta prueba? Desaparece del todo.» con el aviso amarillo de quedarse con una que pasó por suerte; Cancelar y «Borrar la prueba». Al borrar en la fila, «Mi trabajo» vuelve a «Sin probar».
- **Borrar una estrategia (opción A de Sergi)**: la ventana lista sus pruebas (se borran con ella) y los planes que la usan (se quedan, con su copia, cada uno con «Abrir el plan»), con el aviso amarillo si hay pruebas; Cancelar y «Borrar». **El boceto decía «Borrar todo» y que los planes se borraban; manda lo que decidió Sergi.** Se borra primero la estrategia y luego sus pruebas: si esto último falla, lo dice. Si no se pueden leer sus pruebas, no deja borrar.
- **Los planes siguen igual**: mismo plan, misma huella. En el paso 3, «<nombre> (estrategia borrada · copia guardada)» en la ruta y en el desplegable, sin «Probarla ahora» ni los pasos 1 y 2, que ya no tienen estrategia a la que ir.
- Comprobado: `scripts/comprobaciones/borrar.js` (en `comunes.sh`), montado con estado y efectos.

## 61. Paso 2 · «Cómo creció el dinero, frente al azar» (boceto «Paso 2 · resultado frente al azar y borrar pruebas», opción A, con tres pestañas)

`components/BuilderAzarResultado.js` (reescrita), `lib/azarGraficos.js` (nuevo), `lib/azarReglas.js` (`copiasConOperaciones` y `operacionesDelPeriodo`, añadidas sin tocar lo demás), `lib/resultadoAzar.js`, `sql/pruebas_azar_graficos.sql` (aplicado). **La prueba no cambia**: 99,2 % y 11,3 %, misma huella.
- **Pantalla**: cabecera B; una línea con «Prueba contra el azar · AAPL · velas diarias», el veredicto con «?», «Congelada el … · semilla …» y la papelera. Tres pestañas: «2016–2025 · completo» (por defecto) y los dos periodos con su ✓/✕ y %. A la derecha, «Para pasar hay que ganar al 95 % de las copias en los DOS periodos». Fuera los histogramas y las tarjetas de §46: los textos largos pasan a sus «?». El alto del gráfico se mide con lo que queda de pantalla (mínimo 340 px).
- **Gráfico**: 10.000 € al empezar, escala logarítmica. Abanico en 5 líneas grises (5, 25, 50, 75 y 95) con las zonas 5–95 y 25–75; tu estrategia en azul grueso; la mejor en verde, la típica en gris claro y la peor en naranja, con etiqueta e importe al final, sin montarse.
- **Panel**: «Veredicto (sale de los dos periodos)», con las dos filas siempre; debajo, las cifras de la pestaña abierta. En la completa, «solo informativo, no cuenta para el veredicto».
- **La pestaña completa no existía**: se simulan 1.000 copias con las mismas reglas (tasa de entradas de esos 10 años, apertura, reglas y stops de la estrategia, sin filtro de mercado, cierre el último día, sin comisiones ni impuestos) y la semilla `pruebaAzar|<semilla>|completo|copias`. No entra en el veredicto, ni en la foto, ni en la huella.
- **Los periodos usan la semilla del veredicto**: son las mismas 1.000 copias. La típica es la del resultado; la mejor y la peor, las de sus `cagrCopias` guardados: `azar-graficos.js` lo comprueba.
- **Qué se guarda** (tabla aparte, se va con su prueba): por pestaña, las 5 líneas (un punto de cada 5 velas, en euros enteros) y las operaciones de las 3 copias. **Ocupa 80 KB** en la prueba de EMA20 (123, 57 y 66 operaciones de tu estrategia); crece con las operaciones. También el percentil de la completa, que no sale de otro sitio: es la única cifra más de lo pedido. Tu línea y las de las copias se recalculan con los precios al abrir.
- **Prueba existente de EMA20**: calculado una vez con su semilla y guardado, con la prueba y su resultado iguales por md5. Completa: tu estrategia 55.706 €, mejor 111.156 €, típica 44.332 €, peor 13.824 €, ganó al 73,9 %. Una prueba sin gráfico guardado (una nueva, o una que no lo pudo guardar) lo calcula al abrirla y lo guarda: un solo camino.
- **Si los precios han cambiado** desde que se congeló (la huella del resultado), una línea lo avisa: el dibujo se hace con los de ahora.
- Comprobado: `scripts/comprobaciones/azar-graficos.js` (en `comunes.sh`): cuentas a mano; la prueba de EMA20 congelada con sus precios en `scripts/comprobaciones/prueba-ema20/` (sirve aunque se borre de la app), `ejecutarPrueba` byte a byte; y la pantalla montada. Permisos: `pruebasAzarSeguridad.js`. En un navegador, con una página temporal no subida: las pestañas, la ventana de borrar, sin errores.

## 62. Paso 2 · velas a pantalla completa (boceto «Pulsar una copia → velas a pantalla completa»)

`components/BuilderAzarVelas.js` (nuevo) y `components/BuilderAzarResultado.js`. Ninguna cifra cambia; no escribe nada.
- **«Ver en velas»**, en la leyenda, en tu estrategia y en cada copia: las velas del valor en el periodo de la pestaña, a pantalla completa, con lightweight-charts. Tus compras ▲ y ventas ▼ azules y la zona sombreada mientras estás dentro; las compras ● y ventas ○ naranjas de la copia.
- **Los círculos de la copia van en una capa SVG** encima del gráfico, recolocada al moverse o hacer zoom: lightweight-charts no tiene marcas huecas. La zona sombreada llena todo el alto, detrás de las velas.
- **Arriba**: «Tu estrategia frente a la copia típica», símbolo y periodo, selector La mejor / La típica / La peor, «Rueda: zoom · arrastrar: moverse» y × (también Esc). **Debajo**, la tabla lado a lado: Final (10.000 € al empezar), Operaciones, Ganadoras, Peor caída y Tiempo dentro del valor. Con una operación aún abierta al final, su venta es la del último día, como dice la norma de cierre.
- **Desde tu estrategia**: solo tus operaciones. El selector sigue, para comparar con una copia si se quiere.
- **La barra pequeña de abajo del gráfico del boceto («2021 ··· 2025») no se ha hecho**: el encargo no la nombra, y la rueda y el arrastre ya mueven. No se muestran marcas de stop.
- Comprobado: `azar-graficos.js` (la zona y las marcas a mano; título, selector, tabla, cerrar y «solo tus operaciones», montados). Las velas de verdad, en un navegador con una página temporal no subida.

## 63. La guía al día, «versión 2» desde las pruebas del paso 2 y la guardia del paso 1

`lib/builder/ayuda.js` (reescrita), `components/BuilderGuia.js`, `lib/builder/versiones.js` (`pruebasDeLaRegla`), `components/BuilderEditor.js` y `components/BuilderPanel.js`. Sin cambios en la base. Ninguna cifra cambia.
- **La guía** «Cómo se prueba una estrategia» explica solo el paso 2: qué es una prueba, las copias, «Ganó al X %», los dos periodos, la fiabilidad, cómo leer el resultado, cambiar y borrar. Las cifras salen de `REGLA_AZAR_REGLAS`. Fuera de `ayuda.js` todo lo de los laboratorios, que ya solo usaba la pantalla retirada en §59.
- **«Versión 2» vuelve a cumplirse.** `enPrueba` sale de las pruebas del paso 2 de esa estrategia, con `listarPruebas`. Si se cambia la regla de una estrategia con prueba: `POST` de «<nombre> · versión 2», sin prueba, y la original no se toca. Si se cambia el nombre o la descripción: `PUT` sobre la misma.
- **Qué prueba cuenta**: la que probó ESTA regla con sus valores (`paraHuella`, sin nombre ni descripción). Una prueba de una regla anterior no cuenta: esa estrategia ya sale «Sin probar» y se guarda sobre la misma. Es el mismo criterio que tenían los lotes.
- **Si no se pueden leer sus pruebas**, una línea avisa de que cambiar la regla se guardará sobre esta misma.
- **Arreglado en §64**: la huella de la foto (`fotoDe`) incluye el nombre, así que al renombrar una estrategia con prueba, «Mi trabajo» y el paso 3 pasan a decir «Sin probar», aunque la prueba siga y la regla sea la misma. No es de este encargo.
- **La guardia del paso 1**: ir a una tesis con cambios sin guardar abre la ventana «Guardar / Salir sin guardar / Cancelar», como en el paso 3. «Guardar» aplica la regla de versiones (y la ventana lo avisa si va a crear una); «Salir sin guardar» vuelve a lo guardado. **Solo en ese enlace**: salir del paso 1 por el menú o el logo sigue como estaba, sin preguntar.
- Comprobado: `scripts/comprobaciones/version-paso2.js` (en `comunes.sh`), montado con estado y efectos.

## 64. Una prueba vale mientras no cambie la regla

`lib/pruebaAzar.js` (`reglaDeFoto`), `lib/builder/planPantalla.js` (`reglaDe`, `estadoPrueba`, `estadosPrueba`), `lib/builder/planesGuardados.js`, `lib/builder/misListas.js`, `lib/builder/versiones.js`, `components/BuilderPlan.js` y `components/BuilderAzar.js`. Sin cambios en la base. Ninguna cifra cambia.
- **El fallo**: «Mi trabajo» y el paso 3 comparaban la huella de la foto, que incluye el nombre y la descripción. Al renombrar una estrategia con prueba salía «Sin probar».
- **Ahora** comparan SOLO la regla (`paraHuella`, sin nombre ni descripción), la misma cuenta que decide si se crea «· versión 2». También la nota «La estrategia ha cambiado desde esta prueba» del paso 2.
- **No cambia nada guardado**: ni la foto ni `estrategia_huella` de las pruebas, que se siguen guardando y copiando igual. `listarPruebasUsuario` pide además la foto, de donde sale la regla.
- **Lo que no se ha tocado**: el aviso del paso 3 «La estrategia ha cambiado desde que guardaste este plan» (`comparaEstrategia`) compara la copia del plan con la estrategia, con su huella. Al renombrar una estrategia, ese aviso sigue saliendo. El encargo habla de las pruebas.
- Comprobado: `version-paso2.js`, a mano y montado: renombrada sigue con su prueba en «Mi trabajo» y en el paso 3; con otra regla, «Sin probar» y «· versión 2». La prueba de EMA20, igual por md5.

## 65. Paso 2 · velas más visibles y con filtros

`components/BuilderAzarVelas.js` y `components/BuilderAzarResultado.js`. Sin cambios en la base. Ninguna cifra cambia. Corrige lo dicho en §62 sobre dónde está «Ver en velas» y sobre el selector.
- **Acceso**: botón «Ver en velas» con icono arriba a la derecha del gráfico (abre «Tu estrategia») y un icono pequeño, con ese mismo texto al pasar por encima, al final de las filas de tu estrategia y de las tres copias del panel. La leyenda de debajo del gráfico queda solo con nombres y colores.
- **Cuatro vistas** en el selector: «Tu estrategia» (tus marcas, tu zona y una columna en la tabla) y cada copia (además, sus ● y ○ y dos columnas). El título cambia con la vista.
- **La leyenda de arriba filtra**: cada elemento enciende o apaga su capa; apagado, atenuado y tachado. Se mantiene al cambiar de vista y se recuerda en el navegador (`builder_azar_velas_capas`, con try/catch). En «Tu estrategia» no salen los de la copia.
- **La zona «dentro»**, en un color sólido apenas más claro que el fondo (`#182431` sobre `#161f29`), en vez de azul transparente al 0,09. Con muchas velas en pantalla las barras del histograma se solapan: con transparencia su color se suma, y por eso tapaba más de lo que dice su opacidad. Sólido se ve igual con cualquier zoom.
- **Escala**: logarítmica por defecto, con «Log / Normal» junto a «Rueda: zoom · arrastrar: moverse». No se recuerda: cada vez que se abre, Log. El −25 salía de los márgenes que lightweight-charts añade por debajo; en Normal, `rangoNormal` da el rango de las velas con un 8 % de aire, sin márgenes y sin bajar de 0.
- **La tabla** ocupa todo el ancho, con el mismo alto.
- **La etiqueta del gráfico**: «La típica (mediana) 44.332 €» cuando las dos acaban en el mismo importe redondeado, que con 1.000 copias es siempre (la típica es la copia 500 y el percentil 50 también). Si no coincidieran, salen las dos. La línea gris de la mediana sigue dibujada.
- **El periodo entero al abrir, también en ventana estrecha**: `minBarSpacing` de 0,5 (lo normal en lightweight-charts) a 0,1. Antes, por debajo de unos 1.300 píxeles no cabía y en 1.024 arrancaba en 2019.
- Comprobado: `azar-graficos.js` (`comunes.sh`), con un lightweight-charts de mentira que apunta lo que se le pide: cada vista, cada filtro apagado y encendido, recordar, datos guardados rotos, Log / Normal y la tabla con las cifras de EMA20. Las velas de verdad, en un navegador con una página temporal no subida.

## 66. El enlace a la tesis, con 💡

`components/TesisEnlace.js`. Sin cambios en la base. Ninguna cifra cambia.
- En la segunda línea del paso 3 y en la cabecera de los pasos 1 y 2, «Tesis: <título> ›» pasa a «💡 <título> ›», y «Tesis (N) ▾» a «💡 Tesis (N) ▾». Tooltip: «Abrir la tesis». Se comporta igual, con la misma guardia. La lista de varias tesis y la celda de «Mi trabajo» no cambian.
- Como el tooltip ya no lleva el título, un título muy largo cortado con «…» (más de 280 px) no se puede leer entero desde el enlace.
- Comprobado: `tesis-enlaces.js`, montado, con 0, 1 y varias tesis en los tres pasos. El resto del encargo (la línea de «Relacionado» y el contador), en `docs/tesis.md`.

## 67. Paso 2 · velas: el «?» de cómo nacen las copias

`components/BuilderAzarVelas.js`, `components/BuilderAyuda.js`, `lib/azarGraficos.js` y `lib/azarReglas.js`. Sin cambios en la base. Ninguna cifra cambia.
- **Un «?» junto al título** de las velas a pantalla completa explica por qué la copia no hace las mismas operaciones: solo copia la forma de vender; compra al azar con tu misma frecuencia.
- **El ejemplo sale de la prueba y la vista abiertas** (`cifrasEjemplo`); en «Tu estrategia», de la típica. `operacionesDelPeriodo` ya calculaba las velas fuera (`libres`, con las que se saca la tasa) y ahora las devuelve; `vistaPestana` las pasa a la pantalla. Una operación empezada antes del periodo también ocupa velas: por eso no se cuentan aparte, y X es la tasa guardada de la prueba. Las velas fuera de la copia se cuentan igual: la vela de compra cuenta como fuera, porque en ella se sorteó.
- **EMA20, típica, 2016–2025**: 909 velas fuera y 123 compras → 13,5 %; la copia, 780 velas → ≈ 106 compras; le salieron 103. B sale de la tasa sin redondear (105,54): con el 13,5 % de la pantalla, la cuenta da 105,3.
- **Dos arreglos para que el «?» sirva en esta pantalla**: `Ayuda` admite `zIndice` (la ventana iba con 1000 y las velas con 2500: quedaba debajo; los demás «?» siguen con 1000), y con el «?» abierto, Esc cierra solo el «?», no las velas.
- Comprobado: `azar-graficos.js` (`comunes.sh`), montado en las cuatro vistas: el texto entero, las cifras, las velas fuera contadas una a una, la tasa guardada de los dos periodos y Esc. En un navegador con una página temporal no subida: el «?» por encima del gráfico y Esc.

## 68. Textos: ejemplos inventados, tooltip del 💡, aviso del paso 1, aviso de plan y cuenta de las velas

`components/BuilderCodigo.js`, `components/BuilderEditor.js`, `components/TesisEnlace.js`, `components/BuilderAzarVelas.js`, `lib/builder/enlaces.js`, `lib/builder/misListas.js`, `lib/builder/ayuda.js`, `lib/builder/planPantalla.js`, `lib/builder/planesGuardados.js` y `lib/tesis.js`. Sin cambios en la base. Ninguna cifra cambia. Corrige lo dicho en §64 sobre el aviso de los planes y en §66 sobre el tooltip.
- **Ejemplos de los «?»**: los nombres que parecían de estrategias, planes o tesis guardados pasan a «Cruce de medias 50/200», «Cruce de medias con 10.000 €», «Plan · Cruce de medias / oro», «Sigue la tendencia» y «Empresas con poca deuda». Ninguno existe en la base.
- **Se quedan a propósito**: los indicadores y sus números («SuperTrend (10, 3)», «EMA20 y luego EMA30» en la ayuda del aviso de plan: describen la regla, no un nombre guardado) y las plantillas reales de los editores («1 V50 EMA10/11», «23 EMA20 breakouts»). De la ficha del stop (`lib/builder/tarjetas.js`) se quita «Es la salida de la 1 V50». Tampoco cambian las cifras de los ejemplos, aunque algunas vengan de pruebas reales.
- **Tooltip del 💡** con una sola tesis: «Abrir la tesis «<título completo>»». Con varias sigue «Abrir la tesis»: no hay un título.
- **Aviso del paso 1**: «la prueba contra el azar (paso 2) no lo puede usar», sin laboratorios.
- **Aviso de plan**: `comparaEstrategia` compara la regla (`reglaDeFoto`, sin nombre ni descripción), como «Mi trabajo» y las pruebas. Si alguna de las dos no tiene regla que comparar, usa la huella de siempre. No toca las copias guardadas: tras renombrar, el plan conserva el nombre antiguo en su copia, sin aviso.
- **«?» de las velas**: el «≈» se calcula con el porcentaje tal como se muestra. En la típica de EMA20: 780 × 13,5 % ≈ 105 (antes 106; §67). La frecuencia de la prueba no cambia.
- Comprobado: `version-paso2.js`, `tesis-enlaces.js` y `azar-graficos.js` (`comunes.sh`); `comparaEstrategia` con los planes 4, 6 y 7 reales de la copia de seguridad (sin aviso, renombrada sin aviso, otra regla con aviso); y los tres planes recalculados con sus precios, en solo lectura.

## 69. El catálogo, solo con condiciones

`components/BuilderEditor.js`, `lib/builder/tarjetas.js`, `scripts/comprobaciones/catalogo.js`. Sustituye a lo que dicen §21, §«Piezas nuevas» y demás sobre las piezas del catálogo.

- **Fuera del catálogo**: el apartado «Piezas de compra y de stop» (orden en el nivel de ruptura, stop fijo por ATR, stop en el mínimo de la vela que cierra bajo la EMA, stop en el mínimo de N velas) y las piezas de los grupos: Swings (orden en el último máximo de swing, orden en la línea de tendencia bajista, stop bajo el último mínimo de swing) y SuperTrend (stop en su línea). No eran condiciones, el buscador no las encontraba y además las escondía al escribir. Las ocho están en los desplegables de «Cómo compro» y de «Stop de pérdidas»: el «+» llamaba a las mismas funciones (`ponModoOrden`, `anadeStopDef`). Fuera `aplicaPieza` y los campos `grupo` y `donde` de `PIEZAS`, que se queda con las explicaciones largas.
- **Un caso que se pierde**: con una orden que solo se ve en el Editor clásico (`leeOrden` con `ok: false`) no sale el desplegable; el «+» de una orden la cambiaba desde el paso 1. Ahora se cambia en el Editor clásico, como ya decía la tarjeta.
- **«?» de las opciones**: junto al desplegable de «Cómo compro» (`TIPOS_ORDEN`, nuevo: 6 opciones) y junto al título «Stop de pérdidas» (`TIPOS_STOP` con su `linea`: 10 opciones; un solo «?» porque hay tres desplegables de stop, y así se ve con stop o sin él). Cada opción: nombre, una línea y un ejemplo. Son elementos fijos del módulo, porque `Ayuda` vuelve a medirse si cambia `texto`.
- **«?» de lo ya elegido**: se quedan los que había (swing, línea bajista, SuperTrend, stop del SuperTrend, stop de la EMA) y se añaden los que solo vivían en el catálogo: orden de ruptura, stop fijo por ATR, stop en el mínimo de N velas y stop bajo el mínimo de swing. El texto del antiguo «?» de «Cómo compro», que solo hablaba de la orden en el máximo, pasa al «?» de esa opción.
- Ninguna cifra cambia: el motor no se toca y las definiciones guardadas tampoco.
- Comprobado: `catalogo.js` (`comunes.sh`), montado con estado y efectos: con todos los grupos abiertos, solo condiciones; cada pieza se elige en su desplegable y tiene su «?»; los «?» de opciones se abren con todas; buscar «swing» encuentra sus condiciones.

## 70. Mi trabajo: una sola lista

`components/BuilderPanel.js`, `lib/builder/misListas.js`, `scripts/comprobaciones/planes-montaje.js`. Sustituye a los filtros «De tarjetas» y «De código» de §59.

- **Una sola lista**: primero las de tarjetas (por nombre) y debajo las de código (en el orden de siempre); ese orden ya lo daba `construyeMisEstrategias`. Fuera `FILTROS_ESTRATEGIAS`, `filtraEstrategias`, el estado `filtro` y `filtroInicial`.
- **El buscador**, dentro de la tarjeta de la lista, donde estaban las pestañas, y sobre todas: antes solo enseñaba lo de la pestaña activa. Sigue contando «3 de 84» junto al título.
- **Icono `</>`**, solo en las de código, delante del nombre (para que no lo corte el «…»), con tooltip y explicado en el «?» de la lista. Cuando no quede ninguna de código, ni el icono ni la nota de abajo salen, sin tocar nada.
- Ninguna cifra cambia: solo pantalla.
- Comprobado: `planes-montaje.js` (`comunes.sh`), montado con estado y efectos: las 5 filas sin pestañas, la de código la última y con su icono, el buscador encuentra las dos clases, la ✕ limpia, y duplicar y borrar siguen igual.

## 71. Paso 1: «Comprar y mantener» paga su comisión

`lib/builder/ensayo.js` (`buyHoldConComisiones`), `components/BuilderSenales.js`, `scripts/comprobaciones/sinteticas.js`. Norma de cierre al final: con comisión, la estrategia la pagaba y su Buy&Hold no.

- **El cálculo**: compra el primer día y venta el último, con `comisionDe`. Ejemplo: 10.000 € que se duplican con 0,1 %: compra 10 €, quedan 9.990 €, suben a 19.980 €, venta 19,98 € → 19.960,02 €. Cambian el CAGR, la curva y la peor caída de «Comprar y mantener» en el paso 1. Sin comisión, nada cambia.
- **Solo en el paso 1**, decidido por Sergi (04/11): `nucleoBacktest.js` no se toca, así que «Backtest de un valor», el optimizador y los rankings siguen con su Buy&Hold sin comisión. El «?» de las cifras dice esa diferencia.
- **Cifras** (AAPL, 10.000 €, final y CAGR, antes → después). Con 0,36 € por compra: 2010–2015 34.429,23 → 34.427,99 € y 22,934 → 22,933 %; 2021–2025 21.007,65 → 21.006,89 € y 16,045 → 16,044 %; 2016–2025 103.221,64 → 103.217,92 € y 26,321 → 26,320 %. Con 0,1 %: 34.360,41 € y 22,893 %; 20.965,65 € y 15,998 %; 103.015,30 € y 26,295 %. La peor caída y las cifras de la estrategia, iguales.
- Comprobado: `sinteticas.js` (`comunes.sh`), calculado a mano con 0,1 %, con 0,36 € y sin comisión, y `cifrasRegla` montado con velas sintéticas.

## 72. Paso 1: la guardia de cambios sin guardar, en todas las salidas

`components/BuilderEditor.js`, `components/BuilderPanel.js`, `scripts/comprobaciones/version-paso2.js`. Completa §63, que solo preguntaba al ir a una tesis.

- **Preguntan ahora**: el menú, el logo y «Salir» (el ref `salida` de la página, el mismo que usa el paso 3), «Builder» y «Mi trabajo» de la ruta de arriba, y los pasos 2 y 3 de arriba. La misma ventana: «Guardar / Salir sin guardar / Cancelar». Sin cambios, no pregunta.
- **Si se pregunta con la guía abierta**, se cierra la guía: la ventana se pinta en la pantalla de las tarjetas.
- **Tras «Guardar» desde los pasos**, se sigue con la estrategia guardada (`guardada`), que puede ser la «· versión 2» y no la original. Guardar remonta el editor (`key={editor.n}`), por eso va en un ref que se rellena al guardar.
- Sin tocar: «Guardar y pasar al paso 2» (ya guarda) y el enlace al Editor clásico (se lleva lo escrito). Cerrar la pestaña del navegador sigue sin preguntar.
- Ninguna cifra cambia.
- Comprobado: `version-paso2.js` (`comunes.sh`), montado con el Builder de verdad: sin cambios no pregunta; con cambios, Cancelar, Salir sin guardar y Guardar desde el ref `salida`, la ruta y los pasos; `salida` queda libre al cerrar.

## 73. Laboratorio de cartera: la venta final cuenta en las órdenes

> La pantalla se eliminó después (§74); el cambio del motor (`lib/laboratorioCartera.js`) sigue.

`lib/laboratorioCartera.js`, `scripts/comprobaciones/cartera.js`. Vocabulario: «órdenes» son todas las compras y ventas, incluida la venta final.

- **La tabla «Costes por operación»** (cálculo 2 con costes): «Operaciones (órdenes)» y «Coste pagado» no contaban la venta final, aunque el valor neto sí la descontaba. Ahora la cuentan. El CAGR, la curva y el valor final neto no cambian.
- **Cifras** (CARTERA_1 V1, ETF sintético, horquilla 0,05 %, sin comisión; antes → después). 2008–2015: 217 → 218 órdenes, 453,29 → 463,08 €. 2016–2020: 83 → 84, 342,54 → 356,92 €. 2021–2025: 119 → 120, 246,51 → 253,85 €. 2008–2025: 417 → 418, 2.438,41 → 2.479,06 €. Valor final neto, igual (17.543,39 €, 24.043,93 €, 13.775,81 € y 57.568,13 €).
- **Sin efecto en lo guardado**: ninguna de las 45 pruebas guardadas tiene esa tabla, y CARTERA_1–3 y las exploraciones salen idénticas byte a byte.
- **Queda igual**: esa tabla sale de la simulación sin impuestos; las ventas para pagar impuestos del cálculo 2 no están en ella.
- Comprobado: `cartera.js` (`comunes.sh`), a mano con 100 % QQQ y horquilla del 0,1 %: dos órdenes y su coste.

## 74. Fuera «Carteras QQQ + ETF con apalancamiento»

Decisión de Sergi (05/11/2026): fue una prueba aislada para ver cómo funcionaría la app, no una herramienta. Se elimina, no se archiva. Ninguna cifra cambia.

- **Se borra**: la pantalla (`components/CarteraPanel.js`) y su entrada 💼 del menú; el modo «Cartera (QQQ + ETF)» del Editor (`components/EditorCartera.js`: solo servía para ella); `lib/exploracionCartera.js`; en `lib/lotesLab.js`, CARTERA_1–3, sus huellas, las exploraciones, los criterios 5–7 y sus veredictos; en `lib/exportaTexto.js`, sus textos de «Copiar para Claude»; en `lib/calibracionLab.json`, las claves CARTERA_1 y CARTERA_3; en `pages/api/laboratorio.js`, sus dos ramas (cartera y exploración); `scripts/calibracionCartera.js`, `scripts/calibracionCartera3.js` y `scripts/comprobaciones/cartera.js` (con su paso en `comunes.sh`).
- **Filas de la base**: las 17 de `lab_pruebas` (CARTERA_1: 4, CARTERA_2: 2, CARTERA_3: 8 y 3 exploraciones: curva de riesgo, estrés y mapa de la media; ids 138–141, 164–166, 188, 211–219). Quedan las 28 del Laboratorio (LOTE_1–3). Ninguna otra tabla tenía filas suyas. Copia entera en `backups/carteras_eliminadas_20261105.json` (fuera de git), con la instrucción de REVERSIÓN: volver a insertarlas con sus ids (`OVERRIDING SYSTEM VALUE`, `jsonb_populate_recordset`) por la Management API.
- **El «204 pruebas registradas»** de su pantalla no era otra tabla: el contador (`cuentaPruebas`, `lib/registroLab.js`) cuenta cada exploración como tantas pruebas como combinaciones tiene: 45 filas − 3 + (44 + 22 + 96) = 204.
- **Se queda** (lo usan los planes u otras pantallas): `lib/laboratorioCartera.js` entero (el motor del paso 3: precios con dividendos, condiciones, reglas; no se poda para no arriesgar cifras), `lib/etfSintetico.js`, `lib/etfSinteticos.json`, `lib/dividendosCartera.json` y sus scripts, `reglaMezcla` (la alternativa «Lo mismo a 50 % QQQ + 50 % ETF» del paso 3), la pieza «cartera» del motor de planes, y `esConfigCartera` / `esConfigExploracion` (el Laboratorio los usa para apartar esas filas de su historial). Nada del multiactivo (`AzarCarteraPanel`, `azarCartera`, `prioridadCartera`, `asignaCartera`).
- **`planes-estrategia.js`** tomaba la regla de su pieza de cartera de CARTERA_3 (F1); ahora la construye con `reglaFiltro(50, 'diario', 'apalancado')` del motor: JSON idéntico.
- **Comprobado**: los planes 4, 6 y 7 recalculados con los datos reales, antes y después: 197.917,32 €, 75.122,81 € y 64.625,48 € (CAGR 24,55 %, 22,37 % y 20,54 %), con la evaluación entera idéntica (md5). El Laboratorio, con sus 28 pruebas guardadas, antes (HEAD) y ahora: veredicto, criterio, regla, texto de «Copiar para Claude», validación de la petición, huellas y calibración de LOTE_1–3 idénticos. `comunes.sh` entero en verde (incluida la prueba EMA20 del paso 2).

## 75. Fuera el Laboratorio (y el modo «Lotes» del Editor)

Decisión de Sergi (05/11/2026): como Carteras (§74), era una prueba aislada; se elimina, no se archiva. La idea (explorar ingredientes en masa con registro de todo lo probado) volverá como «Explorar ingredientes» dentro de Estrategias, sobre el catálogo de las tarjetas. Ninguna cifra cambia.

- **Se borra**: la pantalla (`components/LaboratorioPanel.js`) y su entrada 🧪 del menú; el modo «Lotes» del Editor (`components/EditorLotes.js`: vacío, `editor_lotes` sin filas, y solo servía al sistema antiguo de pruebas); el Editor se queda con un solo modo y sin barra de pestañas (y sin `editorAbrir` en `pages/index.js`). El motor: `lib/laboratorio.js`, `lib/laboratorioSalidas.js`, `lib/laboratorioEstrategias.js`, `lib/editor/laboratorio.js`, `lib/senales.js` (su catálogo de señales) y `lib/calibracionLab.json`. `pages/api/laboratorio.js` entera. En `lib/lotesLab.js`, LOTE_1–3, sus huellas, los criterios 1–4, los veredictos y la clasificación oficial / exploratoria; en `lib/registroLab.js`, guardar, listar, leer y contar pruebas; en `lib/exportaTexto.js`, los textos del Laboratorio y de los lotes del editor. `scripts/calibracionLab.js` y `scripts/comprobaciones/lotes.js` (con su paso en `comunes.sh`).
- **Filas de la base**: las 28 de `lab_pruebas` (LOTE_1: 10, LOTE_2: 6, LOTE_3: 12; ids 27–36, 58–63, 105–116). La tabla queda vacía, pero se queda: la usa la ejecución de un lote de planes. Copia entera en `backups/laboratorio_eliminado_20261105.json` (fuera de git), con la instrucción de REVERSIÓN (volver a insertarlas con sus ids, `OVERRIDING SYSTEM VALUE`, por la Management API).
- **Se queda** (lo usan los pasos 1–3 u otras pantallas): de `lib/lotesLab.js`, `jsonCanonico`, `sha256Hex` y `huella` copiadas carácter a carácter (las huellas de las pruebas del paso 2, las estrategias y los planes) y `reglaMezcla` (la alternativa 50/50 del paso 3); `/api/planes-lote` (lotes de planes, sin pantalla) con lo mínimo: `filaDePrueba`, `clasificaConfig` (siempre exploratoria: ya no hay lotes oficiales) y `validaConfig` (solo `planLote`); `lib/editor/lotes.js` (los periodos por defecto del paso 1 y las huellas antiguas que vigila `huellas.js`); Optimización y Backtesting con su azar y sus textos de «Copiar para Claude». `lib/laboratorioCartera.js` tomaba `media` de `lib/senales.js`, que solo la reexportaba de `lib/condiciones/indicadores.js`: ahora la importa de allí (la misma función).
- **Comprobado**: los planes 4, 6 y 7 con los datos reales, antes y después: 197.917,32 €, 75.122,81 € y 64.625,48 € (CAGR 24,55 %, 22,37 % y 20,54 %), evaluación entera idéntica (md5). La prueba EMA20 del paso 2 re-ejecutada, leída aparte: 99,2 % (2016–2020) y 11,3 % (2021–2025), «No pasa», idéntica a la congelada y a la guardada en la base. La fila de un lote de planes, las huellas y `reglaMezcla`, antes (HEAD) y ahora: idénticas. `comunes.sh` entero en verde.

## 76. El plan con lista, fase 1: el panel izquierdo del Backtesting, en piezas

Primera fase de la opción C (el plan con las pestañas «Tu dinero» / «La cartera por dentro»; decidida con Sergi el 05/11/2026). Sacar a piezas propias los elementos 2–14 del panel izquierdo del Backtesting, para poder ponerlos después en el bloque de un plan, **sin cambiar nada**: ni lo que se ve ni lo que se calcula. El Backtesting sigue en «Por trasladar» y funciona igual.

- **Ya eran piezas** (se usan tal cual): Condiciones de la simulación (elemento 2, `components/CondicionesSimulacion.js`) y los filtros de mercado y del activo (3 y 4, `components/FiltrosPanel.js`).
- **Piezas nuevas**, en `components/backtesting/`, con el bloque de `pages/index.js` copiado TAL CUAL (solo cambia la sangría; el estado sigue en `pages/index.js` y llega por props con el mismo nombre que tenía): `PanelAsignacion.js` (5–10: modo de asignación, máx. activos, criterio de entrada, Desempate / Filtro y su umbral, cálculo de la prioridad, Risk management), `PanelEstrategias.js` (11), `PanelPesos.js` (12), `PanelUniverso.js` (13) y `SelectorValores.js` (14). El elemento 1 (el botón «Ejecutar» y su barra de progreso) se queda en `pages/index.js`: en el plan será «Calcular el plan».
- `STRAT_COMPARE_COLORS` (los colores de cada estrategia) pasa de `pages/index.js` a `lib/coloresCifras.js`, con los mismos valores y orden: lo usan las dos.
- **Comprobaciones nuevas** en `scripts/comprobaciones/`: `backtesting-panel.js` (en `comunes.sh`) monta cada pieza con renderToString en 400 estados al azar (semilla fija), en la versión anterior y en la de ahora, y exige el mismo HTML byte a byte; además pulsa todos sus controles (DOM mínimo) y exige las mismas llamadas a los «set…» con los mismos valores. Si la versión anterior aún no tiene las piezas, compara con el bloque de `pages/index.js` de esa versión. `ref-backtesting.js` (aparte: lee los precios REALES de la base, solo lectura) calcula R1–R3 y las compara con las fijadas el 05/11 (antes era `backups/fase0-referencias/refMC.js`).
- **Comprobado**: las 5 piezas, 2.000 montajes idénticos a los bloques de V9.1136 y 1.559 pulsaciones con el mismo resultado; con un error metido a propósito (un botón que graba otro valor; un texto cambiado) la comprobación falla, como debe. Cada dato que `pages/index.js` pasa a las piezas existe en ese sitio (análisis de ámbitos con Babel) y el archivo no usa ninguna variable sin declarar nueva. R1–R3 con los precios reales: 38.435,90 €, 62.992,32 € y 21.769,29 €, Max DD −24,43 %, −32,12 % y −20,01 %, 1.859, 234 y 1.316 operaciones, respuesta entera idéntica (md5) a la de antes. `comunes.sh` entero en verde (batería 52/52 byte a byte).

## 77. Backtesting: «Todos» del selector de valores añade, no cambia

Fallo antiguo que vio Sergi (06/11/2026): marcaba los valores de una lista con «Todos», elegía otra lista, pulsaba «Todos» otra vez y los de la primera se desmarcaban, porque «Todos» CAMBIABA la selección por los valores que se ven. Ahora los AÑADE (`components/backtesting/SelectorValores.js`): los marcados que no se ven quedan delante y luego van los que se ven, en su orden. Si todos los marcados se ven (el caso de siempre: una sola lista), el resultado es exactamente el de antes, también en el orden. «Ninguno» sigue quitando todos, también los que no se ven; marcar y desmarcar uno a uno no cambia.

- **Comprobado** (`backtesting-panel.js`): a mano, con AAPL y NVDA marcados y la lista «Tecnológicas» (se ven MA, MSFT y TSLA), «Todos» deja AAPL, NVDA, MSFT, TSLA y MA (antes solo MSFT, TSLA y MA). Las 5 piezas pintan igual que antes en 2.000 estados y todas las demás pulsaciones graban lo mismo: el único cambio aceptado es el de «Todos» (la comprobación lo aplica a la versión anterior solo mientras esta no lo tenga). Las cifras no cambian: el cálculo no se toca.

## 78. El plan con lista, fase 2: los resultados del Backtesting, en una pieza («La cartera por dentro»)

Segunda fase de la opción C. Los resultados del Backtesting (elementos 15 y 17–29 del inventario: cabecera resumen, «Comparativa de estrategias», equity con sus vistas y series, «Después de impuestos», detalle de un valor, ganancias mensuales, capital empleado, resultados por operación, historial, Gantt, la prueba contra el azar de la cartera, «Vista de gráficos» y «Copiar para Claude») pasan de `pages/index.js` a `components/backtesting/CarteraPorDentro.js`, que será la pestaña «La cartera por dentro» del plan. **Nada cambia**: ni lo que se ve ni lo que se calcula. El elemento 16 (el aviso «Probando … de la Optimización») se queda en `pages/index.js`: sigue en Backtesting.

- **Cómo**: el bloque (unas 1.440 líneas) se copió TAL CUAL (solo cambia la sangría). Lo que `pages/index.js` importaba se importa igual en la pieza (13 importaciones); lo demás (el estado, los cálculos, las referencias de los gráficos y las constantes de `pages/index.js`: 150 en total) llega por props con el mismo nombre. Dentro no hay hooks, así que la pieza no guarda nada propio. Que la pieza reciba solo el resultado y calcule ella lo suyo es trabajo de las fases 3–4, cuando el plan la use.
- **Comprobación nueva** `backtesting-resultados.js` (en `comunes.sh`): compila con el SWC de Next lo que pinta la pieza, en la versión anterior y en la de ahora, y exige el mismo código carácter a carácter (sin sangría ni comentarios). Si la versión anterior aún no tiene la pieza, compara con el bloque de `pages/index.js` de esa versión. Un cambio querido en esta pantalla la hará fallar a propósito: se explica y se acepta en el script.
- **Comprobado**: el código compilado, idéntico (64.047 caracteres); con un texto de la pantalla cambiado a propósito, la comprobación falla (un cambio en un comentario, no). Cada prop existe en su sitio de `pages/index.js` (ámbitos con Babel) y ni `pages/index.js` ni la pieza usan variables sin declarar nuevas. Build bien. R1–R3 con los precios reales: idénticas. `comunes.sh` entero en verde.
- `tesis.js` contaba los sitios de `pages/index.js` que cambian de pestaña (17, revisados para que ninguno saque de Tesis sin preguntar): dos («↗» a la Watchlist en la tabla del Backtesting) se fueron con la pieza, así que ahora cuenta `pages/index.js` y `CarteraPorDentro.js` juntos. Siguen siendo 17 y los mismos.

## 79. «Resultados por operación»: las barras, también con muchas operaciones

Fallo antiguo visto al revisar la fase 2 (06/11/2026): con muchas operaciones las barras de «Resultados por operación» no se veían. Con 384 operaciones en 662 px, el hueco fijo de 3 px entre barras (`styles/globals.css`) ocupaba 383 × 3 = 1.149 px, más que todo el ancho, y cada barra se quedaba en 0 px. Ahora el hueco lo da `huecoBarras(n)` (`lib/utils.js`): 3 px mientras quepan y, si no, el que deja al menos 1 px por barra: `max(0px, min(3px, (100% − n px) / (n − 1)))`.

- **Ejemplo** (cuadra con calculadora): 384 operaciones en 662 px → hueco (662 − 384) / 383 = 0,726 px y barra de 1 px. Con 40 operaciones, (662 − 40) / 39 = 15,9 px, así que manda el tope de 3 px y la barra queda en (662 − 39 × 3) / 40 = 13,6 px: igual que antes. Con pocas operaciones nada cambia.
- **Dónde**: en los tres sitios con estas barras: «Backtest de un valor» (`pages/index.js`) y, en el Backtesting, la de cada estrategia («Comparar todas») y la de la estrategia sola (`components/backtesting/CarteraPorDentro.js`). Ninguna cifra cambia: solo es el dibujo.
- **Comprobado**: `backtesting-resultados.js` acepta solo este cambio frente a la versión anterior (un número distinto en `huecoBarras` la hace fallar); `comunes.sh` en verde; en la app, con 384 operaciones, las barras tienen ancho y se ven.

## 80. El plan con lista, fase 3: «Una lista» en el bloque del plan

Primera fase que cambia la pantalla del paso 3 (boceto `bocetos/plan-con-lista-C.html`, Imagen 1, columna izquierda). En «Dónde se aplica» ya se puede elegir **Una lista**: salen las piezas del panel izquierdo del Backtesting TAL CUAL (§76), con su letra y sus colores, dentro del Bloque 1: Universo y selector de valores (13–14), «Reparto dentro de la lista» (5–10 y 12) y «Filtros» del mercado y del activo (3–4). Cada uno con su «?».

- **Se guarda con el plan**, no en el navegador (decisión del 06/11): la pieza «estrategia» lleva `donde: 'lista'` y `lista: { universo, simbolos, modo, maxPosiciones, prioridad, criterioUso, momentumN, rsWindow, calculoPrioridad, rsGateThr, momGateThr, proxGateThr, riskPerTrade, maxPortfolioPct, maxAccumRisk, assumedStopPct, pesos, filtros }` (`lib/planes/lista.js`, `mergeLista`: cada campo saneado por su cuenta con los mismos valores admitidos del Backtesting). Los valores de partida, los de una instalación nueva del Backtesting (Capital concentrado, máx. 4, Alfabético, Filtro), salvo los **filtros, que empiezan sin ninguno**. Lo que es solo de la vista (buscar, ★, la lista de la Watchlist, qué está desplegado) no se guarda.
- **Un plan de «Una acción» es el de siempre**: sin `donde` ni `lista`. Los planes 4, 6 y 7 van y vuelven idénticos (md5 56702d71…, ad213628…, ee42ea5b…, antes y después).
- **El reparto, un solo modo**: `PanelAsignacion` tiene la opción `unSoloModo` (botones, como con varias estrategias); sin ella, igual que siempre (`backtesting-panel.js`: 2.000 montajes idénticos).
- **Sin cálculo todavía**: con lista, «Tu dinero» no se calcula (fase 6). La pantalla no pide nada a `/api/plan` y lo dice en una línea; el motor (`ejecutaPlan`) y `/api/plan` lo rechazan con el mismo aviso. La pestaña «La cartera por dentro» llega en la fase 4.
- **La prueba del paso 2 con lista** (decisión de Sergi, 06/11): «✓ Pasa en AAPL · la lista aún no tiene prueba» en amarillo (o «✕ No pasa en …», «Sin prueba · …»), con su «?». Ninguna prueba actual condiciona el diseño: son pruebas para crear la app y se borrarán.
- **Validación**: con la lista manual, al menos un valor (si no, no se puede guardar); con el Nasdaq-100, solo «Capital concentrado».
- El selector usa la Watchlist de la app: `pages/index.js` pasa `datosListaPlan` (watchlist, listas y ranking) al Builder y este al paso 3.
- **Comprobado**: `plan-lista.js` (nuevo, en `comunes.sh`): valores de partida y saneado; planDe de «Una acción» idéntico a la versión anterior en 300 ajustes al azar; ida y vuelta de un plan con lista; el motor lo rechaza; la pantalla con y sin lista (renderToString) y montada con estado (pulsar «Una lista», marcar valores, elegir modo, volver a «Una acción» y recalcular, volver a la lista y seguir con sus valores). Visto en el navegador en local. `comunes.sh` en verde.

## 81. «Una lista»: el desplegable de los filtros, entero y fácil de ver

Lo vio Sergi al revisar la fase 3 (06/11/2026): en el bloque del plan, el desplegable de «añadir filtro» salía cortado (la caja oscura de las piezas, `.bp-mc`, recorta lo que sobresale) y el botón «+ ▾» era tan pequeño que no se entendía.

- La caja de los filtros del bloque ya no recorta (`overflow: visible`): el desplegable sale entero por debajo.
- `FiltrosPanel` tiene la opción `botonGrande`: «+ Añadir filtro ▾», en letra de 12 y en azul. Solo la usa el bloque del plan, donde hay sitio. En el Backtesting y en «Backtest de un valor» sigue «+ ▾» (su barra lateral de 240 px no tiene sitio para más: ver el comentario del componente).
- **Comprobado**: `plan-lista.js` (los dos botones con el texto nuevo y la caja sin recortar); en el navegador, el desplegable con sus 4 filtros entero; `comunes.sh` en verde.

## 82. El plan con lista, fase 4 (parte 1): el estado y los cálculos de los resultados, en un hook

Para que el plan pueda enseñar «La cartera por dentro» con SU resultado, lo que la pieza `CarteraPorDentro` necesita (§78) ya no puede vivir solo en `pages/index.js`. Esta parte lo saca, **sin cambiar nada**: ni lo que se ve ni lo que se calcula.

- **`components/backtesting/useCarteraPorDentro.js`**: 86 sentencias de `pages/index.js` copiadas TAL CUAL y en el mismo orden: el estado de la vista de resultados (qué series se ven, estrategia y activo seleccionados, pantalla completa, alto del equity y referencias de los gráficos, Gantt…), sus cálculos (`mcDisplayResults`, `mcHistSel`, curvas del modo Activos, panel del activo, «Después de impuestos», `mcRefEquity`…) y sus 5 efectos. Recibe 15 entradas (el resultado `mcResult` / `mcMultiResults` y los ajustes con los que se calculó: capital, periodo, intervalo, comisiones, filtros, estrategias) y devuelve 111 nombres, los mismos que tenían. `pages/index.js` lo llama en el sitio de la última de esas sentencias.
- **`components/backtesting/comun.js`**: 12 piezas sueltas de `pages/index.js` que usan los dos (colores de las series del modo Activos, `MC_TODAS`, `saneaCurva`, `capitalDeRespuesta`, `nombreIndicador`, `mcVisibleActivo`, `apiFetch`), tal cual, con «export» delante.
- **Se quedan en `pages/index.js`**: el estado del panel izquierdo (lo que se pide), `mcResult` y `mcMultiResults`, y los dos efectos del autoajuste del alto del equity (dependen de la pestaña y de «calculando…»; el plan tendrá los suyos en la parte siguiente).
- **Comprobación nueva** `backtesting-hook.js` (en `comunes.sh`): vuelve a meter el cuerpo del hook en `pages/index.js`, en el sitio de la llamada, y exige que el resultado sea la versión anterior con esas mismas sentencias llevadas a ese sitio, en el mismo orden (código compacto sin comentarios, sentencia a sentencia); que ningún efecto cambie de orden frente a los del hook (React los ejecuta en el orden en que se declaran); que nada lea en el render, antes de la llamada, un nombre del hook; que el resto de `pages/index.js` y lo de `comun.js` sean idénticos; y que no aparezca ningún nombre sin declarar. Con un número cambiado dentro del hook, o un efecto nuevo delante de la llamada, falla; con un comentario cambiado, no.
- **Comprobado**: `backtesting-hook.js` idéntico (113 sentencias de `pages/index.js` cambian de lado respecto al hook, ninguna es un efecto); `backtesting-resultados.js` idéntico (la pieza no se tocó); build bien; `comunes.sh` en verde.

## 83. El plan con lista, fase 4 (parte 2): la petición a /api/multibacktest, en una librería

Para que «La cartera por dentro» del plan pida EXACTAMENTE lo mismo que el Backtesting con los mismos ajustes (y la fase 4 dé cifras idénticas), la forma de armar la petición sale de `runBacktesting` (`pages/index.js`) a **`lib/peticionMc.js`**, tal cual. **Nada cambia**: la petición es la misma, carácter a carácter.

- `pesosNormalizadosMc(modo, simbolos, pesos)`: los pesos de «Pesos personalizados» normalizados a 100 (vacío en los demás modos).
- `cfgBaseMc({...})`: el `cfg` común (parámetros del panel, capital, periodo, tipo de capital y `sizeRules` con las mismas conversiones `Number(…)` y `calculoPrioridad` solo si es 1). El `scoreMap` llega ya hecho.
- `cuerpoMc({...})`: el cuerpo de una estrategia en un modo, con las claves en su orden (`symbols, modoAsig, weights, cfg, strategyId, isNoStrategy, filtros, intervalo, comisiones`). `runBacktesting` lo usa en ese caso y le añade la prueba de la Optimización como antes; los otros caminos (varios modos, varias estrategias, Multicartera, universo dinámico) siguen con su código.
- **Comprobación nueva** `peticion-mc.js` (en `comunes.sh`): con una copia literal del código de antes, en 3.000 ajustes al azar (todos los modos, pesos raros o que suman 0, números tecleados como texto, `calculoPrioridad` 1 o 2, años o fechas, con y sin prueba de la Optimización) los pesos, el `cfg` y el cuerpo salen idénticos en JSON (9.000 comparaciones); y `pages/index.js` usa la librería en sus tres sitios. Quitando un `Number(…)` de la librería, falla.
- `backtesting-hook.js` (§82), ahora que la versión anterior ya tiene el hook, exige que el hook y `comun.js` sigan idénticos y la llamada bien puesta; el resto de `pages/index.js` puede cambiar (lo vigilan las demás).
- **Comprobado**: `peticion-mc.js` idéntico; build bien; `comunes.sh` en verde.

## 84. El plan con lista, fase 4 (parte 3): la pestaña «La cartera por dentro»

Primera vez que el plan con lista calcula algo (boceto `bocetos/plan-con-lista-C.html`, Imagen 2). Con «Una lista» en el bloque, la columna derecha tiene dos pestañas: **«Tu dinero»** (abierta al entrar; con lista sigue diciendo que llegará más adelante, fase 6) y **«La cartera por dentro»** (con su «?»): el bloque calculado como el Backtesting de siempre, con los mismos paneles. El Backtesting suelto no cambia.

- **Cómo**: `components/backtesting/PlanPorDentro.js` arma la petición con `lib/peticionMc.js` (§83), llama a `/api/multibacktest`, le pasa el resultado a `useCarteraPorDentro` (§82) y pinta `CarteraPorDentro` (§78). Nada de eso se tocó.
- **Con qué se calcula**: la lista, el reparto y los filtros del bloque (`a.lista`); el periodo y el dinero inicial de «Tu dinero» (× el 100 % del bloque: hoy hay un solo bloque); sin aportaciones; velas diarias; los parámetros del panel de «Backtest de un valor» con sus valores de partida (las estrategias de tarjetas no los usan). **Sin comisiones hasta la fase 5** (decisión de Sergi del 06/11), y lo dice una línea encima de los paneles. Con el Nasdaq-100 todavía no se calcula (solo «Lista manual»), y lo dice.
- **Cuándo**: solo con la pestaña abierta, ~1 s después del último cambio (decisión de Sergi del 06/11; `creaCalculador` con 1.000 ms). Cerrada, los cambios no piden nada; al volver, se pide lo nuevo; sin cambios, no se repite.
- **La versión guardada de la estrategia**: el motor calcula con la estrategia de ahora (por su id). Si el plan usa la versión guardada y su regla ya no es la de ahora (o está borrada), no se calcula y se dice por qué («pulsa «Usar la versión actual»»).
- **El «↗» de un valor** abre la Watchlist pasando por la misma guardia que el menú (`salirDeTesis`: con cambios sin guardar, pregunta). `tesis.js` cuenta ahora 18 sitios que cambian de pestaña.
- **El alto del gráfico**: los dos efectos del autoajuste se copiaron de `pages/index.js` a la pieza tal cual (con «pestaña abierta» en lugar de `sidePanel==='multi'`). `SUELO_EQUITY`, `ALTO_FRANJA_RENDIMIENTO`, `desplazamientoSobre` y `scrollerDe` pasaron a `comun.js` (`backtesting-hook.js` admite añadir a `comun.js` solo lo que estaba en `pages/index.js`).
- `pages/index.js` pasa al Builder también `wlData` (para el `scoreMap`, que solo cuenta con la prioridad «score»); `datosListaPlan` se declara ahora después de `wlData`.
- **Comprobación nueva** `plan-por-dentro.js` (en `comunes.sh`): la petición del plan es la del código de antes de `runBacktesting` con los mismos ajustes y sin comisiones (400 listas al azar); los motivos para no calcular; con la foto de precios de la lista Degiro (sin red) y «Prueba editor EMA20» en Capital compartido, `/api/multibacktest` responde (1.859 operaciones) y la pestaña montada pinta los paneles; en el paso 3, las pestañas y cuándo se pide. Los gráficos no se dibujan en esa comprobación (necesitan un navegador).

## 85. El plan con lista: sin «⚠ Acción elegida a mano»

- Ese aviso (y su «?») habla de elegir hoy **una acción** sabiendo cómo le fue: con «Una lista» no aplica. En `components/BuilderPlan.js` solo sale con «Una acción» (`!enLista`). Con lista, la línea de avisos queda con la prueba («✓ Pasa en AAPL · la lista aún no tiene prueba») y lo demás de siempre. Visto por Sergi en su captura de la fase 4 (07/11).
- Pendiente para cuando haya screener: un aviso equivalente para listas elegidas a mano hoy (de momento, la lista es la que pone Sergi).
- `plan-lista.js`: con «Una acción» el aviso sigue; con lista no sale; al pulsar «Una lista» se va y al volver a «Una acción» vuelve.
- **Arreglo de `backtesting-hook.js`**: su punto 4 («ningún nombre sin declarar nuevo») miraba solo el `pages/index.js` anterior. Desde §84, `getComputedStyle` (del navegador) vive en `comun.js` y no en `pages/index.js`, así que daba un FALLO falso en cualquier commit. Ahora compara con los tres archivos de la versión anterior (`pages/index.js`, `useCarteraPorDentro.js`, `comun.js`). Probado: un nombre inventado en `comun.js` sigue saliendo como fallo.

## 86. El plan con lista, fase 5: las comisiones del plan en «La cartera por dentro»

- **El motor aprende el mínimo por orden.** `lib/comisiones.js` admite un cuarto campo opcional, `minimo` (€): la parte del porcentaje de cada orden es la mayor entre `importe × % / 100` y el mínimo (`partePct`), igual que cobra el plan (`costeOrden` de `lib/planes/plan.js`). Las fijas de compra y de venta se suman aparte, como siempre. Como todo el cobro pasa por `comisionDe` y `netoDeOperacion`, lo aprenden a la vez los cuatro repartos, `buildTrades`, `rebuildCapitalTras`, el detalle de un valor y el resto.
- **Nada cambia sin mínimo.** `normalizaComisiones` solo añade `minimo` si es mayor que 0; sin él, la expresión es la de antes (mismo número en coma flotante). El Backtesting suelto, el ranking y el paso 1 no lo mandan: R1–R3 salen idénticas byte a byte (md5 antes y después, `ref-backtesting.js`).
- **`comisionesDePlan(costes)`**: los `costes` de un plan (`costesDe`) en el formato del Backtesting: % con mínimo y sin fijas. «2 € fijos por operación» es un mínimo de 2 € sin %. Sin costes, ninguna.
- **En la pestaña** (`components/backtesting/PlanPorDentro.js`): la petición y el detalle de los valores llevan las comisiones del plan. La línea dice «… con las comisiones del plan (0,10 % por operación; «Comprar y mantener», sin comisión)», o «sin comisiones (el plan no tiene)». Los Buy&Hold de aquí siguen sin comisión, como en el Backtesting (excepción temporal de Sergi).
- ~~Diferencia que queda con «Tu dinero»~~ (corregido en §89): no la hay. El plan también cobra la comisión de la compra sobre el dinero que se destina a la compra (`compra` de `lib/planes/plan.js`: `costeOrden(C)` y luego `(C − coste) / precio`), igual que el Backtesting.
- **Cifras con precios reales** (Prueba editor EMA20, Degiro, 10.000 €, 2016–2025, reparto por defecto de la lista): Capital concentrado, sin comisión 62.023,60 € → con 0,1 % 42.551,67 € (comisiones 9.527,12 €; con mínimo de 1 € igual: ninguna orden baja de 1.000 €) → con 2 € fijos 53.686,85 € (785 operaciones × 2 órdenes × 2 € = 3.140 €). Capital compartido: 39.849,58 € → 0,1 % 29.600,59 € → 0,1 % con mínimo de 1 € 29.407,28 € (en 313 de 1.859 operaciones manda el mínimo) → 2 € fijos 24.215,53 €.
- **`plan-por-dentro.js`**: la petición lleva la comisión del plan en sus cuatro formas (escritas a mano, 400 listas al azar); cuentas a mano del mínimo (500 € → 1 €, 5.000 € → 5 €; 1.000 € que suben un 10 % con 0,1 % y mínimo de 2 € → 1.095,80 €; 10.000 € → 10.978,011 €); con la foto de Degiro, la comisión de cada una de las 1.859 operaciones cuadra con la fórmula escrita a mano; las dos líneas de texto.

## 87. Selector de valores: sin «#undefined» y buscador sin acentos

- En `components/backtesting/SelectorValores.js` (Backtesting y «Una lista» del plan), el puesto del ranking solo se pinta si el valor TIENE puesto (`rd?.rank!=null`): antes, con una fila del ranking sin número, salía «#undefined».
- El buscador no distingue acentos (norma de buscadores): usa `sinTildes` de `lib/builder/buscar.js` en el símbolo, el nombre y lo escrito («telefonica» encuentra «Telefónica»). Con textos sin acentos, lo mismo que antes.
- `backtesting-panel.js`: los 400 estados al azar siguen idénticos a la versión anterior y, a mano, «telefonica» → Telefónica, «ÉLITE» → Elite Corp, y sin «#undefined» ni «#null» (AAPL #7).

## 88. Comisión del plan: se cobra en cada orden (texto)

- Decisión de Sergi (07/11): NO habrá comisión distinta de compra y de venta en el plan. Lo que se pone se cobra en CADA orden (al comprar y al vender), y lo dicen el «?» de «Comisión por operación», el «?» de «€ fijos por operación» y un tooltip en su campo: si el bróker cobra 0,37 € solo al comprar, se pone 0,185 € (0,185 + 0,185 = 0,37 €).
- `textoComision` (la línea de «La cartera por dentro» y el texto para copiar del plan) muestra 3 decimales si el número los tiene («0,185 € fijos por operación»); con 2 o menos, igual que antes.
- Nada cambia en las cifras: solo textos.

## 89. El plan con lista, fase 6: «Tu dinero» con lista (la prueba de oro)

- **Qué hace.** Con «Una lista», la pestaña «Tu dinero» ya calcula. De momento, sin aportaciones, sin impuestos, con el dinero ocioso en liquidez, sin apalancar y solo con «Capital compartido» o «Capital concentrado». Así acaba con EXACTAMENTE el dinero de «La cartera por dentro»: es la prueba de oro de la fase 6.
- **El motor** (`lib/planes/plan.js`): la pieza estrategia con `donde: 'lista'` toma del Backtesting solo las DECISIONES y pone el dinero con la lógica del plan.
  - Las decisiones: los candidatos de cada valor, con su puntuación (`_ps`) y si pasan la puerta, de `/api/multibacktest` con `conCandidatos`. El orden, de `comparadorCandidatos`. El capital de cada entrada, de `techoConcentrado` y `capitalCompartido`, sacadas TAL CUAL de `lib/asignaCartera.js`: mismas cuentas y mismo orden. La batería y R1–R3 siguen idénticas byte a byte.
  - El dinero: cada día salen primero las abiertas que salen hoy, en el orden en que entraron; luego entran las del día, en su orden. Cada entrada es una compra real del plan (`compra`, comisión por orden, lotes) y cada salida una venta real (`vende`). Una que entra y sale el mismo día se compra y se vende en el acto. El primer día, las entradas van después de que entre el dinero inicial. La venta final, la de siempre.
  - Las velas de cada valor salen de los candidatos (aperturas y cierres), en las fechas del plan; un día sin vela, su último cierre.
  - La pieza devuelve sus operaciones (con su capital) y la parte del dinero que está dentro cada día, de 0 a 1 (para la fase 9).
- **`motivoListaNoCalculable(plan)`** dice por qué no se calcula: Nasdaq-100, otro reparto, o aportaciones / impuestos / ocioso / apalancamiento. **`planListaCalculable(plan)`** devuelve el plan sin todo eso y la lista de lo que se ha dejado fuera.
- **`/api/plan`**: con lista, la pantalla manda también `cuerpoLista`, la MISMA petición de «La cartera por dentro» (`peticionPorDentro`). Se comprueba que corresponde al plan (estrategia, valores, reparto, dinero, periodo, comisiones, filtros) y se pide a `/api/multibacktest` en el mismo proceso, con la sesión de la persona. La respuesta trae también `finalPorDentro`. Las comparaciones con lista: QQQ, SPY y liquidez (ni «el mismo plan con el ocioso en liquidez», que ya lo es, ni «comprar y mantener la acción»).
- **La pantalla** (`components/BuilderPlan.js`):
  - Arriba, en amarillo, lo que todavía no cuenta («De momento, con una lista, se calcula sin tus aportaciones, sin impuestos y con el dinero ocioso en liquidez (no en oro): llegarán en los pasos siguientes.», con «?»).
  - Una línea gris «Comprobación: «La cartera por dentro» acaba en X € y tu plan, en Y € ✓».
  - Luego, lo de siempre, sin lo que con lista todavía no sirve: «En el ocioso», la franja dentro/ocioso, el Buy&Hold del valor (en el gráfico, en «Año a año» y en la tabla) y las caídas frente al ocioso. Lo decide la fase 9 (con boceto).
  - Con «Slots iguales», «Position Sizing», «Pesos» o el Nasdaq-100, el motivo en su caja. La vista de «Tu dinero» es ahora una función (`vistaDinero`) para los dos casos.
- Arreglado de paso: al quedarse sin nada que calcular (p. ej., al pasar a un reparto que aún no se calcula), «Calculando…» se quedaba fijo; ahora se apaga.
- El «?» de «La cartera por dentro» ya no dice «sin comisiones» ni «no coincidirá»: dice que coincide con «Tu dinero» mientras no haya aportaciones, impuestos ni ocioso.
- **Comprobación nueva** `plan-tu-dinero-lista.js` (en `comunes.sh`):
  1. Cuentas a mano con dos valores inventados: compartido 1.045,90 €; concentrado máx. 1 1.197,80 €; con la puerta cerrada, 898,10 €.
  2. Qué se calcula y qué se deja fuera.
  3. La prueba de oro: 18 combinaciones con la foto de Degiro (dos modos; cuatro comisiones; prioridades alfabético, momentum y fuerza relativa, con «Desempate» y con «Filtro»; máx. 1–4; EMA20 y SuperTrend; tres periodos; filtro de mercado; 4 valores). Diferencia máxima 1e-10 €.
  4. `/api/plan` entero y la pantalla montada.
- `plan-lista.js` y `plan-por-dentro.js`, al día (con lista, «Tu dinero» ya pide su cálculo).

## 90. Paso 3: colores, orden de las cifras, TIR y letra del bloque con lista

Pedido por Sergi el 07/11, al ver la fase 6. Vale para «Una acción» y para «Una lista».

- **Colores por signo** (`colorSigno`): verde si suma y rojo si resta; 0 o sin número, el color de siempre.
  - Arriba: «Tienes al final» (por la ganancia neta), CAGR, TIR y peor caída.
  - En «Año a año»: todas las columnas de %.
  - En la tabla de comparaciones: el final (frente a lo aportado), CAGR, TIR y peor caída.
  - En «¿Es estable?»: el CAGR y «El ocioso añadió».
  - «Has aportado», impuestos y comisiones, en neutro.
- **Orden de las cifras**: Has aportado · Tienes al final · CAGR · TIR · Peor caída · En el ocioso · Impuestos y comisiones.
- **Sin aportaciones, ni la cifra «TIR» ni su columna en la tabla**: con solo el dinero inicial, la TIR es el mismo número que el CAGR. Vuelven solas cuando hay aportaciones (las del plan calculado). Con lista, hasta la fase 7, nunca hay.
- **Letra del bloque con lista**: las piezas del Backtesting (universo, selector, reparto, filtros) llevan letra de 8–12 px. Solo dentro del plan (`[data-lista]`), un estilo las pasa a 12–13 px y aclara `--text2` y `--text3`. Solo se pinta con lista. El Backtesting no cambia (backtesting-panel.js y backtesting-resultados.js idénticos).
- `planes-pantalla.js`: el orden, la TIR con y sin aportaciones, los colores, y que con «Una acción» no va el estilo de la lista.

## 91. El plan con lista, fase 7: aportaciones y dinero ocioso

Decisión de Sergi (07/11): con una lista, la aportación **se queda en el ocioso hasta la siguiente compra**. Lo demás lo he decidido yo siguiendo cómo funciona ya el plan con una acción.

- **Lo que entra o sale espera en el ocioso**: la aportación (mensual o extraordinaria) y el dinero de cada venta van a la liquidez de la pieza; al **cierre** de ese día, lo que queda en liquidez pasa al ocioso (oro, QQQ u otro símbolo). El último día no (se vende todo al final).
- **Para comprar se vende del ocioso solo lo que falta** (a la apertura), con algo más para pagar la comisión de esa venta; si no basta, todo el ocioso.
- **Capital de cada entrada**: las mismas fórmulas del Backtesting (`techoConcentrado`, `capitalCompartido`) con el dinero libre = liquidez + lo que vale el ocioso a la apertura. Ejemplo: 10.000 € en oro, concentrado máx. 4 → cada entrada hasta 2.500 €; llegan 300 € → hasta 10.300 / 4 = 2.575 €.
- **Regla del 1 %**: no se mueve al ocioso un importe si la orden cuesta más del 1 % de él (con 0,185 € por orden, menos de 18,50 €): se queda en liquidez. Así no se pagan comisiones por mover céntimos.
- **El ocioso no puede ser un valor de la lista** (aviso `AVISO_LISTA_OCIOSO_EN_LISTA`).
- **La franja** (parte del dinero dentro) no cuenta el ocioso como dentro.
- **Lo que sigue forzado**: sin impuestos (fase 8) y sin apalancar. La línea amarilla dice ahora «se calcula sin impuestos». `planListaCalculable` solo deja fuera `impuestos` y `apalancamiento`.
- **Pantalla**: con lista no sale «Si llega una aportación con la operación abierta» (siempre espera). La línea «Comprobación» (tu plan = «La cartera por dentro») solo sale sin aportaciones y con el ocioso en liquidez (`oroComparable` de lib/builder/planPantalla.js): con aportaciones u ocioso no tienen por qué coincidir. El «?» de la línea amarilla, al día.
- **Ninguna cifra cambia** con «Una acción» (planes 4/6/7 idénticos) ni en la prueba de oro (sin aportaciones y en liquidez, el código hace lo mismo que antes).
- `plan-tu-dinero-lista.js`, ampliada:
  - 1b · A mano (1 € por orden, ocioso inventado a 50/50/55/60): concentrado máx. 1 con 1.000 € + 300 €/mes en el ocioso → 1.640,46 € y 6 órdenes; con 50 € de aportación (la orden costaría el 2 %) se quedan en liquidez → 1.365,28 €; con el ocioso en liquidez → 1.497,80 €; compartido vendiendo del ocioso solo lo que falta → 1.091,3870 €, entradas de 499,50 y 523,925 €.
  - 3 · Con comisión 0 y un ocioso de precio fijo (100 €), el plan con 300 €/mes acaba igual que con liquidez en tres repartos (con la foto de Degiro).
  - 4 · La pantalla con 300 €/mes y oro: sin la línea «Comprobación», sin «Si llega una aportación…», y «Tienes al final» = /api/plan.

## 92. El plan con lista, fase 8: impuestos venta a venta

Con una lista, «Tu dinero» ya calcula los impuestos de España igual que con una acción: lotes FIFO, la regla de los dos meses, compensación de pérdidas de 4 años, pago el primer día de bolsa de julio y, al final, lo pendiente y lo latente (la venta final). Lo único que sigue forzado es «sin apalancar».

- **De dónde sale el impuesto de julio** (`pagaImpuestoLista` de lib/planes/plan.js; decidido por mí, como en la vida real): primero la liquidez de la pieza; luego el ocioso (solo lo que falta, con la comisión de esa venta); si no basta, se vende un poco de cada valor abierto, a prorrata de su valor. El capital asignado de cada abierta baja en la misma proporción (es lo que usa el reparto para las siguientes entradas). Con una acción no cambia nada (sigue `pagaImpuesto`).
- Las ventas del ocioso también hacen ganancias o pérdidas, y tributan.
- `planListaCalculable` solo deja fuera `apalancamiento`; la línea amarilla dice «se calcula sin apalancar: lo que falta llegará más adelante» y solo sale si se ha pedido ×2 o ×3.
- La línea «Comprobación» solo sale sin aportaciones, sin impuestos y con el ocioso en liquidez («La cartera por dentro» no paga impuestos). El «?» de la línea amarilla y el de «La cartera por dentro», al día.
- **Ninguna cifra cambia** con «Una acción» ni en la prueba de oro (18/18, que ahora se lanza con «Sin impuestos»).
- `plan-tu-dinero-lista.js`, 1c · a mano (sin comisión): ganancia de 1.000 € en 2020 → 190 € el 1/7/2021 pagados con el ocioso (de 50 a 60: 3,1667 participaciones) y 76 € al final (400 € de ganancia en 2021) → 2.134 €; sin ocioso ni liquidez, se vende el 10 % del valor abierto (10 × 19 = 190 €) → 1.710 €. Y la pantalla con 300 €/mes, oro e impuestos: «Tienes al final» = /api/plan, con impuestos de los 10 años.

## 93. El plan con lista, fase 9 (parte 1): el ocioso con una lista

Boceto `bocetos/plan-lista-ocioso.html`, aprobado por Sergi el 07/11 (las tres recomendaciones). Parte 1 de 3.

- **Cifra «En el ocioso»** con una lista: «X % de tu dinero, de media», debajo «en valores, el Y %». Es la media, día a día, de la parte del dinero de la pieza que no está en ningún valor de la lista (`parteOciosaLista` de lib/builder/planPantalla.js sobre la franja `dentro` del motor, que con lista ya es una parte de 0 a 1). Su «?» con ejemplo (`AYUDA_PLAN.enOciosoLista`). Con una acción sigue «X % del tiempo».
- **Franja de altura** bajo «Cómo crece tu dinero» (`GraficoPlan` con `proporcion`): cada día, la altura azul es la parte en valores y la gris, la del ocioso (40 px, con «100 %» y «0 %»). Al pasar el ratón: «fecha · en valores X % · en el ocioso Y %». Leyenda «parte en valores» / «parte en el ocioso». Colores de la app (azul y gris), no los del boceto.
- `anioAnio` sabe de listas (`lista: true`), aunque la tabla «Año a año» con lista sigue sin esa columna.
- Con una acción, nada cambia.
- `plan-tu-dinero-lista.js`: `parteOciosaLista([1; 0,5; 0])` = 50 %; en la pantalla, la cifra con la media de los 2.514 días y la franja con un punto por día.

## 94. El plan con lista, fase 9 (parte 2): el mismo plan con el ocioso en liquidez

- `referenciasDe` (lib/planes/evalua.js) da `OCIOSO_LIQUIDEZ` también con una lista: el mismo plan, con el ocioso en liquidez. Con una acción, mismas referencias y en el mismo orden.
- En la pantalla, con lista y un ocioso que no es liquidez: su fila en «Sin estrategia: el mismo dinero en…», su línea naranja en el gráfico (con casilla en la leyenda) y la columna «El ocioso añadió» de «¿Es estable?» con cifras. Con el ocioso en liquidez, nada de eso (es el mismo plan), como con una acción.
- `plan-tu-dinero-lista.js`: con 300 €/mes, oro e impuestos, la fila vale lo mismo que el plan con liquidez calculado aparte en /api/plan (121.907 € con la foto de Degiro), y salen la línea y «El ocioso añadió» en los dos tramos.

## 95. El plan con lista, fase 9 (parte 3): Buy&Hold de la lista a partes iguales

- Pieza nueva del motor `tipo: 'cesta'` (lib/planes/plan.js), solo para esta referencia: los valores de la lista (con las mismas velas que la pieza con lista, `datos.lista`). El dinero que llega (el inicial y cada aportación) se reparte igual entre los valores que cotizan ese día, una orden por valor, a la apertura; no se vende nunca (salvo para pagar impuestos y la venta final). Si un día no cotiza ninguno, espera en liquidez; si alguno aún no cotiza, su parte va a los demás.
- `referenciasDe` (lib/planes/evalua.js): con lista, la referencia `ACTIVO` es esta cesta («Lo mismo a la lista a partes iguales»). Mismo id que «Buy&Hold de la acción» para que /api/plan (curva y órdenes) y la pantalla la traten igual. Con una acción, nada cambia.
- Pantalla: fila «Buy&Hold de la lista (a partes iguales)» (`NOMBRE_BH_LISTA`) y línea «Buy&Hold de la lista» en el gráfico, con casilla. El «?» de la tabla añade cómo se calcula (`AYUDA_PLAN.bhLista`, con ejemplo: 12.000 € y 12 valores → 1.000 € en cada uno; 300 € → 25 € en cada uno) y el del gráfico habla de la lista (`AYUDA_PLAN.graficoLista`).
- Sigue sin salir con lista: la tabla «Caídas frente al ocioso» (decidido en el boceto: más adelante) y las columnas de Buy&Hold de «Año a año».
- `plan-tu-dinero-lista.js`: a mano, 1.000 € + 300 € entre A y B con 1 € por orden → 1.358,80 € y 6 órdenes; en la pantalla, la fila con el importe de /api/plan y su línea.
- Retoque tras verlo en la app (07/11): la cifra decía «X % de tu dinero, de media» y se cortaba; ahora «X % de media» con «de tu dinero · en valores, el Y %» debajo. El dato de la franja al pasar el ratón va siempre alineado a la izquierda bajo la franja (antes, cerca del final se cortaba por la izquierda).

## 96. Paso 3: la línea de la prueba, igual con o sin lista (fase 10 cerrada)

Decisión de Sergi (07/11): **fase 10 cerrada «sin aval propio del plan»**. Los planes son donde se USAN estrategias (aprobadas, prometedoras o de prueba): no se calcula, guarda ni congela ninguna prueba de la lista. La prueba A/B sigue en «La cartera por dentro», solo informativa. Idea futura: una prueba informativa «estrategia + lista + reparto» en el paso 4.

- La línea de arriba del plan es la misma con «Una acción» y con «Una lista» (`avisoPrueba` de lib/builder/planPantalla.js): «Estrategia: prueba del paso 2 ✓ Pasa (AAPL)», «… ✕ No pasa (AAPL)» o «Estrategia: sin prueba del paso 2». Fuera «la lista aún no tiene prueba» (y `avisoPruebaLista`, `ayudaPruebaLista`, `AVISO_PRUEBA`).
- Colores como siempre (verde, rojo, amarillo), también con lista. No bloquea nada.
- Su «?» añade: es solo un dato, no bloquea, es de la estrategia en el valor entre paréntesis y los planes no tienen prueba propia.
- `plan-lista.js`, `planes-pantalla.js` y `version-paso2.js`, al día con el texto nuevo.

## 97. Paso 3: las cifras de otros ajustes se ven atenuadas hasta que llega el cálculo nuevo

Visto por Sergi en la app (07/11): tras «Descartar cambios», unos segundos se veían las cifras del cálculo anterior (p. ej., las de la lista descartada) como si fueran las buenas. Pasaba porque el plan enseña el último resultado que llegó mientras calcula el de los ajustes de ahora, y el cálculo de lo guardado solo sale al momento si sigue en la memoria de la página (los últimos 20).

- `cifrasViejas` (components/BuilderPlan.js): el resultado que se enseña es de otros ajustes (su clave no es la de ahora). Entonces la vista «Tu dinero» (cifras, gráfico y tablas; con y sin lista) se ve con opacidad 0,4 y un tooltip («Calculando con tus ajustes de ahora: estas cifras son del cálculo anterior.»), junto al «Calculando…» de siempre. Al llegar el cálculo nuevo, se ve normal. Vale para cualquier cambio, no solo para «Descartar cambios».
- Nada cambia en los cálculos ni en lo guardado; «La cartera por dentro» no se toca.
- `planes-pantalla.js`: el resultado de los ajustes de ahora, sin atenuar; uno de otros ajustes, atenuado.

## 98. Guardián: los avisos conocidos van por id

Renombrar una estrategia daba un FALLO falso en `comunes.sh`: los avisos conocidos de `scripts/guardian/conocidos.json` buscaban la estrategia por su NOMBRE (una expresión regular), y con otro nombre ya no se reconocía (pasó con «Prueba editor EMA20x»).

- Cada entrada lleva ahora `ids` (los id de la tabla `strategies`) y `nombre` (solo para leerlo). `scripts/guardian.js` casa por id (`casa`); la expresión regular `estrategias` solo se usa si una entrada no tiene `ids`.
- Las 11 entradas, con los mismos id que casaban antes por nombre (16 estrategias, 2 de ellas inactivas: «13 RSI 9 (cruces)» y «22 MACD…»).
- Ojo: una estrategia NUEVA con un fallo ya conocido (p. ej., una copia) hay que añadirla por su id.
- Nada cambia en la app ni en las cifras; el informe del guardián sale igual.

## 99. Screener (parte 1, commit 1): `lib/screener.js` pasa a llamarse `lib/universoDinamico.js`

El nombre «screener» queda libre para el screener nuevo de Sergi (`lib/screener/`, pestaña «Fundamentales»). El archivo viejo no es un screener para Sergi: elige cada 1 de enero los N miembros del Nasdaq-100 con más volatilidad o más momentum del año anterior (el universo dinámico «ndx_vol_N» / «ndx_mom_N» del Backtesting).

- Solo cambia el nombre (`git mv`) y sus 7 importaciones (`lib/regeneraUniverso.js`, `lib/universoMc.js`, `pages/api/multibacktest.js`, `scripts/coberturaUniverso.js`, `scripts/generaScreener.js`, `scripts/informeMomentum.js`, `scripts/informeScreener.js`), más los comentarios que lo nombraban y `docs/catalogo-condiciones.md` y `docs/planes-inversion.md`. El contenido del archivo es el mismo salvo la primera línea.
- Se quedan con su nombre, a propósito: la tabla `public.universo_screener` (y `universo_screener_escrituras`), `scripts/generaScreener.js` y `scripts/informeScreener.js` (renombrar tablas de la base no aporta nada y tiene riesgo).
- Nada cambia en la app ni en las cifras.

## 100. Screener (parte 1, commit 2): datos de la SEC y de Yahoo en la base

- Tablas nuevas `screener_empresas`, `screener_cuentas` y `screener_vistas` (`sql/screener.sql`, con REVERSIÓN), aplicadas el 10/11 por la Management API. Permisos: anon, nada; cualquier usuario con sesión lee empresas y cuentas (nadie las escribe desde la app); las vistas, solo su dueño.
- Columna `metricas` (jsonb) en `screener_empresas`: las cifras de los filtros ya calculadas (`lib/screener/metricas.js`), para que la pantalla no lea todas las cuentas. Se añadió el mismo día con `ALTER TABLE … ADD COLUMN metricas jsonb` (reversión: `DROP COLUMN metricas`).
- Lector de EDGAR, universo, sectores y cifras en `lib/screener/` (`edgar.js`, `universo.js`, `sectores.js`, `metricas.js`); carga semanal con `scripts/cargaScreener.js` (necesita `SEC_UA` en `.env.local`). Todo en `docs/screener.md`.
- Primera carga hecha (10/11): 599 empresas (S&P 500 503, Nasdaq-100 101, listas 147).
- Comprobación nueva `scripts/comprobaciones/screener.js` en `comunes.sh`.
- Nada cambia en la app (aún no hay pantalla) ni en las cifras.

## 101. Screener (parte 1, commit 3): la pantalla

- Menú nuevo «🔎 Screener» (pages/index.js: entrada del menú, el panel lateral a 0 como en Tesis y el bloque `sidePanel==='screener'`), con la pantalla `components/ScreenerPanel.js` (diseño A del boceto). Detalle en docs/screener.md §5.
- Piezas puras: `lib/screener/filtros.js` (catálogo de 14 filtros fundamentales y 7 técnicos «más adelante», con sus «?»; `pasa`, `evaluaVista`), `lib/screener/vista.js` (formato de la vista, las 3 de ejemplo, `normalizaVista`, `textoVista`) y `lib/screener/datos.js` (lectura por páginas).
- Las vistas aún no se guardan (commit 4); «Guardar como lista» y el cajón del valor, en el commit 5.
- La app pone a todo `label` «columna» y letra mono, y a todo `select` el 100 % de ancho: la pantalla lo corrige en sus propios estilos.
- Comprobación ampliada `screener.js` (60): filtros, vistas y la pantalla montada. Revisado en el navegador de pruebas con una muestra real (104 empresas): «Rentabilidad y poca deuda» deja 13 de 93.
- Nada cambia en las demás pantallas ni en las cifras.

## 102. Screener (parte 1, commit 4): vistas guardadas

- Las vistas del screener se guardan en `screener_vistas` (`lib/screener/vistasBase.js`). La primera vez se crean las 3 de ejemplo. Cada pestaña lleva «●» si tiene cambios sin guardar; además hay «+ Nueva vista ▾» (desde cero o copia), nombre editable, ⧉, papelera roja con ventana propia, «Descartar cambios» y «Guardar».
- Guardia de cambios sin guardar al cambiar de vista, al crear una y al salir de la pantalla (`screenerSalida` en `salirDeTesis` de `pages/index.js`: menú, logo y «Salir»).
- Seguridad comprobada en la base de verdad (`scripts/comprobaciones/screenerSeguridad.js`, 9 de 9, todo con ROLLBACK).
- `screener.js` (78) con estado sobre el DOM mínimo. Detalle en docs/screener.md §6.
- Nada cambia en las demás pantallas ni en las cifras.
- `scripts/comprobaciones/tesis.js`: la guardia `salirDeTesis` que comprueba ahora incluye el screener.

## 103. Screener (parte 1, commit 5): «Guardar como lista» y el cajón de un valor

- «☰ Guardar como lista (N)» crea una lista FIJA de la Watchlist con los que pasan (`lib/screener/lista.js`). Los valores nuevos entran en el grupo «Screener»; con un nombre repetido no se guarda, y si falla a mitad se borra la lista. Al terminar, la app relee la Watchlist (`onListaGuardada` → `reloadWatchlist` en pages/index.js).
- Cajón de un valor (al pulsar una fila): ✓/✗ y la cuenta de cada filtro, crecimiento exigido frente al esperado, y enlaces a Fundamentals y al gráfico (`onIrAValor` → `setSimbolo` + `setSidePanel`, con la guardia).
- `screener.js` (93). Detalle en docs/screener.md §7. Con esto queda hecha la PARTE 1 del screener.
- Nada cambia en las demás pantallas ni en las cifras.
- `scripts/comprobaciones/tesis.js`: 19 sitios que cambian de pestaña (el nuevo, los enlaces del cajón, pasa por `salirDeTesis`).

## 104. Screener: la vista no se pierde al ir a una ficha o a un gráfico y volver

- Antes, al pulsar «🏦 Ficha de Fundamentals ↗» o «📈 Gráfico ↗» en el cajón y volver al screener, la pantalla se montaba de nuevo y se perdían la pestaña de la vista, los filtros sin guardar, el orden, la búsqueda y el cajón (lo vio Sergi el 10/11).
- Ahora el screener queda montado desde la primera visita y solo se oculta, como el Builder y el Editor (`screenerVisitado` en pages/index.js). Oculto, Esc no cierra su cajón (`visible`).
- `screener.js` (94) lo comprueba en el código de pages/index.js. Nada cambia en las demás pantallas ni en las cifras.

## 105. Screener: columnas numéricas, recomendados, crecimiento exigido y panel ocultable

- Pedido por Sergi tras verlo (10/11). Los tres filtros de sí o no pasan a ser números ordenables: cambio del ROE en puntos (solo con el ROE de ahora positivo), caja ÷ deuda a corto en veces, y P/S frente al sector en %. Mantienen su id, así que sus vistas guardadas siguen con ellos encendidos.
- La tabla queda sin ✓ ni ✗ (en rojo lo que no pasa), con un tooltip por celda. Cada «?» lleva «Recomendado». El crecimiento exigido va detrás de una casilla y se muestra junto al esperado. El panel mide 440 px y se puede ocultar.
- Detalle en docs/screener.md §8. Las cifras de la base no cambian: lo nuevo se calcula en la pantalla con lo que ya trae `metricas`.
- `screener.js` (112). Nada cambia en las demás pantallas ni en las cifras.

## 106. Screener (parte 2, fase 2a): piso técnico, precios y mercado

- Cambio en la base, aprobado por Sergi el 10/11 (`sql/screener_tecnico.sql`, con REVERSIÓN): columna `screener_empresas.tecnico` y la función `guardar_tecnico_screener`, que solo escribe esa columna. Seguridad: `screenerSeguridad.js`, 20 de 20.
- Cuatro filtros técnicos que ya se pueden encender, todos con números:
  - precio frente a la EMA 200 (la misma EMA del Builder);
  - distancia al máximo de 52 semanas;
  - volumen relativo;
  - su sector frente al SPY en 3 meses (ETF XLK…).
- Línea informativa «Mercado (SPY) por encima / por debajo de su EMA 200».
- Botón «⟳ Actualizar precios», por tandas (`pages/api/screener-tecnico.js`, con `diariasConCache`).
- Scripts: `llenaCachePrecios.js --screener` y `cargaScreener.js --tecnico`.
- Detalle en docs/screener.md §9.
- Nada cambia en las demás pantallas ni en las cifras: la caché de precios solo gana valores, y los fundamentales del screener no cambian.
- `screener.js` pasa de 112 a 133 pruebas.

## 107. Screener (parte 2, fase 2b): «Da señal de compra en las últimas N velas con…»

- Decidido con Sergi el 10/11: opción B, «en las últimas N velas» (1 = solo la última; como mucho 20).
- Con una de sus estrategias de tarjetas (velas diarias) y el MISMO motor que el paso 1. Pasa si da señal de compra sin tener ya la operación abierta. Con una orden en un nivel (ruptura…), cuenta la vela en que compró.
- Solo se calcula para los valores que pasan los fundamentales, sin guardar nada en la base (`pages/api/screener-senales.js`, `lib/screener/senales.js`). No hay cambios en la base.
- Motor: `interpreta` devuelve la serie `senalCompra` solo si se le pide (`ctx.senalCompra`); sin pedirla, nada cambia.
- `pages/api/screener-tecnico.js`: la lectura de velas pasa tal cual a `velasCerradasDe` (exportada), que usan las dos rutas.
- Detalle en docs/screener.md §11.
- Comprobaciones: `screener-senales.js` (27, nueva en `comunes.sh`) y `screener.js` (de 133 a 147). Cruce con AAPL real y «Prueba editor EMA20»: 300 de 300 iguales al paso 1.
- Nada cambia en las demás pantallas ni en las cifras.

## 108. Screener: la explicación del «−N», en su tooltip

- Pedido por Sergi al ver V9.1169 (10/11): fuera la línea ««−N»: cuántos quita cada filtro» de debajo del panel; su explicación y su ejemplo pasan al tooltip del número rojo de cada filtro.
- screener.js: de 147 a 148. Nada más cambia.

## 109. Screener: vista ↔ tesis

- Una tesis enlaza también vistas guardadas del screener: tipo `vista` en `relacionados`, sin cambios en la base.
- En la tesis: ficha «Screener · nombre» con «Abrir», que abre la vista en el Screener. En el screener: «💡 …» junto al nombre de la vista, que abre la tesis.
- Detalle en docs/screener.md §13 y docs/tesis.md.
- Comprobaciones: `tesis-enlaces.js`, `tesis.js` (20 sitios que cambian de pantalla) y `screener.js` (153).
- Nada cambia en las cifras. Las tesis guardadas no cambian: `camposDe` da lo mismo para las que no enlazan vistas.

## 110. plan-lista.js: sin el fallo intermitente

- La comprobación «§89: con «Slots iguales», «Tu dinero» aún no se calcula y lo dice» a veces fallaba con el equipo cargado: esperaba 10 ms fijos.
- Ahora cada paso de la parte montada espera a lo que busca (20 s como mucho), como los arreglos de V9.1127.
- Solo cambia scripts/comprobaciones/plan-lista.js. Pasó 3 de 3 suelto y en comunes.sh.

## 111. El plan con lista: el Nasdaq-100 en «La cartera por dentro»

- Primera parte del Nasdaq-100 en el plan (elemento 13 del inventario del Backtesting). Con el universo «Nasdaq-100 · N más volátiles» o «N con más momentum» en el bloque «Una lista», «La cartera por dentro» ya calcula.
- Pide lo MISMO que el Backtesting con universo dinámico (`runBacktesting` de pages/index.js): los valores y la máscara salen de `estadoUniversoMc` con lo leído de la base (universo_screener y universo_miembros), reparto «Capital concentrado», sin pesos y con el campo `universo`. El motor no cambia. La pestaña enseña, como el Backtesting, la línea del universo y las curvas B&H QQQ y B&H universo.
- `BuilderPlan` lee la base al elegir el universo (`cargaUniversoMc`, como pages/index.js), una vez por universo; si falla o tras «Regenerar universo», se vuelve a leer. `peticionPorDentro` y `motivoSinPeticion` reciben `universoDatos`. Mientras se lee: «Leyendo de la base el universo (…)…»; con un periodo anterior a 2016: «Con el Nasdaq-100 no se calcula: el universo empieza el 01/01/2016.».
- «Tu dinero» con el Nasdaq-100 sigue diciendo «todavía no»: es la segunda parte.
- Comprobación `plan-por-dentro.js`: con el Nasdaq-100, la petición es la del Backtesting (copia literal del código de runBacktesting) en 18/18 casos; los motivos; y, con un universo de prueba sobre la foto de Degiro, el motor responde con el universo y la pestaña pinta su línea.
- No cambian ni las cifras ni los planes guardados: con «Lista manual» la petición es la de antes (400/400).

## 112. El plan con lista: el Nasdaq-100 en «Tu dinero»

- Segunda parte del Nasdaq-100 en el plan: «Tu dinero» ya se calcula con el universo dinámico (antes: «todavía no»). Fuera `AVISO_LISTA_UNIVERSO`.
- `/api/plan` (`errorCuerpoLista`): con el Nasdaq-100, la petición tiene que ser la del universo del bloque (misma regla y N) y sus valores, las claves de la máscara; con «Lista manual», sin universo y los valores marcados, como antes.
- El ocioso no puede ser un valor del universo del periodo: `motivoListaNoCalculable(plan, simbolosLista)` con los valores de la petición (pantalla y /api/plan) o de los candidatos (motor).
- Sin la fila y la línea «Buy&Hold de la lista (a partes iguales)»: con un universo que cambia cada año no es una alternativa con sentido. Queda Buy&Hold QQQ (y en «La cartera por dentro», el B&H del universo). Decidido por mí; dicho a Sergi.
- Prueba de oro con precios reales (solo lectura, fuera del repo; Capital concentrado, máx. 4, 10.000 €, 2016–2025, sin aportaciones ni impuestos, ocioso en liquidez): EMA20 · ndx_vol_10 (53 valores) 9.672,03 €; EMA20 · ndx_mom_20 (108) 5.109,43 €; SuperTrend 10/3 · ndx_vol_20 (79) 8.858,52 €; SuperTrend 10/3 · ndx_mom_10 (68) 14.332,65 €. «Tu dinero» = «por dentro» en los cuatro (diferencia < 1e-10 €). El cálculo del motor tarda 10–22 s en este equipo (como el Backtesting con el mismo universo).
- Comprobación `plan-tu-dinero-lista.js`: prueba de oro con un universo de prueba sobre la foto (3/3), /api/plan con el Nasdaq-100 (cuadra, sin `ACTIVO`) y sus rechazos, el ocioso dentro del universo, y la pantalla (lee el universo una vez, calcula con su petición y no enseña la lista a partes iguales).
- Con «Lista manual» y con «Una acción» no cambia nada: los planes guardados (4, 6 y 7) dan las mismas cifras.

## 113. Screener: colores estilo Finviz y papel gris

- El screener tiene dos tonos: oscuro (estilo Finviz) y claro (papel gris). Se cambia con el botón «☀ Claro / ☾ Oscuro» de la barra de arriba, que de momento solo cambia el screener. Detalle en docs/screener.md §14.
- Se resalta la fila entera al pasar el ratón; las filas van alternas; los símbolos, en azul.
- Ninguna cifra cambia: solo colores.

## 114. Screener: los filtros arriba, como Finviz

- Los filtros pasan del panel de la izquierda a una rejilla de 5 columnas arriba, con un desplegable de cifras fijas por filtro y «Otra cifra…»; las vistas, en una sola línea. Detalle en docs/screener.md §15.
- `components/BuilderAyuda.js` acepta un nombre en vez del «?» (`contenido`, `estiloBoton`, `soloClic`); sin ellos, igual que antes.
- Ninguna cifra cambia y lo que se guarda en una vista, tampoco.

## 115. Screener: filtros de la EMA 50 y la EMA 20

- Dos filtros nuevos en el piso Técnico, detrás de la EMA 200: «Precio frente a la EMA 50» y «… EMA 20». Detalle en docs/screener.md §16.
- Cambio en la base: `guardar_tecnico_screener` acepta y guarda `ema50` y `ema20` (sql/screener_tecnico_ema.sql, con REVERSIÓN).
- Ninguna cifra de lo que ya había cambia.
- Al pasar el ratón por el nombre de un filtro, su cifra recomendada.

## 116. Screener: desplegable de cifras que se puede editar

- Fuera «Otra cifra…»: en cada cifra del desplegable, ✎ (cambiarla) y papelera (quitarla); abajo, «+ Añadir cifra» y «↺ Las de fábrica». La lista se ordena sola. Detalle en docs/screener.md §17.
- Tus cifras se guardan en tus ajustes (settings.screenerCifras), sin cambios en la base. Ninguna cifra cambia.

## 117. Screener: tooltips del embudo y desplegables en el tono claro

- Cada número del embudo explica en su tooltip por qué no se ven los demás valores (lo que quita cada filtro). Detalle en docs/screener.md §18.
- Los desplegables del navegador siguen el tono de la pantalla (en el claro salían negros). Ninguna cifra cambia.

## 118. Screener: los 11 sectores a la vista y desplegables claros

- Los 11 sectores con casilla: marcados los que se miran, desmarcados y en gris los que se quitan; en el tooltip de los 5 que se quitan por defecto, el motivo. Detalle en docs/screener.md §19.
- Las listas de los desplegables del navegador, con el tono del screener (en el claro seguían negras). Ninguna cifra cambia.

## 119. Screener: sectores quitados, solo en gris

- Los sectores que se quitan salen en gris, sin tachar (pedido por Sergi). Detalle en docs/screener.md §20. Ninguna cifra cambia.

## 120. Screener: pestaña «Custom»

- Encima de la tabla, pestañas «Filtros» (igual) y «Custom»: eliges las columnas en «⚙ Columnas» (casillas por grupos), las ordenas arrastrando la cabecera y ✕ las quita; se guardan con la vista (null = las de los filtros). lib/screener/columnas.js. Sin cambios en la base; ninguna cifra cambia. Detalle en docs/screener.md §21.

## 121. Screener: pestaña «Charts»

- Un minigráfico por valor (velas o línea; diario 6 meses, semanal 2 años, mensual 5 años; EMA 200/50/20 calculadas en diario, la 200 igual a la del filtro; volumen), grandes (4 por fila) o pequeños (6), con la cruz como Finviz, fechas debajo y las cifras de «⚙ Cifras»; se cargan según bajas y se guardan con la vista. lib/screener/graficos.js y components/ScreenerCharts.js. Sin cambios en la base; ninguna cifra cambia. Detalle en docs/screener.md §22.

## 122. Screener: eje de Charts a la izquierda

- Minigráficos con el eje de precios a la izquierda y la leyenda en dos líneas arriba; el tooltip de «Actualizar precios» dice que no se actualizan solos. Detalle en docs/screener.md §23.

## 123. Screener: doble clic para ampliar un gráfico de Charts

- Doble clic en un minigráfico lo amplía (unas 3 veces); un clic o Esc lo cierra; el clic sencillo abre el detalle tras 250 ms. Detalle en docs/screener.md §24.

## 124. Botón «← Atrás» en la barra de arriba

Pedido por Sergi el 11/11.
- A la izquierda de «☀ Claro / ☾ Oscuro», siempre visible. Cada vez que se cambia de sección (menú, logo, enlaces entre pantallas), la app apunta de dónde se venía; «← Atrás» vuelve a la última y la quita. Tooltip «Volver a: Tesis» (o «Aún no hay una sección anterior», atenuado).
- Solo secciones (no las pestañas de dentro: el screener y el Builder ya recuerdan lo suyo), solo atrás (sin adelante), las últimas 20, sin repetir. Pasa por salirDeTesis: con cambios sin guardar, la ventana de siempre.
- lib/navegacion.js (puro: apuntaAtras, vuelveAtras, textoAtras); en pages/index.js, la pila y el efecto sobre sidePanel. No se guarda: al recargar la página empieza vacía.
- Comprobación tesis.js: 21 sitios que cambian de sección (el nuevo pasa por la guardia) y la pila con cuentas a mano.
## 125. Rotación: el motor (sin pantalla)

Primer paso del orden del 11/11 (rotación → Comparar planes → …). Ninguna cifra de la app cambia: nadie lo usa todavía.
- lib/rotacion.js (puro): rotar, momentum, velasDeDecision. En cada decisión (al cierre de la última vela del mes o de la semana), entre los valores que son miembros ese día, pasan el filtro (serie del catálogo; «sin dato» = no pasa) y tienen puntuación (momentum de L velas saltando S, u otra función), se queda con los K de más puntuación (empate: alfabético).
- Opción A (Sergi, 11/11): los que siguen no se tocan; lo vendido y la liquidez se reparten a partes iguales entre los que entran. Con menos de K candidatos, lo que sobra espera en liquidez.
- Decidido por mí: decide con el cierre y opera a la apertura siguiente; la primera decisión, al cierre de la vela anterior al periodo (entra en la apertura del primer día). Cierre al final: vende todo al último cierre con costes. Valor que deja de cotizar: se vende a su último cierre. Filtro de mercado (opcional): se mira en cada decisión; si no es true, todo a liquidez. Venta anticipada (opcional): se mira cada cierre, vende a la apertura siguiente y el dinero espera a la siguiente decisión (gana a la decisión del mismo día).
- Costes: máx(% × importe, mínimo) por orden (como costeOrden del plan) y deslizamiento: compra a precio × (1 + d), venta a precio × (1 − d).
- Comprobación scripts/comprobaciones/rotacion.js (en comunes.sh): 27 casos calculados a mano (rotación A → B → A, costes, mínimo, mercado, filtro, miembros, venta anticipada, opción A con K = 2 de 3, deja de cotizar, menos candidatos que K), PRUEBA DE ORO (K = todos = Buy&Hold a partes iguales sin rebalanceo, con costes, mensual y semanal) y sin mirar al futuro.
- Siguiente: la prueba contra el azar (K valores al azar en las mismas fechas) y la batería del plan de Sergi.
## 126. Rotación: la prueba contra el azar (sin pantalla)

- lib/rotacion.js se parte en prepara (datos alineados y candidatos de cada decisión, una vez) y simula (el dinero, con una función elige); rotar = las dos con «los K primeros». Mismos resultados que en §125 (las mismas comprobaciones).
- azarRotacion: 1.000 copias (semilla fija). Cada copia decide en las MISMAS fechas, entre los MISMOS candidatos, con el mismo mercado, costes, venta anticipada y cierre al final; elige AL AZAR y cambia los mismos que la estrategia: suelta los que ya no son candidatos, suelta al azar tantos como la estrategia soltó ese día por decisión propia («rotados») y rellena al azar hasta K. Así rota igual de a menudo y paga costes parecidos: solo se prueba si el criterio elige mejor que el azar (la idea de «misma frecuencia» del paso 2).
- Percentil del CAGR (% de copias que ganan menos; empates, la mitad) y de la caída (% de copias que caen más).
- Calibración (fuera de comunes.sh, con 60 mercados de precios al azar, 60 valores, 5 años, K = 5, momentum 126 saltando 21, con costes): 0 de 60 con percentil ≥ 95, mediana 56,5. Velocidad: 1.000 copias con 130 valores y 10 años, unos 6 s.
- Comprobación rotacion.js: 11 casos más (rotados a mano, elección al azar a mano, K = 1 con las dos copias posibles calculadas, percentil a mano, K = todos = percentil 50, semilla fija, misma rotación).
## 127. Rotación: la batería del plan de Sergi (veredicto: no pasa ninguna)

- scripts/rotacionBateria.js (solo lectura: precios de la caché con leer_velas y miembros del NDX de universo_miembros, una clase por empresa). `node scripts/rotacionBateria.js [--sims 1000]`, unos 2 minutos; deja salida/rotacion-bateria.json. Es el plan del 09/11, declarado antes de mirar: 10.000 €, diario, opción A, 0,185 € por orden + 0,05 % de deslizamiento, 1.000 copias al azar (semilla 20261111). A (9) mensual L 63/126/252 × K 3/5/10; B (6) L 126/252 saltando 21; C las 3 mejores (mayor CAGR en el peor de los dos periodos) con rebalanceo semanal; D esas 3 con QQQ > SMA 200. E (velas semanales) queda pendiente.
- Referencias (precio sin dividendos): B&H QQQ 23,47 % / 14,30 % (caídas −28,6 / −35,6 %); B&H a partes iguales de los miembros 22,59 % / 9,57 %.
- Resultado (11/11): NINGUNA pasa las 5 reglas. Cerca: A L63 K10 pasa 1–3 (28,14 % p98 / 15,78 % p99; caídas −36,6 / −31,9 %) pero sus vecinas no (regla 4); B L126 saltando 21 K3 (58,09 % p100 / 25,62 % p99) y su versión semanal ganan al azar en los dos periodos pero caen −47,2 % y −46,5 % (el límite es −45,6 %: regla 3), y sus vecinas no pasan. En 2016–2020 casi todas superan al azar (p ≥ 98); en 2021–2025 la mayoría no (p 16–93). El filtro QQQ > SMA 200 baja el CAGR sin bajar la caída.
- Limitaciones: 36 de 207 miembros desde 2015 sin precios en la caché (sobre todo comprados o fusionados: ATVI, CELG, XLNX, CTXS, ESRX, WBA…; están fuera para la estrategia, el azar y el B&H a partes iguales); precios sin dividendos. Saltos raros de la caché revisados (VIP 2021, KDP 2018, INSM, LILAK, ALNY, BATRA): fuera de sus fechas de miembro, no afectan.
## 128. «Comparar planes» (opción A: cada plan tal como está guardado)
- Pedido por Sergi (11/11; boceto bocetos/comparar-planes.html, v2). El botón «Comparar planes» del paso 3 se activa con al menos dos planes guardados (con uno, apagado con «Guarda al menos dos planes para compararlos.»). Cambia la zona de abajo por la comparación (components/ComparaPlanes.js); «← Volver al plan» la cierra, y abrir u otra pestaña, «+ Añadir plan» o «Abrir» también. El plan abierto sigue con sus cambios.
- OPCIÓN A (de Sergi: habrá planes que aportan cada mes y otros que no, y quiere compararlos): cada plan se calcula TAL COMO ESTÁ GUARDADO, con el mismo motor y la misma petición que su pestaña (con lista: planListaCalculable y la petición de «La cartera por dentro», que necesita la estrategia de ahora con la misma regla; si no, la tarjeta dice por qué no se calcula). Los cálculos se comparten con las pestañas (hechos) y se piden a la vez.
- DÓNDE ENGAÑA (lib/builder/comparaPlanes.js): dinero distinto (inicial, aportación o su subida) o periodo distinto → aportado, «Tienes al final», impuestos y comisiones en gris con ⚠ y su motivo al pasar el ratón; periodo distinto → también CAGR del plan, TIR y peor caída; los tramos 2016–2020 y 2021–2025 se comparan siempre («—» si el plan no cubre el tramo). Impuestos o comisión distintos: solo el aviso. Arriba, un aviso amarillo por cosa que no coincide, con qué tiene cada plan. La ★, solo en filas que se comparan.
- Cada tarjeta: nombre, estrategia · dónde · ocioso, periodo y dinero (en amarillo si no coinciden), «Abrir» y «⧉» (duplicar), las cifras, Buy&Hold QQQ y SPY con el MISMO dinero y periodo del plan (CAGR y los puntos que les saca) y la línea de la prueba del paso 2 de su estrategia. Fichas para elegir hasta 4 planes y para quitar o poner QQQ y SPY (pedido por Sergi); recordado en este navegador (builder_comparar), con la escala Log/Normal.
- Gráfico «Plan a plan»: «Crecimiento de 100 €» (VL × 100; último punto tras la venta final: 100 × (1 + CAGR)^años; por defecto si el dinero o el periodo no coinciden) o «Tu dinero en €» (QQQ y SPY solo si todos meten el mismo dinero en el mismo periodo; si no, un aviso). Debajo, «Año a año» con una columna por plan y por referencia (las referencias, del plan que empieza antes).
- Con los dos tonos del screener (lib/screener/colores.js): el botón «☀ Claro / ☾ Oscuro» llega al Builder (prop tema) y cambia esta pantalla; su tooltip dice ahora «el Screener y «Comparar planes»». El resto del paso 3 sigue oscuro.
- /api/plan devuelve también el VL de QQQ y SPY en curvas (antes solo su patrimonio). Ninguna cifra cambia: cifrasPlan idéntico con y sin él (comprobado).
- Comprobación nueva scripts/comprobaciones/comparar-planes.js (en comunes.sh): cuentas a mano con el motor (final 10.694,29 €, crecimiento 106,94 € = 100 × (1 + CAGR)^años, QQQ plano en 100), qué se compara, y la pantalla montada (tarjetas, avisos, ★, fichas, QQQ/SPY, modos, «Volver al plan», «Abrir» con la pregunta de cambios sin guardar, tono claro). planes-pantalla.js: el botón ya no dice «Próximamente».
## 129. Supabase LOCAL: la app y los scripts contra la base de este PC
- Por qué (12/11): el proyecto de la nube quedó restringido por exceso de transferencia (5,83 de 5 GB del plan gratuito; la API da 402 hasta el 22/11). Sergi no quiere pagar y solo usa la app en este PC: la base pasa a Supabase LOCAL (CLI + Docker Desktop sobre WSL2, limitado a 3 GB en %USERPROFILE%\.wslconfig). La app de inglés sigue en la nube y no se toca. Nada de la nube se pausa ni se borra sin el OK explícito de Sergi.
- Migración (paso 3, sin tocar la nube): copia exacta de la nube en solo lectura (texto de cada fila con extra_float_digits = 1, md5 por tandas) y estructura fina leída por SQL; la estructura se recrea con un generador y se comprueba con las MISMAS consultas en local (14 apartados iguales: columnas, tablas, secuencias, funciones, 117 restricciones, 77 índices, disparadores, 61 políticas, permisos…); los datos, 34 tablas y 3.152.418 filas iguales por recuento y md5. Los scripts y la copia están fuera del repo (Documentos\TradingSimulator_copias\nube_20261112). Faltan los 5 archivos de las tesis (la API de almacenamiento de la nube da 402): solo sus filas.
- Supabase local: carpeta C:\Users\Usuario\TradingSimulator_local (fuera del repo), `npx supabase@3.1.0 start -x imgproxy,mailpit,supavisor,vector,logflare,studio,realtime,edge-runtime`; en config.toml apagados realtime, studio, local_smtp, storage.vector, edge_runtime y analytics. Firma de sesiones ES256 (signing_keys.json, `supabase gen signing-key --algorithm ES256`), como la nube: lib/verificaJwt.js no cambia. postgres-meta v0.100.0 suelto (contenedor supabase_meta_TradingSimulator_local, 127.0.0.1:54325, entra como postgres): responde como la Management API (mismo JSON, extra_float_digits = 0).
- .env.local apunta a http://127.0.0.1:54321 con la clave publishable local; SUPABASE_SQL_URL = postgres-meta local; SUPABASE_SERVICE_ROLE_KEY local; NEXT_PUBLIC_SKIP_AUTH=false (en local hace falta iniciar sesión: sin sesión, el RLS no deja ver nada). El de la nube, tal cual, en .env.nube.local (fuera de git): volver atrás = restaurarlo y rehacer la app.
- Código: lib/supabase.js acepta también http://127.0.0.1 y http://localhost (esUrlSupabase; antes solo https). scripts/sqlDestino.js decide a dónde va el SQL de los scripts (local si hay SUPABASE_SQL_URL; si no, la Management API); backup.js, guardian/lecturaBd.js, llenaCachePrecios.js y universoNasdaq100.js solo cambian la línea del fetch y leeToken/leeRef (en local devuelven «local»). tesisSeguridad.js lee en local la clave de servicio de .env.local. .claude/launch.json: «Next.js Start» (next start, la app en modo normal: ~0,07 GB frente a ~0,7 en desarrollo).
- Comprobado en local con la sesión de Sergi: sus datos se ven; planes 6 y 7 idénticos a la referencia (75.123 € y 64.625 €); el plan 4 da 198.125 € porque Sergi lo guardó el 10/11 con 0,185 € por orden: con 0,37 € (la de la referencia) da 197.917 €, CAGR 24,55 %, TIR 22,98 %, −31,77 %, 39.785 €, 165 €, 446 órdenes, B&H AAPL 202.153 € (24,10 %), idéntico. Backtesting R1–R3 idénticos (ref-backtesting.js con la base local). comunes.sh en verde en local.

## 130. Copias de seguridad (parte 1): la copia DIARIA de la base local
- Por qué (12/11): desde §129 los datos viven solo en este PC; GitHub solo tiene el código (y es público: los datos no pueden ir allí). Diseño aprobado por Sergi: copia diaria en el disco del PC (14 últimas) + cada 15 días una ventana que pide el USB (6 últimas, parte 2) + restaurar con doble clic y prueba de restauración (parte 3).
- scripts/copias/copiaDiaria.js: si el contenedor de la base está encendido y aún no hay copia de hoy (día del PC), copia a Documentos\TradingSimulator_copias\diarias\AAAA-MM-DD\ (fuera del repo y de OneDrive). `--forzar` sustituye la de hoy; COPIAS_RAIZ cambia la carpeta (pruebas). Si la base no se encendió, no hace nada: los datos no han cambiado.
- Qué guarda: base.dump = pg_dump -Fc de TODA la base (public, auth, storage y lo de Supabase; al restaurar se elige la parte); almacenamiento/ = los archivos subidos (volumen /mnt del contenedor de storage); config/ = .env.local, config.toml y signing_keys.json de Supabase local; CLAUDE.local.md y bocetos/. ~57 MB, ~13 s.
- Fiable: el volcado y el recuento de filas salen de la MISMA foto (transacción REPEATABLE READ con pg_export_snapshot y pg_dump --snapshot), aunque la app escriba mientras. Se comprueba que pg_restore -l lee el volcado y que trae datos de cada tabla contada; manifiesto.json con filas de cada tabla (public, auth, storage) y sha256 de cada archivo, releído tras escribir. Se escribe en «AAAA-MM-DD.enCurso» y solo se renombra al final: una copia a medias nunca cuenta. Poda: 14 completas; restos .enCurso de otros días, fuera. Registro de una línea por intento en diarias\_registro.txt y último resultado en diarias\_estado.json (lo leerá la ventana del USB).
- Sola y sin ventana: tarea de Windows «TradingSimulator - copia diaria» (scripts/copias/instalaTarea.ps1, del usuario, sin administrador; `-Quitar` la quita): al iniciar sesión (+5 min, para que arranque Docker) y cada hora; lanza wscript con copiaDiaria.vbs (oculto). Comprobado: la tarea corrió (resultado 0) e hizo la copia del 12/11 (3.152.588 filas en 70 tablas, 21 archivos); segunda pasada del día, nada; poda con 16 copias falsas → quedan 14.
- Sin cambios en la app ni en la base: no se lanzó comunes.sh (la app de Sergi estaba encendida con next start y el build de comunes.sh la habría pisado; ningún archivo que la app ejecute cambia).
- Sin cifrar (decisión de Sergi): lleva claves en claro (user_settings, .env.local) y la cartera real; nunca dentro del repo.

## 131. Copias de seguridad (parte 2): cada 15 días, al USB
- Diseño aprobado por Sergi (12/11): no se copia sola al USB; cada 15 días sale una ventana propia «Conecta el USB y pulsa Copiar», con «Recordar mañana». En el USB, las 6 últimas, más el código entero y la guía para montarlo todo en un PC nuevo.
- scripts/copias/copiaUsb.js (estado | unidades | marcar <unidad> | copiar | recordar). Unidades USB = particiones con letra de discos con BusType USB y tamaño > 0 (Get-Partition/Get-Disk/Get-Volume). USB MARCADO: la primera vez se elige y se deja en su raíz TradingSimulator_USB_COPIAS.json con un id aleatorio, guardado también en Documentos\TradingSimulator_copias\_usb.json; solo se copia en la unidad con ESE id (nunca en otro pendrive). Toca = hay copia diaria y han pasado ≥ 15 días desde la última al USB (o ninguna) y no hay «Recordar mañana» para hoy.
- «copiar»: comprueba la última copia diaria del PC con su manifiesto (sha256), mira el sitio libre (copia + 600 MB), la pasa a USB:\TradingSimulator_copias\AAAA-MM-DD (vía .enCurso) y la vuelve a comprobar archivo a archivo en el USB (si ya estaba, solo la comprueba); git bundle de HEAD + ramas + etiquetas en codigo\repo.bundle (solo si cambió el último commit, anotado en codigo\commit.txt; `git bundle verify`); copia LEEME_RESTAURAR.txt (en scripts/copias/, sin secretos); poda a 6; registro en el USB y en el PC.
- Ventana scripts/copias/avisoUsb.ps1 (WinForms, UTF-8 con BOM para PowerShell 5.1): título, frase con la última copia en el USB, elección del USB la primera vez (desplegable + «Actualizar»), cuadro con los pasos, «Copiar» / «Recordar mañana» → «Cerrar». Lee la salida de node con ReadLineAsync sondeado por un temporizador (sin manejadores en otros hilos). Una sola ventana a la vez (mutex). Con -SiToca solo se abre si toca, y cerrarla con la X sin copiar = «Recordar mañana». -Captura/-PulsaCopiar solo para comprobarla (dibuja la ventana en un PNG).
- Lanzada sin consola por avisoUsb.vbs: cada hora tras la copia diaria (copiaDiaria.vbs, sin esperarla) y con el acceso directo «Copiar al USB ahora» que instalaTarea.ps1 deja en Documentos\TradingSimulator_copias.
- Comprobado con un USB de mentira (COPIAS_USB_PRUEBA): sin elegir → no copia; marcar + copiar 57 MB + código (~17 s la primera vez, 3 s si ya está); el código se clona desde el bundle y da el mismo commit; copia del USB estropeada → FALLO; otro USB con otra marca → «No encuentro tu USB»; poda a 6 y fuera restos .enCurso; 14 días no toca, 15 sí; «Recordar mañana» lo calla; la ventana en sus dos estados y pulsando «Copiar» de punta a punta (capturas). Falta que Sergi lo haga con su USB.

## 132. Copias de seguridad: destino LIBRE (USB o cualquier carpeta)
- Pedido por Sergi (12/11): no quiere un único USB marcado. Fuera la marca (TradingSimulator_USB_COPIAS.json y «marcar»). copiaUsb.js: `revisa <carpeta>` y `copiar <carpeta>`; la copia va a <carpeta>\TradingSimulator_copias (si la elegida ya se llama así, esa misma); solo se borra dentro de ella (6 últimas, restos .enCurso), nada más de la carpeta.
- Avisos (revisa): MISMO DISCO FÍSICO que el sistema (Get-Partition: disco de la letra = disco de %SystemDrive%) → se puede, pero no protege si el disco falla y NO cuenta para el aviso de los 15 días; OneDrive en la ruta → se sube a la nube sin cifrar. Prohibido: dentro de la carpeta de las copias diarias y dentro del repositorio (público).
- _usb.json guarda ultimoDestino (la ventana lo propone primero, «(la última vez)»), y ultimaCopiaUsb/De/En solo con copias fuera del disco del PC.
- Ventana: «Dónde guardarla:» con la última vez, los USB conectados y «Otra carpeta…» (FolderBrowserDialog); debajo, en gris «Se guardará en … · N GB libres» o en ámbar los avisos, en rojo lo prohibido (Copiar desactivado). En modo comprobación (-Captura) no usa el mutex, para no chocar con una ventana real abierta. Arreglado: en PowerShell 5.1 «[]» de ConvertFrom-Json da un elemento vacío (sin USB conectado fallaba).
- Comprobado (scratchpad, 15/15): mismo disco copia con aviso y no cuenta; recuerda el destino; otro disco (COPIAS_OTRO_DISCO=1) cuenta; no anida TradingSimulator_copias; prohibidos repo, diarias y carpeta inexistente; detecta OneDrive; copia estropeada → FALLO; poda a 6 sin tocar otros archivos; el código se clona desde el destino; 15/14 días y «Recordar mañana». Ventana capturada pulsando «Copiar» y con una carpeta del mismo disco.

## 133. Copias de seguridad (parte 3): restaurar, con prueba de restauración real
- scripts/copias/restaurar.js `<copia> --prueba | --de-verdad` y `listar [carpeta]`. Ventana restaurarCopia.ps1 (acceso directo «Restaurar copia» en Documentos\TradingSimulator_copias, por restaurarCopia.vbs): lista las copias del PC, las «antes de restaurar» y las de un USB o carpeta («Buscar copias…»); «Probar (sin tocar nada)»; «Restaurar…» pide confirmación en la misma ventana (título rojo, «Sí, restaurar» / «Cancelar»).
- QUÉ SE RESTAURA: todo public (estructura, datos, permisos, políticas, funciones, disparadores, sus permisos por defecto y el disparador de eventos ensure_rls), los datos de auth.users, auth.identities, storage.buckets y storage.objects, y los archivos subidos (volumen /mnt del contenedor de storage, vaciado antes). NO las piezas internas de Supabase. Las sesiones se borran (TRUNCATE auth.users CASCADE): hay que volver a iniciar sesión.
- Cómo: lista de entradas del volcado (pg_restore -l, filtrada: esquema public + TABLE DATA de esas 4 tablas) → SQL (pg_restore -L -f) precedido de: session_replication_role = replica, DROP EVENT TRIGGER ensure_rls, borrar tablas/vistas/secuencias/rutinas/tipos de public (no los de extensiones; el esquema, su dueño y su ACL se quedan), TRUNCATE de las 4 tablas, y QUITAR los permisos por defecto de public (si no, cada función creada recibe además los permisos por defecto —p. ej. a anon— y no queda igual que la copia; el volcado los vuelve a poner al final). Todo en UNA transacción (psql -1, ON_ERROR_STOP) como supabase_admin; ensure_rls se crea al final con SET ROLE postgres (Supabase no deja que un superusuario cree un disparador de eventos con función de postgres: «Superuser owned event trigger must execute a superuser owned function», lo mismo que en §129). --de-verdad antes guarda cómo está todo en Documentos\TradingSimulator_copias\antes_de_restaurar\<fecha_hora> (copiaDiaria.js exporta copia(dia, final); al requerirlo no copia) y al final compara filas con el manifiesto.
- PRUEBA DE RESTAURACIÓN (--prueba, ~80 s, no toca la base): crea la base «restauracion_prueba» en el mismo Postgres; 1) pg_restore ENTERO → las 70 tablas (public, auth, storage) con las filas del manifiesto; 2) le aplica el procedimiento de --de-verdad → 35 tablas con las filas del manifiesto, ensure_rls activo y `pg_dump -s -n public` IDÉNTICO al de antes; además, informativo, igual al de la base de ahora; 3) la borra. Hecha el 12/11 con la copia del día: OK (70 tablas, 3.152.588 filas; 394 piezas; estructura igual a la base actual). También por la ventana (capturas).
- --de-verdad NO se ha lanzado contra la base real (no hacía falta: es el mismo procedimiento probado en la base aparte, y la base real no se toca sin motivo). LEEME_RESTAURAR.txt, punto 4, con los comandos.

## 134. Lanzador de doble clic: «Trading Simulator» y «Parar Trading Simulator»
- scripts/lanzador/lanzador.js `arrancar [--sin-navegador] | parar | estado`; ventana.ps1 (progreso, se cierra sola a los 4 s si sale bien; mutex); lanzador.vbs (sin consola); instala.ps1 crea en el Escritorio «Trading Simulator» y «Parar Trading Simulator».
- arrancar: Docker (docker desktop start --detach o Docker Desktop.exe; espera hasta 4 min a docker info) → Supabase (npx supabase@3.1.0 start -x … en %USERPROFILE%\TradingSimulator_local, si la base no está o no responde 127.0.0.1:54321/rest/v1/) → postgres-meta (docker start; si falla, solo aviso) → la app: si el 3000 no escucha, `npm run build` cuando hace falta y `next start` suelto y oculto (registro en %TEMP%\trading-simulator-app.log), espera a que responda → abre http://localhost:3000. Lo encendido se deja tal cual (se puede pulsar dos veces).
- ¿Recompilar? Si no hay .next/BUILD_ID, si .env.local es más nuevo (las NEXT_PUBLIC se graban al compilar) o si un commit desde la compilación tocó archivos de la app (fuera scripts/, docs/, sql/, bocetos/, .claude/, *.md). El gancho de versión cambia pages/index.js en cada commit: si solo cambió esa línea, no cuenta (el número de versión de la app puede ir algo atrás). Commits desde la compilación: exactos si la hizo el lanzador (.next/_lanzador_commit.txt), si no por la hora de BUILD_ID.
- parar: copia diaria si aún no hay de hoy → para la app (solo el proceso del 3000 si es el next de este proyecto: taskkill /T) → postgres-meta (antes que supabase stop, §129) → supabase stop (los datos se quedan en los volúmenes) → docker desktop stop (libera la memoria de WSL).
- Comprobado: estado y arrancar con todo encendido (ventana capturada). Docker Desktop sigue en el arranque de Windows (HKCU\…\Run).

## 135. «Comparar planes»: tarjetas plegables y sin cabecera de pasos ni pestañas
- Pedido por Sergi al ver §128 en local (12/11). Boceto bocetos/comparar-planes-v3.html con tres opciones (A tarjetas plegables, B cifras al lado, C pestañas); Sergi eligió la A.
- Al comparar (components/BuilderPlan.js), no salen la cabecera «1 Crear · 2 Probar · 3 Convertirla en plan» (es de la estrategia) ni la fila de pestañas de planes: los planes se eligen solo con los círculos de «Planes (hasta 4)». Si falla la lectura de los planes, su aviso rojo sí sale. «← Volver al plan» las devuelve.
- components/ComparaPlanes.js: «Cifras de cada plan» con «Ocultar ▲» / «Mostrar todas las cifras ▼». Plegado: una línea por plan (círculo, nombre, periodo · dinero; la prueba del paso 2 en su tooltip) con «Tienes al final», «CAGR del plan» y «Peor caída» (las mismas cifras, ⚠ y ★ que su tarjeta), «frente a QQQ/SPY» en puntos (solo las marcadas) y «Abrir» / ⧉; el gráfico pasa de 330 a 470 px. «plegado» se recuerda en este navegador con lo demás (CLAVE_COMPARAR).
- Ninguna cifra cambia (solo pantalla). Comprobación: scripts/comprobaciones/comparar-planes.js (§135: sin cabecera ni pestañas al comparar, plegar y desplegar, mismas cifras).

## 136. Lanzador: postgres-meta se rehace solo si la red de Supabase es nueva
- Visto el 12/11: `supabase stop` borra la red supabase_network_TradingSimulator_local y `supabase start` crea otra con el mismo nombre; el contenedor suelto de postgres-meta seguía apuntando a la vieja y `docker start` fallaba («network … not found»). El lanzador solo avisaba y `npm run backup` y los scripts de SQL fallaban («fetch failed»). La app y la copia diaria no lo usan.
- scripts/lanzador/lanzador.js: enciendeMeta() hace `docker start`; si falla (o no existe el contenedor), `docker rm -f` y `docker run` con la configuración de §129 (la misma de LEEME_RESTAURAR.txt; no guarda datos). Orden nueva `node scripts/lanzador/lanzador.js meta` (solo postgres-meta).
- Comprobado con la red rota a propósito (red temporal borrada): rehecho; ya encendido: «ya»; apagado: «encendido»; sin contenedor: rehecho. Después responde a SQL y `npm run backup` va bien. Sin comunes.sh: no cambia nada de la app.

## 137. «Comparar planes»: avisos en los tooltips del ⚠ y «CAGR Buy&Hold» con sus cuentas
- Pedido por Sergi al ver §135 (12/11, con captura). Sin la franja amarilla de arriba: cada aviso va en el tooltip del ⚠ de sus cifras (avisoCelda de lib/builder/comparaPlanes.js): «No meten el mismo dinero» en aportado, final, impuestos y comisiones; «No tienen el mismo periodo» en esas y en CAGR, TIR y caída; «No tienen los mismos impuestos o comisiones» en impuestos y comisiones, que llevan ⚠ aunque el dinero y el periodo coincidan (siguen comparándose). Los tramos, nunca.
- Benchmarks: la fila se llama «CAGR Buy&Hold QQQ/SPY» (plegado: «CAGR frente a QQQ/SPY»); su tooltip (textoRef) dice qué es (comprar el primer día y con cada aportación, sin vender hasta el último, con el mismo dinero, periodo, impuestos y comisiones del plan), con cuánto acabarías, su CAGR y el del plan, y la resta de los puntos con tres decimales para que cuadre con calculadora (20,537 % − 17,454 % = +3,08). La línea de encima, «Sin estrategia, con tu mismo dinero y periodo» con «?».
- Ninguna cifra cambia. Comprobación: comparar-planes.js (§137: sin franja, tooltips del ⚠, textoRef calculado a mano).

## 138. Lanzador: esperar a la base cuando Docker la enciende sola
- Visto por Sergi el 13/11 al encender el PC: «Supabase no arrancó: supabase start is already running. supabase_db… is not ready». El PC se había apagado sin «Parar»: Docker vuelve a encender solo los contenedores de Supabase (unless-stopped); la base aún arrancaba, el lanzador no la vio lista y lanzó `supabase start`, que falló.
- scripts/lanzador/lanzador.js: si el contenedor de la base está encendido pero no responde, espera hasta 3 minutos sin lanzar `supabase start`; si `supabase start` dice «already running», también espera. responde() solo cuenta una respuesta < 500 (antes un 503 de Supabase arrancando contaba como lista).
- Comprobado: rest parado 25 s (503) y kong parado 25 s (puerta cerrada): espera y termina bien. Sin comunes.sh: no cambia nada de la app.

## 139. El camino nuevo, parte 1: cabeceras de estrategia y de plan, y «Usar en un plan»
Decidido por Sergi el 13/11 (boceto bocetos/camino-completo.html, opción A «Dos talleres»): una estrategia tiene DOS pasos («1 Crear · 2 Validar») y un plan ya no es el paso 3 de ninguna estrategia (un plan puede tener una lista, varios bloques o pesos). Plan = Cartera + Tu dinero. Esta parte solo cambia cabeceras y nombres; ninguna cifra cambia y nada de lo guardado cambia.
- components/BuilderPanel.js, CabeceraPasos: ruta «Estrategias › <estrategia>» (fuera «Builder › Mi trabajo»); con zona="plan", «Planes › <nombre del plan>» y SIN pasos. La primera palabra vuelve a la lista (onVolver('miTrabajo'); sigue con data-ruta="mi-trabajo"). Pasos: PASOS_ESTRATEGIA (2). Botón «Usar en un plan» (data-boton="usar-en-plan"; onUsar, usarMotivo): hace lo que hacía el paso 3 (abre el plan de la estrategia o prepara uno nuevo sin guardar). extra: lo que va delante de los pasos. La barra de tres cajas de la portada (BarraPasos, PASOS) no se toca todavía: se va con las portadas nuevas.
- components/BuilderEditor.js: el TÍTULO es el nombre de la estrategia (el mismo input id="nombre-estrategia", sin borde, con ✎), con «Velas» y la versión al lado, en la fila fija de arriba (se ve en las tres pestañas). Fuera el rótulo «Paso 1 · Crear la estrategia» y la tarjeta «Nombre de la estrategia» (su nota larga, al tooltip de «Velas»). «Volver a los guardados» → «Descartar cambios»; «Guardar en la estrategia» → «Guardar»; «Guardar y pasar al paso 2» → «Guardar y validar ›». «Usar en un plan» pasa por la misma guardia de cambios sin guardar; desactivado en una estrategia nueva (sin guardar) o semanal, con el motivo en el tooltip.
- components/BuilderAzar.js: la «Guía: cómo se prueba una estrategia» pasa aquí (delante de los pasos; se abre sin perder lo que hay en pantalla; desactivada con una prueba en marcha). components/BuilderAzarResultado.js: «Paso 3 · Convertirla en plan» → «Usar en un plan».
- components/BuilderPlan.js: cabecera con zona="plan" y el nombre de la pestaña activa (nombreDe(actual)); «Abrir la estrategia ›» bajo el desplegable de la estrategia del bloque (lo que hacía el círculo 1; no sale si la estrategia está borrada). A validar se sigue yendo con «Probarla ahora» / «Ver la prueba».
- Textos: lib/builder/misListas.js («Qué toca ahora»: «Usar en un plan»), components/BuilderSenales.js («Guardar»), components/BuilderCodigo.js («← Estrategias»).
- Comprobaciones: planes-pantalla.js (cabecera de estrategia y de plan), planes-montaje.js (la ruta del plan es su nombre, sin pasos), borrar.js y version-paso2.js (5 nuevas: título = nombre, ruta, botones, «Usar en un plan» con cambios pregunta y, al salir sin guardar, abre el plan).
- Pendiente de las partes siguientes: menú agrupado y portadas de Estrategias y de Planes (entonces «Planes ›» llevará a su portada y «Usar en un plan» tendrá su desplegable); «Cartera» en filas con el ocioso dentro del bloque; bloque «Con pesos»; varios bloques.

## 140. El camino nuevo, parte 2: menú agrupado y portadas de Estrategias y de Planes
Boceto bocetos/camino-completo.html, opción A, pantallas 1 y 3. Ninguna cifra cambia y nada de lo guardado cambia.
- pages/index.js, el menú lateral: agrupado por el camino, con un rótulo por grupo (al plegarse, una raya): INVESTIGAR (Tesis, Screener, Watchlist, Fundamentals) · CREAR (Estrategias, Planes) · SEGUIR (TradeLog, Risk Mgmt, Alertas) · POR TRASLADAR (Backtesting, Optimización, Editor, Backtest de un valor). «Estrategias» y «Planes» abren el mismo panel (sidePanel 'builder') en su portada: builderIr ({ zona, n }) se lo pide a BuilderPanel y builderZona (onZona) dice cuál marcar. Pasan por salirDeTesis (preguntan si hay cambios sin guardar) y, a diferencia de antes, pulsarlas estando dentro de una estrategia o de un plan vuelve a la portada. Cada botón lleva data-menu-item.
- components/BuilderPanel.js: dos portadas (zona). ESTRATEGIAS: la lista de siempre («Mi trabajo») con el título «Estrategias»; fuera el título «Builder», la barra de tres cajas y la guía (está en Validar, §139); «Backtest de un valor» queda como enlace junto a «Nueva estrategia». PLANES (nueva): los planes guardados, con «Cartera» («100 % · «estrategia» en AAPL / una lista de N valores / el Nasdaq-100»), «Tu dinero» y «Periodo» (textoDinero y textoPeriodo de lib/builder/comparaPlanes.js), buscador con ✕, «Abrir», «+ Nuevo plan» y «Comparar planes» (con dos o más). Las cifras de cada plan no salen aquí todavía: se calculan al abrirlo o al comparar. «Estrategias ›» y «Planes ›» de la cabecera vuelven cada una a su portada (alVolver(cierra, zona)). Props nuevas: zonaInicial (pruebas), ir, onZona.
- components/BuilderPlan.js: props nuevo («+ Nuevo plan»: entra con un plan nuevo sin guardar aunque haya planes) y comparar (entra comparando). Las pestañas de planes siguen dentro de la pantalla del plan, por ahora.
- Comprobaciones: planes-montaje.js entra al plan por la portada de Planes (antes, por la barra de tres cajas) y tiene 6 nuevas (cartera y dinero de cada fila, «+ Nuevo plan», «Comparar planes», la portada de Estrategias sin barra, «Planes» del menú).
- Pendiente: cifras en la portada de Planes (final, CAGR, peor caída) y casillas para comparar; duplicar y borrar desde la portada; quitar las pestañas de planes; desplegable de «Usar en un plan»; «Cartera» en filas con el ocioso dentro del bloque; bloque «Con pesos»; varios bloques.

## 141. Portada de Planes: las cifras de cada plan y las casillas para comparar
Boceto bocetos/camino-completo.html, opción A, pantalla 3. Ninguna cifra cambia: son las de la pantalla del plan y de «Comparar planes».
- components/BuilderPanel.js: columnas «Tienes al final», «CAGR del plan», «Peor caída» y «Frente a B&H QQQ» (puntos de CAGR). Se calculan con el plan tal como está guardado, por /api/plan con curvas (cifrasComparacion de lib/builder/comparaPlanes.js: el mismo camino que «Comparar planes»), uno detrás de otro y solo con la portada a la vista; se recuerdan mientras el plan no cambie (cacheCifras, por el JSON del plan). Mientras llega, «…»; si falla, «—» con el motivo en el tooltip. Con una lista de valores no se calculan aquí (su petición es la de «La cartera por dentro»): la celda dice «al abrirlo».
- Casilla por plan (hasta 4, MAX_COMPARAR) y «Comparar los marcados (N)», encendido con dos o más. Los marcados son los que recuerda «Comparar planes» en el navegador (CLAVE_COMPARAR): se leen al entrar y se escriben al pulsar el botón; la pantalla de comparar entra con ellos.
- Comprobaciones: planes-montaje.js (3 nuevas). Comprobado en la app con los planes guardados: las cifras de la portada son las de cada plan abierto.
- Pendiente: cifras de los planes con lista en la portada; duplicar y borrar desde la portada; quitar las pestañas de planes; desplegable de «Usar en un plan».

## 142. El camino nuevo, parte 3: «Cartera» en filas y el dinero ocioso dentro del bloque
Plan = Cartera + Tu dinero (decisión de Sergi del 13/11; boceto bocetos/camino-completo.html, opción A, pantalla 4). Solo cambia DÓNDE se pinta cada cosa en la columna izquierda del plan: el plan guardado no cambia (el ocioso, «aportacionDentro» y el apalancamiento ya eran de la pieza) y ninguna cifra cambia.
- components/BuilderPlan.js, tarjeta «Cartera · en qué se invierte» (antes «Bloques»; sigue con data-tarjeta="bloques"): una barra con el reparto (hoy, un solo color al 100 %) y el bloque como una FILA que se pliega (data-fila-bloque; bloqueAbierto, solo en pantalla): «100 % · Estrategia · <nombre>» y, debajo, «en AAPL / una lista de N valores / el Nasdaq-100 · ocioso en <dónde>». Dentro del bloque, además de lo de siempre (estrategia, dónde se aplica, reparto y filtros con lista): «Dinero ocioso · mientras no hay señal, espera en», «Si llega una aportación con la operación abierta» (solo con una acción) y «Apalancamiento». Fuera: el rótulo «Bloque 1», «Parte de tu dinero» (el 100 % va en la fila), el desplegable apagado «Modo de asignación · Solo con listas» y el botón apagado «+ Añadir bloque» (volverá cuando un plan admita varios bloques).
- «Tu dinero · cuánto, cuándo y costes»: periodo, dinero inicial, aportación, impuestos y comisión.
- lib/builder/planPantalla.js: AYUDA_PLAN.cartera (el «?» de «Cartera»).
- Comprobaciones: planes-montaje.js (5 nuevas).
- Pendiente: bloque «Con pesos» (el motor de «pesos con reglas»), varios bloques por plan y «Volver al reparto entre bloques».

## 143. Pantalla del plan: las dos columnas se desplazan por separado
Pedido por Sergi al ver V9.1204: al llegar con la rueda al final de la columna de ajustes, seguía moviéndose la página (la columna de resultados no tenía barra propia: se desplazaba la página entera, §50). Solo cambia el desplazamiento; ninguna cifra ni nada guardado cambia.
- components/BuilderPlan.js (solo CSS y tres clases): en escritorio (≥ 1000 px) y con el plan abierto, la página (.bp-pagina con un hijo .bp-cols) NO se desplaza (overflow oculto, en columna); la ruta, las pestañas de planes y los avisos quedan fijos arriba, y las columnas .bp-izq (Cartera + Tu dinero) y .bp-der (cifras, gráfico, tablas) ocupan el alto que queda, cada una con su barra y con overscroll-behavior: contain. La columna izquierda deja de ser «sticky» (ya no hace falta).
- Al comparar planes o sin ningún plan abierto no hay .bp-cols: se desplaza la página, como antes. En pantallas estrechas (< 1000 px), nada fijo, como antes.
- Comprobado en la app (plan con «Una acción», ventana de 1400 × 800): la página no se desplaza; con la rueda hasta el final de cada columna, la otra no se mueve.

## 144. Plan: un solo selector de valores (sin «Una acción / Una lista»)
Decidido por Sergi el 14/11: el plan no distingue entre un valor y varios; se marcan uno o varios, como en el Backtesting. Primera parte de «el plan manda sobre la estrategia» (después: velas del plan y filtros con el catálogo). Lo guardado NO cambia de formato y ningún plan guardado cambia de cifras.
- components/BuilderPlan.js: fuera el interruptor «Una acción / Una lista» y el buscador «Acción». Siempre se ve el selector del Backtesting (PanelUniverso + SelectorValores) bajo «Valores · dónde se aplica». Con un plan de una acción enseña la lista manual con su único valor (listaDeAccion).
- Qué se guarda (ponValores): con UN valor de la lista manual y sin filtros encendidos → el plan de «una acción» de siempre (donde 'accion', activo); con varios, con el Nasdaq-100 o con algún filtro encendido → el de lista (donde 'lista'). Se decide solo al tocar valores, universo o filtros: un plan guardado se abre tal como está.
- «Reparto entre los valores» solo con varios valores o con el Nasdaq-100. «Si llega una aportación…» sigue solo con el plan de una acción.
- Los filtros (el panel del Backtesting) se ven también con un valor; al encender uno, ese valor se calcula como una lista de uno (como antes con «Una lista» y un valor) y una línea lo dice: sin «Compra más acción» ni apalancamiento por ahora.
- El selector enseña la Watchlist y, además, los valores marcados que no estén en ella y, al escribir en el buscador, los de los precios guardados (lo que ofrecía el buscador «Acción»): watchlistPlan. La pieza SelectorValores no se toca.
- lib/builder/planPantalla.js: el «?» de «Valores · dónde se aplica». lib/planes/lista.js: el error sin valores dice «marca al menos un valor.».
- Comprobaciones: plan-lista.js (pantalla y montaje rehechos para el selector único) y planes-pantalla.js.
- Pendiente (apuntado): demostrar con precios reales que una lista de un valor da lo mismo que «una acción» con ocioso e impuestos, para retirar una de las dos calculadoras; apalancamiento y «Compra más acción» con varios valores.

## 145. Plan: velas diarias o semanales (con un valor)
Decidido por Sergi el 14/11 («el plan manda sobre la estrategia», parte 2): el plan elige con qué velas calcula la estrategia. De entrada, las de la estrategia; si el plan pone otras, TODOS sus indicadores, señales y stops se calculan con las del plan. La estrategia guardada no cambia. Sin cambiar las velas, ningún plan cambia de cifras (los guardados llevan `velas: 'diarias'`).
- lib/planes/estrategia.js: `velas` de la pieza admite 'diarias' y 'semanales' (VELAS_PLAN, velasDePieza). operacionesDe, con semanales: las semanas se hacen con las diarias cerradas HASTA el último día del plan (semanalesDesdeDiarias; también las de los índices de la regla), mismo intérprete del paso 1 con intervalo 'semanal', y cada operación se sitúa en su DÍA (enSuDia / diaDeLaSemana), porque el dinero del plan se lleva día a día:
  - al precio de apertura de la semana → la primera sesión, a su apertura;
  - compra «al cierre» de la vela de la señal → la última sesión, a su cierre;
  - a un nivel (orden de compra o stop) → la primera sesión cuyo rango contiene ese precio; si queda en el hueco entre dos sesiones, la que abre al otro lado, a SU apertura (regla de lib/precioEnVela.js: un precio tiene que haber existido en su vela).
  Lo demás (ocioso, aportaciones, impuestos, apalancamiento, valoración diaria) no cambia.
- Por ahora, semanales SOLO con un valor y sin filtros del plan: con una lista (varios valores, Nasdaq-100 o filtro encendido), validaPiezaEstrategia lo dice y el plan no se calcula ni se guarda. Siguiente parte: semanales con varios valores (/api/multibacktest ya sabe '1wk').
- lib/planes/datosServidor.js: con una pieza en semanales, 30 años de historia diaria antes del periodo (el calentamiento son semanas), en vez de 6.
- lib/builder/planPantalla.js: ajuste `velas` (null = las de la estrategia; 'diarias' / 'semanales' = las que manda el plan), velasDeEstrategia, velasDelPlan; planDe guarda las velas con que se calcula y ajustesDe devuelve null si coinciden con las de la estrategia; «?» nuevo (AYUDA_PLAN.velas); «Copiar para Claude» dice las velas.
- components/BuilderPlan.js: «Velas en este plan» («Diarias · las de la estrategia» / «Semanales») con una línea azul cuando el plan manda otras; las estrategias de tarjetas semanales ya se pueden elegir en un plan.
- Comprobación nueva plan-velas.js (en comunes.sh): tres casos a mano con velas semanales (compra el lunes a la apertura de la semana y vende el lunes; stop tocado un miércoles; miércoles que abre bajo el stop → a su apertura), diarias idéntico con y sin el campo, el día de la semana, la validación y la pantalla.


## 146. Plan: velas semanales con VARIOS valores

Parte 2b de «el plan manda sobre la estrategia» (decisión de Sergi del 14/11). Hasta §145, las velas semanales del plan solo valían con un valor; con una lista (varios valores, Nasdaq-100 o un filtro del plan encendido) el plan lo impedía. Ahora se calcula.

- Cómo: «La cartera por dentro» pide el Backtesting con `intervalo: 'semanal'` (components/backtesting/PlanPorDentro.js, intervaloDe: las velas del plan, velasDelPlan); es la misma petición que antes en todo lo demás. «Tu dinero» (/api/plan) recibe esa misma petición (errorCuerpoLista exige el intervalo de las velas del plan), pide los candidatos a /api/multibacktest y, como vienen fechados en el LUNES de su semana y con velas semanales, los lleva al día a día con las velas DIARIAS de cada valor (lib/planes/datosServidor.js cargaDiarias: de la caché, de 10 en 10; la caché la acaba de rellenar el propio Backtesting) con lib/planes/estrategia.js listaEnSuDia.
- listaEnSuDia (pura): las fechas, aperturas y cierres de cada valor pasan a ser los de cada día (el dinero se valora cada día; antes, con semanas fechadas en lunes, un lunes festivo no existía en las fechas del plan) y cada candidato se sitúa en su día con las reglas de §145 (diaDeLaSemana: apertura de la semana = primera sesión; compra «al cierre» = última sesión; un nivel = la primera sesión cuyo rango lo contiene; en un hueco, a la apertura de la sesión que salta). Además: el cierre «virtual» de lo que sigue abierto va al ÚLTIMO día del valor dentro del plan, a su cierre (el Backtesting lo cierra al cierre de su última semana, que puede acabar después del último día del plan); una salida cuyo precio no se dio hasta el último día del plan, igual; una entrada de la última semana cuyo precio no se dio hasta el último día del plan no ha ocurrido y se quita; una entrada nunca queda antes de la salida anterior de ese valor. La puntuación y la puerta de cada candidato (el orden y el filtro del reparto) son las del Backtesting semanal, sin tocar.
- diaDeLaSemana marca con `aprox: true` cuando el precio no está en los días que recibe (devuelve, como antes, el último día a su cierre). Con un valor no cambia nada.
- validaPiezaEstrategia ya no rechaza semanales con lista.
- «Tu dinero» y «La cartera por dentro» NO cuadran al céntimo con semanales, y es correcto: «por dentro» trata la semana como un solo momento (el dinero de una venta del miércoles sirve para una compra del lunes de esa semana) y «Tu dinero» pone cada operación en su día. Decisión de Sergi (14/11): con semanales la línea «Comprobación» no se enseña (oroComparable de lib/builder/planPantalla.js) y el «?» de «La cartera por dentro» lo explica con un ejemplo (10.000 € en 4 valores; el miércoles un stop libera 2.500 €; la compra del lunes de esa semana se hace «por dentro» y no en «Tu dinero»).
- Textos: la línea de «La cartera por dentro» dice «con velas semanales»; «Copiar para Claude» dice las velas del plan también con lista; los «?» de «Lo que todavía no cuenta con una lista» y de «La cartera por dentro» dicen «con velas diarias» donde hablan de coincidir.
- Ninguna cifra cambia: con velas diarias no se toca nada (la petición es idéntica byte a byte; la prueba de oro sigue 18/18 y 3/3).
- Comprobaciones: plan-velas.js, apartado 4 (a mano, dos valores inventados, del lunes 02/03/2020 al miércoles 18/03/2020: compartido 50 × 9 + 25 × 25 = 1.075 €; concentrado máx. 1, 100 × 9 = 900 € porque el lunes A sigue abierta y B no entra; lo abierto se cierra el miércoles 18 a 25 y no a 30; una entrada a 15 que no llegó a darse, fuera; compra «al cierre», el viernes; lunes festivo, el martes; la petición, la ruta y la línea «Comprobación»). plan-tu-dinero-lista.js: /api/plan con la lista Degiro de la foto en semanales (concentrado máx. 4: 89.748,57 € frente a 84.663,33 € «por dentro», 152 operaciones; compartido: 71.109,24 € frente a 71.937,47 €, 365 operaciones; todas dentro de la vela de su día) y rechaza la petición diaria para un plan semanal.
- Pendiente: los filtros del plan con el catálogo de condiciones (parte 3) y el apalancamiento y «Compra más acción» con varios valores (parte 4).

## 147. Lanzador: «Parar solo la app»

Pedido al pasar las comprobaciones de §146: para compilar y pasar comunes.sh la app tiene que estar parada pero Supabase encendido, y «Parar Trading Simulator» lo apaga todo (luego había que volver a encender Docker y la base, unos minutos).

- scripts/lanzador/lanzador.js: orden `parar-app` (función pararApp, el mismo paso «la app» que ya hacía `parar`, sin cambios: solo apaga lo que escucha en el 3000 si es el next de este proyecto). No hace copia ni toca Docker, la base ni postgres-meta. `parar` hace lo mismo que antes.
- lanzador.vbs y ventana.ps1 aceptan la acción `parar-app` (títulos «Apagando solo la app…» y «✓ App apagada (la base sigue encendida)»).
- instala.ps1 crea además el acceso directo del Escritorio «Parar solo la app». Para volver a encenderla, el de siempre («Trading Simulator»: lo que ya está encendido se deja como está).
- Solo scripts del lanzador: la app no cambia.

## 148. Limpieza: las semanales ya entran en los planes (textos) y comprobación del screener más estable

Dos restos de §145–§146 y un fallo intermitente visto el 14/11.

- lib/builder/misListas.js: en «Estrategias», a una estrategia semanal le toca «Usar en un plan» (antes «—», con la nota de que las semanales llegarían más adelante a los planes). Como la prueba contra el azar solo admite velas diarias, a las semanales no se les propone «Probarla contra el azar»; su tooltip lo dice.
- components/BuilderEditor.js: el botón «Usar en un plan» del creador ya no se apaga con las semanales.
- components/BuilderPlan.js: fuera el aviso amarillo de que los planes eran solo de velas diarias (ya no podía salir).
- scripts/comprobaciones/screener.js: «abrir una vista desde una tesis», «una vista borrada» y «con cambios sin guardar» esperan a lo que buscan (20 s como máximo) en vez de 40 ms fijos; con el equipo cargado no bastaban.
- scripts/comprobaciones/planes-montaje.js: dos comprobaciones nuevas (a una semanal le toca «Usar en un plan»; no queda ningún texto de «más adelante»).
- Ninguna cifra cambia: solo textos, un botón y comprobaciones.

## 149. Motor: filas de filtro extra (varios símbolos, símbolo libre y semanal sobre diaria)

Parte 3a de «el plan manda sobre la estrategia» (decisión de Sergi del 14/11): los filtros del plan se elegirán de todo el catálogo de condiciones. Este commit solo prepara el motor; en pantalla no cambia nada y ninguna estrategia guardada lleva el campo nuevo.

- Decisión de Sergi (14/11): un filtro del plan funciona como «Solo opero cuando…» del paso 1: forma parte de la señal. Una señal «de un momento» (un cruce, una ruptura) bloqueada se pierde y se espera a la siguiente; una «de estado» (el cierre está sobre su media) compra cuando el filtro deja de bloquear, si sigue cumpliéndose. No es el método del panel de filtros del Backtesting (lib/filtros.js + lib/filtroEntrada.js), que calcula sin filtro y luego borra las operaciones cuya entrada cae en un día bloqueado: con filtros, las cifras del plan no coincidirán con las del Backtesting suelto. Sin interruptor: se explicará en un «?».
- Campo opcional nuevo de la definición del editor: `filtrosExtra: [{ quien, si, velas? }]`. `quien`: «valor» o un símbolo de Yahoo (cualquiera: QQQ, SPY, ^GSPC, otra acción); `si`: una condición del catálogo; `velas: «semanal»`: la fila se mira en semanas aunque la estrategia vaya en velas diarias. Todas las filas tienen que cumplirse (Y), junto al filtro de mercado de siempre (`filtroMercado`, que no cambia).
- lib/editor/interprete.js: cada fila es una serie alineada a las velas del valor; se combinan con la del filtro de mercado en la misma puerta que ya se miraba junto a la señal (los seis sitios de siempre). Sin filas, la serie es la misma de antes. Una fila de otro símbolo se calcula en sus sesiones (enReferencia); sin velas de ese símbolo, «sin dato»: no se entra. Una fila semanal: las semanas se hacen con las diarias (semanalesDesdeDiarias) y vale la última semana ya cerrada (proyectarSemanal de lib/filtros.js: el dato de una semana vale desde el lunes siguiente; el viernes en que cierra, todavía no).
- lib/editor/definicion.js: validaDefinicion revisa las filas (hasta 20; símbolo, velas y condición), los parámetros «$» que usen y fraseDefinicion las nombra. lib/editor/historia.js: su calentamiento cuenta; una fila semanal pide (velas + 2) × 5 diarias. lib/editor/exporta.js: con filas no se exporta a código. La huella de la regla las incluye.
- lib/editor/fuente.js: tickersDeDefinicion y tickersReferencia (todos los símbolos de referencia: el del filtro de mercado y los de las filas). pages/api/multibacktest.js (los dos caminos), pages/api/asset-detail.js y lib/backtestActivo.js cargan las velas de todos (antes, de uno). lib/pruebaAzar.js tickersDe también los ve (planes y paso 2).
- Ninguna cifra cambia: sin el campo, todo es idéntico (batería 52/52 y 44/44, huellas, planes).
- Comprobación nueva filtros-extra.js (en comunes.sh), a mano con 30 sesiones inventadas: sin filtros compra a 104; con una fila de otro símbolo, de estado a 110 y de un momento ninguna operación; con dos símbolos a 118; fila semanal (de otro símbolo y de «este valor») a 114; prueba de oro: una fila de un símbolo = el mismo filtro de mercado puesto en la estrategia, y una fila de «este valor» = la misma condición delante de la señal.
- Pendiente: 3b, el plan calcula con la «estrategia efectiva» (la guardada + las filas del plan, con o sin sus filtros propios); 3c, la pantalla del boceto bocetos/plan-valores-velas-filtros.html.

## 150. Plan: calcula con la «estrategia efectiva» (los filtros del plan, en el motor)

Parte 3b de «el plan manda sobre la estrategia». El plan ya sabe calcular con filtros añadidos en él y con o sin los filtros propios de la estrategia. Todavía SIN pantalla (llega en 3c): ningún plan guardado lleva el campo y en la app no cambia nada.

- La pieza «estrategia» de un plan puede llevar `filtros: { propios?: false, filas: [{ quien, si, velas? }] }`. `filas`: las añadidas en el plan (cualquier condición del catálogo sobre «valor» o sobre un símbolo; `velas: «semanal»` = mirada en semanas aunque el plan vaya en diarias). `propios: false`: los filtros que la estrategia trae de fábrica (su «Solo opero cuando…») no se aplican en este plan. Sin cambios, la pieza no lleva el campo.
- lib/planes/estrategia.js: definicionEfectiva(pieza) = la definición de la foto + las filas del plan (como filtrosExtra, §149) y, con `propios: false`, sin su filtro de mercado ni sus filas de «este valor» (escribeFiltro de lib/builder/tarjetas.js con cero filas). Sin cambios devuelve el MISMO objeto de la foto. La foto guardada nunca se toca. Con el plan en velas semanales, las filas son semanales de por sí (se quita la marca). La usan operacionesDe (y su caché), simbolosDe (las velas de los símbolos de las filas) y validaPiezaEstrategia (la estrategia efectiva tiene que ser válida; si los filtros propios no se pueden separar de la regla, no se pueden apagar).
- lib/planes/datosServidor.js: con una fila semanal, 30 años de historia diaria (como con velas semanales).
- Con varios valores: components/backtesting/PlanPorDentro.js manda al Backtesting la estrategia efectiva dentro de la petición (`definicionEditor` + `paramsEditor`, sin `strategyId`; /api/multibacktest ya lo admitía desde V9.1020) y pages/api/plan.js (errorCuerpoLista) comprueba que es la de su plan. Sin filtros del plan, la petición es la de siempre, byte a byte.
- lib/builder/planPantalla.js: ajuste `filtros` (null = ninguno), filtrosDelPlan, planDe y ajustesDe (ida y vuelta).
- Con UN valor, los filtros del plan ya no necesitan convertirlo en «lista de uno»: el motor de una acción los aplica, así que conserva el apalancamiento y «Compra más acción» (se verá al cambiar la pantalla).
- Ninguna cifra cambia: sin el campo, todo idéntico (planes 4, 6 y 7, batería, prueba de oro de la lista).
- Comprobación nueva plan-filtros.js (en comunes.sh), a mano con 10.000 € y las 30 sesiones de filtros-extra.js: sin filtros compra a 104 y acaba en 13.653,85 €; con una fila de otro símbolo, a 110 y 12.909,09 €; con dos símbolos, a 118; con una fila semanal, a 114. PRUEBA DE ORO: la fila puesta en el plan da el mismo patrimonio cada día que el mismo filtro puesto en la estrategia. Filtros propios: respetados, o apagados (queda como la estrategia sin filtros). Ida y vuelta de los ajustes y la petición de la lista.
- Sin hacer: probar con precios reales el camino de varios valores con filtros (necesita la app y la sesión: se hará al programar la pantalla, 3c).

## 151. La fila de condición, en su archivo (components/BuilderFila.js)

Primer paso de la pantalla de los filtros del plan (3c). En pantalla NO cambia nada.

- components/BuilderFila.js (nuevo): `Numero`, `Menu`, `BotonEnlace` y `Fila`, sacados TAL CUAL de components/BuilderEditor.js (las mismas 103 líneas, solo con `export` delante), con sus estilos (`entrada`, `mini`), `ASA`, `esParametro` y `val`. El creador los importa de ahí y pierde las importaciones que ya solo usaba la fila.
- Para qué: que el bloque del plan pinte sus filtros con la MISMA fila del creador («Solo opero cuando…»), sin copiarla.
- Comprobado: el creador se pinta idéntico antes y después (20 montajes: filtro de índice y de «este valor», NO, cruza, parámetro con nombre, un número mal escrito, menú «…» y «?» abiertos), y catalogo.js, version-paso2.js y comunes.sh entero.
- Ninguna cifra cambia (no se toca ningún cálculo).

## 152. Plan: la pantalla de los filtros (caja «Filtros · cuándo se puede comprar»)

Parte 3c de «el plan manda» (boceto bocetos/plan-valores-velas-filtros.html, aprobado por Sergi el 14/11). El motor ya sabía aplicarlos (§149 y §150); esto es la pantalla.

- components/FiltrosDelPlan.js (nuevo), dentro del bloque del plan, debajo de «Reparto»:
  - Caja MORADA «De la estrategia · su «Solo opero cuando…»»: sus filtros en una frase cada uno (solo para leer) y «En este plan: Se respetan / No se aplican» (con «?»). Si no se respetan, salen tachados. Decidido: el interruptor sale siempre que la estrategia lleve filtros propios (también sin filas del plan: así se ve la estrategia sin sus filtros). Si sus filtros no se pueden separar de la regla, sin interruptor: «se respetan siempre». Sin filtros propios: «Esta estrategia no lleva filtros propios».
  - Caja AZUL «Añadidos en este plan»: cada fila es la MISMA fila del creador (components/BuilderFila.js, §151): de quién («Este valor», los cuatro índices, «Otro símbolo…» con el buscador de valores con precios guardados), la condición con sus números, el menú «…» (NO, cruza), y con qué velas se mira («velas diarias / velas semanales» si el plan va en diarias; con el plan en semanales, todas semanales, sin selector). «+ Añadir filtro» abre una ventana propia con TODO el catálogo de condiciones (buscador sin acentos y con ✕; cada una con su «?»; Esc o «Cancelar» la cierran).
  - Al añadir el PRIMER filtro, si la estrategia lleva filtros propios (separables y respetados), pregunta: «Cancelar / Solo los del plan / Respetar los dos». La respuesta se aplica al elegir la condición (cancelar el catálogo no cambia nada).
  - Aviso amarillo en la fila si es idéntica a una de la estrategia (no hace nada). El «?» de la caja explica la señal «de un momento» (bloqueada, se pierde) y la «de estado» (compra cuando el filtro deja de bloquear), con ejemplo (decisión de Sergi del 14/11: sin interruptor, basta el «?»).
- lib/builder/filtrosPlan.js (nuevo, puro): fila guardada ({ quien, si, velas? }) ↔ fila de pantalla ({ cond, env, quien, velas }) con filaDe/envuelve de tarjetas.js; guardaFiltros normaliza con filtrosDelPlan (sin cambios = null, el plan de siempre); filtrosPropios (leeFiltro + frases); filasRepetidas; usoDeLaEstrategia; los textos de los «?».
- components/BuilderFila.js: props opcionales `opcionesDeQuien`, `ayudaQuien`, `extra` y `enVarias` (la línea puede partirse: la columna del plan es estrecha). El creador no las pasa: se pinta idéntico.
- components/BuilderPlan.js: la caja en el bloque y, bajo los avisos, la línea «La estrategia, tal como la usa este plan: nombre · velas · en X · con sus N filtros · + N filtros del plan», con lo que el plan cambia en azul.
- Nueva fila = en el Nasdaq-100 (QQQ), como en el creador; si la condición solo se puede mirar en el valor, en «Este valor».
- De momento el panel de filtros antiguo (el del Backtesting) sigue debajo; se quita en el commit siguiente (§153).
- Ninguna cifra cambia: sin filtros del plan, el ajuste es null y el plan es el de siempre (planes 4, 6 y 7; batería).
- Comprobación nueva plan-filtros-pantalla.js (en comunes.sh): ida y vuelta de las 32 condiciones del catálogo (con velas del plan y semanales) y el plan válido con cada una; a mano, la fila HECHA CON LA PANTALLA «REF: cierre sobre su SMA (3)» compra en d14 a 110 y acaba en 10.000 × 142 / 110 = 12.909,09 € (igual que escrita a mano), y la semanal, a 114; la caja montada (pregunta, interruptor, de quién, otro símbolo, velas, número mal escrito, quitar, repetida, plan en semanales, filtros no separables); dentro del plan: se recalcula con la fila y sigue siendo de «una acción».

## 153. Plan: fuera el panel de filtros antiguo (el del Backtesting)

Cierra la parte 3c. Los filtros del plan son ya solo los de la caja «Filtros · cuándo se puede comprar» (§152), del catálogo de condiciones.

- components/BuilderPlan.js: fuera los dos `FiltrosPanel` («FILTROS DE MERCADO» y «FILTROS DEL ACTIVO») y su aviso «se calcula como una lista de uno». Con UN valor, poner un filtro del plan ya NO lo convierte en lista: sigue siendo el plan de «una acción», con su apalancamiento y «Compra más acción» (los filtros del plan viven en el ajuste `filtros`, no en `lista.filtros`).
- `lista.filtros` (los del panel antiguo) se queda en el formato guardado, vacío. Ningún plan guardado los usa (4, 6 y 7). Por si alguno los llevara encendidos, el bloque lo dice en una línea amarilla con «Quitarlo» (se siguen aplicando hasta entonces, por el motor del Backtesting, como antes).
- lib/builder/planPantalla.js: fuera el «?» del panel antiguo (AYUDA_PLAN.filtros) y, en el «?» de «Velas en este plan», la frase «por ahora, las semanales solo con un valor y sin filtros del plan» (ya no es verdad desde §146 y §150).
- El Backtesting suelto no cambia: conserva su panel de filtros (components/FiltrosPanel.js y lib/filtros.js no se tocan).
- OJO, ya decidido por Sergi (14/11): los filtros del plan forman parte de la SEÑAL, como «Solo opero cuando…»; el panel antiguo BORRABA operaciones ya calculadas. Con filtros, las cifras de un plan no cuadran con las del Backtesting suelto con «el mismo» filtro.
- Ninguna cifra cambia sin filtros (planes 4, 6 y 7; batería; prueba de oro de la lista).
- plan-lista.js adaptada: ya no espera el panel antiguo; sí la caja nueva, un solo «+ Añadir filtro» y el aviso de filtros antiguos encendidos.

## 154. Plan: el selector de valores, plegado, y la caja de filtros sin frases de relleno

Pedido por Sergi al ver §152–§153 (15/11): el bloque ocupaba demasiado alto.

- «Valores · dónde se aplica»: PLEGADO en una línea con lo marcado («AAPL», «12 valores · AAPL, AMZN, ASML, GOOGL…», «Nasdaq-100 · 10 más volátiles»; el tooltip dice todos) y el botón «Cambiar ▾». Al pulsarlo se abre ahí mismo el selector de siempre (universo, buscador, ★, listas, «Todos / Ninguno») y «Hecho ▴» lo cierra. Opción A de las tres propuestas (frente a una ventana aparte o la lista más baja): al marcar se sigue viendo cómo cambian las cifras.
- Sin ningún valor marcado (un plan recién vaciado), la lista sale abierta y la línea dice «Ningún valor marcado» en amarillo.
- Al abrir la lista, los valores MARCADOS salen arriba (antes había que bajar para encontrarlos); el orden se fija al abrir, así que no saltan al marcar o desmarcar. components/backtesting/SelectorValores.js: prop opcional `primero` (el Backtesting no la pasa: idéntico, backtesting-panel.js 400/400).
- Al cambiar de plan, el selector vuelve a plegarse. Solo es de la vista: no se guarda nada nuevo.
- Caja de filtros: fuera «Esta estrategia no lleva filtros propios» (sin filtros propios no sale nada: ni caja ni frase) y fuera «Ninguno.» en la caja azul vacía (basta «+ Añadir filtro»).
- Ninguna cifra cambia (solo pantalla).
- Comprobaciones: plan-lista.js (plegado con uno, con varios y con el Nasdaq-100; abierto sin valores; «Cambiar ▾» abre con el marcado arriba, marcar otro no cambia el orden, «Hecho ▴» pliega), plan-filtros-pantalla.js y planes-pantalla.js adaptadas. Para las de siempre, que miran la lista abierta: `inicial.valoresAbiertos: true`.

## 155. Un solo cálculo, parte 1: el motor del plan entrega su «libro» (el detalle de lo que hace)

Decidido con Sergi el 15/11: «Tu dinero» y «La cartera por dentro» tienen que dar lo mismo. Habrá UN cálculo (el del plan) y la pestaña «Detalle» enseñará ese mismo cálculo por dentro (boceto bocetos/detalle-plan.html). Esta es la parte 1: solo el motor, sin cambios en pantalla.

- `ejecutaPlan(plan, datos, { libro: true })` (lib/planes/plan.js) devuelve además `libro`. Solo APUNTA lo que el motor ya hace: todas las órdenes pasan por `compra` y `vende`, los impuestos por `pagaImpuesto` / `pagaImpuestoLista` y la liquidación final, y las aportaciones por el bucle. Ningún cálculo cambia; sin la opción, la salida es exactamente la de antes (no existe la clave `libro`).
- `libro.movimientos`: cada compra y venta (fecha, pieza, símbolo, rol, participaciones, precio, importe sin la comisión y coste), cada aportación, cada pago de impuestos y, el último día, la venta de todo (una por símbolo) y el impuesto final, en el orden en que pasan.
- `libro.porSimbolo`: compras, ventas, costes, valor final y lo ganado (ventas + valor final − compras), antes de comisiones. `rol`: «valor» (el de la estrategia o los de su lista), «ocioso» u «otro» (piezas de activo, de cartera y la cesta). Si el ocioso es el mismo símbolo que el valor, cuenta como «valor».
- `libro.operaciones`: cada posición de un valor de la estrategia, desde que se abre hasta que se queda a cero, con sus totales (compras, ventas, costes, participaciones, resultado). Una posición puede tener varias compras (una aportación con «Compra más acción») y varias ventas (un trozo vendido para el impuesto de julio). La que sigue abierta el último día se cierra en la venta final (`abierta: true`).
- `libro.reparto`: por cada día de la serie, al cierre, los euros en valores, en el ocioso, en liquidez y en otros (suman el patrimonio).
- `libro.puente`: LA SUMA. aportado + ganado en valores + ganado en el ocioso + ganado en otros − costes − impuestos = lo que tienes al final (`valorNeto`); `descuadre` es lo que falta para cuadrar (0 salvo redondeo). Ejemplo a mano: 1.000 € en dos valores, A gana 99,80 € y B pierde 49,90 €, 4 órdenes de 1 € → 1.000 + 49,90 − 4 = 1.045,90 €.
- Si una compra no llega a comprar nada (el importe no cubre la comisión, o el símbolo no tiene precio ese día), el motor pierde ese dinero, como antes; el libro lo apunta como una compra de 0 participaciones para que la suma cuadre.
- `evaluaPlan(plan, datos, { detalle: true, libro: true })` lo pasa solo a la ejecución del plan (no a las comparaciones). `/api/plan` acepta `libro: true` y lo devuelve en `evaluacion.plan.ejecucion.libro`; con la lista Degiro la respuesta pasa de ~1,0 MB a ~1,7 MB. La pantalla todavía no lo pide.
- Comprobación nueva `scripts/comprobaciones/plan-detalle.js` (en comunes.sh): cuentas a mano (lista con y sin ocioso y aportaciones; un valor, «Compra más acción», impuesto de julio); con precios reales (AAPL con ocioso, 300 €/mes, impuestos y 0,185 €; ×2; las comparaciones; un plan de cartera sin estrategia; la lista Degiro en sus dos repartos): sin pedir el libro la salida es idéntica, la suma cuadra (descuadre ≤ 1e-8 €), el reparto de cada día suma el patrimonio, las operaciones suman lo ganado en los valores, los costes y el número de órdenes son los del plan; y `/api/plan` con y sin `libro`.
- Ninguna cifra cambia.
- Siguiente (parte 2): la pestaña «Detalle» con varios valores (la línea que suma, la tabla por valor con la fila del ocioso, el gráfico y los Buy&Hold con las reglas del plan).

## 156. Un solo cálculo, parte 2: la pestaña «Detalle» con varios valores

Boceto `bocetos/detalle-plan.html` (pestaña 1), aceptado por Sergi el 15/11. Con «Una lista», la columna derecha del plan tiene ahora tres pestañas: «Tu dinero», «Detalle» y «La cartera por dentro» (esta sigue mientras «Detalle» no tenga todos sus paneles). «Detalle» enseña por dentro el MISMO cálculo de «Tu dinero»: no pide nada aparte ni calcula nada del plan.

- La pantalla, con lista, pide `/api/plan` con `libro: true` (sin lista, la petición de siempre). Es la misma llamada de «Tu dinero»: pasar de una pestaña a otra no recalcula.
- Motor (`lib/planes/plan.js`): el libro trae además `curvas`: { símbolo: lo ganado con él hasta el cierre de cada día } de los valores y del ocioso (lo cobrado − lo comprado + lo que vale lo que se tiene; antes de comisiones). El último punto es su `ganado`. Sin pedir el libro, la salida es exactamente la de siempre.
- `lib/builder/detallePlan.js` (puro): con el libro prepara la línea de arriba (valores, velas, fechas reales, operaciones y órdenes, con cuántas son de la estrategia y cuántas del ocioso), la suma, una fila por valor (aportó, operaciones, ganadoras, Profit Factor, tiempo dentro), el total (con la parte media del dinero en valores), la fila del ocioso y las curvas. Textos de los «?» en `AYUDA_DETALLE` (nombres inventados, cuentas que cuadran).
- `components/PlanDetalle.js`: la línea de arriba (con «?» de las órdenes), LA LÍNEA QUE SUMA (lo que pusiste + ganado en los valores + ganado en el ocioso − comisiones − impuestos = «Tienes al final», con «✓» si cuadra con «Tu dinero»; sin ocioso no sale su trozo), «Qué aportó cada valor» (plegable; pulsar un valor lo resalta en «Valor a valor»; «↗» a la Watchlist con la misma guardia de cambios sin guardar) y «Cómo crece» con dos modos: «El plan» (el mismo gráfico y leyenda de «Tu dinero» y los «comprar y mantener» con las reglas del plan: las filas PLAN, ACTIVO, QQQ y SPY de la tabla de alternativas) y «Valor a valor» (lo ganado con cada valor y con el ocioso, en euros, los 10 que más pesan con color, leyenda pulsable y dato al pasar el ratón). Atenuado mientras llega un cálculo nuevo, como «Tu dinero».
- Falta (partes 3 y 4): ganancias mensuales, «Dónde está tu dinero cada día», resultados por operación, historial con «Todos los movimientos», Gantt, Excel, «Vista de gráficos», velas de un valor y «Detalle» con un solo valor. Mientras, una línea lo dice y siguen en «La cartera por dentro».
- Comprobación `scripts/comprobaciones/plan-detalle.js` ampliada (apartado 5 y las curvas en todos los casos): a mano, lo ganado día a día con A y B (0 · 49,90 · 74,85 · 99,80 y 0 · −24,95 · −49,90 · −49,90), el ocioso (0 · 0 · 99,90 · 127,08) y lo que prepara detallePlan (A 50 % del tiempo, B 25 %, Profit Factor 99,80 / 49,90 = 2); en todos los casos reales, cada día: aportado + lo ganado hasta hoy − comisiones e impuestos pagados hasta hoy = patrimonio; la pantalla montada con `/api/plan` de verdad (lista Degiro, oro, 300 €/mes, impuestos, 0,185 €): la suma = «Tienes al final», la tabla suma lo ganado en los valores, la fila del ocioso, «El plan» / «Valor a valor», resaltar, plegar, «↗», vuelta a «Tu dinero» sin recalcular; sin libro lo dice; con ocioso en liquidez, sin aportaciones ni impuestos, el final = «La cartera por dentro».
- Ninguna cifra cambia.

## 157. Un solo cálculo, parte 3a: ganancias mensuales, dónde está tu dinero y resultados por operación en «Detalle»

Tres paneles más en la pestaña «Detalle» (components/PlanDetalle.js), con el mismo cálculo de «Tu dinero» (nada nuevo en el motor; las piezas puras en lib/builder/detallePlan.js):

- «Ganancias mensuales» (`mensuales`): una fila por año con sus 12 meses y «Año». Cada mes en % = lo que crece cada euro (el VL, como el CAGR; las aportaciones no cuentan como ganancia) y, al pasar el ratón, en euros = patrimonio al acabar el mes − al acabar el anterior − lo aportado en el mes. El último mes incluye la venta final. El año en % es el producto de sus meses y es la «Rentabilidad del plan» de «Año a año»; los euros de todos los años suman la ganancia neta.
- «Dónde está tu dinero cada día» (`dondeEsta`): cada día, al cierre, la parte en valores (azul), en el ocioso (amarillo) y en liquidez (gris), apiladas; la media de cada una en la leyenda; dato del día al pasar el ratón. Sustituye al «Capital empleado» del Backtesting.
- «Resultados por operación» (`porOperacion`): una barra por operación del libro, por fecha de venta, verde si gana y roja si pierde, en euros antes de comisiones e impuestos; arriba «N · X ganan · Y pierden»; al pasar el ratón, el valor, sus fechas y su resultado en € y en % (sobre lo que costó comprarla).
- La línea final dice ahora que faltan el historial, el Gantt, el Excel y los gráficos de cada valor (parte 3b).
- Comprobación `scripts/comprobaciones/plan-detalle.js` ampliada: a mano (enero de 2020 +4,59 % y +45,90 €; con aportación, enero −1 € y el año = final − aportado; dónde está 0 · 100 · 56,15 · 0 % en valores; B −10 % y A +20 %); con precios reales (lista Degiro, oro, 300 €/mes, impuestos), los 10 años de «Ganancias mensuales» = «Año a año» y suman la ganancia neta; y en la pantalla, los tres paneles con sus cifras.
- Ninguna cifra cambia.

## 158. Un solo cálculo, parte 3b: historial, Gantt, Excel y «Copiar para Claude» en «Detalle»

- «Historial · N operaciones» (components/PlanDetalle.js, `Historial`): «Tabla» con las operaciones del libro, la más reciente arriba (por fecha de venta), 50 cada vez con «Ver 50 más»; columnas valor, compra, venta (con «· abierta» si seguía abierta el último día), acciones, precios de compra y de venta, resultado en € y en % (sobre lo que costó comprarla). Buscador por valor con la ✕ (sin mayúsculas ni tildes); con búsqueda, «N de M · resultado». Pulsar un valor lo busca.
- «📅 Gantt»: el `GanttChart` del Backtesting tal cual, con las operaciones en su forma (`tradesBacktesting` de lib/builder/detallePlan.js: capital de entrada = lo comprado, resultado y %, días; la abierta al final como `_virtualClose`) y modo «pool». Prop nueva opcional `sinDescartados` en GanttChart: oculta la casilla «Mostrar descartados» (el plan no tiene descartadas); sin ella, el Backtesting sigue igual.
- «📊 Excel»: `exportHistorial` del Backtesting tal cual (se carga al pulsarlo), con las operaciones que se ven (todas o las del valor buscado).
- «📋 Copiar para Claude» en la línea de arriba: `textoDetalle` (la suma, la tabla por valor con el ocioso, los años de «Ganancias mensuales» y el resumen de operaciones), sin recalcular.
- Quedan para la parte 4: las velas de cada valor con sus operaciones, la «Vista de gráficos», «Todos los movimientos» y «Detalle» con un solo valor. La línea final de la pestaña lo dice.
- Comprobación `scripts/comprobaciones/plan-detalle.js` ampliada: a mano (orden y buscador del historial; A 499 € → +99,80 €, +20 %, 4 días; el texto de «Copiar para Claude»); en la pantalla con la lista Degiro, 50 filas con la última venta arriba, «Ver 50 más», buscar un valor con su resultado y la ✕, Gantt sin «Mostrar descartados» y el botón de copiar. Excel probado aparte con dos operaciones inventadas.
- Ninguna cifra cambia.

## 159. Un solo cálculo, parte 4a: «Todos los movimientos» en el historial de «Detalle»

Decidido con Sergi el 15/11 (boceto bocetos/detalle-plan.html): el historial de «Detalle» tiene «Operaciones (N)» (por defecto, con Gantt y Excel) y «Todos los movimientos».

- `movimientos(libro, serie, ocioso)` de lib/builder/detallePlan.js: cada movimiento del libro con lo que pasa en palabras («Dinero inicial», «Aportación», «Compra AAPL · 12,00 × 215,00 €», «Ocioso: vende oro (GLD) · …», «… (venta final del último día)», «Impuestos de 2024 (se pagan en julio)», «Impuestos pendientes al vender todo el último día»), su signo (+ entra, − sale), el importe sin comisión, la comisión y, al cierre de ese día, el dinero en valores y en el ocioso (con el ocioso en liquidez, la liquidez). `filtraMovimientos`: el más reciente arriba, filtrado por valor (o por texto, con 3 letras o más).
- Pantalla (`Historial` de components/PlanDetalle.js): botones «Operaciones (N)» / «Todos los movimientos» / «📅 Gantt»; los movimientos, 50 cada vez con «Ver 50 más», colores por tipo (aportación azul, impuestos rojo, ocioso amarillo); el buscador vale para los dos; sin Excel en los movimientos.
- Comprobación `scripts/comprobaciones/plan-detalle.js` ampliada: a mano (los 5 movimientos de la lista A/B con sus textos, signos y dinero al cierre; el ocioso O en palabras; «Impuestos de 2020 (se pagan en julio)»), y en la pantalla con la lista Degiro (2.979 movimientos; el primero, los impuestos al vender todo; buscar «gld» deja los 1.280 del oro).
- Ninguna cifra cambia.

## 160. Un solo cálculo, parte 4b: las velas de cada valor y la «Vista de gráficos» en «Detalle»

- Pulsar un valor en «Qué aportó cada valor» enseña, en lugar de «Cómo crece», «VALOR · sus velas con las operaciones del plan» (boceto bocetos/detalle-plan.html), con «← Volver al gráfico del plan» y una línea con lo que aportó, sus operaciones y cuántas ganan. Antes, ese clic resaltaba el valor en «Valor a valor»; eso sigue con la leyenda de ese gráfico.
- `GraficoVelasValor` (components/PlanDetalle.js, SVG): el precio en las fechas del plan (velas si caben a ≥ 3 px; si no, la línea del cierre: en 10 años de diarias no caben) y cada operación del libro de ese valor con ▲ en la compra, ▼ en la venta y una línea verde (gana) o roja (pierde) entre sus precios; dato al pasar el ratón (fecha, cierre y, sobre una operación, sus fechas y su resultado). Sin indicadores de la estrategia (decidido por mí: se pintan las operaciones del plan, no se recalcula la estrategia; los indicadores se pueden añadir más adelante con el intérprete del paso 1 si Sergi los echa de menos).
- Las velas: las de `/api/velas` (las mismas del paso 1: caché + lo último de Yahoo), leídas una vez por valor y guardadas mientras la pestaña está montada; se recortan a las fechas del plan al pintar (`velasDe` y `opsEnVelas` de lib/builder/detallePlan.js). `limitador`: como mucho 4 lecturas a la vez.
- «Vista de gráficos»: cerrada por defecto («Ver un gráfico por valor (N) ▾»); abierta, un gráfico pequeño por valor con lo que aportó y sus operaciones; pulsar uno lo abre en grande arriba.
- Fuera la línea «… llegarán a esta pestaña»: lo del boceto con varios valores ya está. Queda «Detalle» con un solo valor (parte 4c).
- Comprobación `scripts/comprobaciones/plan-detalle.js` ampliada: a mano (recorte de velas e índices de compra y venta) y en la pantalla con la lista Degiro (TSLA: 2.514 velas y sus 48 operaciones; volver; la vista cerrada no pide nada; abierta, 11 gráficos con 11 lecturas, como mucho 4 a la vez; pulsar uno pequeño lo abre en grande).
- Ninguna cifra cambia.

## 161. Un solo cálculo, parte 4c: «Detalle» también con un solo valor

Boceto bocetos/detalle-plan.html, pestaña 2.

- La pantalla pide `/api/plan` SIEMPRE con `libro: true` (antes, solo con lista). Con un solo valor, la columna derecha tiene ahora dos pestañas: «Tu dinero» y «Detalle» (sin «La cartera por dentro», que es el Backtesting con lista).
- `detallePlan` dice `unValor` y `simbolo`. En «Detalle» con un valor: la línea de arriba «1 valor (AAPL) · …», la suma, sus velas con sus operaciones a la vista (sin «← Volver»), «Cómo crece» solo con «El plan» (el gráfico de «Tu dinero» con su Buy&Hold del valor y la tabla de los «comprar y mantener»), y debajo lo mismo que con varios: ganancias mensuales, dónde está tu dinero, resultados por operación e historial con «Todos los movimientos». Sin la tabla «Qué aportó cada valor», sin «Valor a valor» y sin «Vista de gráficos» (con un valor no aportan nada).
- «Comparar planes» usa la misma llamada: también trae el libro (con un valor ocupa poco).
- Comprobación `scripts/comprobaciones/plan-detalle.js` ampliada: a mano (unValor, su símbolo y la suma 10.000 + 857,14 = 10.857,14 €) y en la pantalla con AAPL, oro, 300 €/mes e impuestos (pestañas, suma = «Tienes al final», sus 123 operaciones en las velas, lo que no sale, mensuales e historial, y vuelta a «Tu dinero» con la misma cifra).
- Ninguna cifra cambia.

## 162. Un solo cálculo, parte 5a: buscador en toda la fila, fila de cifras y columnas por valor como el Backtesting

Boceto bocetos/detalle-final.html, aceptado por Sergi el 16/11 (tres recomendaciones + «CAGR por valor se queda» + «Dinero en él» en una sola columna en %, con los € en el tooltip).

- FALLO ARREGLADO (visto por Sergi): el buscador del historial solo miraba el valor (y el texto con ≥ 3 letras): «39» no encontraba un precio de 397,00 €. Ahora mira TODA la fila (valor, fechas dd/mm/aaaa, qué pasa, acciones, precios, importes, resultado y %), sin tildes ni mayúsculas, sin el punto de los miles («1.000» = «1000») y con varias palabras a la vez («b 18»). `textoDeOperacion`, `textoDeMovimiento` y `coincideBusqueda` de lib/builder/detallePlan.js. Con la lista de la prueba, «39» encuentra 330 movimientos (antes, 0).
- Fila de cifras (`FilaCifras`, `detalle.cifras`) debajo de la suma: CAGR del plan, ganancia (% y €), peor caída (% y €), ganadoras (N de M), Profit Factor, dinero en valores de media (€ en el tooltip) y tiempo con algo invertido (días con al menos una operación abierta ÷ días del plan).
- Tabla por valor, columnas como el Backtesting: Aportó, «Aportó %» (sobre lo que pusiste; sin aportaciones, el dinero inicial: el G.Comp % del Backtesting; suman el total), «CAGR de su aportación» (((base + aportó) / base)^(1/años) − 1, la fórmula del Backtesting), Operaciones, Ganadoras, Profit Factor, «Peor caída» del valor (en % de lo puesto hasta el pico + lo ganado con él en el pico; los € en el tooltip), «Dinero en él» (de media, la parte del patrimonio de cada día en ese valor; € en el tooltip; los valores suman el total: el Cap. inv. del Backtesting, pero con el valor de lo que se tiene, no su coste) y Tiempo dentro. Cada columna nueva con su «?».
- Motor: el libro apunta además `enValor` (lo que vale lo que se tiene de cada valor y del ocioso al cierre de cada día). Sin pedir el libro, la salida es la de siempre.
- Comprobación `scripts/comprobaciones/plan-detalle.js` ampliada: a mano (A +9,98 %, B −4,99 % y su caída −49,90 €; dinero en A de media 280,69 €; cifras: ganancia 45,90 €, 2 de 4 días con algo invertido; el buscador con precios, fechas, importes y varias palabras) y en la pantalla (7 cifras, 9 columnas, «Dinero en él» y «Aportó %» suman el total, «39» en los movimientos).
- Ninguna cifra cambia.

## 163. Un solo cálculo, parte 5b: el «%» de señales que entran, contado por el motor del plan

Pedido por Sergi el 16/11: mantener el «100 %» junto a «Ops» de la «Comparativa» del Backtesting con su tooltip, pero FIEL al cálculo del plan.

- Motor (lib/planes/plan.js, solo con el libro y con lista): `libro.senales` = { generadas, ejecutadas, motivos: { slots, filtro, dinero, yaDentro }, descartadas: [{ simbolo, entryDate, exitDate, motivo, ret, cap, hipotetico }], porSimbolo }. Cada candidato del Backtesting cuenta al llegar su día; si no entra, con su motivo: sin hueco libre (concentrado con todos los puestos ocupados), no pasa el filtro de la prioridad (pasaPuerta), sin dinero libre ese día, o ya tenías ese valor; y lo que habría ganado con el dinero que le tocaba ese día (cap × (salida / entrada − 1)). Solo apunta: ninguna decisión cambia.
- `resumenSenales` y `textoSenales` (lib/builder/detallePlan.js): % que entraron; de las que no, ganadoras, Profit Factor y lo que habrían ganado o perdido (estimación, sin el efecto en cadena), con una línea que dice que está contado con el dinero de ESTE plan (ocioso, aportaciones, impuestos).
- Pantalla: en «Qué aportó cada valor», junto a las operaciones del total, el «%» (verde si entraron todas; naranja si no) con ese tooltip; en cada valor, al pasar el ratón por sus operaciones, «De N señales de X, entraron M». Con un solo valor no sale (la estrategia entra en todas sus señales).
- Comprobación `scripts/comprobaciones/plan-detalle.js` ampliada: a mano (compartido 2 de 2; concentrado máx. 1: entra A y B no por falta de hueco, B habría perdido un 10 %; A fuera por el filtro); con la lista Degiro real, generadas = candidatos y ejecutadas = operaciones (concentrado: 1.699 = 777 + 836 sin hueco + 86 sin dinero); y el «%» con su tooltip en la pantalla.
- Ninguna cifra cambia.

## 164. Un solo cálculo, parte 5c: las velas de «Detalle» con el gráfico del Backtesting y del historial a su operación

Pedido por Sergi el 16/11 (boceto bocetos/detalle-final.html, pestaña 4): mantener el diseño de los gráficos del Backtesting y que pulsar una operación del historial lleve a su gráfico con ella seleccionada.

- Fuera los gráficos de velas propios de §160 (SVG `GraficoVelasValor`, la lectura con /api/velas, la caché y el `limitador`). En su lugar, `AssetSignalChart` de components/BacktestCharts.js TAL CUAL (velas, rueda para acercar, arrastrar, etiquetas y globo de cada operación), con las operaciones de ESTE plan: `senalesGrafico(ops, símbolo)` de lib/builder/detallePlan.js (entradas, salidas y `trades` con n, precios, % y € en la forma del Backtesting). El gráfico pide sus velas a /api/chartdata cuando se ve, como en el Backtesting.
- Velas de un valor (pulsar un valor de la tabla, o con un solo valor, siempre): el gráfico del Backtesting de 420 px con todo el periodo del plan.
- Del historial a su gráfico: pulsar una fila de «Operaciones» (o una barra de «Resultados por operación») abre las velas de su valor centradas en esa operación (de 30 días antes de comprar a 30 después de vender, como el historial del Backtesting) y la resalta (`focoDeOperacion`: su número entre las de su valor, por fecha de compra). Una línea dice qué operación es y «Ver todo el periodo» quita el foco. Pulsar el valor de la fila sigue buscándolo.
- «Vista de gráficos»: un gráfico del Backtesting por valor (300 px, uno debajo de otro), con lo que aportó, sus operaciones y las que ganan, y «Ver en grande ↑».
- BuilderPlan ya no pasa `cargaVelas` a «Detalle». Se quedan `velasDe` y `opsEnVelas` en lib/builder/detallePlan.js (las usan las pruebas).
- Comprobación `scripts/comprobaciones/plan-detalle.js` adaptada: a mano (las señales del gráfico de A: +20 %, 499 € → 598,80 €; su foco del 04/12/2019 al 06/02/2020) y en la pantalla (TSLA con sus 48 operaciones; volver; la vista con 11 gráficos y «Ver en grande»; la primera fila del historial abre su gráfico centrado en ella; «Ver todo el periodo»).
- Ninguna cifra cambia.

## 165. Un solo cálculo, parte 5d: ocultar el panel de la izquierda del plan

Pedido por Sergi el 16/11 (opción A del boceto bocetos/detalle-final.html, aceptada).

- Arriba del panel de la izquierda («Cartera» y «Tu dinero»), «◀ Ocultar el panel»: el panel se pliega a una franja estrecha vertical «▶ Cartera · Tu dinero» y la columna de la derecha («Tu dinero» / «Detalle») usa todo el ancho. Pulsando la franja vuelve. Se recuerda en este navegador (localStorage `builder_plan_panel_oculto`).
- Plegado, el panel sigue montado (con display: none), así no se pierde nada de lo que esté abierto o a medio escribir.
- Comprobación `scripts/comprobaciones/plan-detalle.js`: ocultar (franja, panel oculto y montado) y volver a ver.
- Ninguna cifra cambia.

## 166. Un solo cálculo, parte 5e: ampliar los gráficos a pantalla completa

Pedido por Sergi el 16/11 (opción A del boceto bocetos/detalle-final.html, aceptada).

- `Ampliable` (components/PlanDetalle.js): «⤢ Ampliar» encima de cada gráfico lo abre a pantalla completa; «✕ Cerrar (Esc)» o la tecla Esc lo devuelven. Dentro, los gráficos leen el alto disponible de `AmpliadoCtx` (alto de la ventana − 150 px) y miden su ancho: salen más altos y más anchos, con más detalle de fechas.
- Con «⤢ Ampliar»: en «Tu dinero», «Cómo crece tu dinero»; en «Detalle», «Cómo crece» (el plan y valor a valor), las velas de un valor (el gráfico del Backtesting, con su rueda para acercar), «Ganancias mensuales», «Dónde está tu dinero cada día» y «Resultados por operación».
- `altoAmpliado(amp, normal, menos)`: el alto de cada gráfico cuando está ampliado (nunca menos que el normal).
- Comprobación `scripts/comprobaciones/plan-detalle.js`: «Dónde está tu dinero» ampliado pasa de 168 a 628 px y «✕ Cerrar» lo devuelve; cada gráfico de «Detalle» tiene su «⤢ Ampliar».
- Ninguna cifra cambia.

## 167. «Detalle»: arreglos pedidos por Sergi al ver la parte 5 (16/11)

- Los valores de «Qué aportó cada valor» salen PLEGADOS al entrar (el total y el ocioso a la vista); «▸ Los N valores» los despliega.
- La fila del total ya tiene su «Peor caída» (antes, vacía): la de lo ganado con todos los valores juntos (la suma de sus curvas), como el Max DD de la fila de la estrategia en el Backtesting; los € en el tooltip.
- La rueda del ratón ya no acerca el gráfico de velas sin querer al bajar por la página: `AssetSignalChart` (components/BacktestCharts.js) aprende la prop opcional `ruedaTrasClic` (sin ella, el Backtesting igual): la rueda está apagada hasta hacer clic en el gráfico y se apaga al salir de él; una etiqueta lo dice («Haz clic en el gráfico para acercar con la rueda» / «Rueda: acercar y alejar»). Arrastrar sigue moviendo el gráfico. «Detalle» la usa en todos sus gráficos de velas.
- Historial: pulsar el VALOR de una fila filtraba el historial por ese valor (y Sergi creía que no llevaba a su gráfico). Ahora pulsar cualquier parte de la fila, también el valor, lleva al gráfico de ese valor centrado en esa operación; para filtrar está el buscador.
- Comprobación `scripts/comprobaciones/plan-detalle.js`: plegados al entrar; la peor caída del total (−34,0 %, −77.746,84 € con la lista de la prueba); pulsar la fila lleva a su operación sin filtrar; la rueda apagada, activa tras un clic y apagada al salir.
- Ninguna cifra cambia.

## 168. Un solo cálculo, parte 5f: fuera «La cartera por dentro» del plan

Con el OK de Sergi (16/11: «Si se repara todo esto, puedes seguir»), tras comprobar «Detalle». Cierra la ronda «un solo cálculo»: el plan tiene UNA cifra y dos pestañas, «Tu dinero» y «Detalle».

- components/BuilderPlan.js: fuera la pestaña «La cartera por dentro» y su componente (PlanPorDentro), la línea «Comprobación: «La cartera por dentro» acaba en X € y tu plan, en Y €» (data-oro) y la condición de «Calculando…» que dependía de ella. Los motivos de «no se calcula» (estrategia borrada o cambiada) ya no la nombran.
- lib/builder/planPantalla.js: fuera `oroComparable`, `AYUDA_PLAN.porDentro` y `AYUDA_PLAN.listaSinMotor`; el «?» de lo que cuenta con una lista ya no habla de la línea «Comprobación».
- Se queda de components/backtesting/PlanPorDentro.js la PETICIÓN de los candidatos (`peticionPorDentro`, `motivoSinPeticion`, `intervaloDe`), que «Tu dinero» con varios valores manda a /api/plan; el componente sigue en el archivo hasta retirar el Backtesting suelto (sin uso en el plan). /api/plan sigue devolviendo `finalPorDentro` (lo usan las pruebas de oro de plan-tu-dinero-lista.js).
- Comprobaciones adaptadas: plan-por-dentro.js (apartado 3: «Tu dinero» y «Detalle», sin «por dentro» ni peticiones aparte), plan-detalle.js (dos pestañas; sin la línea «Comprobación») y plan-velas.js (fuera la prueba de oroComparable).
- Ninguna cifra cambia.

## 169. «Comparar con otras estrategias», parte a: ids como texto y copias sin guardar (16/11)

Primera parte de «Comparar con otras estrategias» (boceto bocetos/detalle-final.html, pestaña 3; Sergi dijo «sí, los cinco» el 16/11). Sin pantalla nueva todavía: prepara «Comparar planes» para aceptar copias sin guardar.

- lib/builder/comparaPlanes.js: los ids se comparan como TEXTO (`mismoId`): los planes guardados tienen un número y las copias, «v-<id de la estrategia>». `elegidosIniciales` y `alterna` devuelven cada id tal como es (un 4 sigue siendo 4). `copiaConEstrategia(a, estrategia, nombrePlan)` = `planDe` con los ajustes de AHORA del plan abierto (con lo no guardado) y otra estrategia; solo cambia la estrategia. Nombre «<plan> · con <estrategia>». `copiasDe`, `esCopia`, `paraRecordar` (lo que se guarda en el navegador, sin copias) y `TITULO_COPIA`.
- components/BuilderPlan.js: `comp.copias` (ids de estrategias de tarjetas; de momento solo llega por `inicial.compararCopias`, la pantalla para elegirlas es la parte b); `copiasComp` y `todosComp` (guardados + copias) alimentan las fichas, las peticiones y la línea de la prueba del paso 2. Una copia se calcula con la misma llamada y la misma caché que un plan guardado.
- components/ComparaPlanes.js: ids como texto; en una copia, en lugar de «Abrir» y «⧉», la etiqueta amarilla «sin guardar» (tooltip TITULO_COPIA). «Guardar como plan» llega en la parte d.
- Comprobación: comparar-planes.js, apartado 5 (13 nuevas). A mano: la copia del plan A con su misma estrategia acaba en 10.694,29 €, igual que el plan A.
- Ninguna cifra cambia.

## 170. «Comparar con otras estrategias», parte b: el botón y su desplegable (17/11)

Boceto bocetos/detalle-final.html, pestaña 3 (puntos 1, 2 y 5 aceptados por Sergi el 16/11).

- components/MenuCompararEstrategias.js (nuevo): botón «Comparar con otras estrategias ▾» junto a «Comparar planes» (solo con estrategia en el plan); desplegable opaco con tus estrategias de tarjetas MENOS la del plan, por nombre, con casillas, hasta 3 (MAX_COPIAS); buscador con ✕ si hay más de 6; «?» con ejemplo (AYUDA_COPIAS); «Cancelar» y «Comparar (N)». Se cierra al pulsar fuera o con Esc.
- lib/builder/comparaPlanes.js: `MAX_COPIAS` (= MAX_COMPARAR − 1), `ID_AHORA` y `copiaDeAhora` («<plan> · tal como está»: el plan de la pantalla tal cual), `eleccionCopias` (la base es el plan guardado si no tiene cambios; si los tiene o es nuevo, «tal como está»; detrás, una copia por estrategia), `AYUDA_COPIAS`.
- components/BuilderPlan.js: `comp.conAhora`; «Comparar (N)» entra en la comparación con la base y las copias elegidas; al salir de la comparación, las copias se olvidan (al volver con «Comparar planes» salen solo los guardados) y nunca se recuerdan en el navegador.
- Comprobación: comparar-planes.js, apartado 6 (15 nuevas). A mano: «Plan A · tal como está» acaba en 10.694,29 €, igual que el plan A.
- Ninguna cifra cambia.

## 171. «Comparar planes»: los costes se comparan por lo que significan (17/11)

Visto por mí en la app al probar §170 con la sesión de Sergi (plan 7 «Prueba editor EMA20» con SuperTrend 10/3): las dos tarjetas decían «impuestos de España · 0,37 € fijos por operación» y aun así salía ⚠ en impuestos y comisiones («No tienen los mismos impuestos o comisiones»). La clave comparaba el JSON guardado de los costes, y el plan guardado y su copia los escriben distinto con el mismo significado.

- lib/builder/comparaPlanes.js: claveCostes compara el régimen de impuestos, el % de comisión, el mínimo por orden y las horquillas mayores que 0 (sin costes = ceros).
- Comprobación: comparar-planes.js, apartado 7 (3 nuevas).
- Ninguna cifra cambia (solo desaparece un ⚠ falso).

## 172. «Comparar con otras estrategias», parte c: la vista «Tabla» (17/11)

Boceto bocetos/detalle-final.html, pestaña 3 (punto 3 aceptado por Sergi el 16/11): como la tabla «COMPARATIVA DE ESTRATEGIAS» de «La cartera por dentro», pero con el cálculo del plan.

- lib/builder/comparaPlanes.js: COLUMNAS_TABLA (Operaciones, CAGR, Ganancia, Ganadoras, Profit Factor, Peor caída, Peor caída €, Dinero en valores, Tiempo invertido); filaTabla(respuesta, plan) saca la fila del plan y las de sus valores de detallePlan (la pestaña «Detalle»: nada se calcula aparte); bhTabla: «Buy&Hold» de los valores del plan con sus reglas (referencia ACTIVO), SOLO si todos los planes tienen los mismos valores, dinero, periodo y costes; mejoresTabla (★); AYUDA_TABLA con ejemplo; eleccionCopias entra con vista «tabla».
- components/ComparaPlanes.js: conmutador «Tabla / Tarjetas» junto a «Cifras de cada plan»; en «Tabla», una fila por plan (punto de color, nombre, «· sin guardar» en las copias, debajo la estrategia y el valor o cuántos valores) con ▸ para ver sus valores, «Expandir todo / Plegar todo», ⚠ y ★ como en las tarjetas (ganancia y caída en € dependen del dinero; CAGR y caída en %, del periodo) y la fila Buy&Hold; gráfico de 470 px. «Ocultar ▲» solo con las tarjetas.
- components/BuilderPlan.js: comp.vista (null = tarjetas; desde «Comparar con otras estrategias», «tabla»; se olvida al salir).
- Comprobación: comparar-planes.js, apartado 8 (las respuestas de prueba llevan ya el libro, como las de /api/plan). A mano: plan A +694,29 € (10.694,29 − 10.000), 1 operación ganadora, PF «—»; TEST aportó 857,14 € antes de impuestos.
- Ninguna cifra cambia.

## 173. «Comparar con otras estrategias», parte d: «Guardar como plan» (18/11)

Boceto bocetos/detalle-final.html, pestaña 3 (punto 4 aceptado por Sergi el 16/11). Cierra «Comparar con otras estrategias».

- components/ComparaPlanes.js: en cada copia sin guardar, junto a la etiqueta «sin guardar», el botón verde «Guardar como plan» (en las tarjetas, en la línea plegada y en la vista «Tabla»). Solo con conexión a la base.
- components/BuilderPlan.js: pideGuardarCopia abre la ventana del nombre («Guardar «<copia>» como plan nuevo»), con «<plan> · <estrategia>» propuesto (el plan tal como está: «<plan> (copia)»); al guardar, crearPlan con el plan de la copia TAL CUAL, su pestaña detrás de la abierta, y se sigue comparando con el plan guardado en el sitio de la copia (trasGuardarCopia). El plan abierto no cambia (ni sus cambios sin guardar).
- lib/builder/comparaPlanes.js: nombreParaGuardar, trasGuardarCopia; TITULO_COPIA lo menciona; AYUDA_TABLA aclara que la ganancia de cada VALOR es antes de comisiones e impuestos (como en «Detalle») y por eso no suman la del plan.
- Comprobación: comparar-planes.js, apartado 9 (9 nuevas, con una base falsa que apunta lo que se guardaría).
- Ninguna cifra cambia.

## 174. Pantalla del plan: cabecera más compacta y franjas fijas (17/11)

Pedido por Sergi el 18/11 con capturas del plan 4 (punto 1 de tres: después, selectores de estrategia y ☀/☾).

- components/BuilderPlan.js: «Comparar con otras estrategias ▾» y «Comparar planes» suben a la fila de las pestañas de planes, a la derecha (data-comparar-arriba; las pestañas miden el ancho que les queda); la línea «La estrategia, tal como la usa este plan» va dentro de la línea de los avisos (avisosDe(uso)).
- «◀ Ocultar el panel» en una franja de 40 px (ALTO_BARRA_COL, data-barra-izq) a la misma altura que las pestañas «Tu dinero / Detalle»; en escritorio (≥ 1000 px) las dos son position: sticky (clase bp-fijo) con fondo opaco: al bajar por cada columna se quedan arriba. En el móvil, como antes.
- Comprobado por mí en la app (plan 7, 1400×800): con la rueda en cada columna las dos franjas se quedan arriba; el desplegable de comparar se abre por encima; 64.625 €; consola sin errores.
- Ninguna cifra cambia.

## 175. Selectores de estrategia como el selector de valores (17/11)

Pedido por Sergi el 18/11 (punto 2 de tres). El desplegable de «Comparar con otras estrategias» se veía mal: la casilla del navegador salía ENCIMA del nombre y centrada (un estilo global de input/label la descolocaba).

- components/ListaEstrategias.js (nuevo): ListaEstrategias = buscador con ✕ siempre (sin mayúsculas ni acentos, palabra a palabra), casilla DIBUJADA a la izquierda del nombre (cuadrado; círculo si es de una sola), filas compactas, «N seleccionadas», etiqueta a la derecha y las marcadas AL ABRIR, arriba (no saltan al pulsar). SelectorEstrategia = botón con la elegida y su etiqueta que abre la lista de una; se cierra al elegir, al pulsar fuera o con Esc.
- components/MenuCompararEstrategias.js: usa ListaEstrategias (hasta 3, como antes).
- components/BuilderPlan.js: el <select> «Estrategia» del bloque pasa a SelectorEstrategia: «pasa el azar» en verde, «no pasa» en rojo, «sin prueba», «semanal»; la estrategia borrada del plan, arriba con su etiqueta en amarillo; las de código, en gris al final. Las SEMANALES ya se pueden elegir (el <select> las dejaba apagadas aunque desde §145 el plan las admite; decidido por mí: es lo ya decidido, «el plan manda»).
- Comprobaciones: comparar-planes.js apartado 6 adaptado (filas con role=checkbox) + 5 nuevas y apartado 10 (5 nuevas: selector del bloque); borrar.js mira el botón en vez de la <option>.
- Comprobado por mí en la app (plan 7): las dos listas se ven bien; al cerrar sin elegir, 64.625 € y sin cambios pendientes; consola sin errores.
- Ninguna cifra cambia.

## 176. ☀/☾ en el Builder, parte 1: los colores, variables (17/11)

Pedido por Sergi el 18/11 (punto 3 de tres). Se hace por partes; en esta NADA cambia a la vista.

- lib/builder/estilo.js: B, CHIPS y S usan variables CSS con el color de siempre de reserva («var(--bd-fondo, #0f1419)»): donde nadie las pone (Tesis y lo demás que usa B) se ve igual. TEMAS_BUILDER: oscuro = los colores de siempre; claro = el «Papel gris» del screener (lib/screener/colores.js) más las claves que el screener no tiene (resultado, siguiente…, chips, botón desactivado). varsBuilder(tema) da las variables.
- components/BuilderPanel.js: las pantallas del Builder van dentro de un contenedor (display: contents, data-tema-builder) con varsBuilder(t). TEMA_BUILDER_LISTO = false: de momento siempre el oscuro; el claro se enciende cuando todas las pantallas estén listas.
- Probado a mano en el navegador poniendo las variables del claro: fondo, tarjetas, textos y botones cambian; falta, pantalla a pantalla, lo pintado con colores fijos (cifras verdes y rojas, gráficos, piezas del Backtesting en el plan, ventanas «?» que se abren fuera del Builder).
- planes-montaje.js compara el fondo de los desplegables con B.tarjeta (antes con el color escrito).
- Ninguna cifra cambia.

## 177. ☀/☾, parte 2: los dos tonos de toda la app son los del screener; el Builder ya va en el oscuro del screener (17/11)

Decisión de Sergi (17/11): toda la app tendrá los dos tonos del screener: oscuro «Finviz» (menos oscuro que el de antes, con menos contraste: cansa menos la vista) y claro «Papel gris». Se llevará pantalla a pantalla a toda la app.

- lib/temas.js (nuevo): PALETAS { oscuro, claro } con las MISMAS claves; los valores del screener tal cual + las claves que usaba el Builder (resultado, siguienteFondo/Borde, chips).
- lib/screener/colores.js: TEMAS = PALETAS (mismos valores; el screener no cambia).
- lib/builder/estilo.js: TEMAS_BUILDER sale de PALETAS; la reserva de cada variable sigue siendo el color de antes (lo que no pone variables, como Tesis, no cambia). El botón verde lleva fondo y texto propios (botonVerde, botonVerdeTexto): en el tono del screener, verde #2f7d45 con texto blanco.
- Con esto el Builder (Estrategias, Planes, creador, validar y plan) se ve YA en el oscuro del screener (TEMA_BUILDER_LISTO sigue en false: el claro aún no se enciende). Los colores fijos de cada pantalla (cifras verdes/rojas, líneas de los gráficos) se ven bien sobre este gris; las cajas del Backtesting dentro del plan siguen con su azul oscuro (parte siguiente).
- Ninguna cifra cambia.

## 178. ☀/☾, parte 3: la pantalla del plan, lista para los dos tonos (17/11)

- lib/temas.js y lib/builder/estilo.js: colores con significado como variables (C: verde, rojo, amarillo, azul, morado, naranja, cian…, rejilla y eje de los gráficos, fondo de «Ampliar», marca amarilla, fondo del «NO»). En el oscuro, los del Builder de antes; en el claro, más oscuros para leerse sobre el papel.
- components/BuilderPlan.js, PlanDetalle.js, FiltrosDelPlan.js, BuilderPestanas.js, ListaEstrategias.js, BuilderFila.js, BuscadorValor.js, VentanaPregunta.js: sus colores fijos pasan a B/C (cifras que suman y restan, líneas del gráfico, colores de cada valor en «Valor a valor», movimientos del historial, botón rojo de borrar…). Sin ningún «color + transparencia» que se rompa con las variables (comprobado).
- Las piezas del Backtesting dentro del plan (.bp-mc): sus variables de toda la app (--bg, --border, --text…) pasan a las del tono, y sus colores de texto escritos tal cual (#cde5ff, #d0e8fa…) se cambian por los del tono con una regla CSS solo dentro del plan (COLORES_PIEZAS). El Backtesting suelto no cambia.
- Comprobado por mí en la app (plan 7) con el claro puesto a mano en el navegador: tarjetas, cifras, gráfico, «Detalle» y la lista de valores se leen bien. SIN HACER: el gráfico de velas (AssetSignalChart, de lightweight-charts: dibuja en canvas con sus colores, no admite variables) y el Gantt siguen oscuros en el claro; van en una parte aparte.
- planes-pantalla.js compara los colores por signo con C (no con el color escrito).
- Ninguna cifra cambia.

## 179. ARREGLO: los gráficos del creador y de «Validar» volvían a salir vacíos desde §176 (17/11)

Fallo mío de §176 (V9.1238): lightweight-charts (dibuja en canvas) recibía los colores como «var(--bd-…, #…)» y fallaba con «Cannot parse color»: el gráfico de «Señales en el gráfico» del creador (components/BuilderSenales.js) y las velas de «Validar» (components/BuilderAzarVelas.js) salían vacíos. Las comprobaciones automáticas no dibujan estos gráficos y no lo vieron. Visto por mí en la app al revisar el creador.

- lib/builder/estilo.js: colorReal(v, el) da el color real de una variable (la lee en el contenedor del tono; sin él, el de reserva); un color normal pasa tal cual.
- BuilderSenales.js y BuilderAzarVelas.js: las opciones del gráfico usan colorReal (fondo, texto, bordes y la rejilla, que pasa a C.rejilla).
- Comprobado en la app: el gráfico de señales de «Prueba editor EMA20» se dibuja; las velas de su prueba, también, con las cifras de referencia (55.706 €, 123 operaciones, 42,3 %, 29,1 %, 68,7 %); sin «Cannot parse color» en la consola.
- LECCIÓN: todo color que vaya a lightweight-charts (o a un canvas) tiene que pasar por colorReal.

## 180. ☀/☾ en el Builder, parte 4: las portadas de Estrategias y de Planes (17/11)

Las portadas (components/BuilderPanel.js) y las piezas pequeñas que usan pasan sus colores fijos a las variables del tono. En el oscuro no cambia nada que se vea (cada variable lleva de reserva su color de antes; fuera del Builder —Tesis, screener— se ven igual).

- BuilderPanel.js: el ✓ de los pasos hechos, las cifras de la portada de Planes (CAGR, peor caída, puntos frente a QQQ: VERDE_P/ROJO_P = C.verde/C.rojo) y el aviso de error (C.amarillo); la sombra de los menús, con la variable --bd-sombra.
- Resaltado.js (palabras encontradas en los buscadores): C.marca. ProteccionPanel.js (aviso «No se pudo enseñar…»): C.rojo. BorrarPrueba.js (aviso de suerte): C.amarillo. LimpiarBusqueda.js (la ✕): var(--bd-texto).
- Revisado por mí en la app forzando el claro por JS: portada de Planes (tabla, cifras en verde/rojo legibles, botones) y de Estrategias (lista, chips, resaltado del buscador); en oscuro, los colores medidos son los de antes. Pendiente para cuando se encienda el claro: la barra de desplazamiento horizontal sale oscura (color-scheme del navegador).
- Ninguna cifra cambia (portada de Planes: 88.218 €, 75.123 €, 64.625 €).
- comunes.sh: todo en verde salvo backtesting-panel.js, que da «distinto» en SelectorValores solo por la ✕ (su estilo dice ahora var(--bd-texto, #e6edf3)); con la ✕ nueva en los dos lados, 0 fallos. En el Backtesting se ve igual (allí la variable no existe y vale #e6edf3).

## 181. ☀/☾ en el Builder, parte 5: el creador de estrategias (17/11)

El creador (components/BuilderEditor.js), el dibujo de la regla (BuilderDibujo.js), el editor de las de código (BuilderCodigo.js), el buscador de estrategias (BuscadorEstrategia.js) y el menú de la fila de condición (BuilderFila.js) pasan sus colores fijos a las variables del tono. En el oscuro se ven igual: las claves nuevas llevan en oscuro el color de antes.

- Claves nuevas en las dos paletas (lib/temas.js) y en C (lib/builder/estilo.js): cVerdeAzulado (protección), cGrisSuave (órdenes y cajas grises del dibujo), cSi / cNo (etiquetas del dibujo), cCajaVerde (caja «Compro…» del dibujo), cAvisoFondo (aviso de versión), cVerdeVivo. Las sombras de los menús, con --bd-sombra.
- Única diferencia en oscuro: el resaltado de la fila activa del buscador de estrategias pasa de #1f3350 a C.hover (#263766), el mismo que el resto del plan.
- Los gráficos de «Señales en el gráfico» (BuilderSenales.js) NO se tocan aquí: van a lightweight-charts y necesitan colorReal; parte aparte.
- scripts/comprobaciones/screener.js: «la pantalla ya no lleva los colores fijos de antes» no cuenta las definiciones de las variables del tono (--sc-cAvisoFondo vale #3a3220 en oscuro y no se pinta en ningún sitio).
- Revisado por mí en la app (Prueba editor EMA20): Tarjetas y Dibujo de la regla en oscuro (igual que antes) y en claro forzado (bien); «Señales en el gráfico» se dibuja, sin errores en la consola.
- Ninguna cifra cambia.

## 182. ☀/☾ en el Builder, parte 6: «Señales en el gráfico» del creador (17/11)

components/BuilderSenales.js. DECIDIDO por mí: el GRÁFICO (velas, flechas, puntos, medias, canales, etiquetas de cada operación y franjas con su recuadro oscuro) conserva sus colores en los dos tonos, como en las plataformas de gráficos; el fondo, los textos y la rejilla del gráfico ya seguían el tono (colorReal, §179). Lo que cambia es lo de la página alrededor:

- AMARILLO y ROJO (avisos y errores) pasan a C.amarillo / C.rojo; la línea de nivel de los osciladores (RSI…), que va a lightweight-charts, con colorReal.
- Lo cambiado frente a lo guardado (borde #d9a53a y texto #e0c27a) → C.cambioBorde / C.cambioTexto; el botón de periodo activo (#1f3350) → C.hover; «▬ franjas» de la leyenda → C.azulFranja.
- Tabla «Las cifras de la regla»: los colores de lib/coloresCifras.js (sube #00e5a0, baja #ff4d6d, cuenta #ffd166), aquí con variables (C.cifraSube, C.cifraBaja, C.cifraCuenta) y las mismas reglas; lib/coloresCifras.js no se toca (lo usan el Backtesting y otros, y algunos de sus colores van a canvas).
- Claves nuevas en las dos paletas: cCambioBorde, cCambioTexto, cAzulFranja, cCifraSube, cCifraBaja, cCifraCuenta (en oscuro, el color de antes).
- Revisado por mí en la app con «Retroceso líderes RSI2» (tiene RSI): en claro forzado, gráfico de precio y RSI dibujados (14 lienzos), tabla legible; en oscuro, Win Rate #00e5a0 y Operaciones/Tiempo #ffd166 como antes; sin «Cannot parse color».
- Pendiente al encender el claro: algunas medias (amarilla #f2cc60) y la línea del RSI se ven pálidas sobre el fondo claro; valorar con Sergi si el gráfico usa otros colores en claro.
- Ninguna cifra cambia.

## 183. ☀/☾ en el Builder, parte 7: «Validar» (17/11)

BuilderAzar.js, BuilderAzarResultado.js y BuilderAzarVelas.js pasan sus colores fijos a las variables del tono (en oscuro, los de antes).

- BuilderAzar: amarillo, rojo y verde → C.amarillo, C.rojo, C.verde.
- BuilderAzarResultado (abanico y veredicto, SVG): azul, verde, rojo del veredicto (#ff7b72), amarillo, naranja, gris claro de «Sin veredicto» (#c9d1d9) y gris → C (claves nuevas cRojoVeredicto y cTextoClaro).
- BuilderAzarVelas: fondo del diálogo (#010409 → C.fondoDialogo), botones activos (#1f2937 → C.activo), error (C.rojo) y la zona «dentro» de las velas (#182431 → C.zonaVelas; va a lightweight-charts: zonaDentro la pasa por colorReal una vez). Las flechas y puntos del gráfico, iguales en los dos tonos.
- Claves nuevas en las dos paletas: cRojoVeredicto, cTextoClaro, cFondoDialogo, cZonaVelas, cActivo.
- Revisado por mí en la app (Prueba editor EMA20): Validar, resultado de la prueba y sus velas en claro forzado; cifras de referencia idénticas (55.706 €, 111.156 €, 44.332 €, 13.824 €, 73,9 %, 123 operaciones; velas 42,3 %, 29,1 %, 68,7 %); sin errores de color en la consola.
- Visto de paso: «📋 Copiar para Claude» (components/BotonCopiar.js, común a la app) sigue oscuro en claro: va con las ventanas «?» al encender el claro.
- Ninguna cifra cambia.

## 184. ☀/☾ en el Builder, parte 8: ventanas «?» y EL CLARO ENCENDIDO (17/11)

Con esto, Estrategias y Planes (todo el Builder) siguen el botón «☀ Claro / ☾ Oscuro» de la barra de arriba, como el screener.

- components/BuilderPanel.js: TEMA_BUILDER_LISTO = true. En claro, CSS_CLARO_BUILDER: color-scheme: light (barras de desplazamiento y controles del navegador en claro) y las variables generales de la app (--bg, --bg2, --bg3, --border, --text, --text2, --text3, --text-legible, --accent, las de styles/globals.css) pasan a las del tono dentro del Builder: así «📋 Copiar para Claude» y las piezas comunes también van en claro. En oscuro no se pone nada (nada cambia).
- components/BuilderAyuda.js: la ventana del «?» va (por portal) al contenedor del tono del Builder si lo hay, para heredar sus colores; si no (screener, resto de la app), a la página como siempre. Sombra con --bd-sombra.
- pages/index.js: el tooltip del botón dice «Cambia el Screener, Estrategias y Planes (el resto de la app, más adelante)».
- DECIDIDO (recomendación mía, a confirmar por Sergi): los gráficos de «Detalle» que vienen del Backtesting (AssetSignalChart y GanttChart) se quedan con su recuadro oscuro en claro, como un gráfico incrustado; se rehacen al retirar el Backtesting suelto.
- Revisado por mí en la app pulsando ☀: portada de Planes, plan «Prueba editor EMA20» (64.625 €, 20,54 %), ventana «?» por encima de todo y en claro, «Detalle» (cifras y velas); vuelto a ☾ (el tono de Sergi).
- Pendiente apuntado: en claro, algunas líneas de los gráficos (media amarilla, RSI) salen pálidas; el resto de la app (Tesis, Watchlist, Dashboard…), más adelante.
- Ninguna cifra cambia.

## 185. Varios bloques, parte 1: el cálculo (17/11)
Primera parte de «varios bloques» (boceto bocetos/varios-bloques.html; decisiones de Sergi del 15/11 y 17/11). Solo el MOTOR: en la app nada cambia todavía (la pantalla, en la parte 2).
- lib/planes/plan.js: con DOS o más piezas «estrategia» (los bloques), el plan es UNA SOLA CUENTA (esBloques). El dinero libre (aportaciones y lo que sale de cada venta) y el dinero ocioso son de la cuenta (pieza interna «cuenta», con el ocioso del plan: el mismo en todos los bloques); cada bloque solo tiene sus posiciones. Cada día: salen las posiciones de cada bloque (su dinero vuelve a la cuenta) → entran las aportaciones en la cuenta → entran las compras del día, primero las del bloque MÁS ATRASADO respecto a su % (peso − su valor ÷ patrimonio, a la apertura), pagadas con la liquidez de la cuenta y, si falta, vendiendo del ocioso solo lo necesario → al cierre, lo que queda en la liquidez pasa al ocioso (regla del 1 %).
- reparto.dineroLibre: 'tope' (por defecto) = un bloque no compra por encima de su % del patrimonio de ese día; 'prioridad' = sin tope. Dentro de un bloque con lista, el reparto entre sus valores (concentrado / compartido) calcula con el PRESUPUESTO del bloque (con tope, peso × patrimonio; sin tope, el dinero libre + lo invertido); un bloque de un valor compra lo que le deja su tope. Ojo (dicho a Sergi): con «solo prioridad» y un bloque concentrado de máx. 1, el primero que da señal se lo queda todo y el otro puede quedarse sin dinero (prueba 1 y 2).
- Impuestos de la cuenta: lotes FIFO y regla de los dos meses por valor (ya lo eran: un valor en dos bloques comparte sus lotes); el de julio sale de la liquidez de la cuenta, luego del ocioso y luego de las posiciones de todos los bloques a prorrata.
- De momento (validaPlan lo dice): solo bloques de estrategia, el mismo ocioso en todos, sin apalancar, sin «compra más acción», sin vender para volver al reparto («nunca»), y el ocioso no puede ser el valor de un bloque.
- El libro (§155) trae además porBloque (compras, ventas, costes, valor final y lo ganado de cada bloque, antes de comisiones) y curvasBloque (lo ganado día a día con cada bloque). estrategias[id].dentro de cada bloque: la parte del patrimonio en sus posiciones.
- Varias listas: los candidatos de cada bloque con lista van en datos.listas[id] (con un bloque, datos.lista, como siempre). pages/api/plan.js: con varios bloques, cuerposLista = { id: petición } (la misma que con ese bloque solo) y pide /api/multibacktest para cada uno.
- lib/planes/evalua.js: con varios bloques, las referencias son QQQ, SPY, liquidez y el mismo plan con el ocioso en liquidez (sin «comprar y mantener el valor / la lista»).
- Con UN bloque, nada de esto: el cálculo de siempre, sin tocar.
- Comprobación nueva scripts/comprobaciones/plan-bloques.js (en comunes.sh), a mano: tope (12.156 €; con prioridad 13.200 €), el más atrasado primero y el ocioso común (14.300 €, vende 30,8 del ocioso), un valor en dos bloques con impuestos FIFO de la cuenta (2020: 400 € de plusvalía, no 66,67; final 2.621 €), dos bloques iguales al 50 % = un bloque con todo (al céntimo, día a día) y la validación.
- Ninguna cifra cambia.

## 186. Varios bloques: el dinero de una venta a mitad de sesión, después de las compras del día (17/11)
Norma de Sergi (15/11): «solo lo que se podría hacer en la realidad». Con varios bloques, el dinero de una venta que NO es a la apertura (un stop a mitad de sesión, una venta al cierre) no ha llegado cuando otro bloque compra a la apertura: espera en su bloque (P.tarde) y pasa a la cuenta después de las compras del día. El tope y el «más atrasado» miran lo invertido de cada bloque (sin ese dinero que espera). Con un bloque, nada cambia (la lista de un solo bloque sigue como el Backtesting, la prueba de oro).
- Caso nuevo en plan-bloques.js (6), a mano: 1.000 €, X 70 % e Y 30 %; Y sube de 20 a 40 y salta su stop a 39 a mitad de sesión (585 €); X compra a la apertura con los 700 € que hay (70 A), no con 899,50 → final 1.355 € (con el cálculo de §185 daba 1.374,95).
- Ninguna cifra de los planes guardados cambia (todos de un bloque).

## 187. Varios bloques, parte 2: la pantalla (18/11)
Boceto bocetos/varios-bloques.html, pestaña 1 (decisiones de Sergi del 17/11, «sí, las cuatro»).
- lib/builder/planPantalla.js: los bloques en los ajustes. El bloque 1 son los campos de siempre (y la estrategia de la pantalla) con a.peso (su %); los demás, en a.bloques: [{ id, peso (%), estId, foto, activo, donde, lista, velas, filtros }]; a.dineroLibre ('tope' | 'prioridad'). planDe(a, estrategia, nombre, estrategiaDe) da una pieza por bloque (ocioso de la cuenta en todas, sin apalancar, «espera») y reparto.dineroLibre; ajustesDe hace lo contrario (ida y vuelta idéntica). foto: la estrategia guardada con el plan (se usa mientras siga siendo la elegida; si se elige otra, la de ahora). anadeBloque (el nuevo se lleva la mitad del bloque más grande y empieza con la estrategia y el valor del bloque 1), quitaBloque (su % pasa al bloque 1; sin bloques extra, los ajustes de un plan de un bloque, idénticos), repartirResto (en proporción hasta 100 %, con 2 decimales), sumaPesos, AYUDA_BLOQUES. cifrasPlan con varios bloques: la parte en valores de cada día es la suma de la de cada bloque (como con una lista), las operaciones de todos y sin «caídas frente al ocioso». Con un bloque, nada cambia (sin a.bloques).
- components/BuilderPlan.js: «Cartera» con la barra de colores por bloque, aviso rojo con «Repartir el resto» si no suman 100 %, el bloque 1 como siempre (con «Parte de tu dinero» si hay varios) y los bloques 2, 3… en filas plegables con su %, «🗑 Quitar», estrategia (SelectorEstrategia), velas, valores (el selector del Backtesting), «Reparto entre los valores del bloque» con varios valores y filtros. «+ Añadir bloque» vuelve (ya funciona). Con varios: «Reparto entre bloques» («Con tope» / «Solo prioridad»; «Vender para volver al reparto»: «Nunca», y «Cada año» / «Si se desvía» en gris, más adelante), el dinero ocioso pasa a «Tu dinero» («de la cuenta») y fuera «Compra más acción» y apalancamiento (una línea lo dice). Con un bloque con lista, una petición de candidatos por bloque (cuerposLista, con su parte del dinero inicial); /api/plan las pide (§185). Fuera, con varios bloques, la línea de la prueba del paso 2, «Acción elegida a mano» y «La estrategia, tal como la usa este plan» (son de una estrategia). Columna derecha como con una lista. «Comparar planes»: un plan de varios bloques sin listas se compara; con listas, de momento no (lo dice).
- ARREGLO DEL MOTOR (lib/planes/plan.js, encontrado al probar con precios reales): con varios bloques, todo el dinero libre iba al ocioso AL CIERRE; con un bloque, lo que hay a la apertura (aportaciones, ventas a la apertura) va al ocioso A LA APERTURA. Ahora igual: lo que sobra tras las compras del día, al ocioso a la apertura; lo que llegó a mitad de sesión, al cierre. Comprobado con precios reales (plan 7 con oro, sin impuestos ni comisión): un bloque 93.788,76 € = dos bloques iguales al 50 % 93.788,76 €, día a día. Con impuestos, 65.031,22 frente a 65.017,83 € (−13 €): con dos bloques cada uno manda su orden y Hacienda cuenta cada venta por separado (la regla de los dos meses, venta a venta): es lo que pasaría de verdad. Sin ocioso ni impuestos, dos bloques = la estrategia sola (55.706 €, la cifra de referencia del paso 1).
- COMPROBADO POR MÍ EN LA APP (plan 7, sin guardar; Sergi tiene oro, impuestos y 0,37 €): un bloque 64.625 €; «+ Añadir bloque» → 50/50 con la misma estrategia 64.312 € (dos órdenes cada vez); bloque 2 con SuperTrend 10/3 → 71.029 €, CAGR 21,68 %, −26,44 %; bloque 2 con AAPL y MSFT → 66.404 €; «Detalle» cuadra; sin errores en la consola; «Descartar cambios» → 64.625 € y sin cambios pendientes.
- plan-bloques.js: casos 7 (los ajustes: ida y vuelta, añadir, quitar, repartir) y 8 (la pantalla montada: filas, %, «Reparto entre bloques», ocioso en «Tu dinero», lo que se calcula, quitar y añadir, cuerposLista con lista), y en el 4, el ocioso que se mueve entre apertura y cierre. planes-montaje.js: «+ Añadir bloque» vuelve a estar.
- Pendiente (parte 3): «Detalle» con un piso por bloque (tabla «Qué aportó cada bloque», «Bloque a bloque», columna «Bloque»); parte 4: las filas «Solo el bloque A / B» y la portada.
- Ninguna cifra de los planes guardados cambia (todos de un bloque).

## 188. Varios bloques, parte 3: «Detalle» con un piso por bloque (18/11)
- Boceto bocetos/varios-bloques.html, pestaña 2 (aceptado el 17/11). Solo pantalla: el motor ya daba libro.porBloque, curvasBloque, la pieza de cada operación y cada movimiento, y estrategias[id].dentro (§185). Ninguna cifra cambia; con un bloque, «Detalle» igual que antes.
- lib/builder/detallePlan.js: con varios bloques, `bloques` = una fila por bloque en el orden del plan ({ n, nombre, donde, velas, peso, aporto = porBloque.ganado, aportoPct, cagr, operaciones, ganadoras, pf, caída de su curva, enEl = media de su parte del dinero cada día, dentro = días con algo dentro, valores }); sus valores salen de sus operaciones (suman lo del bloque); el «Dinero en él» y la caída de un valor solo si no está en otro bloque («—» y «en varios bloques» si lo está). `curvasBloques` («Bloque a bloque»), `dondeEsta` con la parte en valores partida por bloque (bq; los bloques suman «en valores» cada día), operaciones y movimientos con `bloque` (su número; lo de la cuenta, sin bloque), cabecera con `bloques`, «Copiar para Claude» con los bloques. Buscar «bloque 2» en el historial busca esa palabra entera (coincideBusqueda: el «2» suelto encontraría fechas y precios de otros bloques). Nunca «un valor» con varios bloques.
- components/PlanDetalle.js: COLORES_BLOQUE (y colorBloque) pasan aquí desde BuilderPlan (los mismos en los dos sitios). Línea que suma bloque a bloque (con su color y el «?» sumaBloques); cabecera «N bloques · M valores» (las velas, en cada bloque); tabla «Qué aportó cada bloque» (TablaBloques: bloques plegados al entrar, pulsar uno lo despliega, «Expandir todo / Plegar todo», fila del ocioso de la cuenta y fila «Los N bloques juntos» con el % de señales); «Cómo crece» con «El plan / Bloque a bloque / Valor a valor» (GraficoValores con el color de cada bloque); «Dónde está tu dinero cada día» con una franja por bloque; historial y «Todos los movimientos» con la columna «Bloque».
- plan-bloques.js, caso 9 (a mano, con los casos 1 y 3): +1.200 € y +956 € (12 % y 9,56 %), sus valores suman lo del bloque, 10.000 + 1.200 + 956 = 12.156 €, tiempo dentro del bloque 1 3/6, el día 0 el bloque 1 es el 60 %, curvas que acaban en lo ganado, buscar «bloque 2»; con A en dos bloques, +700 y +66,67 € y su «Dinero en él» «—», 2.000 + 766,67 − 145,67 = 2.621 €; y la pantalla montada (tabla, línea que suma, plegar y desplegar, «Bloque a bloque», franjas, columna «Bloque»).
- Pendiente (parte 4): las filas «Solo el bloque 1 / 2» en las alternativas de «Tu dinero», y la portada de Planes y «Comparar planes» con varios bloques con lista.

## 189. Panel del plan: «Tu dinero» arriba y plegado, bloques que se distinguen, ancho ajustable (18/11)
- Pedido por Sergi al ver la parte 3 (con capturas): «Tu dinero» arriba y «Cartera» debajo (eligió «arriba y plegado»); los bloques no se distinguían; mucho espacio sin usar a la izquierda; en el tono claro no se leían «Máx. activos simultáneos» ni «Criterio de entrada».
- «Tu dinero» va ARRIBA. En un plan guardado sale plegado en una línea (resumenDinero de lib/builder/planPantalla.js: «10.000 € · + 300 €/mes · 2016–2025 · impuestos de España · 0,185 € fijos por operación», y con varios bloques el ocioso de la cuenta); pulsar la cabecera o la línea lo abre. En un plan nuevo, abierto. Se recuerda por plan mientras dura la pantalla (no se guarda). inicial.dineroAbierto para las pruebas.
- Cada bloque: marco de su color (5 px a la izquierda) y cabecera teñida de su color (color-mix), el 1 azul, el 2 naranja… (los de «Detalle»).
- Las casillas y desplegables de las piezas del Backtesting (modo de asignación, etc.) llevaban un fondo oscuro escrito tal cual y, con el texto del tono, en claro no se leían: dentro del plan (.bp-mc) toman el fondo, el borde y el texto del tono. El Backtesting suelto no cambia.
- Borde del panel izquierdo ARRASTRABLE (de 300 a 760 px; se recuerda en este navegador, builder_plan_ancho_panel; doble clic = el ancho de siempre, hasta 520 px). Solo en pantallas de 1000 px o más.
- Pruebas: planes-montaje.js (la línea resumen del plan 4 y abrirla) y tesis-enlaces.js abren «Tu dinero» antes de escribir en «Dinero inicial». Ninguna cifra cambia.

## 190. Varios bloques, parte 4: «Solo el bloque N», portada y «Comparar planes» (18/11)
- Boceto bocetos/varios-bloques.html (puntos a y d de «Qué decidir», aceptados el 17/11).
- «Tu dinero»: con varios bloques, la tabla de alternativas («Frente a cada bloque solo y a no tener estrategia») lleva detrás de «Tu plan» una fila por bloque: «Solo el bloque N con todo tu dinero» = el mismo plan con ese bloque solo al 100 % y las mismas reglas (comisiones, impuestos, ocioso, venta el último día). Referencias BLOQUE_<id> en lib/planes/evalua.js (referenciasDe); con lista, datosDeReferencia le pasa los candidatos de su bloque (datos.listas[id] → datos.lista); /api/plan devuelve también sus órdenes; cifrasPlan las pone con su número (bloque) para el punto de color. «?» AYUDA_BLOQUES.soloBloque. Con un bloque, nada cambia.
- A mano (plan-bloques.js, caso 9): con el caso 1, «Solo el bloque 1» 10.000 € → 1.000 A a 10 → 12 = 12.000 €; «Solo el bloque 2» (B y C, concentrado máx. 2) 250 B a 20 → 25 (+1.250) y 1.000 C a 5 → 6 (+1.000) = 12.250 € = su plan de un bloque.
- Portada de Planes: la columna «Cartera» dice «2 bloques · «A» (60 %) + «B» (40 %)»; las cifras «al abrirlo» si CUALQUIER bloque lleva lista (antes solo miraba el primero: con lista en el bloque 2 habría intentado calcular sin sus candidatos).
- «Comparar planes»: un plan de varios bloques con listas ya se calcula: una petición de candidatos por bloque con lista (cuerposLista, la misma que arma su pantalla, con su parte del dinero inicial y la estrategia de ahora con la misma regla que la guardada; si no, lo dice por bloque). Su tarjeta: «2 bloques: A (60 %) + B (40 %) · ocioso …» (textoBloque de lib/builder/comparaPlanes.js).
- plan-bloques.js: caso 9 (las filas «Solo el bloque…», en la tabla detrás de «Tu plan»; con un bloque, ninguna) y caso 8 («Comparar planes» monta un plan guardado de dos bloques con lista y pide la petición del bloque 2 con 4.000 €).

## 191. «Qué aportó cada bloque»: el total arriba y plegado; el ocioso con su CAGR, su caída y su tiempo dentro (18/11)
- Pedido por Sergi al ver §188 (no entendía la tabla: «Los 2 bloques juntos» abajo parecía el total y no incluía el ocioso).
- La tabla empieza con «▸ Los N bloques (sin el ocioso)» plegada (como «Los N valores» con un bloque); al pulsarla, cada bloque; al pulsar un bloque, sus valores; «Expandir todo» lo abre todo. Debajo, el dinero ocioso de la cuenta.
- La fila del ocioso (en las DOS tablas, con uno o con varios bloques; celdasOcioso de components/PlanDetalle.js): «CAGR de su aportación» (la misma cuenta que un valor: (aportado + ganado con el ocioso) / aportado, al año; con las cifras de Sergi, (10.000 + 18.771) / 10.000 = 2,88 en 10 años ≈ 11,2 %), «Peor caída» de lo ganado con él (su curva diaria, caidaDeCurva) y «Tiempo dentro» (días con algo en el ocioso). Ganadoras y Profit Factor, «—» con el motivo al pasar el ratón: el ocioso entra y sale a trozos cuando los bloques sueltan o piden dinero, sin regla que acierte o falle (decidido con Sergi: no se emparejan sus compras y ventas).
- Pruebas: plan-detalle.js (el ocioso a mano: CAGR = (1.300 + 127,08) / 1.300 a la 1 / años, sin caída, con tiempo dentro) y plan-bloques.js (el total arriba y plegado, al pulsarlo los dos bloques, «Expandir todo»). Ninguna cifra del plan cambia.

## 192. Dos condiciones nuevas del catálogo: «Caída desde el máximo histórico» y «Primera vela del mes, trimestre o año» (18/11)
- Commit 1 del bloque «Con pesos» (debate del 18/11; boceto bocetos/bloque-con-pesos.html). Valen ya en las estrategias (paso 1, filtros del plan) y las usarán las reglas del bloque.
- «Caída desde el máximo histórico» (caidaDesdeMaximoHistorico, grupo «Precio y medias»): como «Caída desde el máximo» pero con el cierre más alto desde el primer dato que hay (el último día con ese máximo); se cumple cuando el mínimo de cierre desde ese día está al menos un X % por debajo y sigue cumpliéndose hasta que un cierre lo supere. Un cierre que falta: ese día «sin dato», sin tocar el máximo. Su calentamiento es HISTORIA_COMPLETA = 15.000 velas: quien la usa carga toda la historia que haya (recortaConCalentamiento toma lo que existe). Se hizo como condición aparte (no como opción de la de N velas) para no tocar la que ya existe ni sus filas.
- «Primera vela del mes, trimestre o año» (primeraVelaPeriodo, grupo nuevo «Calendario»): solo mira la fecha de la vela y la de la anterior (nada del futuro); se mira al cierre y se actúa a la apertura de la siguiente (en diario, la 2.ª sesión del periodo: el 02/01/2024 se cumple y se compra el 03/01). En velas semanales (todas en lunes) la semana cuenta para el periodo de su JUEVES (como la norma ISO): la del lunes 29/12/2025 es la primera de 2026. El «volver a los pesos cada año» del bloque «Con pesos» no usará esta condición: irá el primer día del periodo, como el rebalanceo de siempre.
- No se exportan a código (no están en EXPORTABLES de lib/editor/exporta.js). Ninguna estrategia, plan ni prueba guardada las usa: ninguna cifra cambia.
- Comprobación nueva condiciones-nuevas.js en comunes.sh (todo a mano: la serie de la caída con 10 cierres, el máximo de cada día, diarias y semanales por año/trimestre/mes, la primera semana de 2021 sacada de las diarias, una fila semanal sobre diarias que se conoce el viernes 08/01/2021, una estrategia que compra el 03/01/2024 a 103 €, la historia que pide, el catálogo y la frase).

## 193. Bloque «Con pesos», parte 1: el motor sin reglas (18/11)
- Commit 2 del bloque «Con pesos» (boceto bocetos/bloque-con-pesos.html). SIN PANTALLA: en la app nada cambia todavía.
- Pieza nueva `tipo: 'pesos'` (lib/planes/pesos.js: validación y cuentas puras; el dinero, en lib/planes/plan.js): `pesos: [{ simbolo, peso }]` (símbolos de Yahoo o 'LIQUIDEZ' = efectivo del bloque, que no rinde y no es el ocioso de la cuenta), `volver: { cada: 'nunca' | 'mes' | 'trimestre' | 'anio' | 'banda', puntos }` y `aportaciones: 'ahora' | 'partida' | 'atras' | 'liquidez'`.
- El dinero que le llega se compra en ese momento: «ahora» con la proporción que tiene el bloque, «partida» con los pesos de partida, «atras» rellenando los huecos hasta los pesos de partida (ej. 7.000 / 3.000 en 80/20 + 1.000 → todo al primero), «liquidez» a su efectivo. El primer día (el bloque aún vacío), siempre los pesos de partida.
- «Volver a los pesos»: el primer día de cada mes, trimestre o año (a la apertura, antes de las aportaciones de ese día, como el «cada año» de siempre) o, con la banda, a la apertura siguiente a un cierre en que algún peso se separa más de N puntos. Vende lo que sobra y compra lo que falta con lo cobrado.
- Regla del 1 % (decisión d del boceto): una orden del bloque cuya comisión pase del 1 % no se hace; su dinero espera en el bloque PARA ESE SÍMBOLO y se suma a su siguiente compra (con 95/5 y 300 €/mes a 0,185 €, los 15 € de un mes esperan y entran al siguiente con otros 15). En «volver a los pesos», lo que esperaba se reparte con lo demás.
- QQQ y SPY usan las series del plan (las de sus Buy&Hold, con los dividendos de lib/dividendosCartera.json); los demás símbolos, las velas de la caché (sin dividendos). Corregido lo dicho a Sergi el 18/11 («en toda la app sin dividendos»): en los planes, QQQ y SPY ya iban con dividendos.
- De momento va solo en el plan («De momento, un bloque «Con pesos» va solo en el plan»); un símbolo sin precio el primer día lo dice. /api/plan devuelve también las curvas de QQQ y SPY con este bloque; datosServidor carga sus símbolos.
- Comprobación nueva plan-pesos.js en comunes.sh: tres PRUEBAS DE ORO al céntimo (100 % A = comprar y mantener A con 300 €/mes, 0,185 € e impuestos; 50/50 «partida» = dos piezas al 50 %; 50/50 «cada año» = dos piezas con el rebalanceo anual) y a mano: «cada año» 11.550 € frente a «nunca» 11.600 €, banda de 4 puntos (vuelve) y de 5 (no), los cuatro modos de aportación, la regla del 1 % (7 órdenes, 1.598,705 €), la liquidez del bloque (11.470 €) y un símbolo que aún no cotiza.
- Con precios reales (base local, solo lectura; 2016–2025, 10.000 € + 300 €/mes, impuestos, 0,185 €): 100 % SPY = el Buy&Hold SPY del plan al céntimo (103.667,05 €); 80 % SPY + 20 % TQQQ: nunca 167.104 € (20,74 %), cada año 158.818 € (19,97 %), banda de 10 puntos con «al más atrasado» 153.551 € (19,58 %). Planes 4, 6 y 7: 88.218,04 €, 75.122,81 € y 64.625,48 € (iguales).

## 194. Bloque «Con pesos», parte 2: las reglas «si… entonces…» en el motor (18/11)
- Commit 3 del bloque «Con pesos». SIN PANTALLA todavía. Campo opcional `reglas` de la pieza (lib/planes/pesos.js: validación, series de las condiciones; el dinero, en lib/planes/plan.js). Sin reglas, todo exactamente como en §193 (la respuesta no lleva nada nuevo).
- Cada regla: `filas` (SI: condiciones del catálogo, cada una sobre su símbolo y con velas diarias o semanales; de la 2.ª en adelante «Y» u «O», con «Y» agrupado antes que «O»: A Y B O C = (A y B) o C), `accion` (pasar a unos pesos · mover un % de TODO el bloque de un símbolo a otro · mover un % de lo que hay en un símbolo · vender todo un símbolo a la liquidez del bloque), `mantenerMeses` (0–120), `despues` (volver a los pesos de partida · quedarse así · volver a los de partida cuando se cumplan otras condiciones) y `repetir` (una vez por caída · cada vez · solo una vez). Hasta 5 reglas y 6 condiciones por regla.
- Cuándo (decisiones del boceto, 18/11): cada día al cierre se miran las reglas en orden y como mucho una queda pendiente para la apertura siguiente. Mientras una regla está EN CURSO (desde que actúa hasta que se vuelve a los pesos de partida; con «quedarse», hasta que acaba «mantener») las demás esperan; durante «mantener» tampoco se vuelve a los pesos, y el dinero que llega va según los pesos de ese momento. Con «quedarse», los pesos que dejó la regla pasan a ser los de «volver a los pesos» y los de «al más atrasado».
- «Una vez por caída»: no se repite hasta que el símbolo de su PRIMERA fila cierre por encima del máximo de cierre (histórico) que tenía el día en que se cumplió.
- Fila SEMANAL: vale la última semana CERRADA y se conoce al cierre de la última sesión de esa semana → la orden, a la apertura de la sesión siguiente (normalmente el lunes). OJO: las filas semanales de los filtros de las estrategias (§149, proyectarSemanal) usan el dato desde el lunes siguiente (deciden al cierre del lunes y actúan el martes): un día más tarde. No se ha cambiado (cambiaría cifras); apuntado para igualarlo si Sergi quiere.
- Las condiciones miran las velas tal cual (sin dividendos) de su símbolo, QQQ y SPY incluidos; se cargan 60 años de historia (la caída desde el máximo histórico). Un símbolo sin velas lo dice («Faltan las velas de X (lo mira una regla del bloque)»).
- La respuesta del motor trae, por bloque con reglas, `pesos[id] = { historial: [{ cumple, actua, regla, que, movido, pesos }], estados: [regla en curso por día, 0 = ninguna] }` (para «Cuándo actuó cada regla» y la franja del «Detalle», commit 7).
- Comprobación nueva plan-pesos-reglas.js (a mano, velas inventadas): 80/20 que pasa a 60/40 al caer T un 40 % (08/03: mueve 2.540 €; vuelve el 09/04 moviendo 2.084,73 €; no se repite hasta que T marca 101; vuelve a actuar el 23/04; final 9.430,91 € frente a 9.200 € sin reglas), «cada vez» (12/04), «solo una vez», «volver cuando T cierre sobre su SMA (3)» (16/04), mover del bloque (8.549,09 €), mover de un activo (8.672,73 €), vender (8.200 €; el 22/04 se vuelve a cumplir con 0 € que vender), «quedarse» + «cada mes» (vuelve a los pesos nuevos: compra 185,61 € de S, a 60/40 serían 769,45), una fila diaria (actúa el jueves 04/03) frente a semanal (el lunes 08/03), «Y» antes que «O», validación.
- Con precios reales (2016–2025, 10.000 € + 300 €/mes, impuestos, 0,185 €): 80 % SPY + 20 % TQQQ «cada año» 158.818 €; con la regla «TQQQ cae un 40 % desde su máximo histórico → 60/40, 12 meses, vuelve, una vez por caída» 179.593 € (22,37 %), actuando en 02/2016, 11/2018, 03/2020, 01/2022 y 04/2025. Planes 4, 6 y 7 iguales.

## 195. Filas y filtros SEMANALES: el dato de la semana, al cierre del viernes (18/11; «como en la realidad»)
- Pedido por Sergi: «toda la app con sus estrategias, planes, filtros, etc. tiene que quedar como lo que haría yo en realidad; es igual que cambie resultados».
- Antes: proyectarSemanal (lib/filtros.js, la única pieza que lleva un dato semanal a las fechas diarias; la usan los filtros del Backtesting y de «Backtest de un valor», buildAlignedWeekly, el núcleo del catálogo y las filas semanales de los filtros del plan, §149) daba el dato de una semana desde el LUNES siguiente: se decidía al cierre del lunes y se actuaba el martes.
- Ahora: el día que CIERRA la semana (la sesión siguiente del activo es de otra semana; la última fecha de los datos, si es viernes) ya vale esa semana: se decide al cierre del viernes y se actúa el lunes. Si el viernes es festivo, la semana cierra el jueves. Igual que las reglas del bloque «Con pesos» (§194).
- Cifras que cambian (aceptado por Sergi): las 4 respuestas de la batería con filtro de mercado «RSI semanal del S&P 500 entre 40 y 100» (diario): V50 concentrado 959.415,58 € / 425 ops → 946.059,35 € / 436; V50 compartido 60.896,28 € / 506 → 61.634,34 € / 518; Degiro concentrado 55.266,29 € / 483 → 53.820,51 € / 494; Degiro compartido 25.148,05 € / 642 → 26.525,46 € / 667. Las otras 48 respuestas, R1–R3, planes 4/6/7, la prueba de EMA20 y todo lo guardado: iguales (ninguno usa filtros semanales sobre diario).
- Pruebas a mano actualizadas (filtros-extra.js, plan-filtros.js, plan-filtros-pantalla.js): la fila semanal compra el lunes d15 a 112 (antes, el martes d16 a 114).
- comunes.sh de este commit: todo en verde salvo bateria.js, que compara con la versión anterior y da justo esas 4 distintas (lo esperado).

## 196. Bloque «Con pesos», parte 3: junto a otros bloques, en la cuenta común (18/11)
- Commit 4 del bloque «Con pesos». SIN PANTALLA todavía. Un bloque «Con pesos» ya puede ir con bloques de estrategia (y con otros «Con pesos») en el mismo plan: esBloque / esBloques (lib/planes/plan.js) cuentan los dos tipos. Con piezas de activo o de cartera, no.
- Qué dinero coge (decidido por mí, contado a Sergi): el bloque no tiene señales, así que coge lo que le falta para su % (peso × patrimonio a la apertura − lo que vale) SOLO del DINERO NUEVO que entra ese día en la cuenta (aportaciones y lo que sale de las ventas de los otros bloques; lo de una venta a mitad de sesión cuenta como nuevo al día siguiente), en su turno del «más atrasado primero», siempre con su tope (también con «solo prioridad»). Así no hace órdenes cada día por diferencias pequeñas y el dinero que ya espera en el ocioso queda para las señales de las estrategias.
- Su liquidez (la de su peso y la que espera por la regla del 1 %) y lo que venden sus reglas se quedan en el bloque (no pasan a la cuenta). Sus reglas y «volver a los pesos» funcionan igual que solo. Los impuestos de julio, de la cuenta (liquidez, ocioso y luego todas las posiciones a prorrata, también las del bloque).
- El ocioso de la cuenta es el de los bloques de estrategia (con solo bloques «Con pesos», liquidez) y no puede estar en un bloque «Con pesos». Sin bloques de estrategia no sale la fila «El mismo plan con el ocioso en liquidez»; las filas «Solo el bloque N con todo tu dinero» salen también para los «Con pesos». En el libro, sus símbolos cuentan como «valor» y tienen su lo ganado por bloque (porBloque, curvasBloque).
- Comprobación nueva plan-pesos-bloques.js (a mano): X (lista [A], 50 %) y P (100 % B, 50 %): día 0, 500 A y 250 B; la venta de A (6.000 € nuevos) solo le da a P los 500 € que le caben (final 11.000 €, 5.500 € en la cuenta); con B a 25 no coge nada (12.250 €); con 1.000 €/mes solo coge de lo nuevo; dos bloques «Con pesos» (100 % A y 100 % B) = uno 50/50 al céntimo con 0,1 % e impuestos; lo que vende una regla se queda en el bloque; validación.
- Con precios reales (2016–2025, 10.000 € + 300 €/mes, impuestos, 0,185 €, ocioso GLD): 60 % «Prueba editor EMA20» en AAPL + 40 % «Con pesos» 80 % SPY + 20 % TQQQ (cada año, al más atrasado) = 162.328 € (estrategia +49.844, pesos +64.889, ocioso +32.049, costes 127, impuestos 30.027; descuadre 1e-9); «Solo el bloque 1» 159.093 €, «Solo el bloque 2» 158.382 €. Planes 4, 6 y 7 iguales.

## 197. Bloque «Con pesos», parte 4: la pantalla, secciones 1–3 (19/11)
- Boceto bocetos/bloque-con-pesos.html, pestaña 1 (aceptado por Sergi el 18/11). «+ Añadir bloque» pasa a ser un desplegable «+ Añadir bloque ▾» con «Con una estrategia» (lo de siempre) y «Con pesos». El bloque «Con pesos» nuevo sale en blanco: un activo sin elegir al 100 %, «volver a los pesos» nunca, el dinero que le llega «según los pesos de ahora», sin reglas (y no se calcula hasta elegir el símbolo: lo dice el aviso rojo del motor).
- Fila plegable con su color, su % y el resumen («Con pesos · 80 % SPY + 20 % TQQQ», debajo cómo vuelve a los pesos y adónde va el dinero que le llega), «Quitar» (su % pasa al bloque 1) y tres secciones con su «?» y ejemplo: 1 · Pesos de partida (por fila: buscador de símbolos con precios guardados más «Liquidez» del bloque, su %, una barrita y papelera roja; «+ Añadir activo» con lo que falte para el 100 %, como mucho 10; «Suman 100 % ✓» o en rojo lo que suman); 2 · Volver a los pesos del bloque (Nunca / Cada mes / Cada trimestre / Cada año / Si alguno se separa más de N puntos, 10 por defecto); 3 · El dinero que le llega (según los pesos de ahora / de partida / al que más se ha quedado atrás / a la liquidez del bloque).
- Ajustes (lib/builder/planPantalla.js): en a.bloques, { id, peso (%), tipo: 'pesos', pesos: [{ simbolo, peso (%) }], volver: { cada, puntos }, aportaciones, reglas? }; planDe lo convierte en la pieza «pesos» del motor (fracciones; «puntos» solo con «banda») y ajustesDe hace lo contrario (ida y vuelta idéntica). Las reglas se guardan tal cual (su pantalla, en la parte siguiente); si un plan las lleva, una línea lo dice.
- Para «Tu dinero» y «Detalle» el motor da, con varios bloques, la parte del patrimonio en cada bloque «Con pesos» cada día (ejecucion.bloquesPesos[id].dentro; sin bloque «Con pesos» la salida no cambia). cifrasPlan, detallePlan («Con pesos · 80 % SPY + 20 % TQQQ» en «Qué aportó cada bloque»), la petición de «Comparar planes», su descripción y la portada de Planes cuentan los «Con pesos» como bloques.
- Decidido por mí: de momento el bloque «Con pesos» va siempre detrás del bloque 1 de estrategia (un plan SOLO con pesos al 100 % llega en otra parte: el bloque 1 lleva la estrategia, la ruta y lo guardado del plan).
- Comprobación nueva plan-pesos-pantalla.js: ajustes (en blanco, planDe, ida y vuelta, banda, reglas tal cual, resumen, suma, quitar), motor a mano (X lista [A] 50 % + P 100 % B 50 %: P al 0,5 del patrimonio cada día; «Detalle»: X +1.000 €, P 0 €) y montaje con estado (menú, secciones, banda, «al que más se ha quedado atrás», añadir y quitar activos, «Quitar»). plan-bloques.js pulsa ahora «+ Añadir bloque ▾» → «Con una estrategia». Ninguna cifra cambia.

## 198. La comisión del plan, «por orden» (19/11)

- Pedido por Sergi: la comisión se cobra en CADA orden (compra o venta) y en la app «operación» es una compra y su venta. En «Tu dinero» del plan: «Comisión por orden», «€ fijos por orden», «€ por orden», el resumen plegado (textoComision: «0,37 € fijos por orden», «0,1 % por orden», «% con mínimo de X € por orden») y el «?» (AYUDA_PLAN.comision) reescrito con ejemplo (0,37 € por orden → comprar y vender cuestan 0,74 €; 0,185 € si el bróker cobra solo al comprar). El Backtesting suelto y los ajustes generales siguen con «por operación» (se retirarán). plan-por-dentro.js busca el texto nuevo. Ninguna cifra cambia.
- (V9.1260) En el bloque «Con pesos», el nombre largo del activo ya no tapa la casilla del %: BuscadorValor acepta anchoNombre (el nombre se corta con «…» y sale entero al pasar el ratón); los demás buscadores, igual.

## 199. Bloque «Con pesos», parte 5: la pantalla de las reglas, «Así se lee» y los ejemplos (19/11)

- Sección «4 · Reglas «si… entonces…»» del bloque (components/ReglasPesos.js; lo puro en lib/builder/reglasPesos.js), como el boceto bocetos/bloque-con-pesos.html. Cada regla: SI (filas del catálogo, las MISMAS del creador: components/BuilderFila.js, con «De quién» = los símbolos del bloque, los cuatro índices u «Otro símbolo…», «y además / o bien» y velas diarias o semanales) · ENTONCES (pasar a estos pesos, mover un % de todo el bloque, mover un % de lo que hay en un activo, vender todo un activo) · MANTENER (meses) · DESPUÉS (volver a los de partida, quedarse, volver cuando… con sus filas) · REPETIR (una vez por caída, cada vez, solo una vez); ↑ ↓ y papelera roja; «+ Añadir regla» (hasta 5) y «+ condición» (hasta 6) con el catálogo en una ventana. Los errores de validaReglasPesos salen debajo, en rojo.
- Las reglas se guardan en el ajuste del bloque en el formato del motor (§194; pesos en fracciones); filaDePantallaRegla / filasGuardadasRegla pasan las filas a la pantalla y vuelven idénticas. El catálogo de las reglas quita las condiciones que solo valen dentro del Nasdaq-100 (soloDelValor): en una regla se mira un símbolo suelto. Regla nueva: SI el primer símbolo del bloque cae un 20 % desde su máximo histórico, ENTONCES sus pesos de partida (para cambiar), volver a los de partida, una vez por caída.
- «Así se lee» (fraseBloquePesos): pesos de partida, volver a los pesos, el dinero que le llega y una frase por regla (fraseFila del creador para las condiciones). Sustituye a la línea «lleva N reglas: su pantalla llegará…».
- «Cargar un ejemplo» (EJEMPLOS_PESOS, nombres inventados): «80/20 que compra en caídas» (SPY/TQQQ, cada año; TQQQ −40 % → 60/40 12 meses), «60/40 que rota en caídas» (QQQ/TQQQ; mueve un 20 % del bloque de QQQ a TQQQ y se queda) y «Oro como refugio» (QQQ/GLD cada trimestre; SPY bajo su EMA 40 semanal → 20 QQQ / 50 GLD / 30 liquidez hasta que cierre por encima). Sus supuestos, en el «?». En un bloque en blanco se carga sin preguntar; si ya tiene algo, ventana propia «Sí, cargarlo / Cancelar». Cambia pesos, volver, dinero que le llega y reglas, no su % del plan.
- Comprobación nueva plan-reglas-pantalla.js: los tres ejemplos válidos para el motor y de ida y vuelta idéntica por los ajustes del plan, las frases, el catálogo sin las del Nasdaq-100, regla y acción nuevas, ↑ ↓, y el montaje con estado (sección 4, añadir, ENTONCES, DESPUÉS «cuando», velas, catálogo, «o bien», subir, borrar, ejemplo con y sin pregunta). Ninguna cifra cambia (el motor no se toca).
- (V9.1263) Revisado en la app (columna de 436 px): la etiqueta de cada paso (SI, ENTONCES, MANTENER…) va ENCIMA de su contenido; en las reglas el buscador no enseña el nombre del valor (BuscadorValor: anchoNombre={0} lo oculta); opciones cortas («Mover un % del bloque», «Quedarse así», «Una vez por caída»…; lo que hace cada una, en su «?»).
## 200. Bloque «Con pesos», parte 7: la fila «sin sus reglas», cuándo actuó cada regla y su franja (19/11)
- «Tu dinero»: por cada bloque «Con pesos» con reglas, fila «El bloque N sin sus reglas» (referencia SINREGLAS_<id> de lib/planes/evalua.js: el MISMO plan con ese bloque sin `reglas`; sus pesos, «volver a los pesos» y el dinero que le llega, iguales), detrás de «Solo el bloque N», con el color de su bloque y su «?» (AYUDA_PESOS.sinReglas, ejemplo 70.700 − 68.200 = 2.500 €). /api/plan cuenta sus órdenes como las demás filas. Los planes sin reglas no cambian (ninguna fila nueva).
- «Detalle»: tras «Qué aportó cada bloque», una tarjeta por bloque con reglas «Bloque N · cuándo actuó cada regla» (TarjetaReglas en components/PlanDetalle.js; datos de reglasDeBloques en lib/builder/detallePlan.js con ej.pesos[id].historial y .estados del motor, §194): la frase de cada regla («Así se lee»), una FRANJA de estado (gris = ninguna regla en curso; cada regla, su color; tooltip con las fechas) con la parte del tiempo en cada estado, y la tabla «Se cumplió / Actuó / Regla / Qué hizo / Movió / Pesos después» (las vueltas a los pesos de partida, «Acaba la regla N…», en gris). También en «Copiar para Claude».
- Portada de Planes y «Comparar planes»: el bloque dice cuántas reglas lleva («Con pesos · SPY/TQQQ · 1 regla»).
- Comprobación nueva plan-reglas-detalle.js (a mano: 30 sesiones; 80 % B + 20 % T, T cae un 50 % → 50/50 un mes y vuelta: movió 1.750 € y 2.430 €; final 10.850 € y sin reglas 9.800 €; franja 4 · 22 · 4 sesiones). Ninguna cifra de los planes guardados cambia (no llevan bloques «Con pesos»).

## 201. Bloque «Con pesos» recién añadido: el aviso, en palabras (19/11)
Visto en la app (19/11): al pulsar «+ Añadir bloque ▾» → «Con pesos», el bloque nace en blanco y arriba salía en rojo «✕ Pieza b2: «» no es un símbolo válido (en mayúsculas, como SPY, TQQQ o ^GSPC).».
- lib/planes/pesos.js (validaPiezaPesos): con el activo sin elegir, «Falta elegir el activo en «1 · Pesos de partida».» (un símbolo mal escrito sigue diciendo que no es válido).
- components/BuilderPlan.js: `enBloques(texto, plan)` (exportada) cambia en pantalla el «Pieza <id>:» del motor por «Bloque N:» (N = su puesto en plan.piezas, el mismo número de la columna izquierda); un id que no está o un texto sin pieza quedan igual. Ahora sale «✕ Bloque 2: Falta elegir el activo en «1 · Pesos de partida».».
- plan-pesos-pantalla.js: las dos pruebas del bloque en blanco miran el texto nuevo, más una de enBloques. Solo cambian textos de aviso: ninguna cifra cambia.

## 202. Plan con un aviso rojo: la columna derecha dice que espera (19/11)
Visto en la app (19/11) tras §201: con un aviso rojo arriba (el plan no es válido, p. ej. el bloque «Con pesos» en blanco), el plan no se calcula, pero la columna derecha se quedaba en «Calculando tu plan…» para siempre (con un solo bloque decía «Sin resultado todavía.»).
- components/BuilderPlan.js: en los dos `data-sin-resultado`, si hay errores de validaPlan, `ESPERA_ERRORES` = «Tu plan se calculará cuando arregles lo que sale en rojo arriba.». Sin errores, igual que antes.
- plan-pesos-pantalla.js: una prueba más (bloque en blanco → ese texto). Solo cambia un texto: ninguna cifra cambia.

## 203. El dinero ocioso con su propia regla, parte 1: el motor (19/11)
Decisiones de Sergi del 19/11 («sí, a todo»; boceto bocetos/ocioso-con-regla.html): la regla se escribe con filas del catálogo (todas a la vez, «Y»), se mira al cierre y actúa a la apertura siguiente, y mientras no se cumple el dinero espera en liquidez o en otro símbolo. Sin pantalla todavía: en la app nada cambia.
- lib/planes/ociosoRegla.js (nuevo): campo opcional de la pieza estrategia `ociosoRegla: { filas, siNo }` (filas = las de las reglas del bloque «Con pesos», validaFilas de lib/planes/pesos.js, ahora exportada); validaOciosoRegla (el ocioso no puede ser liquidez; siNo = LIQUIDEZ o un símbolo distinto del ocioso y del valor; solo «Y»), simbolosOciosoRegla, simbolosFilasOcioso y sinReglaOcioso.
- lib/planes/plan.js: validaPlan la comprueba (con varios bloques, la misma regla en todos: el ocioso es de la cuenta); con lista, siNo tampoco puede ser un valor de la lista (motivoListaNoCalculable). En el motor, `OCR` = quien tiene el ocioso (la pieza estrategia o, con varios bloques, la cuenta) con `ocReg` { dentro, fuera, serie (serieFilas), simbolos, cambio, estados }; el día i manda lo que dijo la regla al cierre de la víspera (objetivoOcioso). `cambiaOcioso` a la apertura: vende el ocioso de antes a la liquidez y cambia de símbolo; ese mismo día lo compra la lógica de siempre (un valor: aOcioso, salvo si la estrategia salió hoy dentro de la vela, que va al cierre; lista: sobranteAlOcioso a la apertura, con la regla del 1 %; varios bloques: el sobrante de la cuenta a la apertura de siempre). El último día no se cambia (se vende todo a su cierre). En el libro, los dos símbolos del ocioso son «ocioso». Salida nueva `ociosoRegla: { dentro, fuera, estados }` (1 = en el ocioso con la regla cumplida) solo si hay regla; estrategiasDe da como ocioso el de «dentro».
- lib/planes/estrategia.js (simbolosDe) y lib/planes/datosServidor.js: cargan las velas de siNo y de lo que miran las condiciones (con toda su historia, como las reglas de «Con pesos»). lib/planes/evalua.js: «el mismo plan con el ocioso en liquidez» quita la regla.
- Comprobación nueva plan-ocioso-regla.js (en comunes.sh). A mano: G a 11, 12, 9, 9, 11, 12, 13, 13 con la regla «G: cierre sobre su SMA (3)»: compra el 01/03 a 11, vende el 04/03 a 9 (8.181,82 €), vuelve el 08/03 a 12; final 10.000 × 9 × 13 / (11 × 12) = 8.863,64 € (siempre dentro, 11.818,18 €); igual con «si no se cumple, en H», con lista y con dos bloques. Sin regla, ninguna cifra cambia.

## 204. El dinero ocioso con su propia regla, parte 2: la pantalla (20/11)
Lo que se ve de §203 (boceto bocetos/ocioso-con-regla.html, pestañas 1 y 4). Donde se elige el dinero ocioso (en el bloque con uno solo; en «Tu dinero» con varios, porque es de la cuenta), si no es la liquidez, sale «Cuándo está dentro: Siempre / Solo cuando lo diga una regla». «Siempre» = lo de siempre (el plan no lleva regla: ninguna cifra cambia).
- Con «Solo cuando lo diga una regla» sale la fila de entrada «<ocioso>: cierre sobre su EMA 200, velas diarias» (decisión de Sergi, 19/11), que se cambia como cualquier fila del creador (components/BuilderFila.js: de quién —el ocioso, los índices u «Otro símbolo…»—, sus números y velas diarias/semanales); «+ condición» abre el catálogo (sin las condiciones que solo valen dentro del Nasdaq-100); varias filas, siempre «y además». Debajo «Si no se cumple: Espera en liquidez / En otro símbolo…» (buscador de los símbolos con precios guardados) y «Así se lee».
- components/OciosoRegla.js (nuevo) y lib/builder/ociosoReglaPantalla.js (nuevo, puro: filaOciosoDefecto, reglaOciosoNueva, conY, ociosoReglaDelPlan, fraseOciosoRegla, AYUDA_OCIOSO_REGLA). Las filas se pasan a pantalla y vuelven con las de lib/builder/reglasPesos.js.
- lib/builder/planPantalla.js: ajuste nuevo a.ociosoRegla (null por defecto) = { filas, siNo } en el formato del motor; planDe lo pone en la pieza (con varios bloques, en todas las de estrategia; nunca en las de «Con pesos») solo si el ocioso no es la liquidez; ajustesDe lo lee de la pieza. Sin regla, la pieza no lleva el campo: los planes guardados no cambian (huella idéntica).
- Los avisos rojos de arriba son los del motor (validaOciosoRegla), p. ej. «Si no se cumple» igual que el ocioso.
- Comprobación nueva plan-ocioso-regla-pantalla.js (en comunes.sh): lo puro (fila por defecto, frases, ida y vuelta con uno y con varios bloques) y el montaje con estado.
- Falta (parte 3): la fila «El mismo plan con el ocioso siempre dentro», la cifra «En el ocioso: en <símbolo> X % · esperando Y %», la franja en «Detalle» y «por la regla del ocioso» en «Todos los movimientos».

## 205. El dinero ocioso con su propia regla, parte 3: «¿aporta algo?» y «Detalle» (20/11)
Lo que falta del boceto bocetos/ocioso-con-regla.html (pestañas 1 y 3). Solo con regla: sin ella, nada cambia.
- lib/planes/evalua.js: referencia nueva OCIOSO_SIEMPRE «El mismo plan con el dinero ocioso siempre dentro» (las piezas con sinReglaOcioso), con un bloque y con varios; pages/api/plan.js le cuenta sus órdenes. En «Tu dinero» es la primera fila tras «Tu plan» (ORDEN_ALTERNATIVAS) y su explicación va en el «?» de la tabla (AYUDA_OCIOSO_SIEMPRE).
- «En el ocioso»: debajo, «en oro X % · esperando Y %» (reparteOciosoRegla de lib/builder/ociosoReglaPantalla.js, con los estados del motor y la franja de la estrategia: con un valor, parte del tiempo; con lista o varios bloques, parte del dinero de media). cifrasPlan da cifras.ociosoRegla.
- lib/planes/plan.js: el libro marca con regla: true las órdenes del ocioso que manda su regla (la venta del ocioso de antes en cambiaOcioso y la compra del nuevo ese mismo día); en «Historial › Todos los movimientos» dicen «· por la regla del ocioso». Las cifras no cambian.
- «Detalle»: tarjeta «El dinero ocioso, día a día» (franjaOciosoRegla de lib/builder/detallePlan.js, FranjaOciosoRegla de components/PlanDetalle.js): por día, en el ocioso (amarillo), esperando (naranja) o sin dinero libre (gris, menos del 1 % del patrimonio en el ocioso o en liquidez), con la parte de los días de cada uno.
- plan-ocioso-regla.js, apartado 5 (a mano con las velas de §203): «siempre dentro» 11.818,18 € frente a 8.863,64 €; en G 6 de 8 días y esperando 2; franja 1 1 1 2 2 1 1 1; las órdenes del 04 y el 08 «por la regla».
## 206. Dibujar sobre los gráficos, parte 1: la tabla de los dibujos (20/11)

Primera parte de «Dibujar sobre los gráficos» (boceto bocetos/dibujar-graficos.html; decisiones de Sergi del 20/11: barra lateral, primero el gráfico grande de un valor, dibujos guardados en la base por valor). Solo la base: la app todavía no la usa y ninguna cifra cambia.
- sql/dibujos_grafico.sql (con REVERSIÓN): tabla public.dibujos_grafico, una fila por usuario y valor (clave user_id + simbolo) con dibujos jsonb (lista; como mucho 200 KB por valor) y updated_at del disparador. Cada punto de un dibujo irá por FECHA y PRECIO, para que valga igual en diario y en semanal.
- RLS «dueño» como builder_pestanas: cada usuario lee, crea, cambia y borra solo lo suyo; permisos por columnas (simbolo y dibujos; el upsert de PostgREST manda los dos); anon, nada. Símbolo en mayúsculas y sin espacios.
- Aplicada el 20/11 en Supabase LOCAL (postgres-meta). La nube no se toca.
- scripts/comprobaciones/dibujosSeguridad.js (no va en comunes.sh): dos usuarios simulados y anon en una transacción que se deshace, más la clave anon por HTTP: 25/25.
- Sin comunes.sh en este commit: no cambia nada que la app ejecute (como §147).
## 207. Dibujar sobre los gráficos, parte 2: las cuentas (20/11)

Las cuentas de los dibujos, puras y sin pantalla (lib/dibujos/geometria.js). La app todavía no las usa: nada cambia.
- Fecha ↔ vela: escala(fechas) e intervaloDe (semanal si la mediana de los últimos 20 huecos es de 4 días o más); indiceDeFecha da el sitio con decimales entre dos velas (un miércoles en semanal: 2/7 tras su lunes); a la derecha de la última vela se cuenta en sesiones de lunes a viernes (diario) o en semanas (semanal), y a la izquierda de la primera igual hacia atrás; fechaDeIndice redondea a la vela (los puntos se ponen siempre en una vela, también futura). Vela → fecha → vela da la misma vela.
- precioEnRecta (también la línea que se alarga hacia la derecha), paralela (canal: por el 3.er punto), iman (apertura, máximo, mínimo o cierre más cercano), nivelesFibonacci (como TradingView y el boceto: 0 en el segundo punto, 1 en el primero), medir (diferencia, %, velas).
- Posición larga/corta: posicionValida, objetivoPorDefecto (2 R), accionesPorRiesgo (redondeo hacia abajo: 100 € con entrada 182,40 y stop 178,00 → 22 acciones, 4.012,80 €, 96,80 € de riesgo), cifrasPosicion (% y R:R) y resultadoPosicion (desde la vela siguiente a la de entrada; si una vela toca stop y objetivo, cuenta el stop; «abierta» / «futuro»). Como en el boceto, la entrada se da por hecha en su vela.
- Lo que se guarda (§206): PUNTOS_DE por tipo (tendencia 2, rayo 2, horizontal 1, vertical 1, canal 3, rectangulo 2, fibonacci 2, larga/corta 3: entrada, stop —su fecha marca el final de la caja— y objetivo, texto 1; «medir» no se guarda), limpiaDibujo / limpiaDibujos (fuera lo que no vale y los ids repetidos; color #rrggbb, grosor 1–4, texto ≤ 200 letras, arriesgo ≥ 0; como mucho 300 por valor, que caben en los 200 KB).
- Comprobación nueva scripts/comprobaciones/dibujos.js en comunes.sh (51, todas a mano).
## 208. Dibujar sobre los gráficos, parte 3: la barra lateral y las herramientas (20/11)

En el gráfico grande de un valor (CandleChart de pages/index.js, la primera instancia; la de pantalla completa llega con la parte 4) sale a la izquierda la BARRA LATERAL del boceto (opción A). Los dibujos viven en MEMORIA, por valor: al cambiar de valor y volver siguen, al recargar se pierden (la parte 4 los guarda en la base). Ninguna cifra cambia.
- CandleChart: prop nueva `dibujar` (por defecto apagada). Sin ella, el HTML sale carácter a carácter el de antes (comprobado con 4 casos). Con ella, una fila: el hueco de la barra y el gráfico de siempre; dentro del contenedor de las velas se monta components/DibujosGrafico.js.
- components/DibujosGrafico.js: la barra (cursor, línea de tendencia, línea que se alarga hacia la derecha, horizontal, vertical, canal paralelo, Fibonacci, rectángulo, texto; imán, deshacer, borrar todo en rojo y un «?») va por un portal al hueco de la izquierda; la capa es un SVG encima de las velas, recortado al panel, con las etiquetas de la horizontal (precio) y de la vertical (fecha) en los ejes. Todo el estado vive en este componente: mover el ratón o desplazar el gráfico no vuelve a pintar CandleChart (que rehace su gráfico entero al cambiar sus props). Se redibuja cuando cambia la vista (se mira cada fotograma una firma con la posición de dos velas y dos precios, el ancho y el alto).
- Cómo se coge el ratón sin romper el gráfico: con una herramienta elegida, oyentes en fase de CAPTURA sobre el contenedor se quedan los clics (mousedown, mouseup, click, dblclick, pointer y toques): lightweight-charts no arrastra, no pone la alarma del doble clic ni la regla. El movimiento y la rueda sí le llegan (su cruz sigue y se puede acercar mientras se dibuja). Con el cursor, cada dibujo lleva una franja invisible de 10 px que lo elige y lo mueve; fuera de ella el gráfico funciona como siempre. El doble clic justo después de terminar un dibujo (medio segundo) tampoco pone alarma.
- Píxeles ↔ velas: la vela i está en x0 + i × separación (logicalToCoordinate de las velas 0 y 1): lineal, con decimales y también a la derecha de la última. Precios con priceToCoordinate / coordinateToPrice de la serie de velas (vale con escala logarítmica). Los puntos se ponen en una vela (fechaDeIndice) y se guardan por fecha y precio.
- Herramientas: las de dos puntos con dos clics o arrastrando; el canal con un tercer clic donde va la paralela; texto con un cuadro propio (Intro guarda, Esc cancela; doble clic o ✎ para cambiarlo). Vista previa mientras se pone y una línea de ayuda abajo. Al terminar, vuelve el cursor y el dibujo queda elegido.
- Elegido: asas para tirar de cada punto (la horizontal solo cambia de precio, la vertical solo de fecha) y barrita arriba con 6 colores, grosor 1–4, duplicar (5 velas a la derecha) y papelera roja. Arrastrar el dibujo entero lo mueve por velas enteras y precio.
- Imán: mientras se mantiene Ctrl, o con su botón encendido; pega el punto a la apertura, máximo, mínimo o cierre de su vela (iman de lib/dibujos/geometria.js). Teclado: Esc cancela o quita la elección, Supr borra lo elegido, Ctrl+Z deshace (60 pasos; también «borrar todo»), Alt+T/A/H/V/C/F/R/X eligen herramienta (solo con el ratón encima del gráfico; nunca dentro de un cuadro de texto).
- lib/dibujos/pantalla.js (puro): HERRAMIENTAS, ATAJOS, colores por tipo, formas(dibujo, conversor) → trazos, etiquetas de eje, franjas para el ratón y asas; provisional (vista previa), mueve, mueveAsa, duplica, creaDibujo (pasa por limpiaDibujo: todo dibujo tiene ya la forma que se guardará).
- Decidido por mí: el doble clic sigue poniendo la alarma de precio con el cursor; la regla 📏 se queda hasta que «Medir» (parte 5) haga lo mismo; duplicar desplaza 5 velas.
- Comprobación nueva scripts/comprobaciones/dibujos-pantalla.js en comunes.sh: cifras de cada forma a mano (conversor x = 10·i, y = 200 − p), CandleChart sin `dibujar` idéntico al commit anterior, y el montaje con estado (clics, vista previa, arrastrar, imán con Ctrl y con el botón, mover, deshacer, Supr, Alt+F, Esc, borrar todo y deshacer, texto, memoria por valor).
## 209. Dibujar sobre los gráficos, parte 4: se guardan con cada valor (20/11)

Los dibujos se GUARDAN en la base por valor (tabla dibujos_grafico de §206) y se puede dibujar también en el gráfico a pantalla completa. Ninguna cifra cambia.
- lib/dibujos/guardados.js: leerDibujos / guardarDibujos (upsert por usuario y valor; sin dibujos, la fila se BORRA) y simboloDe (mayúsculas, sin espacios, 1–30 letras, lo que pide la base). Lo leído y lo guardado pasa siempre por limpiaDibujos.
- components/DibujosGrafico.js: al abrir un valor se leen sus dibujos (la primera vez en la visita; después, de la memoria); cada cambio se guarda 800 ms después del último (un arrastre, al soltar: no a cada paso); al cambiar de valor o cerrar el gráfico, lo pendiente se guarda ya. Si se dibuja algo mientras se lee, se junta con lo leído y se guarda la suma. Si la base falla, aviso rojo de una línea abajo a la izquierda.
- Dos instancias a la vez (el gráfico normal y el de pantalla completa, pages/index.js ~8007, ahora también con `dibujar`): se avisan entre sí, lo dibujado en una sale en la otra.
- Prop opcional `ctx` (para las pruebas); por defecto ctxConSesion() de lib/supabase.js, como los planes.
- Visto en la app: una horizontal o vertical FUERA de la vista sacaba su etiqueta fuera del gráfico, y su franja invisible podía coger clics fuera de él. Ahora sin etiqueta fuera de la vista, y lo que coge el ratón va recortado al panel como el dibujo.
- dibujos-pantalla.js amplía su apartado 4 con una base de mentira: guardar, leer, borrar la fila vacía, «^GSPC» en la dirección, error, y en el componente leer al abrir, guardar a los 800 ms, no guardar mientras se arrastra y sí al soltar, dos instancias, guardar al cambiar de valor, juntar lo dibujado mientras se lee y el aviso rojo.
## 210. Dibujar sobre los gráficos: lo pedido por Sergi al ver la parte 3, y la 🎯 de alertas (20/11)

Pedido por Sergi al ver la barra (20/11). Ninguna cifra cambia.
- Cada tipo de dibujo RECUERDA el último color, grosor y (en el texto) tamaño de letra elegidos: los nuevos de ese tipo salen así. Se guarda en el navegador (localStorage «dibujos.estilo»; estiloRecordado en lib/dibujos/pantalla.js solo deja pasar lo que vale).
- TEXTO con tamaño de letra: campo `tam` (8–48; sin él, 13) en limpiaDibujo; en la barrita del texto, «A− 13 A+» recorre 10, 11, 13, 16, 20, 24 y 32. La franja del ratón y el recuadro de elegido van a la medida de la letra.
- FLECHAS del teclado con un dibujo elegido: ← → una vela, ↑ ↓ un píxel de precio a la escala de ese momento (con Mayús, 10). Una serie de pulsaciones seguidas (menos de 0,8 s entre una y otra) se deshace de una vez. Se guarda como cualquier cambio (800 ms).
- La barra de arriba del gráfico de Watchlist (absoluta, 30 px, encima de las velas) tapaba el primer botón de la barra lateral y la barrita del dibujo elegido: prop nueva `dibujarArriba` de CandleChart (30 en el gráfico normal; a pantalla completa esa barra va fuera, 0) que los baja.
- 🎯 ALERTA DE PRECIO en la barra lateral (opción A del boceto bocetos/grafico-indicadores-alertas.html, elegida por Sergi): con ella elegida, un clic en el gráfico (con Ctrl o el imán, pegado a la vela) abre la ventana de alarma de precio de siempre (la del doble clic, PriceAlarmQuickForm) con ese precio redondeado a 2 decimales; propone «baja hasta» si está por debajo del último cierre (prop opcional `condInicial`). No crea ningún dibujo y vuelve el cursor. Funciona también en Watchlist y Risk, donde el doble clic sigue apagado. Prop nueva `onAlertaPrecio` de CandleChart (sin ella no sale la 🎯).
- dibujos-pantalla.js, apartado 5: todo lo de arriba con cifras a mano (p. ej. horizontal en 150: ↑ ↑ Mayús+↓ → 142; 🎯 en 123,456 → 123,46 con último cierre 109; con Ctrl, 103,6 → 103).
## 211. Dibujar sobre los gráficos, parte 5: posición larga y corta, «Medir» y 🔒 «seguir dibujando» (20/11)

Ninguna cifra cambia.
- POSICIÓN LARGA / CORTA (herramientas «larga» y «corta», Alt+L / Alt+S): clic en la entrada y clic en el stop; colocaPosicion (lib/dibujos/pantalla.js) pone el stop a un 3 % si cae al otro lado, la caja hasta la vela del stop y como poco 12 velas, y el objetivo a 2 R (larga 100 / 95 → 110; corta 100 / 104 → 92). Se pinta como en el boceto: zona verde (objetivo) y roja (stop), rótulos «Objetivo … · gana … % · … R», «Stop … · pierde … %», «Entrada … · N acciones (… €) arriesgando … €» (accionesPorRiesgo: redondeo hacia abajo) y, debajo, si después tocó antes el stop o el objetivo (resultadoPosicion con las velas del gráfico; en la misma vela, el stop). Asas: entrada, stop, objetivo y borde derecho; una posición que no vale (stop al otro lado) no se acepta. «Arriesgo … €» en su barrita; la posición nueva sale con el último que se escribió (el mismo para larga y corta) o, si no hay, con el del PERFIL DE RIESGO activo (prop `arriesgoDefecto` de CandleChart: % del patrimonio —aportaciones − retiradas + resultado cerrado + flotante, como el panel Risk— o € fijos).
- MEDIR (Alt+M, o Mayús + arrastrar con el cursor, como TradingView): caja y línea discontinua con «+10,00 (+10,00 %) · 4 velas» (formasMedir). No se guarda; el siguiente clic en el gráfico o Esc lo quita. SUSTITUYE a la regla 📏 de la barra de arriba del gráfico (botón retirado en las dos instancias de pages/index.js; pedido por Sergi con una flecha en su captura). El código de la regla en CandleChart se queda (rulerActive siempre apagado).
- 🔒 SEGUIR DIBUJANDO (pregunta de Sergi: «¿no tendría más sentido seguir dibujando?»): por defecto, como TradingView, tras cada dibujo vuelve el cursor; con el candado encendido la herramienta sigue elegida hasta pulsar el cursor o Esc. Se recuerda en el navegador (localStorage «dibujos.seguir»). «Medir» vuelve siempre al cursor.
- Respondido a Sergi (sin cambios): «borrar todo» borra solo los dibujos del valor abierto; las líneas de alarma ya se arrastran arriba y abajo con el cursor (comprobado: sale la flecha ↕ sobre la línea); «Al tocar el precio» irá con la pestaña «Alertas» (hay que cambiar también la comprobación diaria de las alarmas).
- dibujos-pantalla.js, apartado 6, con cifras a mano (p. ej. 100 € de riesgo con 5 € por acción → 20 acciones, 2.000 €; con las velas de la prueba el objetivo 110 lo toca la vela del 10/01/2024).
## 212. Gráfico de un valor: botón y ventana «📈 Indicadores» (20/11)

Opción A del punto 3 de bocetos/grafico-indicadores-alertas.html (pestaña 2), aceptada por Sergi («adelante con todo»). Ninguna cifra cambia.
- Botón «📈 Indicadores» en la barra de arriba del gráfico (pages/index.js, normal y pantalla completa), justo después del valor. Abre components/VentanaIndicadores.js: grupos a la izquierda (Todos, ☆ Favoritos, Sobre el precio, En panel aparte), buscador con ✕ sin mayúsculas ni acentos que busca también por otras palabras («ema», «movil», «bandas», «oscilador»…; lib/indicadoresVentana.js) y la lista con dónde va cada uno y su ☆ (favoritos en el navegador, localStorage «indicadores.favoritos»). Un clic añade el indicador con sus valores por defecto (nuevoIndicador + ponIndicadores, lo mismo que hacía «+ Indicador») y la ventana sigue abierta; abajo, lo que ya hay en el gráfico. Esc, la ✕ o un clic fuera la cierran.
- Fuera «+ Indicador» de la leyenda de CandleChart (y su estado indMenu). La lista de la leyenda (ocultar, ⚙, ✕, doble clic para configurar) se queda igual.
- Comprobación nueva scripts/comprobaciones/indicadores-ventana.js en comunes.sh.
## 213. Dibujar: Ctrl+Z arreglado, borrar de un valor o de todos y el ojo para ocultar lo de la estrategia (20/11)

Pedido por Sergi tras probar la barra. Ninguna cifra cambia.
- CTRL+Z (y los atajos Alt+letra) no funcionaban si el ratón ya estaba encima del gráfico al montarse (no llega «mouseenter»): ahora cuenta como «encima» también al mover el ratón por el gráfico y al estar sobre la barra lateral.
- PAPELERA de la barra: abre la ventana propia «Borrar dibujos» con «Los de este valor (N)» (se deshace con Ctrl+Z) y «Los de todos los valores (M valores, K dibujos)» con la lista de los otros y ⚠ «No se puede deshacer» (lib/dibujos/guardados.js: resumenDibujos y borrarTodosLosDibujos, DELETE con `simbolo=not.is.null`; la RLS solo deja borrar los del usuario). Cancelar, ✕ o clic fuera la cierran.
- 👁 OJO en la barra (solo con `dibujar`): oculta lo que pinta la ESTRATEGIA para dibujar más limpio: operaciones (etiquetas, flechas, líneas de entrada y salida), eventos (customMarkers), cambios de pendiente, zonas de filtro y marcas del razonamiento. Se quedan las velas, las medias e indicadores de la estrategia y las órdenes y operaciones reales. Lo lleva un envoltorio de CandleChart (propsDelGrafico, exportada; sin `dibujar` pasa las props tal cual) y se recuerda en el navegador (localStorage «dibujos.sinEstrategia»).
- Visto el 20/11 tras reiniciar: la tabla dibujos_grafico estaba vacía (Sergi había borrado los de ^GSPC con la papelera, que entonces borraba los del valor); el resto de los datos, intacto.
- dibujos-pantalla.js: apartados 7 (Ctrl+Z sin «mouseenter» y sobre la barra) y 8 (propsDelGrafico y el ojo), ventana de borrar en los apartados 3 y 4 (con «todos los valores» en la base de mentira).
## 214. Gráfico de un valor: las líneas de alarma ya no desaparecen al rehacerse el gráfico (20/11)

Visto al probar el 👁 (§213): al rehacerse el gráfico entero (cambian las operaciones, las etiquetas % / All o «Razonamiento»), las líneas de las alarmas de precio desaparecían hasta cambiar de valor. Su efecto en CandleChart solo dependía de priceAlarms, ackedAlarms y data; ahora también de chartReadyTick, como ya hacían las órdenes pendientes, las operaciones reales y las líneas de Risk. Fallo de antes (también pasaba al pulsar «Razonamiento»). Comprobado en la app con ^GSPC (7.640,12 y 6.025,17 siguen con el ojo encendido y apagado). Comprobado también Ctrl+Z en la app (§213).

## 215. Alertas desde cero, parte 1: las tablas de las alertas (20/11)

Sergi (20/11): lo de hoy en alertas (🔔 del menú, tabla «alarms») era una idea sin desarrollar; se rehace desde cero y totalmente funcional, para el 100 % de los valores y que avise al tocar un precio. Boceto bocetos/alertas-desde-cero.html, aceptado entero («Sí, a todo»): tarea de Windows cada 15 min en horario de Wall Street + pasada a las 22:15 aunque la app esté cerrada; aviso dentro de la app + notificación de Windows (Telegram, más adelante); tipos «Toca el precio», «Cierra por encima / por debajo», «Se mueve un %», «Condición del catálogo» y después «Señal de una estrategia»; tras saltar «Una vez» por defecto; pestaña «Alertas» junto a «Resumen» + pantalla con todas. Esta parte es solo la base: la app todavía no la usa y ninguna cifra cambia.
- AUDITORÍA de lo de hoy (solo lectura): la tabla alarms no tiene columna para los números de las alertas técnicas y upsertAlarm (pages/index.js) los descarta: «RSI por debajo de 25» se comprobaba con el 30 de fábrica. Solo se comprobaban al abrir la app, si la Watchlist tenía ≤ 50 valores, y con el último precio; «vista» se guardaba en el navegador.
- sql/alertas.sql (con REVERSIÓN): public.alertas (simbolo, tipo, regla jsonb ≤ 50 KB con el formato de cada tipo explicado en el archivo, despues una_vez / una_al_dia / cada_vez, activa, armada, caduca, nota ≤ 2000 letras, ultimo_salto, origen = id de la alarma vieja, creada y actualizada del disparador) y public.alertas_saltos (historial «Saltaron»: alerta_id con borrado en cascada, simbolo, cuando, precio, detalle jsonb, visto). RLS «dueño» con permisos por columnas; un salto solo se puede apuntar en una alerta propia; del salto, el usuario solo cambia «visto». anon, nada.
- Copiadas las 3 alarmas activas de hoy: CNL y CRDO como «Toca el precio» (sube hasta 19,16 y 111,12; la vieja comparaba el último precio con el nivel), ALAB como «Condición del catálogo» (EMA 10 cruza por debajo de la EMA 11, diarias, «cada vez»). La tabla alarms y la 🔔 siguen igual hasta que lo nuevo tenga todo (norma del mapa).
- Aplicada el 20/11 en Supabase LOCAL (postgres-meta). La nube no se toca.
- scripts/comprobaciones/alertasSeguridad.js (no va en comunes.sh): dos usuarios simulados y anon en una transacción que se deshace, más la clave anon por HTTP: 38/38.
- Sin comunes.sh en este commit: no cambia nada que la app ejecute (como §206).

## 216. Alertas desde cero, parte 2: el motor (21/11)

lib/alertas/motor.js, PURO (no lee la base ni Yahoo): recibe una fila de public.alertas y lo que se sabe del día ({ fecha, dia: { abre, maximo, minimo, ahora }, cerrada, cierreAyer, velasDe }) y dice si se cumple y qué cambia en la alerta. Lo usarán el comprobador de Windows (parte 3) y la pantalla. La app todavía no lo usa: ninguna cifra cambia.
- Cuándo salta: «toca» sube = el máximo del día llega al nivel (≥), baja = el mínimo baja a él (≤); salta al nivel, o a la apertura si abrió más allá. El DÍA EN QUE SE CREA solo cuenta el precio de ahora (el máximo de antes de crearla no vale). «cierra» = cierre estrictamente al otro lado del nivel, solo con la vela cerrada (pasada de las 22:15). «movimiento» = X % desde el cierre de ayer con el máximo / mínimo del día; con «ambos» y los dos tocados, cuenta el más cerca del precio de ahora. «condicion» = filas del catálogo con serieFilas de lib/planes/pesos.js (las mismas que el ocioso con regla y las reglas de «Con pesos»; quien 'valor' = el símbolo de la alerta; todas con «Y»), solo al cierre y solo si ya está la vela de hoy. «estrategia», todavía no. Si falta un dato, «no se sabe» y la alerta no cambia.
- Después de saltar: una_vez → activa = false; una_al_dia → como mucho una por sesión (el día de ultimo_salto en la hora de Nueva York, diaNY); cada_vez → armada = false al saltar y true en cuanto una pasada ve que ya no se cumple. caduca (incluido): después de ese día se apaga sin saltar.
- sentidoToca(nivel, ahora): la dirección de «Toca el precio» se pone sola (nivel ≥ precio de ahora → al subir).
- La alerta de ALAB copiada en §215 (mediaVsMedia sin «comparacion») es válida para validaFilas.
- Comprobación nueva scripts/comprobaciones/alertas.js en comunes.sh (46, todo a mano con velas inventadas: «Cierra por encima de 250» con máximo 252 y cierre 248 no salta; cae un 5 % desde 100 con mínimo 95 salta a 95; el cierre 12 cruza su SMA 3 = 10,33; una semana de «cada vez» salta el 16 y el 19).

## 217. Alertas desde cero, parte 3: el comprobador y la notificación de Windows (21/11)

scripts/alertas/: el comprobador que mira las alertas aunque la app esté cerrada (con el PC encendido). La app todavía no lo usa: ninguna cifra ni pantalla cambia.
- comprobador.js: lee las alertas encendidas de la base LOCAL con la clave de servicio (se niega si NEXT_PUBLIC_SUPABASE_URL no es 127.0.0.1); pide a Yahoo una vez por símbolo las velas diarias (range=5d; range=max para los símbolos que miran las condiciones del catálogo) y el precio de ahora; la vela está «cerrada» salvo que sea la de la sesión en curso (currentTradingPeriod.regular de Yahoo) y aún no haya terminado; cada día en la hora de su bolsa (exchangeTimezoneName). Con el motor (lib/alertas/motor.js): si salta, apunta el salto en alertas_saltos (con user_id de la alerta, precio y detalle con el texto del aviso), cambia la alerta (activa / armada / ultimo_salto) y avisa. Si la base está apagada, no hace nada. Registro en Documentos\TradingSimulator_alertas\_registro.txt (2.000 líneas). Opciones de prueba: --ensayo, --usuario, --precios, --ahora, --sin-aviso, --sin-registro.
- notificacion.ps1: notificación de Windows con sonido, remitente «Windows PowerShell» (sin instalar nada); textos en base64 para los acentos; pulsarla abre http://localhost:3000. Como mucho 3; si saltan más, una que lo resume.
- Tarea de Windows «TradingSimulator - alertas» (instalaTarea.ps1, sin ventana por comprobador.vbs): lunes a viernes de 09:00 a 23:00, cada 15 min (bolsas europeas y Wall Street, también las semanas en que EE. UU. cambia la hora antes que España, y las pasadas tras el cierre). Instalada el 21/11; la primera, el lunes 23/11 a las 09:00.
- Motor, retoques: una alerta creada el día de la sesión O DESPUÉS (un sábado, con la vela del viernes) solo mira el precio de ahora en «toca» y «movimiento»; diaNY(ts, zona) con la hora de cada bolsa (ctx.zona); fraseSalto y fmt (números a la española) para el texto del aviso.
- scripts/comprobaciones/alertasComprobador.js (no va en comunes.sh; necesita la base encendida): usuario simulado con 8 alertas y precios inventados → saltan ZA (a 100), ZC (a 95) y ZF (a 12); ZB no se mira (sesión abierta), ZD se rearma, ZE caduca, ZG no, ZH sin precios; la segunda pasada no hace saltar nada; borra el usuario al acabar y comprueba que las alertas y saltos de Sergi siguen idénticos (md5). 18/18.
- Ensayo con las 3 alertas de Sergi y Yahoo de verdad (sábado 21/11, sin escribir): saltaría «CRDO tocó 111,12» (el viernes 20/11 su máximo fue 114,18; cerró en 99,86). Notificación de prueba enviada a su pantalla.
- Sin comunes.sh en este commit: no cambia nada que la app ejecute (como §206); alertas.js (52) en verde.

## 218. Alertas desde cero, parte 4: pestaña «Alertas», ventana «Nueva alerta» y líneas del gráfico (21/11)

Lo primero de las alertas nuevas que se ve en la app (boceto bocetos/alertas-desde-cero.html, partes 2 y 3).
- lib/alertas/guardadas.js: leer / guardar (valida con validaAlerta) / cambiar / borrar alertas y leer / marcar vistos los saltos, por REST con ctxConSesion (la RLS deja solo lo del usuario).
- lib/alertas/pantalla.js (puro): resumenAlerta («Toca 235,00»…), asiSeLee (la frase exacta, con ejemplo numérico en «movimiento» y la condición con fraseFilasRegla), distancia (% que le falta al precio de ahora), lineasDeAlertas (las encendidas de precio de un valor con la forma de las alarmas de siempre: price_above / price_below), reglaArrastrada (arrastrar «toca» al otro lado del precio cambia la dirección sola), alertaNueva.
- components/PanelAlertas.js: useAlertas (todas las alertas y los últimos 200 saltos; recarga cada minuto y al volver a la pestaña del navegador), PanelAlertas (las de ESE valor: encendidas, apagadas, ⏸ / ↻, ✎, 🗑 roja con «Borrar / No»; «Saltaron» con «✓ Vista» y «✓ Todas vistas»; «?» con el ejemplo de «Toca 100») y VentanaAlerta («Nueva alerta» / «Cambiar alerta»: toca, cierra, movimiento; «Condición del catálogo» apagada hasta la parte 6; después de saltar; caduca; nota; «Así se lee»; Esc o fuera cierra).
- pages/index.js: el panel derecho sale también SIN backtest (solo «Alertas»); con backtest, pestañas «Resumen · X» / «Alertas (N) · N sin ver», recordada en el navegador (panelDerecho). Las líneas del gráfico (normal y pantalla completa) son las alertas nuevas; 🎯, doble clic (decidido por mí: también en la Watchlist; en Risk no) y «+ Nueva» abren la ventana nueva; arrastrar una línea cambia la alerta nueva. La 🔔 de siempre y la tabla alarms siguen igual (norma del mapa); sus líneas ya no se pintan (las 3 se copiaron en §215).
- La alerta de CRDO (copiada de la vieja) se apagó a petición de Sergi (21/11: era una prueba).
- Visto por mí en la app (sesión de Sergi, nada guardado): pestaña «Alertas» de CNL con «Toca 19,16 · +98,34 % del precio» y la línea verde en el gráfico; ventana «Nueva alerta» abierta y cancelada. Arreglado ahí mismo: sin sesión no se piden las alertas (un 401 antes de entrar podía sacar «Tu sesión ha caducado»: useAlertas({ activo })); las casillas de «Después de saltar» salían en columna (label global de styles/globals.css: flexDirection row); «+ Nueva» deja el precio vacío (antes proponía el de ahora: «−0,0000 %»); distancias siempre con 2 decimales; mientras carga otro valor, el precio de ahora no se toma del gráfico anterior.
- Comprobación alertas.js: 65 (también la pantalla: frases, distancias, líneas, arrastre y montaje renderToString del panel y la ventana).

## 219. Alertas: líneas amarillas discontinuas, elegir la línea y moverla con las flechas (21/11)

Pedido por Sergi al ver la parte 4 (captura con ^GSPC: arrastró la línea a 6.547,03 y la pestaña seguía en 7.007,97).
- FALLO arreglado: arrastrar una línea no guardaba nada. Los oyentes del gráfico (components/CandleChart.js) se montan una vez y usaban la primera onAlarmPriceDrag, con la lista de alertas aún vacía. Ahora leen la de ahora por alarmaCbRef.
- Pulsar una línea la ELIGE (más gruesa): la página abre la pestaña «Alertas» con esa alerta resaltada (prop onAlarmaElegida). Con una elegida, ↑ ↓ la mueven un 0,1 % del precio por pulsación (Mayúsculas: 1 %; como poco 0,01) y se guarda 0,5 s después de la última; Esc la suelta; en un cuadro de texto, las flechas no.
- Colores (pedido por Sergi: el verde y el rojo se confundían con las operaciones): prop estiloAlertas { color, grosor, trazo }: por defecto AMARILLAS (#ffd166), grosor 1 y DISCONTINUAS, con ▲ / ▼ junto al precio (avisa al subir / al bajar). En la pestaña, «Líneas ▾»: 6 colores, grosor 1–3 y trazo discontinuo / continuo / de puntos; uno para todas, recordado en el navegador (alertas.estiloLineas), como los dibujos. Sin la prop, CandleChart pinta como siempre.
- En la lista, ▲ / ▼ / % / ◆ en el color de las líneas en vez del punto verde o rojo.
- La campanita (dicho a Sergi): las que saltan se ven en «Alertas · N sin ver» (rojo) y con la notificación de Windows; la 🔔 con número en la barra de arriba llega en la parte 5.

## 220. Alertas, parte 5: la pestaña con TODAS las alertas, la 🔔 con número y borrar sin preguntar (21/11)

Pedido por Sergi al probar §219 (captura con AUGO y dos alertas), metido en la parte 5 del boceto.
- La pestaña «Alertas» enseña TODAS las alertas de la app: «En <valor> (N)» (las del gráfico, con lo que les falta al precio), «En otros valores (N)» (con el valor delante: pulsarlo abre su gráfico), «Apagadas (N)» plegadas con «Ver ▾», y «Saltaron» de todos los valores (pulsar el aviso abre su gráfico). La cuenta de la pestaña también es de todas.
- DECIDIDO (Sergi, 21/11): la papelera de una alerta la BORRA DIRECTAMENTE, sin preguntar (excepción a la norma de avisar al borrar).
- Sin ▲ / ▼ en la etiqueta de la línea del gráfico (tapaba las velas); se quedan en la lista.
- 🔔 en la barra de arriba (junto a «← Atrás»): número de alertas encendidas, o «N sin ver» en rojo si saltaron y no las has visto; pulsarla abre la pestaña «Alertas» (y un gráfico si la sección no lo tiene, pasando por la guardia de cambios sin guardar). La 🔔 del menú de la izquierda (tabla alarms vieja) sigue igual.
- Decidido por mí: NO hace falta otra pantalla con todas: la pestaña ya lo es (el boceto ponía una pantalla aparte en «Seguir › Alertas»).
- También pedido por Sergi (21/11) y metido aquí: al CREAR una alerta queda elegida (las flechas ↑ ↓ ya la mueven sin tocarla) y se abre «Alertas» (prop alarmaElegidaId de CandleChart, controlada por la página; solo en el gráfico normal); pulsar una alerta de la lista abre el gráfico de su valor con su línea elegida; pulsar en cualquier otro punto del gráfico vuelve a «Resumen» (onAlarmaElegida(null)); con una línea elegida, Supr la BORRA sin preguntar (onAlarmaBorrar). Esc la suelta.
- OJO (21/11): el commit de esta parte se subió con 1 fallo de comunes.sh (tesis.js: «los sitios que cambian de pestaña» pasaban de 21 a 22 por la 🔔, que SÍ pasa por salirDeTesis). Arreglada la comprobación en el commit siguiente (22 y comprueba que la 🔔 pasa por la guardia); tesis.js suelta en verde.

## 221. Alertas, parte 6: «Condición del catálogo» en la ventana (21/11)

- components/FilasAlerta.js: las filas del creador (BuilderFila, como el ocioso con regla §204 y las reglas de «Con pesos» §199), todas con «Y», con «de quién» (el valor de la alerta primero, los índices y «Otro símbolo…» ESCRITO A MANO: el comprobador pide a Yahoo cualquier símbolo), sus números y «velas diarias / semanales»; «+ condición» abre el catálogo (catalogoRegla, sin las «solo del valor»). Se guarda en regla.filas con el símbolo de verdad (la de ALAB copiada con «valor» se sigue leyendo y se puede cambiar).
- VentanaAlerta: «Condición del catálogo» ya se puede elegir (más ancha, 620 px); ✎ también en las de condición; la ventana va con zIndex 990 (por debajo de los «?», 1000, para que se lean encima) y Esc con el catálogo abierto cierra solo el catálogo.
- «Señal de una estrategia» queda para más adelante (hace falta que el comprobador ejecute una estrategia entera).
- alertas.js: 70.

## 222. Alertas: iconos 🎯 / ⚡ y la 🔔 junto a la pestaña (21/11)

Pedido por Sergi al ver la parte 6 (captura con AUGO y las dos 🔔).
- En la lista de la pestaña, los iconos de la 🔔 de siempre, algo más grandes (14 px): 🎯 alerta de precio (toca, cierra, se mueve un %) y ⚡ alerta técnica (condición; y «señal de una estrategia» cuando llegue). Si avisa al subir o al bajar, en el tooltip del icono.
- La 🔔 va en la pestaña «Alertas (N) 🔔» (con «N sin ver» en rojo). En la barra de arriba solo sale cuando alguna saltó y no la has visto (para enterarte desde cualquier sección; decidido por mí, dicho a Sergi).
- También (Sergi, 21/11): el resumen de cada alerta va en UNA línea con «…» (la frase entera, «Así se lee», al pasar el ratón); y la 🔔 (en la pestaña y arriba) se BALANCEA mientras haya alguna que saltó y no has visto (@keyframes campanaAlerta).
- comunes.sh: 1 fallo INTERMITENTE en screener.js (1 de 268, dentro de la batería; repetido suelto, 268/268). Nada de esta parte toca el screener.

## 223. Alertas: retirada la 🔔 vieja del menú; las que saltaron, arriba y parpadeando (21/11)

Con el OK de Sergi (21/11, norma del mapa: lo nuevo ya tiene todo lo del panel viejo).
- Fuera la entrada «🔔 Alertas» del menú de la izquierda. La tabla alarms se queda en la base (sin borrar) y el código del panel viejo sigue en pages/index.js sin forma de llegar a él (retirarlo del todo, más adelante). La campanita del filtro de condiciones de la Watchlist (círculos) NO se toca.
- Las que saltaron y no has visto van ARRIBA de todo en la pestaña («SALTARON · N SIN VER»), parpadeando entre rojo y amarillo como el panel viejo (@keyframes alertaParpadeo), con «✓ Vista» en verde; su alerta, si sigue en la lista, parpadea también. Abajo, «Saltaron antes (ya vistas)».
- Fuera de la pestaña (pedido por Sergi con captura): el valor y el precio de la cabecera y el texto «Ninguna encendida. Pulsa…».

## 224. Replay, parte 1: la tabla de las simulaciones (21/11)

Primer commit del Replay (boceto bocetos/replay-simulacion.html v2, aceptado por Sergi el 21/11: «sí, a todo», con el nombre «Paper trading»). Solo la base: la app todavía no la usa y ninguna cifra cambia. El TradeLog y la operativa real no se tocan (las simulaciones van aparte, a propósito).
- sql/simulaciones.sql (con REVERSIÓN): public.simulaciones (id, tipo replay / paper que no cambia, nombre 1–120 letras, estado jsonb objeto ≤ 1 MB con todo lo de dentro —valores, velas, desde, hoy, capital, comisión, ajustes, órdenes, operaciones, retrocesos—, creada y actualizada del disparador). El formato del estado lo decide la app (lib/replay/, parte 2). RLS «dueño» con permisos por columnas: al crear tipo, nombre y estado; al cambiar, solo nombre y estado. anon, nada.
- Aplicada el 21/11 en Supabase LOCAL (postgres-meta). La nube no se toca.
- scripts/comprobaciones/simulacionesSeguridad.js (no va en comunes.sh): dos usuarios simulados y anon en una transacción que se deshace, más la clave anon por HTTP: 31/31.
- Sin comunes.sh en este commit: no cambia nada que la app ejecute (como §206 y §215).

## 225. Replay, parte 2: el motor (21/11)

lib/replay/motor.js, PURO (no lee la base ni Yahoo): recibe el «estado» de una simulación (sql/simulaciones.sql, §224) y las velas de sus valores y lo RECALCULA todo desde la primera vela hasta la de hoy: liquidez, posiciones, operaciones, órdenes vivas, marcas para el gráfico, curva del capital y avisos. La app todavía no lo usa: ninguna cifra cambia.
- Las acciones de Sergi se guardan con la fecha de la vela que veía (orden, cerrar, cancelar, mover). Como todo se recalcula, RETROCEDER (irA) solo quita las acciones de las velas que vuelven a ocultarse (las de la vela a la que vuelves se quedan: se decidieron viéndola) y suma un retroceso.
- En cada vela: 1) lo pendiente (a mercado y «cerrar» a la apertura; LÍMITE largo por debajo / STOP largo por encima, a la entrada o a la apertura si abrió más allá; viven hasta cumplirse o cancelarse); 2) stop y objetivo (hueco → apertura; los dos en la misma vela → el stop; entrando a mitad de vela se mira el stop sin hueco y el objetivo no); 3) las acciones de esa vela, para la vela siguiente de su valor (con ejecución «al cierre», a mercado y «cerrar» al cierre de esa misma vela); 4) terminada → todo se cierra al cierre de hoy; 5) el dinero al cierre.
- Tamaño con el dinero total del momento de ejecutarse: «invertir X %» (÷ precio) o «arriesgar X %» (÷ distancia al stop; sin stop, aviso), redondeado hacia abajo. Decidido por mí: sin apalancamiento (un largo no cuesta más que la liquidez; un corto no vale más que el dinero total); orden del lado contrario = cierra lo abierto (no da la vuelta); del mismo lado = compra más con precio medio; stop u objetivo al otro lado de la entrada no se pone (aviso). Comisión fija por orden; cortos sin coste de préstamo; sin impuestos. Un valor que no cotiza un día: sus órdenes esperan y se valora con su último cierre.
- cifras: final, ganancia, ganadoras, factor de beneficio, peor caída (%, €, fecha), caída más larga (velas), medias ganadora y perdedora, comisiones, órdenes y Buy&Hold del primer valor (compra al cierre de la primera vela que ves y vende hoy, pagando las dos comisiones). También calendario, siguiente, claseDe y etiqueta («#3 +4,2 %»).
- Comprobación scripts/comprobaciones/replay.js (42, en comunes.sh), con velas inventadas y todas las cuentas a mano.

## 226. Replay, parte 3: el modo Replay en el gráfico grande (21/11)

Botón «⏪ Replay» junto a «📈 Indicadores» en las dos barras del gráfico grande de un valor (normal y pantalla completa). Abre la ventana «Replay de <valor>» (components/Replay.js, VentanaReplay): el día en que empiezas (calendario y atajos «Hace 1 año / 2 / 5 años / Al azar»; nunca la primera ni la última vela) y cuántas velas quedan por descubrir. Todavía no se opera (parte 4).
- pages/index.js: estado `replay` = el de lib/replay/motor.js ({ valores, desde, hoy, acciones, retrocesos }); el gráfico recibe solo las velas hasta hoy (recortaVelas), así que las medias, el RSI y los demás indicadores se calculan sin ver el futuro; `propsReplay` oculta lo que diría el futuro o es de hoy: operaciones y marcas de la estrategia (trades, visuals, customMarkers, razonamiento, filterZones, slopeChanges), órdenes y posiciones reales, alertas, dibujos y las líneas de Risk. Listas vacías SIEMPRE la misma (VACIO_REPLAY): una nueva en cada pintado rehacía el gráfico entero. Cambiar de valor sale del Replay.
- Barra de abajo (BarraReplay): ◀ ▶/⏸ ▶| ▶▶ (cinco), velocidad 1/2/5/10 velas por segundo, «Hoy: vie 06/01/2023 · vela 3 de 8», retrocesos y «✕ Salir». Teclas → (Mayús: cinco), ← y espacio (en captura: no abren el buscador de símbolos; escribiendo en una casilla no cuentan). A pantalla completa, solo la barra de la pantalla completa escucha las teclas. Al avanzar, la ventana visible se mueve los mismos días (desplazaRango sobre savedRangeRef): misma anchura, pegada a la última vela.
- lib/replay/grafico.js (puro): recortaVelas, velaDeInicio, inicioHace, inicioAlAzar, vecina, desplazaRango, posicion. Retroceder usa irA del motor (suma un retroceso).
- Límites dichos a Sergi: las velas son las que ya carga el gráfico (con una estrategia de periodo corto, el Replay empieza dentro de ese periodo); el panel «Resumen» del backtest sigue a la derecha con las cifras del periodo entero (lo sustituye el panel de operar, parte 4).
- Comprobación scripts/comprobaciones/replay-grafico.js (27, en comunes.sh). COMPROBADO POR MÍ EN LA APP (^GSPC, sesión de Sergi): empezar «hace 1 año» (jue 20/11/2025, vela 1 de 252), → ×3, Mayús+→, ← → vela 8 y 1 retroceso, espacio reproduce y para sin abrir el buscador, «✕ Salir» vuelve al gráfico de siempre; consola sin errores.

## 227. Replay: la barra con el aspecto del boceto, ▶▶ con casilla, «Ver» y fuera el resumen del backtest (21/11)

Pedido por Sergi al ver §226 (con captura del boceto): le gustaban más los controles del boceto y ▶▶ avanzaba siempre 5 (no había casilla para elegirlo; ▶| sí iba de una en una, comprobado en la app). Tachó también el «Resumen» del panel derecho.
- BarraReplay con los colores y la letra del boceto (fondo #2c303b, botones #353945, borde #4c5263, letra del sistema 13 px, recuadro redondeado): ◀ · ▶/⏸ · velocidad (1 vela/s, 2/s, 5/s, 10/s) · ▶| · «▶▶ N» con su casilla (2–200, 5 de entrada; Mayús + → y Mayús + ← usan la misma N) · 📈 Indicadores (la ventana de siempre) · «Ver» 60 / 120 / 250 / 500 / Libre · «?» · «Hoy en el replay: …» en ámbar, vela N de M, retrocesos, ✕ Salir.
- «Ver N» (120 de entrada): la ventana enseña las N últimas velas hasta hoy y, al avanzar, sigue a la última (rangoVer en lib/replay/grafico.js; al cambiarlo, setRange del gráfico). «Libre»: la anchura que dejes con la rueda (desplazaRango, como en §226).
- Mientras dura el Replay se ocultan el resumen del backtest (panel derecho), las métricas en cuadrícula y la sección Equity + barras + historial de debajo del gráfico, y las alertas (dirían el futuro o son de hoy). El panel derecho dice «REPLAY · <valor>» y que allí irá el panel para operar.
- Señal ⏮ / ⏭, el selector de señal y «a ciegas» del boceto llegan en sus partes (5 y después).
- replay-grafico.js: 29 (casilla de ▶▶ con 3 y su mínimo de 2, Mayús + ←, rangoVer). COMPROBADO POR MÍ EN LA APP (^GSPC): barra como el boceto, casilla 3 → ▶▶ 3 → vela 4, «Ver 60» enseña 60 velas; panel derecho «REPLAY»; consola sin errores.

## 228. Replay, parte 4a: operar con el panel (21/11)

Primera mitad del commit 4 del Replay (la segunda, 4b: 🎯 / doble clic con líneas de entrada, stop y objetivo arrastrables, «SIN ENVIAR» y la ventana al avanzar). Todo sale del motor (lib/replay/motor.js, §225), que se recalcula en cada cambio.
- Ventana de empezar: «Dinero inicial» (10.000), «Comisión por orden» (0,185 €, cada compra y cada venta) y «A mercado: a la apertura de la vela siguiente / al cierre de la vela que ves»; se recuerdan en el navegador (replay.ajustes).
- Panel derecho (components/PanelReplay.js, PanelOperar), en lugar del «Resumen»: cifras (tu dinero, ganancia € y %, liquidez, Buy&Hold del valor, peor caída, operaciones y % que ganan), posición abierta (#n, lado, acciones, precio medio, stop, objetivo, ganancia de ahora, «Cerrar a mercado»), «Nueva orden» (Comprar / Vender en corto · A mercado / En un precio con «Orden límite: compra si baja hasta X (ahora Y)» u «Orden stop: … si sube …» · Stop · Objetivo · Invertir / Arriesgar X % del dinero · «Enviar orden», con «?» y ejemplo numérico), órdenes vivas con ✕ (cancela sin preguntar), avisos del motor y «Terminar» / «Reabrir» (cierra todo al cierre de hoy; terminada no se avanza).
- lib/replay/orden.js: compruebaOrden (stop y objetivo contra la ENTRADA; en un precio, límite o stop según el precio de ahora; arriesgar sin stop, no), nuevaAccion (fecha de hoy, id siguiente), textoOrden, explicaPrecio, marcasDe (▲ «#n» en la entrada y «#n ±x %» verde o rojo en la salida, en el gráfico).
- Debajo del gráfico (ResultadosReplay): pestañas «Operaciones · N» (tabla como el boceto + la abierta; «Con comisiones (0,185 € por orden), sin impuestos. N órdenes, X € de comisiones») y «Curva del capital» (tu dinero y Buy&Hold, peor caída %, € y fecha, caída más larga en velas, factor de beneficio).
- Aviso del motor más claro: «no llega el dinero para una acción de ^GSPC a 6.555,77 (sube el %)» (visto en la app: el 20 % de 10.000 € no llega para una acción del S&P 500). Cifras con separador de miles también en las de 4 cifras (5.050 €; es-ES no lo pone solo).
- Comprobación scripts/comprobaciones/replay-operar.js (en comunes.sh). COMPROBADO POR MÍ EN LA APP (^GSPC, desde el 20/11/2025, 10.000 €, 0,185 €): compra a mercado invirtiendo 100 % con stop 6.400 y objetivo 6.900 → 1 acción el 21/11 a 6.555,77, vendida el 10/12 en el objetivo a 6.900: +343,86 € (= 344,23 − 0,37 de comisiones); curva con peor caída −0,4 % (−36 €) el 01/12/2025; marca «#1» en el gráfico.

## 229. Replay, parte 4b: marcar la orden en el gráfico (21/11)
Lo que en el boceto (bocetos/replay-simulacion.html v2) se hace con 🎯 o doble clic, ahora en la app. Nada fuera del Replay cambia: las props nuevas del gráfico son opcionales.
- 🎯 junto a «⏪ Replay» (en las dos barras del gráfico) y «🎯 Marcar en el gráfico» en el panel: tres clics seguidos rellenan Entrada, Stop y Objetivo (el modo de captura del Risk management, riskMode + onRiskPrice, con su texto propio «▶ Clic para marcar el STOP · Esc cancela»). Doble clic en el gráfico: la Entrada en ese precio y sigue con el Stop. Esc o pulsar otra vez 🎯 cancela y borra el borrador. Precios redondeados a 2 decimales (4 si valen menos de 1).
- El lado sale del stop (o del objetivo): por debajo de la entrada = compra, por encima = corto. Límite o stop según el precio de ahora, como al escribirla (claseDe).
- El formulario del panel vive en pages/index.js (formReplay) para que el gráfico lo rellene; PanelOperar acepta form/onForm (sin ellos, guarda el suyo, como antes). Con algún precio puesto es un BORRADOR: «SIN ENVIAR» en el panel y en la primera línea del gráfico, % del stop y del objetivo junto a sus casillas, «≈ N acciones (€) · arriesgas X € · R:R 1 : Y» (con el dinero de ahora) y «Descartar».
- Líneas del gráfico (prop nueva lineasReplay/onLineaReplay de CandleChart, price lines actualizadas en su sitio por id): borrador (sólidas, gruesas), órdenes vivas (discontinuas: entrada, stop, objetivo) y posición abierta (precio medio fijo; stop y objetivo). Se arrastran: las del borrador cambian el formulario; las de una orden viva o de la posición, al soltar, añaden la acción «mover» del motor (dos «mover» del mismo día y la misma cosa se juntan en uno). No se mueven al otro lado (aviso y la línea vuelve): stop de la posición por encima del precio de ahora en una compra, entrada de una orden viva más allá de su stop u objetivo, etc. Mover la entrada de una orden viva recalcula si es límite o stop.
- Al avanzar (→, ▶|, ▶▶, ▶) con un borrador: ventana «Tienes una orden marcada sin enviar» con «Enviarla y avanzar» (si le falta algo lo dice y no avanza) / «Avanzar sin enviarla» (se borra) / «Cancelar». ▶ deja de reproducir. Retroceder no pregunta.
- Puro en lib/replay/borrador.js (conClic, dobleClic, empiezaMarca, ladoDe, estima, lineasDe, accionMover, anade). Comprobación scripts/comprobaciones/replay-marcar.js (en comunes.sh), a mano: stop de la posición movido de 98 a 102 → vende el 04/01 a 102 y gana (102 − 101) × 49 − 2 = 47 € (sin moverlo, −149 €); orden límite subida de 90 a 97 → compra el 05/01 a 97 con 2.000 ÷ 97 = 20 acciones; arriesgar 1 % con entrada 100 y stop 97 → 33 acciones, 99 €.
- Sin la franja verde/roja entre entrada, stop y objetivo del boceto (solo las líneas con su %): proponerla si Sergi la echa de menos.
- COMPROBADO POR MÍ EN LA APP (^GSPC desde el 20/11/2025): 🎯 y tres clics (Entrada 6.600,14 · Stop 6.405,84 −2,9 % · Objetivo 6.903,74 +4,6 %); doble clic; arrastrar el stop del borrador a 6.464,54 (−2,1 %, R:R 1 : 2,2); al avanzar, la ventana «Tienes una orden marcada sin enviar»; enviada al 100 %: orden stop cumplida el 21/11 a 6.600,14; stop de la posición arrastrado a 6.513,12; objetivo arrastrado por debajo del precio → vuelve a su sitio con el aviso; consola sin errores. Visto ahí y arreglado: el arrastre se enganchaba solo al montar el gráfico (cuando aún no había contenedor); ahora se vuelve a enganchar con cada cambio de velas, como el de las líneas de riesgo.

## 230. Replay: barra de dibujar, casillas de las órdenes enviadas y hueco a la derecha (21/11)
Pedido por Sergi al probar §229 (captura con SMCI).
- La barra de dibujar sale también en el Replay, a la izquierda como siempre (sin la 🎯 de alertas). Los dibujos son los mismos guardados del valor: uno hecho en otra fecha puede verse en el Replay (decirlo a Sergi).
- Lo que confundía: al arrastrar las líneas de una orden YA ENVIADA cambiaba la orden, pero no había casillas donde verlo (las de «Nueva orden» son para otra orden). Ahora cada orden viva tiene sus casillas Entrada / Stop / Objetivo y la posición abierta las de Stop / Objetivo, con su %: van con la línea mientras se arrastra (estado arrastreReplay en pages/index.js) y se pueden escribir (Enter o salir de la casilla; vacía = quitar el stop o el objetivo; Esc deja el que había). Así también se añade un stop u objetivo a una orden o posición que no lo tenía. Las dos vías pasan por moverReplay → accionMover (lib/replay/borrador.js, que ahora acepta null = quitar y avisa si no es un número).
- Hueco vacío a la derecha de la última vela (prop nueva margenDerecha de CandleChart, en el Replay 0,22 del ancho visible, con setVisibleLogicalRange tras fijar la ventana y en setRange): las etiquetas de las líneas y la del precio quedan sobre el hueco y no tapan las últimas velas. Decidido por mí en lugar de mover las etiquetas a la izquierda (lightweight-charts las pinta siempre pegadas al eje). Etiquetas más cortas en las órdenes vivas: «Stop −3,2 % ⇕» / «Objetivo +3,8 % ⇕» (antes «Stop (compra stop) ⇕»).
- Comprobación replay-marcar.js ampliada (casillas de la orden viva, escribir 104,5 y Enter, casilla que va con la línea, quitar con casilla vacía). COMPROBADO POR MÍ EN LA APP (^GSPC): barra de dibujar a la izquierda, hueco a la derecha con las etiquetas encima, orden enviada con sus casillas, entrada arrastrada a 6.647,44 (casilla y % al día), stop escrito 6.500 + Enter → línea y texto de la orden cambian; consola sin errores.

## 231. Replay, parte 5: saltar a la señal (21/11)
Como en el boceto (bocetos/replay-simulacion.html v2: «⏮ Señal», «Señal ⏭» y el selector «Señal:»).
- En la barra del Replay: «⏮ Señal» (vuelve a la anterior, cuenta como retroceso), «Señal ⏭» (avanza hasta la próxima vela con señal y se para: esa vela es la última que ves; con una orden marcada sin enviar, pregunta como al avanzar) y el selector «Señal: elige… / Una condición del catálogo… / Estrategia «…»» (solo las de tarjetas), con «N señales en total», «?» con ejemplo y avisos («No hay más señales desde aquí…», «Desde que empezó el Replay no se dio esa señal»). Las velas con señal que ya se ven llevan un ▲ morado (#bc8cff). La señal elegida se queda para el siguiente Replay.
- Condición del catálogo: ventana con las filas de las alertas (components/FilasAlerta.js, ahora con prop para='señal' en el título del catálogo; todas con «Y», de quién, números, diarias/semanales). La señal es la vela en que PASA a cumplirse (la anterior no): una condición «de estado» da una señal por tramo. Con «Otro símbolo…» o índices, sus velas se piden a /api/velas (sin la vela en curso).
- Estrategia de tarjetas: el mismo criterio que «Da señal de compra con…» del screener (lib/screener/senales.js): con orden al cierre o a la apertura, la vela con señal de compra y filtro de mercado sin la operación abierta; con orden en un nivel, la vela en que compró. Sus índices del filtro, por /api/velas.
- Sin mirar el futuro: se calcula una vez con todas las velas del valor, pero cada fecha solo depende de lo sabido a su cierre (indicadores hacia atrás; una fila semanal vale la semana cerrada); la prueba lo comprueba cortando las velas.
- Puro en lib/replay/senales.js (senalesCondicion, senalesEstrategia, siguienteSenal, anteriorSenal, marcasSenal, simbolosSenal). En pages/index.js: irAFechaReplay (avanzar y la ventana «sin enviar» van ahora a una FECHA), saltaSenalReplay, barraSenalReplay; el gráfico pone sus marcas solo al rehacerse, así que una copia nueva de las velas al cambiar las señales (velasGraficoReplay) hace que los ▲ salgan sin avanzar.
- Comprobación scripts/comprobaciones/replay-senales.js (en comunes.sh), a mano: «nuevo máximo de 2 velas» con velas planas y subidas en las velas 10, 12 y 30 → estrategia 10 y 30 (la 12 con la operación abierta no cuenta); como condición, 10, 12 y 30; «cierre sobre la SMA 3» (de estado) → 10 (105 > 101,67), 12 (110 > 105) y 30.
- COMPROBADO POR MÍ EN LA APP (^GSPC desde el 20/11/2025): «Estrategia «Prueba editor EMA20»» → 150 señales, ▲ morados al elegirla, «Señal ⏭» salta al 25/11/2025 (vela 4); condición «RSI (14) cruza hacia arriba 30» → 22 señales, salta al 23/03/2026 tras la caída, con su ▲.

## 232. Replay, parte 6: se guarda solo, «Mis replays» y Seguir › Simulaciones (21/11)
- Decidido por mí (como los dibujos, §209): cada Replay se GUARDA SOLO en la tabla public.simulaciones (sql/simulaciones.sql, §224) 1,2 s después de cada cambio y también al salir o al cambiar de valor, en cuanto tiene algo (has avanzado alguna vela u operado; uno recién empezado no se guarda). Primero se crea la fila (POST con return=representation) y luego se actualiza (PATCH). sesionReplayRef evita que un guardado que llega tarde se cuele en otro Replay. No hay «cambios sin guardar» que preguntar.
- Panel del Replay: nombre (por defecto «^GSPC · desde 20/11/2025»; ✎ para cambiarlo, Enter guarda, Esc deja el que había), estado «se guarda solo en cuanto avances u operes» / «guardando…» / «✓ guardado» / «⚠ No se pudo guardar…», y «📂 Mis replays».
- «Mis replays» (components/MisReplays.js): también desde el menú, Seguir › Simulaciones (⏪; abre la ventana sin cambiar de pantalla). Cada fila: nombre, valor, «desde … · vas por el … · N operaciones», % ganado o perdido (resumen que se calcula al guardar), fecha del último guardado, «Abrir» y papelera roja que pregunta en la fila («¿Borrarlo? Sí / No»; el que está abierto no se puede borrar). Buscador con ✕ sin mayúsculas ni acentos. «?» con ejemplo.
- Abrir: si es otro valor, cambia a él (pantalla Watchlist) y, cuando llega su gráfico (displayedSimbolo), abre el Replay en la vela en que ibas, con sus órdenes, operaciones y retrocesos.
- lib/replay/guardados.js (nombreDe, hayQueGuardar, paraGuardar con resumen { final, pct, operaciones }, deGuardado, leer/crear/guardar/borrarSimulacion, filtraSimulaciones). Comprobación scripts/comprobaciones/replay-guardar.js (en comunes.sh; fetch de mentira; a mano: compra 50 % stop 98 → 9.851 €, −1,49 %, 1 operación).
- ARREGLO de paso (components/CandleChart.js): si el gráfico se rehacía antes de que llegara la librería (justo al abrir la página), la creación vieja terminaba tarde y sus etiquetas de la estrategia se colaban en el gráfico nuevo (visto al empezar un Replay nada más cargar: etiquetas y flechas de operaciones FUTURAS). Ahora una creación anulada no hace nada (efectoVivo).
- COMPROBADO POR MÍ EN LA APP (^GSPC): empezar, avanzar → «✓ guardado»; ✎ → «Prueba de Claude (borrar)»; salir; Seguir › Simulaciones → los dos replays de prueba con «desde 20/11/2025 · vas por el 24/11/2025»; «Abrir» → vuelve al 24/11/2025 (vela 3) con su nombre; borrados los dos (la tabla queda con 0 filas).
- «Abrir» de «Mis replays» cambia de pantalla siempre por la guardia de Tesis (salirDeTesis): si hay una tesis con cambios sin guardar, pregunta antes. tesis.js cuenta ahora 24 sitios que cambian de pestaña (los dos nuevos, revisados).

## 233. Replay: lo marcado ES la orden, quitar operaciones, valor al azar y hueco de 10 velas (21/11)
Pedido por Sergi al probarlo (captura con DAN): al pulsar «Enviar orden» las líneas pasaban a puntos (la orden ya estaba puesta) y, al volver a pulsarlo, salía «Falta el precio de entrada»; quiere que lo marcado en el gráfico cuente como la orden.
- FUERA «Enviar orden» para las órdenes en un precio y la ventana «Tienes una orden marcada sin enviar» (VentanaSinEnviar, §229). 🎯 o doble clic: Entrada → Stop → Objetivo y la orden SE PONE SOLA al marcar el Objetivo (lib/replay/borrador.js conClic da listo y ordenDeMarca la comprueba con compruebaOrden). Enter: ponerla con lo marcado (sin objetivo; tras la entrada, sin stop ni objetivo). Esc: cancelar. Avanzar o «Señal ⏭» mientras se marca: se pone con lo marcado si ya hay entrada; retroceder cancela. Objetivo marcado al otro lado de la entrada: se pone sin él y lo avisa. Mientras se marca, la primera línea dice «MARCANDO» y el panel enseña lo marcado y qué hace Enter.
- Panel «Nueva orden»: Comprar / Vender en corto, Invertir o Arriesgar %, «🎯 Marcar en el gráfico» (la orden en un precio) y, aparte, «A mercado» con Stop y Objetivo opcionales y el botón «Comprar a mercado» / «Vender en corto a mercado». Sin casilla de entrada ni «En un precio». «?» al día.
- QUITAR OPERACIONES del historial (pestaña «Operaciones»): papelera roja en cada una, también en la abierta, que pregunta en la fila («¿Quitarla? Sí / No»). quitaOperacion (borrador.js) borra las órdenes que la abrieron o ampliaron (el motor apunta ids en cada operación y en la posición) y sus «mover» y «cerrar»; el motor lo recalcula todo, así que desaparece del gráfico y de la curva del capital. Cuenta en «borradas» (la barra dice «· N operaciones quitadas», como los retrocesos).
- «🎲 Valor al azar» en la ventana de empezar: cambia a un valor al azar de la Watchlist; la ventana sigue abierta (se rehace con su clave), dice «Cargando las velas de X…» y propone la fecha de hace un año cuando llegan.
- Hueco a la derecha: 10 velas (margenDerecha ≥ 1 = número de velas; antes una fracción del ancho, 0,22).
- Pruebas a mano: replay-marcar.js (lo marcado es la orden: compra stop a 100, stop 97, objetivo 106; objetivo al otro lado → sin objetivo; quitar la operación 1 → la orden 2 compra 20 a 96 = 2.000 € ÷ 96; papelera con pregunta) y replay-operar.js (corto a mercado con stop 110). COMPROBADO POR MÍ EN LA APP: «🎲 Valor al azar» → SOFI con su fecha; 🎯 y tres clics → «Compra stop a 26,05 · stop 24,00 · objetivo 30,07» directamente en «Órdenes vivas»; ▶▶ → #1 +15,4 % (10.305 €); quitarla → 10.000 €, 0 operaciones, «1 operación quitada»; hueco de ~10 velas. Borrado mi replay de SOFI; el de Sergi (DAN · desde 17/08/2018) se queda.

## 234. Replay: barra |◀ ▶|, nombre de la condición, «🎯 Compra / 🎯 Venta» con «Stop a X %» y R:R, flechas, indicadores de la señal, paneles alineados y la línea de cada operación (22/11)
Pedido por Sergi el 22/11 (captura de AMAT en semanales; «sí, a todo» a mis recomendaciones). Ninguna cifra de la app cambia: solo el Replay.
- BARRA (components/Replay.js BarraReplay): «|◀» y «▶|» juntos (una vela atrás / adelante), luego «▶▶ N» con su casilla y, aparte, «▶ / ⏸» reproducir con su velocidad. El selector de señal dice QUÉ condición es («Condición: …», la frase de fraseFilasRegla de lib/builder/reglasPesos.js, la misma de las alertas) en vez de «Tu condición del catálogo»; el tooltip del selector la da entera.
- PANEL «Nueva orden» (components/PanelReplay.js) sin textos fijos (todo en el «?» y en tooltips): botón VERDE «🎯 Compra» y ROJO «🎯 Venta» (el lado lo da el botón: ladoFijo; un stop al otro lado ya no lo convierte en corto: la orden no se pone y lo dice), «Invertir / Arriesgar X % del dinero», «Stop a X %» y «R:R 1 : N» (opcionales; vacíos = se marcan a mano). Con «Stop a X %» el stop sale solo al marcar la entrada; con R:R, el objetivo sale solo a N veces la distancia al stop; con los dos, UN clic pone la orden entera. Ej. 10 % y 1 : 2: compra en 100 → stop 90, objetivo 120; corto en 100 → stop 110, objetivo 80; solo 1 : 2 con entrada 100 y stop 95 → objetivo 110. Arrastrar la entrada o el stop del borrador rehace lo que sale solo. A mercado: botones «Compra a mercado» (verde) y «Venta a mercado» (rojo); stop y objetivo vacíos salen de «Stop a X %» y R:R (se ven en gris en la casilla, «90 (solo)»). Doble clic y el 🎯 de arriba siguen: con «Stop a X %», el lado del último botón; sin él, el lado sale del stop (como antes). El tamaño, «Stop a X %» y el R:R se recuerdan en el navegador (replay.orden).
- lib/replay/borrador.js: FORM_INICIAL con stopPct y rr; stopAuto, objetivoAuto, conAuto, mueveBorrador, deMercado; empiezaMarca(f, lado) y dobleClic(f, precio, ahora) (conClic de la entrada). Sin stopPct ni rr, todo como antes.
- FLECHAS: un clic en una línea del Replay (borrador, orden viva o posición) la ELIGE (más gruesa, «▸ … · ↑↓»); ↑ ↓ la mueven un 0,1 % (Mayús 1 %), como las alertas; Esc o un clic en el gráfico fuera de las líneas dejan de elegirla (CandleChart avisa con onLineaReplay(null)). Un clic sin mover ya no crea un «mover» con el mismo precio.
- INDICADORES DE LA SEÑAL (lib/replay/senales.js graficoSenal → prop grafico de CandleChart, solo series sobre el precio, sin eventos ni órdenes): con una condición, las medias EMA/SMA de las filas del propio valor (p. ej. las dos EMA del cruce; mediasDe se exporta de lib/editor/interprete.js); con una estrategia de tarjetas, sus series sobre el precio (medias, máximo de la ruptura, swings, SuperTrend). Calculados solo con las velas que ya se ven. RSI y otros osciladores de la condición: no (se pueden poner con «📈 Indicadores»).
- PANELES ALINEADOS: con hueco a la derecha (margenDerecha, solo el Replay) los paneles de abajo (RSI, MACD, volumen, los de «📈 Indicadores») se sincronizan por POSICIÓN (rango lógico) con una serie vacía que tiene una posición por vela; antes se sincronizaban por fechas y, sin fechas en el hueco, quedaban desplazados. Sin margenDerecha, como siempre.
- LÍNEA Y ETIQUETA DE CADA OPERACIÓN (pedido por Sergi el 22/11: «como en la Watchlist»): tradesDe (lib/replay/orden.js) pasa las operaciones CERRADAS del valor como trades de CandleChart: la línea verde o roja de la entrada a la salida (lineaOperacion), la línea discontinua de la entrada y la caja «#n ±x %» (con el número de la operación del Replay: t.num; sin num, como siempre idx + 1). Con «% + € + días» de la barra, en el Replay sale «Solo %». El punto de la salida ya no lleva texto. El 👁 (ocultar lo de la estrategia) no oculta tus operaciones del Replay.
- Pruebas a mano: replay-marcar.js (10 % y 1 : 2, compra y corto; solo R:R; solo stop %; el lado del botón; arrastrar entrada y stop; a mercado con stop a mano; doble clic), replay-operar.js (botones de mercado; operación para el gráfico #1 de 101 a 98), replay-grafico.js (orden de la barra), replay-senales.js (SMA 3 de la condición = 101,67 en la vela 10; cruce → EMA 10 y EMA 20; estrategia → su EMA 5 solo con las velas que se ven).
## 235. Replay: el zoom se respeta al avanzar (22/11)
Visto por Sergi el 22/11 (captura de AMAT con «Ver Libre»): al acercar el gráfico con la rueda, cada ▶ o ▶| volvía a alejarlo, y «Ver N» no se aplicaba. Causas: 1) el gráfico se rehace en cada vela y el zoom se guardaba en FECHAS; 2) los paneles de abajo (volumen, RSI…) nacen con su zoom por defecto y se lo devolvían al gráfico principal justo después de ponerse; 3) el gráfico del Replay estaba enlazado con los demás gráficos de la página (chartSyncRef), que también le devolvían el suyo.
- El zoom del Replay se recuerda en VELAS (anchoReplayRef en pages/index.js, prop anchoReplayRef de CandleChart): al rehacerse, se ven las mismas N velas pegadas a la última, más el hueco de 10. Cada zoom o desplazamiento tuyo cambia N (subscribeVisibleLogicalRangeChange, tras el arranque) y «Ver» pasa a «Libre» (onAnchoReplay); «Ver N» pone N al momento (api verVelas).
- Paneles: al crearse solo RECIBEN el zoom del gráfico; pasados 400 ms, moverlos mueve también el gráfico (solo con margenDerecha).
- El Replay ya no se enlaza con otros gráficos (syncRef null en propsReplay).
- COMPROBADO POR MÍ EN LA APP (^GSPC): Ver 120 → 120 velas + 10 de hueco; tras ▶| sigue igual; zoom a 40 velas → «Libre» y 40 tras 3 velas; «Ver 60» al momento y tras avanzar. De paso, V9.1300: Stop a 10 % y R:R 1 : 2, «🎯 Compra» y un clic → «Compra stop a 6.828,26 · stop 6.145,43 · objetivo 8.193,92». Borrados mis 3 replays de prueba (quedan los de Sergi: DAN, DDOG, AMAT).
## 236. Replay: las órdenes y operaciones como cajas de «Posición larga / corta» (22/11)
Pedido por Sergi el 22/11 (con captura de AMAT): líneas continuas en vez de puntos, zona roja y verde como la «Posición larga» de los dibujos, y que no ocupen todo el ancho sino que vayan de la entrada a la salida y se queden en el tiempo.
- lib/replay/borrador.js cajasDe: una caja por operación cerrada (de su vela de entrada a la de salida; tenue y sin textos, junto a la línea verde/roja y la caja «#n ±x %»), por la posición abierta (de su entrada hasta el hueco de la derecha), por cada orden sin ejecutar (desde la vela en que se puso, texto «… · sin ejecutar») y por la orden que se marca (desde hoy, «MARCANDO» / «SIN ENVIAR»). El motor guarda en cada operación cerrada su stop y su objetivo al salir.
- components/CandleChart.js (prop opcional cajasReplay; sin ella, nada): capa SVG que dibuja zona roja (entrada–stop), verde (entrada–objetivo), líneas continuas y el texto dentro a la derecha. Se redibuja solo si cambia algo, en cada fotograma y cada 250 ms (con la pestaña en segundo plano no hay fotogramas). La posición de cada fecha va por número de vela y el final del hueco con el ancho de una vela (el gráfico no da coordenadas para el hueco vacío). Mientras se arrastra una línea, la caja la sigue (lee el precio de la línea del gráfico).
- Las líneas del Replay (lineasDe) siguen para arrastrar y para el precio en el eje, pero sin línea ni título (soloEje: lineVisible false); la elegida se ve más gruesa y con «▸ … · ↑↓» en la caja.
- Pruebas a mano en replay-marcar.js (cajas: cerrada solo del valor, posición, orden viva con «sin ejecutar» y −5 %/+10 %, la que se marca; el motor guarda stop y objetivo). COMPROBADO POR MÍ EN LA APP (^GSPC): #1 largo por objetivo +1,7 % y #2 corto por stop −2,1 % con su caja tenue; posición #3 con zona verde y roja hasta el hueco y «Stop −4,5 %», «Objetivo +10,6 %». Borrados mis 5 replays de prueba (quedan los de Sergi, COGT incluido).
## 237. Los «?» de ayuda se abren solo con clic; sin flechas en las cajas del Replay (22/11)
Pedido por Sergi el 22/11 (captura de AAPL).
- components/BuilderAyuda.js: soloClic pasa a ser true por defecto: TODOS los «?» de la app se abren con un clic (y se cierran tocando fuera o con Esc), no al pasar el ratón. Ninguna pantalla pasaba soloClic={false}.
- Cajas del Replay (§236): fuera «⇕» y «· ↑↓» de los textos; la línea elegida sigue con «▸» y más gruesa.
- Respondido a Sergi (sin cambio): su orden 7 de AAPL era una compra STOP a 139,10 (18/01/2023); el 20/01 bajó la entrada a 136,48, por debajo del precio (cierre 137,87), y pasó a ser LÍMITE («Compra límite · sin ejecutar»): compra solo si el precio BAJA hasta 136,48. Desde el 23/01 el mínimo no bajó de 137,90 → no entró, como en un bróker. La caja se dibuja con los niveles de AHORA desde la vela en que se puso la orden.
## 238. Replay: la caja de una orden sin ejecutar empieza en su último cambio (22/11)
Pedido por Sergi el 22/11 (tras ver que la caja de su orden 7 de AAPL, bajada el 20/01, se dibujaba desde el 18/01 con los niveles nuevos y parecía que el precio la había tocado).
- lib/replay/motor.js: un «mover» de una orden viva apunta su fecha en la orden (cambiada). lib/replay/borrador.js cajasDe: la caja de la orden viva empieza en cambiada (si no hay, en el día en que se puso). La de la posición abierta sigue empezando en su entrada.
- Prueba a mano en replay-marcar.js: límite a 90 puesta el 02/01 y bajada a 89 el 04/01 → caja desde el 04/01 con entrada 89; sin cambios, desde el 02/01.
## 239. Replay: seguir con uno guardado, barra más corta y sin destellos al reproducir (22/11)
Pedido por Sergi el 22/11 (capturas de INTC).
- Al pulsar «⏪ Replay», la ventana de empezar enseña arriba «Seguir con uno guardado» (los de este valor; «Ver todos (N)» para los demás) con «Seguir», y debajo «Empezar uno nuevo» como siempre (components/Replay.js SeguirGuardado; pages/index.js abreVentanaReplay lee tus replays y abre el elegido con abreReplayGuardado).
- Barra: «▶» primero, con las velas por segundo DENTRO del mismo botón (desplegable tras una rayita); luego «|◀» y «▶|»; «▶▶» con su número dentro (se escribe ahí, sin las flechitas del navegador).
- Destellos al reproducir: en cada vela el gráfico se rehace y quedaba un instante en blanco. Con margenDerecha (solo el Replay), antes de borrarlo se pone encima una FOTO suya (takeScreenshot, canvas absoluto) que se quita en cuanto el nuevo está colocado (applyInitialRange + 40 ms; como mucho 1,5 s).
- Respondido a Sergi (sin cambio): dos filas «Cierre > EMA 20» y «Cierre < EMA 20» unidas con «y además» no se cumplen nunca a la vez → 0 señales; para el cruce hacia arriba basta una fila (la señal es la vela en que pasa a cumplirse).
- COMPROBADO POR MÍ EN LA APP (^GSPC): la ventana lista los 10 replays guardados de Sergi con «Ver todos»; ▶ a 2/s durante 3 s avanza 7 velas y la foto sale y se va (no queda ninguna); barra «▶ 2/s · |◀ · ▶| · ▶▶ 5». Borrado mi replay de prueba.
## 240. Replay: señal con «y además» / «o bien» (24/11)
Pedido por Sergi el 23/11 (ejemplo: pararse en cada cruce de la EMA 20, hacia arriba y hacia abajo).
- En la ventana «Señal: una condición del catálogo», entre fila y fila un selector «y además / o bien» (components/FilasAlerta.js, prop nueva conO; solo la señal del Replay: las alertas siguen todas con «Y», su motor no se toca). «?» con el ejemplo. «y además» une antes que «o bien»: (A y B) o C, como las reglas del bloque «Con pesos».
- Motor (lib/replay/senales.js gruposFilas + senalesCondicion): las filas se parten en grupos por «o bien» y la señal es la vela en que CUALQUIER grupo pasa a cumplirse, mirando cada grupo por separado. Mirar la unión entera no sirve: «cierre > EMA 20 o bien cierre < EMA 20» se cumple casi siempre y daría una sola señal. Con todo «y además», un solo grupo: lo de siempre (ninguna señal cambia).
- Prueba (replay-senales.js, velas inventadas): A = cierre sobre la SMA 3 → 10, 12, 30; B = cierre bajo la SMA 3 → 11, 13, 31; A o bien B → 10, 11, 12, 13, 30, 31 (la unión entera daría solo 10 y 30); A y además B → ninguna; (A y B) o bien A → 10, 12, 30; la ventana con conO tiene el selector y guarda union «O»; sin conO, el texto «y además» de siempre.
## 241. Replay: empezar «Hace 1 / 5 / 10 años» (24/11)
Pedido por Sergi el 24/11 (más tiempo para probar las señales).
- La ventana de empezar ofrece «Hace 1 año», «Hace 5 años», «Hace 10 años» y «Al azar» (antes 1, 2 y 5). El Replay usa las velas que tiene cargadas el gráfico (su periodo): si no hay tantos años (lib/replay/grafico.js anosCargados, con 0,1 años de margen), el botón sale apagado y su tooltip dice cuántos hay y que se amplíe el periodo del gráfico.
- Prueba en replay-grafico.js: velas semanales del 02/01/2015 al 30/12/2022 = 7,99 años → «Hace 5 años» encendido (pone el 29/12/2017), «Hace 10 años» apagado con su aviso; ya no hay «Hace 2 años».
## 242. Replay: toda la historia guardada del valor y texto de la ventana de empezar (24/11)
Visto por Sergi el 24/11 (captura NVDA): con «Hace 10 años» el gráfico enseñaba UNA vela, y la ventana decía «Verás hasta el…» (se leía como «hasta» en vez de «desde»).
- Causa: el Replay usaba las velas del gráfico, que son las del periodo elegido (10 años): empezar hace 10 años era empezar en la primera vela, sin nada detrás.
- Ahora el Replay pide TODA la historia guardada del valor (/api/velas, diarias desde que hay datos; con el gráfico en semanales, semanas hechas con las diarias: lib/replay/grafico.js historiaReplay; solo velas cerradas). pages/index.js: historiaRep / baseReplay sustituyen a result.chartData en todo el Replay (ventana, avanzar, rangos, motor, señales, guardar, resultados). Mientras llega o si falla, la del gráfico. La ventana dice «Cargando las velas…» hasta tenerla.
- Texto: «Empiezas el lun 28/11/2016: verás las velas hasta ese día y quedan 2.510 por descubrir (hay datos desde el …).»
- Prueba en replay-grafico.js: historia diaria sin la vela en curso; semanal 01/01 (abre 10, máx 15, mín 9, cierra 14, vol 300) y la semana abierta fuera; textos nuevos.
## 243. «Condición con pasos»: el motor (24/11)
Boceto bocetos/condiciones-con-pasos.html aceptado por Sergi el 24/11 («sí, a todo»). Parte 1: el MOTOR, sin pantalla (en la app nada cambia).
- lib/condiciones/conPasos.js: validaConPasos, senalesConPasos, simbolosConPasos, grupos. def = { mientras (tramo), paso1 { filas, daSenal }, paso2, anula, veces: cada | primera, empieza: paso1 | tramo | maxHist | nunca }. Filas del catálogo (serieFilas de lib/planes/pesos.js, con «y además / o bien», otro símbolo, diarias o semanales) o de MOVIMIENTO { mov: cae | sube | mueve, pct, desde, quien }, con referencias maxHist, maxTramo / minTramo, maxSenal / minSenal, senal, paso1, compra (las del Replay, opciones.compras). Todo con el CIERRE.
- Orden en cada vela: tramo → puntos de referencia con el cierre de hoy → «vuelve a empezar con un máximo histórico nuevo» → con paso 2: se anula (gana si cae el mismo día), paso 2, paso 1 (arma); sin paso 2: paso 1. Un paso pasa a cumplirse cuando cualquiera de sus grupos pasa a cumplirse (§240). Tras una señal o armar el paso 1, lo de hoy se vuelve a mirar con los puntos nuevos (así «±10 % desde la última señal» no salta en la vela de la señal). Margen de 1e-9 × la referencia: un cierre justo en el umbral cuenta.
- Devuelve también el «por qué» de cada señal (paso, y en las filas de movimiento: referencia, su fecha, cierre y cambio en %: para la línea del gráfico), los eventos (tramo, armado, anulado, reinicio, señal) y los tramos.
- Prueba con-pasos.js (en comunes.sh), a mano: ejemplo 1 → k4, k10, k12, k16 (k14 no: máximo histórico nuevo); ejemplo 2 → k3, k5, k21 desde el máximo del tramo y k3, k6, k21 desde el máximo desde la última señal; ejemplo 3 → k3, k21 (primera), k3, k6, k21 (cada vez), anulado en k11; «desde tu última compra» (85 → 76,5); solo catálogo = senalesCondicion; validaciones.

## §244 · La «Condición con pasos» en la señal del Replay (pantalla, parte 1 de 3)
- En la ventana de la señal del Replay (components/Replay.js VentanaSenal), arriba dos pestañas: «Una condición» (las filas del catálogo de siempre, §231/§240) y «Condición con pasos» (components/EditorConPasos.js, boceto bocetos/condiciones-con-pasos.html pestaña 1, aceptado por Sergi el 24/11). onAceptar recibe ahora la señal entera: { tipo: 'condicion', filas } o { tipo: 'pasos', def }.
- El editor: «+ Mientras… (un tramo)» (nace con «cierre sobre la EMA 200»), «Paso 1 · Primero», «+ Paso 2 · Después…» (con «este paso también da señal» en el paso 1), «+ Se anula si…» (solo con paso 2), «Cuántas veces» (cada vez / solo la primera) con «vuelve a empezar» (solo las opciones que valen), «Así se lee», los errores de validaConPasos en rojo (y «Usar esta señal» apagado) y «Cargar un ejemplo…» con los 3 de Sergi.
- Cada paso usa FilasAlerta (con «y además / o bien») con una prop nueva `movimientos` (la lista de «desde dónde» que vale en esa sección): filas «el cierre de X cae / sube / se mueve un N % desde…» y botón «+ cae / sube un %». Sin la prop (alertas), todo igual. En «Mientras…» no hay movimientos.
- lib/replay/conPasosPantalla.js (puro): textos (REF_TEXTO, fraseMovimiento, fraseFilasPasos, fraseConPasos, textoCortoConPasos), referenciasPara (el tramo solo con «Mientras…», «el precio del paso 1» solo en el paso 2 y «se anula si»), opcionesEmpieza, ajustaConPasos (tras cada cambio: quitar el paso 2 quita «se anula si» y «también da señal»; una referencia que ya no vale pasa a «su máximo histórico»; «vuelve a empezar» a una opción que vale), conPasosNueva (cae un 10 % desde su máximo histórico, cada vez), EJEMPLOS_CON_PASOS, filasCatalogoConPasos, AYUDA_PASOS.
- pages/index.js: senalReplay { tipo: 'pasos', def } → senalesConPasos(def, …, { simbolo, compras }).senales; «tu última compra» = las compras del Replay (marcas 'compra' del motor; el cálculo del Replay sube antes de las señales; las señales solo se rehacen al cambiar las compras si la señal es con pasos). El selector de la barra dice «Con pasos: …». lib/replay/senales.js: simbolosSenal y graficoSenal también con pasos (las medias de todas sus filas del catálogo).
- Ninguna cifra cambia (nada de esto toca estrategias, planes ni alertas). Prueba nueva con-pasos-pantalla.js (en comunes.sh): textos, ejemplos válidos, el arreglo, el ejemplo 1 con velas inventadas a mano (cierres 100, 95, 90, 92, 99, 89,1, 120, 108 → velas 2, 4, 5 y 7), «desde tu última compra» (95 → 90,25: velas 2 y 5) y la ventana montada.
- Faltan (partes 2 y 3): el minigráfico de la ventana (velas inventadas / reales con el escenario) y los indicadores de la condición en el gráfico (osciladores en paneles) + «Por qué saltó».

## §245 · La «Condición con pasos»: el minigráfico de la ventana (parte 2 de 3)
- Debajo del editor de pasos, «Así se vería» (components/MiniGraficoPasos.js, SVG propio) con dos modos (decidido por Sergi el 24/11): «Velas inventadas» (por defecto, para no enseñar el futuro del Replay) y «Velas reales».
- Inventadas: velasInventadas(semilla) (760 velas, tramos de ~70 velas con su tendencia, como el boceto; generador mulberry32) y buscaInventadas: prueba semillas (hasta 40) hasta que el escenario dé al menos una señal; «🎲 Otras velas» busca desde la siguiente. Todos los símbolos de la condición usan las mismas velas; «tu última compra» no existe (si solo salta con ella, lo dice).
- Reales: las velas del valor del Replay con TODA su historia (baseReplay), con la raya «hoy en el Replay» y la línea «aquí ves también lo de después de hoy»; las de otros símbolos de la condición y las del «🎲 Valor al azar» (otro de la Watchlist) se piden por /api/velas (cargaVelas). Con tu valor usa las compras del Replay; con otro, ninguna.
- Se ve una ventana de 250 velas con la señal elegida a un cuarto del final (ventanaDe) y ◀ ▶ entre señales («señal k de N · fecha»). Marcas (dibujoEscenario, de los eventos y el detalle del motor): sombreado azul = dentro del tramo; ● = paso 1 armado; ▲ = señal (con el porqué al pasar el ratón); ✕ = anulado; en los «cae / sube un %», línea discontinua desde el precio de referencia (desde el borde si cae antes de la ventana) hasta el cierre de la señal, con el % («−10,5 %»). Las medias de las filas del catálogo, con graficoSenal. Escala logarítmica.
- Arreglo de paso: las listas vacías por defecto de las props son constantes (si no, el escenario se recalculaba en cada repintado y ▶ volvía a la señal 1).
- Prueba con-pasos-grafico.js (en comunes.sh): velas inventadas deterministas, búsqueda, ventana, marcas y líneas a mano (ejemplo 1: ● 2 y 7; ▲ 2, 4, 5, 7; 100 → 90 −10 %, 90 → 99 +10 %, 99 → 89,1 −10 %, 120 → 108 −10 %), tramos recortados y el componente montado (inventadas, otras velas, reales, ▶, valor al azar, volver). Ninguna cifra cambia.

## §246 · La «Condición con pasos»: el precio exacto, cada nivel una vez, escalones y «últimas N velas» (pedido por Sergi el 24/11)
- Visto por Sergi en el minigráfico (§245): con «cae un 10 % desde su máximo histórico, cada vez», salían 3 señales del mismo máximo (el cierre rebotaba sobre el −10 % y volvía a cruzarlo); la referencia era el CIERRE más alto y no el máximo de la vela; no se veía el punto exacto. Decidido con él (24/11, «sí, a todas tus recomendaciones»):
- Los puntos de referencia que son MÁXIMOS se miden con el máximo de cada vela, y los MÍNIMOS con el mínimo (máximo histórico, del tramo, desde la última señal, de las últimas N velas).
- Cada fila de movimiento elige «el precio de» (cuando: 'toca', por defecto) o «el cierre de» ('cierra'). Con «toca», se cumple en cuanto el precio LLEGA al nivel dentro de la vela (mínimo ≤ nivel al caer; máximo ≥ nivel al subir) y su precio es el NIVEL EXACTO (o la apertura, si la vela ya abre pasado el nivel); los puntos de referencia son los de hasta la vela anterior (lo que se sabía al abrir). Con «cierra», el cierre, con la vela de hoy incluida (como antes). El precio de la señal (y del paso 1) es el de su fila: «desde la última señal» mide desde ese precio.
- CADA NIVEL SALTA UNA SOLA VEZ: con el mismo punto de referencia (precio y fecha), un nivel que ya hizo saltar un paso no vuelve a contar aunque rebote y vuelva a caer; hace falta un punto nuevo (un máximo nuevo…). Cambia lo que daban antes los ejemplos que rebotaban (prueba: ejemplo 2 «desde el máximo del tramo» k3, k5, k21 → k3, k21; ejemplo 3 «cada vez» k3, k6, k21 → k3, k21).
- «… y luego cada X % más» (escalones: true): desde el MISMO punto, niveles −10 %, −20 %, −30 %… (máximo 120 → 108, 96, 84); cada escalón una vez; si una vela pasa varios, salta una vez con el más hondo. No es lo mismo que «desde la última señal» (108 → 97,20 → 87,48).
- Referencias nuevas «el máximo / el mínimo de las últimas N velas» (maxN / minN con n de 2 a 5000; al elegirlas nacen con 252 ≈ un año en diario).
- Pantalla (components/FilasAlerta.js, textos en lib/replay/conPasosPantalla.js): desplegable «el precio de / el cierre de», casilla de las velas y «y luego cada X % más»; «Así se lee» y el «?» con el ejemplo (máximo 120, vela con mínimo 106 y cierre 107: «el precio de» → señal a 108,00; «el cierre de» → 107).
- Minigráfico: punto en la referencia, línea discontinua hasta la vela de la señal, raya y punto en el precio exacto con «108,00 · −10,0 %»; solo la señal elegida con ◀ ▶ lleva texto y las demás se ven tenues; el porqué dice «a 108,00».
- Pruebas: con-pasos.js (velas con máximo y mínimo a mano: 112 → 100,80 exacto; «cierra» 100,50; escalones con hueco a 88; máximo nuevo 125 → 112,50; últimas 2 velas 120 → 100 y 110 → 99), con-pasos-pantalla.js (textos y los campos nuevos montados) y con-pasos-grafico.js.

## §247 · El minigráfico también en «Una condición» (pedido por Sergi el 24/11)
- La ventana de la señal del Replay enseña «Así se vería» también en la pestaña «Una condición» (la de siempre, del catálogo), con los mismos dos modos (velas inventadas / reales, 🎲) y ◀ ▶; solo hay ▲ (no hay tramos, pasos ni líneas). La ventana mide 720 px en las dos pestañas.
- lib/replay/conPasosGrafico.js: la señal es { tipo: 'pasos', def } o { tipo: 'condicion', filas } (comoSenal, senalValida); escenario, buscaInventadas y otrosSimbolos aceptan las dos (una def sola sigue valiendo: con pasos). «Una condición» usa senalesCondicion, la misma que salta en el Replay. components/MiniGraficoPasos.js: prop senal (o def, como antes).
- Prueba con-pasos-grafico.js: «cierre de A sobre su SMA 2» con cierres 10, 11, 12, 11, 10, 11, 12 → ▲ en las velas 1 y 5, sin líneas; velas inventadas; la ventana montada en «Una condición» con 2 señales en las reales. Ninguna cifra cambia.

## §248 · Replay: entradas y salidas de una estrategia (pedido por Sergi el 24/11)
- Con una estrategia de tarjetas como señal del Replay, el gráfico lleva ▲ morado en sus entradas (como antes) y ▼ morado encima de la vela en sus SALIDAS (la fecha de venta de cada operación cerrada), solo hasta «hoy».
- En la barra, junto al selector de la señal, «▲▼ Entradas y salidas» (por defecto) / «▲ Solo entradas» / «▼ Solo salidas»: a qué saltan «Señal ⏭» y «⏮ Señal» (no se guarda: vuelve a «las dos» al recargar). El recuento dice «N entradas · M salidas». Con una condición, todo igual.
- lib/replay/senales.js: entradasYSalidasEstrategia (las entradas, igual que antes; senalesEstrategia sigue dando solo las entradas), fechasDeSalto, marcasSalida, TIPOS_SALTO. pages/index.js: resSenalReplay (lo calculado) y fechasSenalReplay (a qué salta, según tipoSaltoReplay).
- Pruebas: replay-senales.js (a mano: entradas 10 y 30, salidas 14 y 34 por el tope de 3 velas; a qué salta; ▼ solo hasta hoy) y replay-grafico.js (el selector montado). Ninguna cifra cambia.
- Arreglo (visto por mí en la app al comprobar §246–248): la casilla «y luego cada X % más» (y la de «este paso también da señal») salía ENCIMA de su texto: el estilo general de styles/globals.css pone las etiquetas en columna; ahora van en fila y con la letra de la ventana.

## §249 · Replay: cifras nuevas de la cuenta (parte 1a del panel de operar; boceto bocetos/replay-operar-multiactivo.html, aceptado por Sergi el 24/11)
- lib/replay/motor.js: cada punto de la curva lleva `invertido` = lo que vale lo abierto al cierre (en valor absoluto: un corto también ocupa dinero).
- cifras() da además: `cagr` (con los días de calendario de «desde» a «hoy»; con menos de 90 días, null: un mes bueno daría un CAGR absurdo), `dias`, `invertidoMedia` (media, vela a vela, de invertido ÷ tu dinero, en %) y `tiempoDentro` (% de velas que acaban con algo abierto). Son las cifras de «Detalle» del plan que pidió Sergi para la tarjeta del Replay.
- Pruebas a mano en replay.js (apartado 15): 49 acciones a 101 → invertido 0 / 5.096 / 4.851 / 4.704 / 5.292 / 5.439; invertido de media 41,75 %; tiempo dentro 5 de 6 = 83,3 %; 7 días sin CAGR; 10.000 → 12.100 en 730 días = 10,0 %. En pantalla aún no sale nada (llega con el panel de operar sobre el gráfico). Ninguna cifra cambia.

## §250 · Replay: el panel de operar DENTRO del gráfico y la tarjeta ⚙ «Valores por defecto» (parte 1b; boceto bocetos/replay-operar-multiactivo.html, aceptado por Sergi el 24/11)
- components/PanelReplay.js · PanelGrafico (nuevo, pieza que servirá para cualquier gráfico, también los del Replay con varios valores): arriba a la derecha del gráfico (pages/index.js lo pone en las dos instancias: normal, top 36, y pantalla completa, top 6; right 72 para no tapar el eje). Botones «🎯 Compra» / «🎯 Venta» (con el tipo «En un precio») o «Compra» / «Venta» (con «A mercado»), «Cerrar ✕» con posición y ⚙. Debajo, la guía mientras se marca (con la estimación ≈ acciones · arriesgas · R:R), la posición (#n, lado, acciones, precio, ganancia) con casillas Stop y Objetivo, y cada orden viva con su texto, ✕ (cancelar) y casillas Entrada · Stop · Objetivo. Cada casilla: escribir + Enter, 🎯 (el próximo clic en el gráfico la mueve: capturaLineaReplay en pages/index.js; Esc cancela) o ✕ (quitar el stop o el objetivo).
- PanelOperar (derecha): ya sin «Nueva orden», ni posición, ni órdenes vivas (van dentro del gráfico). Quedan el nombre, las CIFRAS (tu dinero, ganancia, CAGR, peor caída, operaciones, ganadoras, profit factor, invertido de media, tiempo con algo dentro, liquidez, Buy&Hold y «Tú, frente a él»; §249), avisos y Terminar. Con ⚙, en lugar de las cifras, TarjetaDefecto: tipo de orden (En un precio / A mercado), stop inicial (A un % / Lo marco yo / Sin stop), objetivo (Por R:R / Lo marco yo / Sin objetivo), tamaño (invertir / arriesgar un %) y, de solo lectura, la comisión y cuándo van las órdenes a mercado (se eligen al empezar). Al elegir «A un %» o «Por R:R» con la casilla vacía se rellena con 5 % y 1 : 2.
- lib/replay/borrador.js: formulario con tipo, stopModo y tpModo (modoStop/modoObjetivo los deducen en los formularios de antes: con un % → «pct», sin él → «marco»). Con «Sin stop», tras la entrada no se pide el stop; con «Sin objetivo», tampoco el objetivo; sin stop no hay R:R. pages/index.js recuerda los 7 ajustes en el navegador (replay.orden); sin nada guardado, stop a 5 % y R:R 1 : 2 (★ del boceto). Con lo guardado de Sergi (stop y objetivo vacíos) sigue como estaba: se marcan a mano.
- Pruebas: replay-operar.js (cifras nuevas 25,1 % y 50,0 %; ⚙ con sus valores, cambiar modos y el relleno; panel del gráfico: posición, «Cerrar ✕», 🎯 Compra / Venta o Compra / Venta a mercado con stop 109,20 = 104 × 1,05 en corto; arriesgar sin stop → aviso; orden viva y ✕; terminada) y replay-marcar.js (casillas de la orden viva en el panel del gráfico, 🎯 y ✕ de una casilla; los modos: sin stop → lista con un clic; 5 % sin objetivo → 95; «Lo marco yo» aunque haya un % guardado). COMPROBADO POR MÍ EN LA APP (^GSPC, hace 1 año): con 5 % y R:R 2, un clic en 6.496,41 → stop 6.171,59 y objetivo 7.146,05 (6.496,41 + 2 × 324,82); el 🎯 del stop lo movió a 6.286,90 (−3,2 %); cancelada y el Replay de prueba borrado; los ajustes de Sergi, como estaban. Ninguna cifra cambia.

## §251 · Replay: la tabla de operaciones, con la última arriba y ordenable (pedido por Sergi el 24/11)
- components/PanelReplay.js (ResultadosReplay): por defecto, la ÚLTIMA operación arriba (# ▼); pulsar el título de una columna ordena por ella (otra vez, al revés; ▼ / ▲ y en azul la columna elegida); con empate, la más nueva primero. La posición abierta va siempre arriba. COLUMNAS_OPS y ordenaOps (exportadas).
- Columna nueva «Capital invertido» (acciones × precio de entrada) y todas las cifras centradas (pedido por Sergi el 24/11, apuntado en «LO SIGUIENTE»).
- Pruebas en replay-operar.js: #3, #2, #1 por defecto; por resultado #2, #3, #1 y al revés #1, #3, #2; capital invertido de #1 = 49 × 101 = 4.949 €; ▼ / ▲ al pulsar. Ninguna cifra cambia.

## §252 · Replay, parte 2: stop que sigue al precio, stop por ATR y «Ejecutar solo» (boceto bocetos/replay-operar-multiactivo.html, aceptado por Sergi el 24/11)
- lib/replay/motor.js: calcula(estado, velas, extra). STOP QUE SIGUE (orden.sigue = { tipo, n, k }; TIPOS_SIGUE para la pantalla): los MISMOS stops que suben de las tarjetas, con las mismas funciones de lib/condiciones/indicadores.js (minimoMovil → minimoPrevio, swingMinimo → swingPrevio, supertrend → supertrendPrevio, emaMinimo → minimoBajoMedia, este solo en largos y desde la vela de la entrada), más «a un % del máximo» (pctMax: el extremo desde la entrada − / + n %; NUEVO: no está aún en las tarjetas). Al cierre de cada vela con la posición abierta, candidato para la vela siguiente; el stop solo se mueve a favor (en corto, con maximoPrevio y los swings de máximos). STOP Y OBJETIVO RELATIVOS (orden.stopRel = { pct } | { dist }, orden.rr): se fijan con el precio al que se entra. «EJECUTAR SOLO»: estado.auto = tramos [{ desde, hasta, sale, orden: { tam, stop: { modo, pct?, k? }, rr, sigue } }] (los valores de ⚙ al encenderlo; si cambian con él encendido, tramo nuevo desde hoy); extra.senales = { SIM: { entradas, salidas } }. Cada vela con señal en un tramo, sin posición ni orden automática pendiente en ese valor, compra a mercado (apertura siguiente o cierre); sin dinero, se salta y se cuenta (r.sinDinero, cifras.sinDinero, aviso). Con «sale: estrategia», cada salida cierra lo que abrió «Ejecutar solo» (motivo «salida de la estrategia»). Las órdenes automáticas no salen como órdenes vivas; la posición y la operación llevan auto: true. irA: al retroceder, los tramos que empezaban después se quitan y los que acababan después vuelven a estar encendidos.
- lib/replay/borrador.js: stopModo «atr» (stopAtr veces el ATR (14) de hoy; atrHoy lo pone pages/index.js con atr() de indicadores). lib/replay/orden.js: sigueDe (la orden lleva sigue solo si hay uno) y configAuto (lo que guarda un tramo).
- Pantalla: tarjeta ⚙ con «Stop: A X veces el ATR», «Stop que sigue al precio» (con sus casillas y «?» con ejemplos) y «Ejecutar solo» (casilla apagada sin señal elegida en la barra; con una estrategia, «Sale con: El stop y el objetivo de aquí / Las salidas de la estrategia»; «?» con ejemplo). En el gráfico, «🤖 Solo» mientras está encendido; la posición dice 🤖 y qué stop sigue; en la tabla, las operaciones automáticas llevan 🤖 en lugar de la papelera. Cifra «Señales sin dinero». Con una «Condición con pasos» como señal, «Ejecutar solo» la calcula sin «tu última compra» (si no, sus propias compras cambiarían sus señales). Al elegir «A X veces el ATR» con la casilla vacía, se rellena con 2.
- Pruebas a mano: replay.js apartados 16–17 (5 % del máximo 105 → stop 99,75; mínimo de 2 velas 98 → 99 y no baja de 99,5; corto 5 % del mínimo 100 → 105; «Ejecutar solo» d2 a 101 × 49, stop 97,97, objetivo 107,06, sale el d4 a 97 con hueco; segunda señal 44 a 109, stop 105,73, objetivo 115,54; apagado; sale con la estrategia el d4 a 97; ATR; sin dinero; retroceder) y replay-operar.js (2 × ATR 2,5 → stop 95 y objetivo 110; sigue en la orden; configAuto; la tarjeta). COMPROBADO POR MÍ EN LA APP (^GSPC, hace 1 año, «Prueba editor EMA20», invertir 90 %, «Ejecutar solo» saliendo con la estrategia): 13 operaciones 🤖 hasta el 14/09/2026, +567 €, la #13 de 7.750,19 a 7.594,74 = −155,45 − 2 × 0,185 = −155,82 €. Replay de prueba borrado y ajustes de Sergi como estaban. Ninguna cifra de antes cambia.

## §253 · Replay con varios valores, parte 3a: lo que no se ve (boceto bocetos/replay-operar-multiactivo.html, pestaña 2, aceptado por Sergi el 24/11)
- Decidido por mí: el Replay con varios valores va en una PANTALLA PROPIA (parte 3b) que reutiliza el motor, el panel de operar, la tarjeta ⚙, las cifras y la tabla; el Replay de un valor, atado al gráfico grande de la Watchlist, no se toca.
- lib/replay/motor.js: buyHoldLista(estado, velas, valores) = Buy&Hold a partes iguales (capital ÷ n por valor; compra al cierre de su primera vela desde «desde» —un valor que aún no cotiza entra el día que empieza, como en el Backtesting; mientras, su parte espera en liquidez—; vende al cierre de hoy con la comisión de las dos órdenes; curva sin la venta final). cifras() la usa como «Buy&Hold» cuando hay varios valores; con uno, el de siempre (dan lo mismo).
- lib/replay/varios.js (nuevo): POR_PAGINA (Grandes · 4 / Pequeños · 6), ordenRejilla (★ primero con posición, orden viva o señal hoy; o alfabético), pagina, porValor, conSenalHoy y siguienteSenalVarios (la próxima vela en que CUALQUIER valor da señal). lib/replay/guardados.js: nombre «8 valores · desde …».
- Prueba nueva replay-varios.js (en comunes.sh), a mano: A y B a partes iguales 5.537 + 5.691 = 11.228 €; el d3 (B sin vela) 10.147 €; C entra el d4 y da 11.033 €; una cuenta para los dos (A 38 y B 76 acciones, liquidez 2.094 €); orden de la rejilla, páginas, por valor, señales y nombre. En pantalla aún no cambia nada. Ninguna cifra cambia.

## §254 · Replay con varios valores, parte 3b: la pantalla (boceto bocetos/replay-operar-multiactivo.html, pestaña 2, aceptado por Sergi el 24/11)
- components/ReplayVarios.js (nuevo): pantalla propia encima de la app (position fixed). VentanaVarios para empezar: valores de una lista de la Watchlist («Toda la Watchlist» y cada lista con 2 o más; propone la primera que cabe) o a mano (como mucho 30), día de empezar (Hace 1 / 5 / 10 años), dinero, comisión y a mercado (los de replay.ajustes). Carga las velas diarias de todos y del S&P 500 (^GSPC) por /api/velas, de 4 en 4; un valor sin precios guardados no sale (aviso). «Desde» = el primer día con vela de cualquiera (primerDia).
- Arriba: «Señal:» (las estrategias de tarjetas; sus entradas y salidas valor a valor con entradasYSalidasEstrategia, con las velas de sus referencias), «▲ hoy en N», Grandes · 4 / Pequeños · 6, orden (★ primero con señal, posición u orden / alfabético), páginas y «✕ Salir». Cada gráfico (GraficoVarios, SVG): velas hasta hoy, ▲ morados de la señal, operaciones con su línea y «#n ±x %», posición y órdenes con sus líneas, borde morado y «▲ señal hoy» si hoy da la señal; un valor que aún no cotiza lo dice. Su panel de operar es COMPACTO (PanelGrafico compacto: 🎯 Compra / 🎯 Venta o Compra / Venta, «Cerrar ✕» y una línea con lo que hay); con doble clic se amplía con el panel entero (casillas, 🎯, ✕, ⚙); Esc vuelve. Un clic en el gráfico, mientras se marca, pone la orden (con los valores de ⚙).
- Abajo: ▶|, ▶ 2/s, ▶▶ 5, «Señal ⏭» (la próxima vela en que CUALQUIER valor da la señal), «⚙ Valores por defecto», hoy y las velas que quedan; la tabla de operaciones (todas las posiciones abiertas arriba, «Por valor» y la curva con el Buy&Hold de la lista). A la derecha, PanelOperar: cifras (Buy&Hold de la lista y Buy&Hold S&P 500) o la tarjeta ⚙ con «Ejecutar solo» («en cualquier valor»; con dinero para pocas, por orden alfabético y las demás «sin dinero»). Se guarda solo (tabla simulaciones) y se abre desde «📂 Mis replays» (pages/index.js lo abre en esta pantalla si tiene varios valores), que tiene «＋ Con varios valores»; también desde la ventana del Replay («Varios valores…»).
- components/PanelReplay.js: PanelGrafico compacto; ResultadosReplay con varios (todas las abiertas, «Por valor», curva del Buy&Hold de la lista); PanelOperar con el nombre del Buy&Hold y la cifra del S&P 500 (indice).
- Pruebas: replay-varios.js (primerDia; la pantalla montada: 3 valores, C «aún no cotiza», cifras con la lista y el S&P 500, ▶▶ 5 al 09/01, panel compacto, Pequeños · 6; compacto «Largo 48 · −241 €» = 48 × (99 − 104) − 1; «Por valor»). COMPROBADO POR MÍ EN LA APP (lista «Degiro», 12 valores, desde 24/11/2025, «Prueba editor EMA20», «Ejecutar solo» invertir 25 % saliendo con la estrategia, 25 veces «Señal ⏭» hasta el 02/02/2026): una cuenta con 5 posiciones a la vez, 22 operaciones, 7 señales sin dinero, +183 € frente a 9.928 € de la lista y 10.271 € del S&P 500; a mano, 🎯 Compra en V con un clic: entrada 325,65 y stop 309,37 (= × 0,95), cancelada con ✕ en el ampliado. Replay de prueba borrado y ajustes de Sergi como estaban. Pendiente (parte 3c): vista del screener congelada como fuente, condición del catálogo como señal, velas semanales. Ninguna cifra cambia.

## §255 · Replay con varios valores: una copia del de un valor (pedido por Sergi el 25/11 al ver §254)
- Sergi: «tiene que ser una copia de lo que hay ahora en un valor, pero con varios valores». Cambios en components/ReplayVarios.js: (1) cada gráfico es el MISMO del Replay de un valor (GraficoValor = CandleChart con las mismas props: velas hasta hoy, operaciones con su línea y caja, ▲▼ de la señal, indicadores de la señal (graficoSenal) y los del gráfico de siempre (indicadoresUsuario, «📈 Indicadores» de la barra, su ventana con zIndice por encima), líneas y cajas de la posición y las órdenes que se ARRASTRAN, 🎯 / clic y doble clic para marcar, ↑ ↓ para la línea elegida, Enter / Esc, «Ver N velas»); (2) cada gráfico lleva el panel de operar ENTERO (PanelGrafico, con ⚙ junto a Compra / Venta; reducido con scale 0,85 / 0,72 para que quepa); (3) la rejilla enseña TODOS los valores, 4 o 6 por fila (como «Charts» del screener), sin páginas, bajando con la rueda; (4) ⤢ o doble clic en el nombre amplía un gráfico DENTRO de la zona de la rejilla (alto 600; «← Rejilla» o Esc vuelve) y el panel de la derecha sigue siempre a la vista; (5) abajo, la MISMA barra del de un valor (BarraReplay: ▶ con velocidad, |◀ ▶|, ▶▶ N, ⏮ Señal / Señal ⏭ de CUALQUIER valor, elegir la señal, 📈 Indicadores, Ver, hoy, vela N de M, retrocesos, ✕ Salir) sobre el calendario común. lib/replay/varios.js: anteriorSenalVarios. Para las pruebas, Grafico se puede cambiar por uno de mentira.
- Pruebas: replay-varios.js (con un gráfico de mentira: lo que recibe cada gráfico, panel entero con ⚙, ▶▶ 5 y |◀ con su retroceso, Pequeños · 6 sin páginas, ⤢ y «← Rejilla» con el panel derecho a la vista). COMPROBADO POR MÍ EN LA APP (Degiro, 12 valores, «Prueba editor EMA20»): 12 gráficos de velas con su ⚙, 4 por fila; «Ejecutar solo» con 10 × «Señal ⏭» abrió 6 posiciones; ampliar AAPL y volver; Replay de prueba borrado. Ninguna cifra cambia.

## §256 · Replay con varios valores: minigráficos más limpios (pedido por Sergi el 25/11 al ver §255)
- components/CandleChart.js, prop opcional nueva `mini` (sin ella, el HTML de siempre carácter a carácter): (1) la RUEDA no acerca ni mueve el gráfico hasta hacer clic en él, para poder bajar la página con la rueda; al salir del gráfico se apaga (como ruedaTrasClic de §167; al soltar un arrastre de línea no se vuelve a encender sola) y, encendida, una etiqueta pequeña «rueda: acercar»; (2) ejes con letra de 10 y eje de precios más estrecho (mínimo 40 en lugar de 70, también en los paneles de abajo); (3) sin la leyenda de arriba (OHLC y medias) ni la lista de indicadores.
- components/ReplayVarios.js: los gráficos de la rejilla van con `mini`; el ampliado, como el de un valor. El DOBLE CLIC en un minigráfico solo lo AMPLÍA (no pone una orden; Sergi lo corrigió el 25/11); en el ampliado, el doble clic pone la orden como en el Replay de un valor. «Por fila: 2 · 4 · 6» (nuevo 2 por fila, 400 px de alto, panel sin reducir) en lugar de «Grandes · 4 / Pequeños · 6».
- Pruebas en replay-varios.js: mini en la rejilla y no en el ampliado, 2 por fila, doble clic que amplía sin orden, CandleChart sin mini idéntico al commit anterior (4 casos) y con mini sin leyenda ni lista de indicadores. Ninguna cifra cambia. Pendiente: el panel de operar en la cabecera de cada minigráfico (boceto bocetos/replay-cabecera-minigraficos.html, formas A y B, a elegir por Sergi).

## §257 · El Replay, solo en la Watchlist (pedido por Sergi el 25/11)
- pages/index.js: los botones «⏪ Replay» y 🎯 de las dos barras del gráfico (normal y a pantalla completa) solo salen con sidePanel === 'watchlist' (ya no en Risk Mgmt ni en Fundamentals, que comparten el gráfico). Si hay un Replay abierto y se cambia de sección, se guarda y se cierra (saleReplay) y se cierra la ventana de empezar. Prueba en replay-grafico.js. Ninguna cifra cambia.

## §258 · Replay con varios valores: el panel de operar en la cabecera de cada minigráfico (forma B, elegida por Sergi el 25/11)
- Boceto bocetos/replay-cabecera-minigraficos.html (A · todo encima del gráfico / B · una línea de cabecera): Sergi eligió la B. components/PanelReplay.js, PanelGrafico con props opcionales nuevas: cabecera (los botones en línea, sin caja: con nada abierto «🎯 Compra / 🎯 Venta» o «Compra / Venta» a mercado; con posición «L 48 · −241 €» (🤖 si es automática) con ✎ y ✕ (cerrar); con orden viva su texto y ✎; marcando, «▶ marca la Entrada · Esc» y Cancelar; ⚙ siempre), onEditar / editando (✎) y sinBotones (el panel entero sin su fila de botones, para desplegarlo debajo de la cabecera). components/ReplayVarios.js: en la rejilla, cabecera = nombre · precio · ▲ (señal hoy) · panel en línea · ⤢; ✎ despliega debajo Entrada / Stop / Objetivo (estado editando por valor); el gráfico queda libre (ya no hay panel encima). Ampliado, el panel encima del gráfico como en el Replay de un valor. Fuera la escala 0,85 / 0,72 del panel.
- Pruebas en replay-varios.js: botones y ⚙ en la cabecera, sin casillas a la vista; con una posición, «L 48 · −241 €» con ✎ y ✕ y ✎ que despliega Stop y Objetivo. Ninguna cifra cambia.

## §259 · Replay con varios valores: pestañas arriba y el orden en la misma línea (pedido por Sergi el 25/11 con captura)
- components/ReplayVarios.js: en la barra de arriba, pestañas «Gráficos» / «Operaciones · N» / «Por valor» / «Curva del capital»: se ve la rejilla O la tabla elegida, sin bajar hasta abajo. Con «Gráficos», «Por fila: 2 · 4 · 6» y el selector de orden en la MISMA línea (width auto: styles/globals.css pone los select al 100 % y lo bajaba a una línea propia, que quitaba sitio a los gráficos). components/PanelReplay.js, ResultadosReplay con props opcionales vista / onVista / sinPestanas (el Replay de un valor, igual). Pruebas en replay-varios.js. Ninguna cifra cambia.
## §260 · Replay con varios valores: la señal puede ser una condición del catálogo o una «Condición con pasos» (pedido por Sergi el 25/11)
- lib/replay/varios.js (puro): aCadaValor / deCadaValor (en la condición, las filas del primer valor pasan a «quien: 'valor'» = CADA valor, y al revés para volver a abrir la ventana), simbolosSenalVarios (velas aparte: índices, «Otro símbolo…»; los de la lista ya están) y senalesVarios (por valor, con SUS velas, la misma función del Replay de un valor: senalesCondicion, senalesConPasos o entradasYSalidasEstrategia; una fila de otro símbolo es la misma para todos; un valor que falla se queda sin señales).
- components/ReplayVarios.js: el selector de la barra es el del Replay de un valor («Una condición (del catálogo o con pasos)…», su frase y «Cambiar la condición…», más las estrategias); abre la MISMA ventana (VentanaSenal, con prop nueva «nota»: «lo que pongas en «AAPL» se mira en CADA valor de la lista»), con el primer valor y sus velas para el minigráfico. Para el motor («Ejecutar solo»), la condición con pasos va sin «tu última compra» (como en el de un valor); los ▲ y «Señal ⏭», con las compras de cada valor. «Ejecutar solo» vale con cualquier señal (con una condición, solo sale con el panel). Las medias de la condición se dibujan en cada gráfico (graficoSenal con «valor»).
- Pruebas en replay-varios.js (a mano: SMA 2 sobre A, B y C inventados → A el 03/01 y 08/01, B el 03/01, C el 08/01; una fila fija en A es la misma para B). La señal no se guarda con el Replay (como antes). Ninguna cifra cambia.
## §261 · Replay con varios valores: velas diarias o semanales (pedido por Sergi el 25/11)
- components/ReplayVarios.js: la ventana de empezar (VentanaVarios) lleva «Velas: Diarias / Semanales» (se recuerda en el navegador, replay.varios.velas) y el estado guarda intervalo (los guardados de antes, diarias). Las velas de la lista y del S&P 500 se piden en ese intervalo (pages/index.js cargaVelasVarios(simbolo, intervalo) con historiaReplay: semanas hechas con las diarias, sin la semana en curso). Las referencias de la señal y el minigráfico de su ventana, diarias, como en el Replay de un valor (cada fila de la condición dice con qué velas se mira). La cabecera dice «velas semanales».
- Pruebas en replay-varios.js. Ninguna cifra cambia.
## §262 · Replay: UNA sola ventana para empezar, con un valor o con varios (pedido por Sergi el 25/11; boceto bocetos/replay-ventana-unica.html, pestaña 1)
- components/Replay.js VentanaReplay: «Valores» = «Solo X (el del gráfico)» (el Replay de siempre en el gráfico grande, con 🎲 al lado) / las listas de la Watchlist / «Varios a mano…» (la rejilla de components/ReplayVarios.js, por onEmpezarVarios; de 2 a 30). Las VELAS no se preguntan: las del gráfico que se está viendo (prop intervalo = estrategiaIntervalo), como el valor (decisión de Sergi); sustituye el selector «Velas» de §261. Fuera el botón «Varios valores…» y la ventana VentanaVarios. «＋ Con varios valores» de «Mis replays» abre la ventana única con la primera lista (fuenteInicial 'lista').
- Sigue en la ventana, de momento: dinero inicial, comisión y «a mercado» (pasarán al panel en un commit aparte). Pruebas en replay-grafico.js y replay-varios.js. Ninguna cifra cambia.
## §263 · Replay: cambiar de velas (W / D) dentro del Replay empieza uno NUEVO (decidido por Sergi el 25/11)
- Cada Replay tiene UNA temporalidad (pensando en 4 h, 1 h y 15 min más adelante). components/Replay.js VentanaCambioVelas: «Cambiar a velas semanales empieza un Replay nuevo…; el de ahora se queda guardado» con «Desde el mismo día de inicio» / «Desde hoy en el replay» / «Cancelar · sigo con las velas de ahora» (Esc).
- Un valor (pages/index.js): toggleHeaderIntervalo y la temporalidad del panel pasan por pideIntervalo: con un Replay abierto, no cambian las velas y sale la ventana. Al elegir: saleReplay() (se guarda con SUS velas, antes de cambiarlas), setEstrategiaIntervalo y, cuando llegan las velas nuevas (historiaRep), empiezaReplay con el mismo dinero, comisión y «a mercado» desde velaDeInicio de esa fecha. Cargar una estrategia sigue cambiando las velas sin preguntar (no pasa por aquí).
- Arreglo (visto por mí en la app): entre cerrar el Replay y empezar el nuevo no había Replay ni ventana, así que las velas de toda la historia no se pedían (symHistRep): ahora se piden también mientras espera nuevoTrasCambioVelas. Comprobado en la app: ^GSPC diarias → W → «Desde el mismo día de inicio» → Replay semanal desde el lun 24/11/2025.
- Varios valores (components/ReplayVarios.js): botones D / S en la cabecera; onReiniciar(nuevo) monta un Replay nuevo (key con n). Pruebas en replay-varios.js. Ninguna cifra cambia.
## §264 · Replay: dinero inicial, comisión y «a mercado» en el panel, no en la ventana de empezar (boceto bocetos/replay-ventana-unica.html, pestaña 2; pedido por Sergi el 25/11)
- components/PanelReplay.js: bajo las cifras, «Dinero inicial [casilla] €» y, en la tarjeta ⚙, el grupo «De este Replay · recalcula desde el principio» con la comisión y «a mercado» (prop onAjustes en PanelOperar y TarjetaDefecto; CasillaAjuste se fija con Enter o al salir, Esc deja la de antes). Cambiarlos cambia el estado del Replay y el motor rehace la simulación desde el primer día con las mismas acciones; si ya había operado, línea amarilla «Recalculado desde el principio con …» (textoAjuste). Lo último puesto se recuerda en el navegador (replay.ajustes: leeAjustesReplay / recuerdaAjustesReplay) y la ventana única empieza con eso (fuera sus casillas).
- pages/index.js y components/ReplayVarios.js pasan onAjustes. Pruebas en replay-varios.js. Ninguna cifra cambia con los mismos ajustes.
## §265 · Screener: splits de cada valor (paso 1 de «la lista del screener de cada día», decidido con Sergi el 25/11)
- Tabla nueva public.precios_splits (sql/precios_splits.sql, con REVERSIÓN; aplicada en LOCAL con OK de Sergi), lib/screener/splits.js (splitsDeYahoo, factorDesde, factorEntre, accionesAjustadas) y `node scripts/cargaScreener.js --splits` (también en la carga semanal). Detalle en docs/screener.md §25.
- lib/screener/metricas.js: las acciones se multiplican por los splits entre el informe y el día del precio. REGLA DE ORO: huella de las cifras de las 599 empresas idéntica antes y después. Pruebas: splits.js (nueva, en comunes.sh) y screenerSeguridad.js.
## §266 · Screener: acciones de la SEC en miles o en millones, pasadas a acciones sueltas (decidido con Sergi el 26/11, antes del paso 2 de «la lista del screener de cada día»)
- lib/screener/escala.js (factorEscala, corrigeEscalaAcciones): referencia = beneficio ÷ BPA del mismo periodo o la mediana de la empresa; se corrige solo un salto de ×1.000 o ×1.000.000. Se aplica en lib/screener/edgar.js (filasDeEmpresa); scripts/cargaScreener.js cuenta las corregidas. Recargadas el 26/11 las 44 empresas afectadas (100 filas). Detalle en docs/screener.md §26.
- CIFRAS QUE CAMBIAN (acordado con Sergi): MCD capitalización 0 → 200.803 M$ y PER 0,0 → 22,3; NVMI 11 → 9.680 M$, PER 37,3; VPG 1 → 598 M$. Prueba nueva escala.js en comunes.sh.
## §267 · Screener: los 12 meses (TTM) de cada trimestre (paso 2 de «la lista del screener de cada día»)
- lib/screener/edgar.js: doceMesesDe da un TTM por cada trimestre presentado (antes solo el último). Recargado el screener entero el 26/11: 497.838 filas, 101 MB. Detalle en docs/screener.md §27.
- CIFRAS QUE CAMBIAN: unas 50 empresas, solo cuando el último trimestre no se podía calcular (ahora se usa el anterior, más reciente que el anual). Prueba nueva ttm.js en comunes.sh.
## §268 · Screener: las cifras en una fecha del pasado (paso 3 de «la lista del screener de cada día»)
- lib/screener/enFecha.js (cuentasEnFecha, velasHasta, empresaEnFecha, empresasEnFecha, valoresDe, fotoDe, evaluaFoto): lo que la pantalla del screener enseñaría un día del pasado, con lo que se sabía ese día. Con los datos reales, la foto del 23/11/2026 = la pantalla (581 iguales, 15 por documentos posteriores, 0 sin motivo). Detalle en docs/screener.md §28. Prueba nueva en-fecha.js. Ninguna cifra de la app cambia (aún no lo usa nada).
## §269 · Screener: las fotos semanales (paso 4 de «la lista del screener de cada día»)
- Tabla nueva public.screener_fotos (sql/screener_fotos.sql, con REVERSIÓN; aplicada en LOCAL con OK de Sergi del 25/11) y scripts/fotosScreener.js. 830 fotos (2011–2026), 50 MB. Seguridad: screenerSeguridad.js (7 nuevas). Detalle en docs/screener.md §29. Ninguna cifra de la app cambia (aún no lo usa nada).
## §270 · Replay: «Vista del screener» como valores, con la lista de cada semana (paso 5 de «la lista del screener de cada día»; opción B elegida por Sergi el 25/11)
- Ventana de empezar (components/Replay.js, VentanaReplay): en «Valores», tus vistas del screener («Vista del screener «X» (la de cada semana)»). Al elegir una y el día, pide a pages/api/replay-vista.js la lista de cada LUNES (lee screener_fotos con tu sesión, completa la vista con normalizaVista y la evalúa con evaluaFoto) y dice «Cada semana, entre A y B valores; N distintos en S semanas» y, en ámbar, los filtros que no se aplican en el pasado (el PEG esperado), con un «?» (AYUDA_VISTA_REPLAY: cómo funciona, sesgo de supervivencia, cifras corregidas, ejemplo). Error si no hay fotos de esa fecha (empiezan el 03/01/2011), si ninguna pasa o si pasan más de 150 distintos (MAX_VALORES_VISTA).
- La rejilla (components/ReplayVarios.js): los valores cargados son TODOS los que alguna semana pasan la vista; se ven los de la lista de esa semana + los que tienen posición u orden viva (visiblesVista); cabecera «⏪ REPLAY · 33 de 85 valores» y «Vista «X» · semana del dd/mm/aaaa: N valores · entran … · salen …» (textoVista); «Ejecutar solo», «Señal ⏭» y los ▲ solo con las entradas de un valor en días en que está en la lista (filtraSenalesVista; las salidas, todas). La fuente (con sus semanas) se guarda con el Replay (estado.fuente) y pasa al cambiar de velas (D/S). lib/replay/vistaReplay.js (puro).
- pages/index.js: lee tus vistas (listarVistas) al abrir la ventana y pide las semanas con tu sesión (pideSemanasReplay).
- COMPROBADO POR MÍ EN LA APP (26/11, sesión de Sergi): «Rentabilidad y poca deuda» desde hace 5 años → «Cada semana, entre 24 y 34 valores; 85 distintos en 262 semanas» (igual que el cálculo aparte); la rejilla abre en 4 s con «30 de 85 valores»; el 31/10/2022 «salen META»; con la estrategia «Prueba editor EMA20», «Señal ⏭» salta de señal en señal (2.333 entradas en los 85) con borde morado solo en valores de la lista. Se guardó (65 kB) y lo BORRÉ (quedan 43). Visto y arreglado antes de subir: la ruta usaba la vista sin completar (vistas viejas) y salían 0–8 por semana.
- Prueba nueva replay-vista.js (en comunes.sh). Ninguna cifra cambia en los Replays de siempre.

## §271 · Screener y Replay: el PEG esperado en el pasado (historial de Yahoo)
- Tabla nueva public.screener_peg (sql/screener_peg.sql, con REVERSIÓN; aplicada en LOCAL con OK de Sergi del 26/11) rellenada por scripts/cargaScreener.js (--peg y la carga semanal). En el pasado, el último PEG de como mucho 400 días (decisión de Sergi del 27/11); el filtro solo se aplica las semanas en que al menos la mitad de las empresas tienen PEG: desde el 17/06/2024. El Replay con una vista lo dice. Fotos rehechas. Pruebas: en-fecha.js (8 nuevas), replay-vista.js (6 nuevas), screenerSeguridad.js (7 nuevas). Detalle en docs/screener.md §30. Ninguna cifra de hoy cambia.

## §272 · Replay: la ventana de empezar ya no se sale por la derecha
- Captura de Sergi (27/11): con una vista del screener, el texto de la línea de resumen y el aviso del PEG salían fuera de la ventana. La rejilla de la ventana pasa de «auto 1fr» a «auto minmax(0, 1fr)» (la columna ya no crece hasta el texto más largo) y la ventana, de 420 a 480 px. Comprobado por mí en la app (vista «Crecer a buen precio», hace 5 años): nada sale por la derecha. Ninguna cifra cambia.

## §273 · Plan: fuera los restos del antiguo «paso 3»
- Decisión de Sergi (27/11): los planes son LIBRES, como el Backtesting; las validaciones son de las estrategias. Se quitan de la pantalla del plan (components/BuilderPlan.js): la línea «Estrategia: prueba del paso 2 … · Ver la prueba / Probarla ahora» con su «?», el aviso «⚠ Acción elegida a mano» y el botón «Volver al paso 2» (y su orden 'paso2'; la prop onPaso2 se queda sin uso). Queda solo la etiqueta gris del desplegable de la estrategia («no pasa», «sin prueba», «pasa el azar»). «Comparar planes» y «Copiar para Claude» no cambian. Comprobaciones ajustadas: plan-lista.js, planes-pantalla.js, tesis-enlaces.js y version-paso2.js (ahora mira la etiqueta del desplegable). Ninguna cifra cambia.

## §274 · Una vista del screener como valores del plan: el motor (parte 1, sin pantalla)
- Decisiones de Sergi (27/11): la ESTRATEGIA decide cuándo comprar y vender; la lista de cada lunes de la vista (lo que pasaba la vista con lo que se sabía ese día: las fotos semanales, §269) solo dice qué valores están disponibles; lo comprado se queda aunque el valor salga (lo vende la estrategia); el plan usa la vista tal como está ahora. Solo «Capital concentrado» por ahora (los demás repartos con lista, más adelante).
- lib/planes/vistaUniverso.js (nuevo, puro): el universo del bloque se guarda como 'vista:<id>' (id de screener_vistas); universoDeSemanas (las listas de /api/replay-vista → máscara { símbolo: [[lunes, lunes siguiente), …] } con las semanas seguidas juntas; la última foto vale 7 días) y estadoUniversoVista (con la forma de estadoUniversoMc: leyendo, error, plan antes de la primera foto, sin valores, más de 150 valores distintos).
- La lista va en la SEÑAL, no solo como máscara después (como hace el Nasdaq-100): lib/editor/interprete.js acepta ctx.puedeEntrar(fecha), que se mira junto al filtro de mercado en la vela en que se haría la compra (la de la señal con la orden «al cierre»; si no, la siguiente). Así una señal «de estado» compra en cuanto el valor entra en la lista (con solo la máscara, su operación de antes se descartaba y ya no compraba). Sin la opción, idéntico.
- pages/api/multibacktest.js: con universo de regla 'vista', cada valor corre con puedeEntrar (admiteEntrada de su máscara); la máscara de después queda como seguro; sin B&H del universo. El Nasdaq-100 no cambia.
- lib/planes/lista.js (acepta 'vista:<id>'; con vista, solo concentrado), components/backtesting/PlanPorDentro.js (estado, petición con universo { regla: 'vista', n: id, mascara, elegidos: {} } y motivos) y pages/api/plan.js (errorCuerpoLista comprueba que la petición es la de su vista).
- Comprobación nueva plan-vista.js (a mano: máscara de tres semanas; «de estado» con la lista desde el lunes 23/03 compra ese lunes a 112 y no el martes 17/03 a 104; «al cierre» 114; «de un momento» bloqueado se pierde; petición y /api/plan). En la app aún no se ve nada (la pantalla, en la parte 2). Ninguna cifra cambia.

## §275 · Una vista del screener como valores del plan: la pantalla (parte 2)
- En «Valores · dónde se aplica», al abrir con «Cambiar ▾», un desplegable «Vista del screener» con las vistas guardadas de la persona (screener_vistas, listarVistas) y «Ninguna · los valores o el Nasdaq-100 de abajo». Al elegir una: universo 'vista:<id>' y reparto «Capital concentrado»; desaparecen el universo y el selector de valores del Backtesting (PanelUniverso no se toca). «Ninguna» vuelve a los marcados.
- La lista de cada lunes se pide a /api/replay-vista (la misma ruta del Replay) con la vista tal como está ahora en el screener, desde la primera foto (DESDE_FOTOS = 03/01/2011; si las fotos empiezan más tarde, desde su primera); el periodo del plan se recorta en vistaUniverso.js. Una vez por vista (universoDatos['vista:<id>'] = { semanas, noSeAplican, seAplicaDesde, nombre, vista }); también para los planes de «Comparar planes». Una vista borrada lo dice.
- Bajo el resumen («Vista del screener «nombre»»): «Filtros: ROCE ≥ 25 % · … · sin 5 sectores» con su «?» (AYUDA_VISTA: cómo funciona, límites y ejemplo), «Cada lunes, entre N y M valores · K distintos en el periodo» y, en amarillo, el filtro que no se aplica todo el periodo («PEG esperado: solo desde el 17/06/2024»). lib/builder/vistaPlan.js (puro). La línea «La estrategia, tal como la usa este plan» dice «en la vista «nombre»»; el texto para Claude y «Comparar planes» la nombran como vista (no como Nasdaq-100).
- Comprobado por mí en la app con precios reales (27/11, plan «Prueba editor EMA20» sin guardar, vista «Rentabilidad y poca deuda»): cada lunes entre 11 y 34 valores, 100 distintos; 23.827 €, CAGR 9,08 %, peor caída −53,99 %, 1.007 operaciones en 95 valores; «Detalle» suma 10.000 + 15.672 + 2.751 − 1.224 − 3.373 = 23.827 € ✓; tras «Descartar cambios», AAPL y 64.625 €. plan-vista.js con la pantalla (9 nuevas). Ninguna cifra de los planes guardados cambia.

## §276 · Plan: el resumen del bloque nombra la vista
- Visto por Sergi en su captura (27/11): con una vista del screener, la línea gris del bloque («en … · ocioso en …») decía «en el Nasdaq-100». Ahora dice «en la vista «nombre»» (bloque 1 y bloques extra). plan-vista.js lo comprueba. Ninguna cifra cambia.

## §277 · Plan con una vista del screener: los dos «comprar y mantener» de la vista
- Pedido por Sergi (27/11), para comparar la vista sin estrategia con SPY y QQQ. Con una vista, en la tabla «Sin estrategia: el mismo dinero en…» (y como líneas del gráfico) en lugar de «Buy&Hold de la lista (a partes iguales)»:
  - «Buy&Hold de la vista (sigue la lista)» (id ACTIVO, línea «Buy&Hold de la vista»): el primer lunes, a partes iguales lo que pasa la vista; cada lunes vende lo que ha SALIDO y ese dinero va SOLO a los que han ENTRADO (a partes iguales); lo que sigue no se toca. Venta sin entrantes: espera en liquidez; entrantes sin dinero: no se compran.
  - «Buy&Hold de la lista del primer día» (id VISTA_PRIMER, línea nueva «primerDia», verde azulado): la lista del primer lunes (con los datos de ese día) sin tocarla nunca.
  - En las dos, cada aportación compra UN valor (el de la lista con menos dinero), regla del 1 % (valeOrden), comisiones e impuestos del plan y venta final. Cada fila con su «?» (AYUDA_BH_VISTA en lib/builder/vistaPlan.js).
- Motor: pieza «cesta» con `vista: 'sigue' | 'primerDia'` (lib/planes/plan.js: listaVista, compraIguales, operaCestaVista a la apertura del día en que cambia la lista); /api/plan pasa la máscara de la petición (datos.lista.mascara) y devuelve la curva de VISTA_PRIMER. lib/planes/evalua.js (referencias), lib/builder/planPantalla.js (orden, curva, finales, LINEAS_DEFECTO.primerDia).
- A mano (plan-vista.js, apartado 6): sigue la lista 1.400 €, la del primer día 1.500 €, 8 órdenes. En la app con precios reales (plan «Prueba editor EMA20» sin guardar + «Rentabilidad y poca deuda»): tu plan 23.827 € (9,08 %); B&H de la vista 26.322 € (10,17 %, −40,67 %, 409 órdenes); B&H de la lista del primer día 29.012 € (11,25 %, −31,51 %, 44 órdenes); QQQ 49.884 €; SPY 33.921 €. Tras «Descartar cambios», 64.625 €. Ninguna cifra de los planes guardados cambia.

## §278 · Plan con una vista del screener: «Tu plan con un filtro al revés»
- Decidido con Sergi (27/11, opción A): para saber si un filtro de la vista ayuda, bajo la tabla «Sin estrategia: el mismo dinero en…» hay un desplegable «Probar también con un filtro de la vista al revés» (Ninguno por defecto; NO se guarda con el plan). Al elegir uno, sale la fila «Tu plan con «ROCE ≥ 25 %» al revés»: el MISMO plan (estrategia, dinero, costes, ocioso) pero cada lunes solo con los valores que cumplen todos los demás filtros de la vista y NO ese. Un valor sin el dato de ese filtro (o «sd») no entra en ninguno de los dos grupos. Si la foto de una semana no tiene ese filtro, esa semana no pasa nadie. Junto al desplegable, «Cada lunes, entre N y M valores · K distintos». Su «?» (AYUDA_REVES) con ejemplo y el aviso de que con muy pocos valores casi todo el dinero queda en el ocioso.
- Solo con una vista en el bloque 1 y sin otros bloques. Se ofrecen los filtros encendidos que se aplican en alguna semana (no el de la señal de una estrategia). Con más de 150 valores distintos (MAX_VALORES_PLAN_VISTA) la fila lo dice y no calcula (lo de «con los que no pasan la vista», ~500 valores, espera al ordenador nuevo).
- Cómo: evaluaFoto(foto, fichas, vista, { alReves }) en lib/screener/enFecha.js; /api/replay-vista acepta alReves (debe ser un filtro encendido); en components/BuilderPlan.js la lista al revés sustituye a la de la vista en la petición de siempre (peticionPorDentro con otra máscara) y se pide a /api/plan aparte (sin curvas ni libro), cuando ha acabado el cálculo del plan; /api/plan no cambia. filaDeMedidas (lib/builder/planPantalla.js) hace la fila; filtrosParaReves y nombreReves en lib/builder/vistaPlan.js.
- A mano (en-fecha.js, 4 nuevas): vista ROCE ≥ 25 y PER ≤ 60 con A (30, 10), B (20, 10), C (sin ROCE), D (20, 80), E (ROCE «sd»): normal A y E; ROCE al revés solo B; PER al revés ninguno. plan-vista.js (apartado 5b, 8 nuevas): pide la lista al revés, calcula con sus 3 valores en otra petición, fila y cuenta, «Ninguno» la quita, con 200 valores lo dice.
- Comprobado por mí en la app con precios reales (27/11, plan «Prueba editor EMA20» sin guardar + «Rentabilidad y poca deuda»; tu plan sigue en 23.827 €): ROCE al revés → 174 valores distintos, no se calcula; ROA al revés (0–7 por semana, 20 distintos) → 30.666 €, CAGR 11,87 %, −21,37 %; cobertura de intereses al revés (0–1 por semana, 1 distinto) → 65.204 € (casi todo en el oro del ocioso). Consola sin errores; tras «Descartar cambios», 64.625 €. Ninguna cifra de los planes guardados cambia.

## §279 · Un plan solo «Con pesos» (sin bloque de estrategia)
- Pedido por Sergi (27/11) al montar «SPY como dinero disponible: −10 % y cierre sobre la EMA 20 → 20 % a QQQ; −20 % → otro 20 % a TQQQ; en máximo histórico, todo a SPY»: hacía falta dejar la estrategia de AAPL al 1 % («inventos raros»). Ahora el bloque 1 (el de la estrategia) tiene «🗑 Quitar» cuando hay otro bloque: su % pasa al bloque siguiente y el plan queda solo con sus bloques (p. ej. un «Con pesos» al 100 %). Con un solo bloque no sale ni «Parte de tu dinero» ni «Quitar» ni «Reparto entre bloques»; los bloques se numeran desde 1 (y sus colores con su número). «+ Añadir bloque ▾» → «Con una estrategia» vuelve a poner el bloque 1 (con la mitad del bloque más grande); «Con pesos» añade otro detrás.
- Ajuste `a.sinBloque1` (lib/builder/planPantalla.js: sinBloque1, cuantosBloques, quitaBloque1; planDe con un solo bloque le da peso 1 y sin «dinero libre»; ajustesDe lo reconoce en un plan guardado sin pieza de estrategia; anadeBloque, quitaBloque, repartirResto y sumaPesos sin el bloque 1). Sin cambios en la base (el plan se guarda igual: sin pieza «estrategia»).
- Motor: un solo bloque «Con pesos» ya se calculaba (era la referencia «Solo el bloque N con todo tu dinero»). Referencias de ese plan: «Sin sus reglas» (si tiene), QQQ, SPY y liquidez. NUEVO en el motor: una regla que se cumple pero NO CAMBIARÍA NADA (pasar a unos pesos en los que ya se está, a menos de 0,1 puntos cada uno, o mover/vender de un símbolo que no se tiene) no actúa: no se apunta en «Cuándo actuó cada regla», no se gasta («una vez por caída», «solo una vez») ni deja esperando a las demás. Ninguna cifra de dinero cambia (antes «actuaba» moviendo 0 €); sí el número de veces que «actuó» (el ejemplo de Sergi pasaba de 229 a unas pocas). plan-pesos-reglas.js: el caso «vender todo T» ya no apunta la segunda vez con 0 €.
- Pantalla: BuilderPlan (bloque 1 con «🗑 Quitar», sin1, resMulti con un solo bloque «Con pesos»; el ocioso de la cuenta no sale si no hay bloques de estrategia), portada de Planes («100 % · «Con pesos · SPY/QQQ/TQQQ · 3 reglas»»), «Comparar planes» (textoBloque) y «Detalle» (sus símbolos como una lista, no «1 valor»).
- Comprobación nueva plan-solo-pesos.js (en comunes.sh): ajustes ida y vuelta, a mano 500 × 12 + 250 × 18 = 10.500 €, la regla que no cambia nada (12.000 €, 0 veces), referencias y el montaje (Quitar el bloque 1 → «Con pesos» bloque 1 al 100 % con sus cifras a la derecha → «Con una estrategia» lo vuelve a poner). En la app con precios reales (plan «SPY con caídas a QQQ y TQQQ (prueba)», sin el bloque 1): 47.093 €, CAGR 16,78 %, −33,72 % (= lo que daba «Solo el bloque 2 con todo tu dinero»); «Sin sus reglas» 33.921 € = Buy&Hold SPY. Planes 4, 6 y 7 sin cambios.

## §280 · Condición «En su máximo histórico» y el ejemplo «SPY de reserva que compra en caídas»
- Pedido por Sergi (27/11), para montar fácil «cuando el SPY vuelve a su máximo histórico, todo al SPY» (antes había que dar la vuelta a «Caída ≥ 0,01 %»). Condición nueva del catálogo (grupo «Precio y medias», vale también en las estrategias y en las alertas): «En su máximo histórico · margen X %». Se cumple cuando el cierre iguala o supera el cierre más alto de toda su historia (M[t] = máx(c[0…t]); con margen, cuando está a menos de ese % de M). Pide toda la historia (HISTORIA_COMPLETA). lib/condiciones/catalogo.js (enMaximoHistorico, enMaximoHistoricoPrep) y lib/builder/fichas.js (ficha y entrada del catálogo). A mano (condiciones-nuevas.js): cierres 100, 120, 110, 120, 125, (falta), 124 → sí, sí, no, sí, sí, sin dato, no; con margen 10 %, todos sí.
- Cuarto ejemplo de «Cargar un ejemplo» en el bloque «Con pesos» (lib/builder/reglasPesos.js, EJEMPLOS_PESOS 'reserva'; nombre inventado): 100 % SPY; regla 1: SPY cae ≥ 10 % desde su máximo histórico Y cierra sobre su EMA 20 → mover un 20 % del bloque de SPY a QQQ («quedarse», una vez por caída); regla 2: igual con ≥ 20 % → otro 20 % de SPY a TQQQ; regla 3: SPY en su máximo histórico → 100 % SPY («quedarse», cada vez; gracias a §279 solo actúa cuando hay algo que deshacer). Su texto en el «?» de los ejemplos.
- «Detalle» de un bloque «Con pesos»: sus valores son los de partida Y los que traen sus reglas (antes, con 100 % SPY, decía «1 valor» aunque comprara QQQ y TQQQ).
- En la app con precios reales: el plan de Sergi «SPY con caídas a QQQ y TQQQ (prueba)» rehecho y GUARDADO sin el bloque 1 (solo «Con pesos», con este ejemplo): 47.097 €, CAGR 16,78 %, −33,72 %; las reglas actuaron 15 veces; «Sin sus reglas» 33.921 € = Buy&Hold SPY; Buy&Hold QQQ 49.884 €. (Con «NO caída ≥ 0,01 %» daba 47.093 €: la vuelta salta ahora justo en el máximo.) Planes 4, 6 y 7 sin cambios.

## §281 · Arreglos vistos por Sergi en un plan solo «Con pesos»
- Con su captura (27/11): el desplegable de «+ Añadir bloque ▾» se abría hacia abajo y, al estar el botón al final de la columna izquierda, quedaba cortado (no se veían «Con una estrategia» ni «Con pesos»). Ahora se abre hacia ARRIBA (components/BuilderPlan.js, data-menu="anadir-bloque"). Y en un plan sin bloque de estrategia ya no sale el aviso amarillo «La estrategia de este plan ya no está entre las tuyas…» (no tiene estrategia). Comprobado por mí en la app con su plan «SPY con caídas a QQQ y TQQQ (prueba)» (sin guardar nada). Ninguna cifra cambia.

## §282 · «Slots iguales» en «Tu dinero» con varios valores
- Hasta hoy, con una lista, «Tu dinero» solo se calculaba con «Capital compartido» o «Capital concentrado». Ahora también con «Slots iguales» (lib/planes/plan.js: MODOS_LISTA_PLAN, P.hucha, normalizaHuchas, pagaImpuestoSlots). Falta «Position Sizing» (siguiente commit) y slots dentro de un plan con varios bloques (AVISO_LISTA_SLOTS_BLOQUES).
- Cómo funciona, como el Backtesting: cada valor tiene su HUCHA, que empieza con el dinero inicial ÷ n; cada compra de ese valor se lleva toda su hucha y lo que cobra al vender vuelve a ella. Se hacen todas las señales (un valor con la hucha vacía, «sin dinero»).
- Decisiones de Sergi (27/11): cada aportación, a partes iguales entre las huchas (300 € con 10 valores → 30 € a cada una); el impuesto de julio, de cada hucha en proporción a lo que vale (lo que espera + lo que vale su posición abierta): primero de lo que espera y, si falta, vendiendo de su posición. Mientras esperan, las huchas están en el dinero libre de la pieza (liquidez + ocioso) y se reescalan a lo que vale de verdad antes de usarlas: lo que gana o pierde el ocioso, y sus comisiones, se reparten en proporción.
- Pruebas (plan-tu-dinero-lista.js): tres a mano (dos huchas con dos compras de A: 1.098,15 €; aportación a partes iguales: 1.397,80 € y una compra de 650 €; impuesto repartido 63,33 € / 31,67 €: 1.442,94 €) y LA PRUEBA DE ORO con 7 casos de slots (EMA20 con 4 comisiones, SuperTrend, periodo 2, filtro de mercado con 4 valores): «Tu dinero» = Backtesting al céntimo (EMA20 Degiro sin comisión 50.927,33 €, 1.859 operaciones). Con un ocioso de precio fijo y 300 €/mes, igual que con liquidez. Texto del «?» del reparto ampliado. Ninguna cifra de los planes guardados cambia (ninguno usa slots).

## §283 · El plan en una sola tarjeta «Cartera» con PARTES (commit 1 de 4)
- Decidido con Sergi el 27/11 (boceto bocetos/plan-una-tarjeta.html, «sí a todas»): fuera los «bloques» en la tarjeta «Cartera»; cada PARTE tiene su % y elige arriba cómo se invierte: «📦 Buy&Hold» o «⚙ Con una estrategia». Dos cuentas separadas = dos planes («Comparar planes»).
- Por dentro NADA cambia: la parte 1 con estrategia es el bloque 1 (los ajustes de siempre) y una parte Buy&Hold es un bloque «Con pesos». lib/builder/planPantalla.js: partesDe(a) y cambiaTipoParte(a, id, tipo, estId, previo): la parte 1 a Buy&Hold pone sinBloque1 y un bloque «Con pesos» delante (con su % o, sola, al 100 %); la primera parte Buy&Hold de un plan sin bloque 1, a estrategia, vuelve a ser el bloque 1; las demás se cambian en su sitio (mismo id y %). planDe y ajustesDe no se tocan: los planes guardados se abren y calculan igual.
- Pantalla (components/BuilderPlan.js, cabeceraParte): cabecera de cada parte con «Parte N», su % (campo, con varias; «100 %», con una), los € que le tocan del dinero inicial, el selector de tipo con su «?», 🗑 (con varias) y, debajo, el resumen que pliega o abre. Fuera la fila «Parte de tu dinero» y «Bloque con pesos» de dentro. «+ Añadir otra parte» (sin desplegable) añade una parte Buy&Hold con la mitad de la parte más grande (decidido por mí: así siguen sumando 100 %); «Suman 100 % ✓». Al cambiar de tipo y volver, la parte recupera lo que tenía (previosParte, solo en pantalla). «Con varias partes»: «El dinero nuevo» (Cada parte, como mucho hasta su % / Primero la que más se ha quedado atrás, sin tope) y «Volver al reparto». Los avisos dicen «Parte N:» (enBloques). Textos de los «?» de la tarjeta con «parte».
- Quedan para los commits 2–4: el ocioso a «Tu dinero» + «Así se lee tu plan» + plan nuevo con la pregunta; «parte» en Detalle, portada y Comparar; «Volver a los pesos: según una condición». Pruebas: plan-solo-pesos.js (cambiaTipoParte a mano y en pantalla), plan-bloques.js, plan-pesos-pantalla.js, plan-reglas-pantalla.js al día.

## §284 · El plan en una tarjeta (commit 2 de 4): el ocioso en «Tu dinero», «Así se lee tu plan» y la pregunta del plan nuevo
- El dinero ocioso va SIEMPRE en «Tu dinero» (es de la cuenta) y solo sale si alguna parte va con una estrategia (hayParteEstrategia en lib/builder/planPantalla.js); las partes Buy&Hold no lo usan. Antes, con una sola parte, estaba dentro de ella. data-ocioso-de: 'plan' (una parte) o 'cuenta' (varias). El resumen de la parte 1 dice «en AAPL · velas diarias» (sin el ocioso) y el resumen plegado de «Tu dinero» lo incluye. En el plan guardado nada cambia (el ocioso ya era de la pieza).
- «Así se lee tu plan», arriba de la columna derecha (se pliega y se recuerda: builder_plan_asi_se_lee): una frase por parte con los euros del dinero inicial (lineasPlan), lo que pasa con las aportaciones y la venta del último día. Ejemplos a mano en plan-solo-pesos.js: 10.000 € con SPY 78 % / TQQQ 22 % → «El 100 % (10.000 €) compra el primer día SPY (7.800 €) y TQQQ (2.200 €) y los mantiene hasta el final»; 60/40 → 6.000 € con la estrategia y 3.200 € + 800 € en Buy&Hold.
- «+ Nuevo plan» (portada de Planes) pregunta primero «¿Cómo quieres invertir tu dinero?» con dos botones, «📦 Buy&Hold» y «⚙ Con una estrategia» (estado eligeTipo; mientras, sin cálculo y la columna derecha dice «Elige a la izquierda…»). «+ Añadir plan» y «Usar en un plan» (que ya trae su estrategia) siguen como antes, sin pregunta; mientras se elige tampoco salen el ocioso ni la línea «La estrategia, tal como la usa este plan».
- El buscador del activo de una parte Buy&Hold, más ancho (BuscadorValor: prop anchoCampo, por defecto 12ch como siempre). Pruebas: planes-montaje.js, plan-bloques.js y plan-solo-pesos.js al día. Ninguna cifra cambia.

## §285 · El plan en una tarjeta (commits 2b y 3 de 4): aviso falso, «Usar en un plan ▾» y textos «parte»
- Aviso falso: un plan guardado sin parte con estrategia (solo Buy&Hold) avisaba «La estrategia de este plan ya no está entre las tuyas…» al pasar su parte 1 a «Con una estrategia». comparaEstrategia (lib/builder/planesGuardados.js) ya no da «borrada» si el plan no tiene foto de estrategia.
- «Usar en un plan ▾» (CabeceraPasos, BotonUsar en components/BuilderPanel.js; los planes llegan por PlanesUsarCtx): «Plan nuevo con esta estrategia» (BuilderPlan nuevaCon: plan nuevo sin la pregunta de §284) o «Añadir como parte a «X»» (uno por plan guardado; BuilderPlan anadirParte: abre X con una parte nueva «Con una estrategia» con la mitad de la parte más grande, sin guardar; si X ya la usa, solo lo abre; si X es solo Buy&Hold, la estrategia entra como parte 1). Sin planes guardados, el botón va directo a un plan nuevo. Puro: anadeParteEstrategia en lib/builder/planPantalla.js. ANTES abría el plan más reciente de la estrategia (o uno nuevo): ahora eso se hace con «Añadir como parte a» ese plan (solo lo abre).
- Textos: «bloque» → «parte» en todo lo que se ve del plan (Detalle, portada, «Comparar planes», avisos del motor, reglas, «Así se lee», «?»), «Con pesos» → «Buy&Hold» (p. ej. «Solo la parte 1 con todo tu dinero», «La parte 2 sin sus reglas», «Qué aportó cada parte», «Parte a parte»). Los identificadores y atributos data-… no cambian. El buscador del historial entiende «parte 2» y también «bloque 2». En un plan solo Buy&Hold ya no sale la cifra «En el ocioso».
- Pruebas: plan-solo-pesos.js (anadeParteEstrategia a mano y el menú del botón), version-paso2.js (sin aviso falso), plan-bloques.js, plan-pesos-pantalla.js, plan-reglas-pantalla.js y plan-reglas-detalle.js con los textos nuevos. Ninguna cifra cambia.

## §286 · «Volver a los pesos: Según una condición» (commit 4 de 4 del plan en una tarjeta)
- Pedido por Sergi el 27/11 (boceto bocetos/plan-una-tarjeta.html). En una parte Buy&Hold, «Volver a los pesos» tiene una sexta opción, «Según una condición»: filas del catálogo (las del dinero ocioso y las reglas: cualquier símbolo, velas diarias o semanales, todas con «Y»). Vuelve a los pesos el día en que la condición PASA a cumplirse (se mira al cierre y se hace a la apertura siguiente), no cada día que se cumple. Si ese día una regla «mantiene», no vuelve (como con el calendario).
- Motor: volver: { cada: 'condicion', filas } (lib/planes/pesos.js: VOLVER_PESOS, validación con validaFilas, simbolosFilas carga sus velas, pasaACumplirse); lib/planes/plan.js P.volverCond (el día en que pasa) → P.volverHoy al cierre → volverPesos en la apertura siguiente (igual que «si alguno se separa»).
- Pantalla: el editor de condiciones del dinero ocioso (components/OciosoRegla.js, con props opcionales titulo, ayudaFilas, conSiNo, frase y tituloCatalogo; sin ellas, igual que siempre), con la condición por defecto «<primer activo>: cierre sobre su EMA 200, diarias». «?» con el ejemplo del vídeo (SPY 78 / TQQQ 22 y SPY sobre su EMA 200). Resumen, «Así se lee» de la parte y «Así se lee tu plan» lo dicen.
- Prueba a mano (plan-pesos-reglas.js §6): 80 % S + 20 % T, vuelve cuando «T cierra sobre su SMA (3)» pasa a cumplirse → el 10/03 y el 16/04 → 9.608,32 € (con «nunca», 9.200 €); una condición que nunca pasa de no a sí no hace nada. Ida y vuelta pantalla ↔ plan en plan-solo-pesos.js; montaje en plan-pesos-pantalla.js. Sin esta opción, ninguna cifra cambia.

## §287 · «Según una condición» sin condición por defecto y el «?» de «Si alguno se separa»
- Pedido por Sergi al ver V9.1353 (captura): al elegir «Volver a los pesos: Según una condición» ya NO se pone «SPY: cierre sobre su EMA 200»: la lista empieza vacía y se abre el catálogo para elegir (OciosoRegla con inicial { catalogo: true }); sin ninguna, el aviso rojo dice «Falta elegir la condición de «Volver a los pesos: Según una condición» (pulsa «+ condición»)».
- «Si alguno se separa» no se entendía: tooltip en el botón (Segmentos acepta un 4.º elemento opcional = tooltip) y «?» junto a los puntos (AYUDA_BANDA): son puntos de PESO dentro de la parte (con 78/22 y 10 puntos, si TQQQ pasa del 32 % o baja del 12 %, o SPY pasa del 88 % o baja del 68 %); al día siguiente vuelven LOS DOS a 78/22 (ejemplo: 10.000 €, TQQQ 3.300 € → vende 1.100 € de TQQQ y compra 1.100 € de SPY). Tooltip también en «Según una condición». Ninguna cifra cambia.

## §288 · Los eventos en el gráfico «Cómo crece tu dinero» (opción A del boceto bocetos/eventos-grafico.html, elegida por Sergi)
- Marcas sobre la curva de «Tu plan», en su día, con tooltip (qué pasó y cuánto se movió): ◆ vuelve a los pesos (con su motivo: primer día del mes/trimestre/año, «un peso se separó más de N puntos» o «su condición pasó a cumplirse», y qué vendió y compró), ▲ reglas «si… entonces…» (actúa / acaba), ● impuestos de julio, ▲ compras y ▼ ventas de las partes con estrategia (no el ocioso ni el Buy&Hold). Con varias partes, «Parte N · …».
- Casillas «Ver en el gráfico» en la leyenda (solo los tipos que hay en el plan, con cuántos), guardadas con las de las líneas (LINEAS_DEFECTO: ev_volver y ev_regla encendidas; impuestos, compras y ventas apagadas). En «Tu dinero», al ampliar y en el gráfico «El plan» de «Detalle» (van dentro de cifras.curva.eventos).
- Motor: volverPesos apunta en P.volveres (fecha, motivo, movido, vende, compra) las vueltas de calendario, separación y condición (las de las reglas ya iban en su historial); la ejecución devuelve volveres por parte Buy&Hold. Una vuelta que no mueve nada no se apunta. Pura: eventosPlan en lib/builder/planPantalla.js. Prueba a mano en plan-pesos-reglas.js (§6). Ninguna cifra cambia.

## §289 · El impuesto del cierre final, también en el gráfico
- Pedido por Sergi: entre las marcas «Impuestos» faltaba el del último día (se vende todo para medir el plan y se pagan los pendientes y las ganancias sin vender; en su plan 78/22 con «Cada año», 9.836 € de 13.661 €). Ahora es una marca más, «Impuestos del cierre final», en el último punto de la curva (movimiento impuestoFinal del libro). Ninguna cifra cambia.

## §290 · «No se han podido guardar tus pestañas»: reintento y motivo
- Sergi lo veía de vez en cuando. Probado en la app con su sesión: el guardado de las pestañas (builder_pestanas, upsert) funciona siempre, también tres a la vez, y la base no registra ningún error: el fallo era pasajero (red o una petición que llega tarde).
- Ahora: guardarPestanasConReintento (lib/builder/planesGuardados.js) lo intenta hasta 3 veces, 1,5 s entre una y otra; deja de insistir si mientras tanto hay otras pestañas que guardar. BuilderPlan solo avisa si fallan los 3 intentos de las pestañas de AHORA (una respuesta tardía de otras anteriores ya no cuenta) y el aviso dice el motivo entre paréntesis. Prueba en planes-pantalla.js. Ninguna cifra cambia.

## §291 · Las estrategias de código pasan a tarjetas: la 23, la 23.1 y las piezas de la 1 V50
- Sergi (28/11): antes de «Validar el sistema», las estrategias definitivas en tarjetas. Se quedan Línea bajista + EMA10, SuperTrend 10/3, Swings 2/2 y Tortugas 20/10; se borran Copia editor 23, Prueba editor EMA20, PRUEBA_BUILDER_1 y Retroceso líderes RSI2 (sus planes se quedan con su copia guardada). Las comprobaciones las siguen usando desde scripts/comprobaciones/estrategias-congeladas.json (entorno.js las añade si la copia de backups/ ya no las tiene).
- «23 EMA20 breakouts» y «23.1 EMA10 breakouts» hechas con tarjetas en la app (semanales): compra con el cierre ≥ EMA, orden en el máximo que solo baja y se cancela con un cierre bajo la EMA, trailing al mínimo de cada vela que cierra bajo la EMA, vigilado desde la vela siguiente. Comprobador nuevo scripts/comprobaciones/compara-tarjetas.js (precios reales, solo lectura): las mismas operaciones que las de código, día y precio, en 16 valores (770 y 1.129 operaciones).
- Piezas nuevas para la 1 V50 (lib/builder/tarjetas.js; casillas en components/BuilderEditor.js): el stop «Mínimo de la vela de la señal» con «o en su EMA (N), si está más abajo» (de = [EMA N, mínimo]) y «se quita cuando el stop que sube lo supera» (retiraSiSupera, solo con «En su orden»; limpiaRetira lo quita si ya no tiene sentido); el trailing con «solo si queda por encima del precio de compra» (soloSobreEntrada). ponNumeroStop respeta las listas. Prueba tarjetas-v50.js: con las tarjetas sale la definición de la 1 V50 de siempre (lib/editor/ejemplos.js DEF_V50) y el intérprete da las mismas operaciones.
- Arreglo: borrar una estrategia borra antes sus filas del ranking de la Watchlist (la base las dejaba «sin estrategia» y la segunda que se borraba chocaba: HTTP 409). Se limpiaron las 162 que dejó «Copia editor 23». Ninguna cifra cambia.

## §292 · Replay: «Ejecutar solo» copia las operaciones de la estrategia
- Visto por Sergi (TECL, «23 EMA20 breakouts»): «Ejecutar solo» compraba a mercado la vela SIGUIENTE a la señal y vendía la vela siguiente a la salida (o nunca, con «el stop y el objetivo de aquí» sin stop ni objetivo). Ahora, con una ESTRATEGIA como señal, copia sus operaciones: compra el día y al precio al que compra ella (su orden en el máximo…) y, si sale con la estrategia, vende el día y al precio al que vende ella (su stop en el mínimo de la vela que cerró bajo la EMA…). entradasYSalidasEstrategia devuelve también operaciones [{ entrada, pEntrada, salida, pSalida }] (lib/replay/senales.js); el motor lo hace en el paso 1b (lib/replay/motor.js); lo abierto sigue vendiendo con la estrategia aunque se apague. Con una condición, como antes (a mercado la vela siguiente).
- Con una estrategia, «Sale con» viene por defecto en «Las salidas de la estrategia».
- Panel del gráfico: más pequeño (250 px, letra 11 px) y, en lo abierto por «Ejecutar solo», sin casillas de stop y objetivo: una línea dice cómo saldrá (lineaAuto en components/PanelReplay.js).
- Un clic en el gráfico cierra «Valores por defecto» y vuelve a las cifras.
- Pruebas en replay.js (§18, a mano) y replay-senales.js. Fuera del Replay ninguna cifra cambia.

## §293 · Una sola pieza «qué indicadores usa», y el Replay los dibuja todos
- lib/indicadoresGrafico.js graficoIndicadores(def, velas, valores, { referencias }): en el formato «grafico» de CandleChart (lib/graficoPaneles.js), junta las series del precio que declara el intérprete (medias, ruptura, mínimo de N velas, swings, SuperTrend) y lo que solo dibujaba el paso 1 (lib/builder/senales.js indicadoresDe): bandas de Bollinger, máximo/mínimo de N velas de las condiciones y los OSCILADORES en un panel propio cada uno (ind:rsiN, ind:macd…, ind:rocN, ind:atrN) con su nivel (la raya del umbral; el 0 del MACD) y el MACD con línea, señal e histograma. defDeFilas(filas) hace una definición mínima con unas filas del catálogo.
- El Replay (graficoSenal de lib/replay/senales.js, uno y varios valores) la usa con una estrategia, con una condición y con una condición con pasos (solo las filas de este valor en diarias). Los nombres de las medias pasan a «EMA20» (como en el resto del gráfico).
- Comprobado en la app (^GSPC, condición «RSI frente a un nivel»): el panel RSI (14) con la raya del 50, alineado con las velas. Pruebas en replay-senales.js y con-pasos-pantalla.js. Fuera de los gráficos ninguna cifra cambia.
- Siguiente: lo mismo en el gráfico de un valor del Backtesting y del «Detalle» del plan (AssetSignalChart).

## §294 · Los indicadores de la estrategia en el gráfico de un valor (Backtesting y «Detalle» del plan)
- AssetSignalChart (components/BacktestCharts.js) acepta estrategia = { def, valores } (o la toma del contexto EstrategiaGraficoCtx): con la pieza común (lib/indicadoresGrafico.js, §293) dibuja sobre las velas lo que usa la regla (si no llega ya en indicadores) y sus osciladores en paneles de 90 px debajo, que siguen el desplazamiento y el zoom del gráfico; una línea «Indicadores: …» dice cuáles. Un panel que falle no rompe el gráfico.
- Backtesting: el gráfico del valor elegido de «La cartera por dentro», con «Indicadores» encendido y una estrategia de tarjetas (pages/index.js pone el contexto; CarteraPorDentro.js no cambia).
- «Detalle» del plan: las velas de cada valor, con una sola parte de estrategia y velas diarias (BuilderPlan estrategiaVelas → PlanDetalle).
- Comprobado en la app (plan nuevo sin guardar con «1 V50 EMA10/11», AAPL): «Indicadores: EMA10 · EMA11» y sus líneas. Los paneles de osciladores, sin estrategia tuya que los use todavía: se verán al llegar P2/P3. Ninguna cifra cambia.

## §295 · Replay: el «Modo de asignación» del Backtesting
- Sergi vio que su Replay de 12 valores (Degiro, semanales, 23 EMA20) daba 8.187 € y el Backtesting 53.099 €: el Replay estaba en «invertir 100 %» (una acción cada vez, 143 señales sin dinero) y el Backtesting en «Capital compartido» (dinero ÷ 12).
- En ⚙ › Tamaño, además de «Invertir / Arriesgar un %»: Capital compartido, Capital concentrado (máximo N a la vez), Slots iguales (una hucha por valor) y Position Sizing (riesgo %, máx. por operación %, máx. riesgo acumulado %, distancia asumida sin stop %), con las mismas cuentas que el Backtesting (lib/asignaCartera.js, pages/api/multibacktest.js): capital de las abiertas = lo que costaron; acciones enteras; una señal que no cabe se salta y se cuenta. Motor: lib/replay/motor.js abre(); tamDe y MODOS_REPARTO en lib/replay/orden.js; el stop inicial de cada operación de la estrategia (stopInicial de lib/prioridadCartera.js) viaja en operaciones para Position Sizing. «?» AYUDA_REPARTO con ejemplos.
- Pruebas a mano en replay.js (§19): compartido 49/98, concentrado máx. 1, slots con su hucha, Position Sizing 20/24 y el máximo acumulado. Fuera del Replay ninguna cifra cambia. Los valores de ⚙ valen desde el día en que se cambian: para verlo desde el principio, Replay nuevo.

## §296 · Ventana del Replay: buscar y elegir los valores (uno o varios)
- Pedido por Sergi: «Varios a mano…» era un cuadro de texto (y pedía al menos 2). Ahora «Elegir valores (uno o varios)…» es un buscador como el de la Watchlist: se escribe y debajo sale la lista filtrada por ticker o nombre, sin mayúsculas ni acentos (filtraValores), con los valores que tienen precios guardados, los de la Watchlist y los del Nasdaq-100 (cargaValoresReplay en pages/index.js); clic o Enter lo añade como etiqueta (✕ la quita; Retroceso quita la última). Un símbolo que no está en ninguna lista también se puede añadir (sus velas, por /api/velas). Basta con UN valor: así se hace el Replay de un valor que no está en la Watchlist.
- SelectorValoresReplay y pareceTicker en components/Replay.js. Prueba en replay-varios.js. Ninguna cifra cambia.

## §297 · Replay: «Elegir valores» en segundo lugar y paneles alineados en los minigráficos

- En la ventana del Replay, «Elegir valores (uno o varios)…» va justo después de «Solo X (el del gráfico)» (pedido por Sergi).
- components/CandleChart.js: el eje de precios del gráfico y el de cada panel (RSI, MACD, volumen, paneles declarados) tienen el MISMO ancho (_igualaEjes: se mide con priceScale('right').width() tras pintar y al mover el gráfico, y se pone a todos el más ancho como minimumWidth). Cada eje mide lo que piden sus etiquetas («1.234,56» frente a «70,00»): con minimumWidth 40 en los minigráficos (mini) las velas y los paneles no quedaban uno encima de otro. Solo crece; sin paneles, nada.

## §298 · P1: el stop que sube «cada vez que pasa una condición»

- El trailing de las tarjetas ya no está atado a «una vela cierra bajo su media»: botón «✎ con otra condición» y la fila del catálogo entero (components/BuilderFila.js; con «cruza», «NO» y sus números); × vuelve a la de siempre. El motor ya lo admitía (interprete.js serieCond(s.si)).
- lib/builder/tarjetas.js: trailingClasico, condTrailing (filaDe), TRAILING_CLASICO, ponCondTrailing; stopEditable acepta cualquier fila sola; camposStop sin el periodo de la media si no es la clásica; fraseStopTarjeta «cada vez que <frase de la condición> (al cierre), pasa al mínimo de…».
- Comprobación scripts/comprobaciones/stop-condicion.js (en comunes.sh): a mano, compra 03/01 a 102, el cierre baja el 05/01 → stop al mínimo 103, vende el 06/01 a 103.

## §299 · P3: el histograma del MACD y la línea que gira

- Dos condiciones nuevas del catálogo (lib/condiciones/catalogo.js, fichas en lib/builder/fichas.js, grupo «osciladores»):
  - macdHistograma «Histograma del MACD (12, 26, 9) <estado>»: h = MACD − señal frente a la vela anterior (a): verde fuerte h > 0 y h > a · verde débil h > 0 y h ≤ a · rojo fuerte h < 0 y h < a · rojo débil h < 0 y h ≥ a · creciendo h > a · decreciendo h < a.
  - macdPendiente «Línea del MACD (12, 26) > / < la de la vela anterior» (sube o baja); en el catálogo también «La línea del MACD gira» (= con «cruza»: el día en que cambia de dirección).
- Se dibujan como el MACD de siempre (lib/builder/senales.js indicadoresDe → panel con línea, señal e histograma); enlaces del MACD (lib/builder/enlaces.js) y el aviso «la rápida más corta que la lenta» (tarjetas.js).
- Comprobación scripts/comprobaciones/macd-histograma.js (en comunes.sh): a mano con cierres 10, 11, 13, 12, 12,5, 14 y MACD (1, 2, 2): histograma 0,1667 · −0,2407 · −0,0123 · 0,1296 → rojo fuerte, rojo débil, verde fuerte; la línea gira al alza en la vela 4; y una estrategia que compra con verde fuerte y vende con rojo fuerte.

## §300 · P2: el RSI frente a su media y el «pre-cruce»

- lib/condiciones/indicadores.js rsiMedia(velas, periodo, n): la media simple de N velas del RSI (sin dato si falta algún RSI de la ventana).
- Condiciones nuevas del catálogo (grupo «osciladores»):
  - rsiMedia «RSI (14) > / < su media de 9 velas»; en la lista también «El RSI cruza su media» (con «cruza»).
  - rsiCercaMedia «RSI a punto de cruzar su media»: al alza = por debajo de su media, a N puntos o menos, y sube frente a la vela anterior; a la baja = por encima, a N puntos o menos, y baja. Ejemplo: RSI 41, su media 43, ayer 39 → al alza a 2 puntos.
- Dibujo: la media va en el MISMO panel que su RSI (lib/builder/senales.js indicadoresDe junta la media con el RSI del mismo periodo; seriesOsciladores de lib/indicadoresGrafico.js la añade como ind_rsiM<periodo>_<n>).
- Comprobación scripts/comprobaciones/rsi-media.js (en comunes.sh): a mano con RSI de 2 velas sobre 10 cierres (66,667 · 85,714 · 54,545 · 81,481 · 65,868 · 75,325 · 58,983 · 66,295), su media de 2 y el pre-cruce con la de 3 (vela 9: 66,295 frente a 66,868, a 0,573 puntos y sube); y una estrategia que compra al cruzar al alza y vende al cruzar a la baja.
- components/BuilderSenales.js: el título del panel del RSI con su media dice «RSI en azul, su media de N en naranja» (antes, con dos líneas, siempre decía «MACD en azul, señal en naranja»).

## §301 · P5: el stop que sube k ATR bajo el máximo («chandelier»)

- Stop nuevo atrMaximo { k, periodo, desde: 'high' | 'close' } (por defecto 3 × ATR (22) desde el máximo): al entrar, la compra − k × ATR de la vela anterior (como atrCompra); después, en cada vela, el máximo desde la compra (de las velas cerradas; o el cierre más alto) − k × ATR de la vela anterior; nunca menos que el precio de compra como máximo; solo sube.
- Motor: lib/editor/interprete.js (entra y subeStop, con pos.maxA por stop; también con «manda el más alto»); definicion.js (tipo, validación, frase); piezas.js (por defecto); historia.js (calentamiento periodo + 1); exporta.js (no exportable, como atrCompra).
- Tarjeta: lib/builder/tarjetas.js (TIPOS_STOP «Que sube k ATR bajo el máximo (chandelier)», PIEZAS con su «?», CAMPOS_STOP_TARJETA, frase, ponDesdeAtr) y components/BuilderEditor.js (desplegable «máximo / cierre más alto»).
- Comprobación scripts/comprobaciones/stop-atr-maximo.js (en comunes.sh): a mano con ATR (1) = rango verdadero: compra 101, stop 98,5 → 100,5 → 102, vende a 102; con el cierre más alto, a 101.

## §302 · Replay con varios valores: la señal de un valor de la lista, solo en ese valor

- Pedido por Sergi el 01/12 (captura: Replay de QLD, SPY y TQQQ con «cada vez que el precio de S&P 500…» puesta sobre SPY → la señal salía en los tres).
- lib/replay/varios.js valoresConSenal(senal, valores): en una condición o «Condición con pasos» SIN ninguna fila de «cada valor», si alguna fila mira un valor DE LA LISTA, la señal es solo de esos valores; si solo mira símbolos de fuera (p. ej. ^GSPC), vale para todos, como un filtro de mercado; con una fila de «cada valor», todos (las de otros valores hacen de filtro). senalesVarios deja sin señales a los demás. Las estrategias no cambian.
- components/ReplayVarios.js: la nota de la ventana de la señal lo dice.
- Comprobación replay-varios.js: 4 casos nuevos (fila sobre A en la lista A, B, C → solo A; ^GSPC → todos; «cada valor» + A → todos; con pasos sobre B → solo B).

## §303 · Replay: «✕ Salir» arriba a la derecha

- Pedido por Sergi el 01/12 (captura: abajo a la derecha, en la barra, se veía poco).
- components/PanelReplay.js BotonSalirReplay (rojo, con borde; data-salir-replay) en la cabecera del panel derecho, junto a «… € por orden» (prop onSalir de PanelOperar), en el Replay de un valor (pages/index.js) y en el de varios (ReplayVarios.js). Replay.js lo reexporta.
- BarraReplay con prop conSalir (por defecto true): fuera de la barra cuando está arriba; en pantalla completa (sin panel derecho) sigue abajo.
- Comprobación replay-grafico.js: 1 caso nuevo.

## §304 · Indicador «Niveles de caída desde el máximo» (en toda la app)

- Pedido por Sergi el 01/12 (arreglo 4: ver en el gráfico del Replay los escalones de la «Condición con pasos»; «que sea un indicador de toda la app»).
- lib/nivelesCaida.js (puro): nivelesCaida(velas, { paso, niveles, velas: null | n, conMaximoVela }) → una serie por nivel: máximo × (1 − k × paso %), con el máximo de la vela (o el cierre) de todas las velas o de las últimas n; nada mira al futuro. Misma cuenta que la fila «cae un X % desde…» de lib/condiciones/conPasos.js. rotuloNivel(pct) = «−10 %».
- lib/indicadores.js: tipo nuevo nivelesCaida en el catálogo (cada 10 %, 3 niveles, máximo de todas las velas, con el máximo de la vela; color, grosor, trazo). Sale en la ventana «📈 Indicadores» («Sobre el precio»; se busca por «caída», «drawdown», «escalones»…). components/CandleChart.js lo dibuja como líneas escalonadas con su % y su precio en el eje (title + lastValueVisible).
- Replay con «Condición con pasos»: lib/replay/senales.js seriesNivelesPasos añade al gráfico los niveles de sus filas «cae / se mueve … desde su máximo histórico / de las últimas N velas» de este valor (con «y luego cada X % más», 4 escalones), en naranja punteado y con su rótulo (campo nuevo `etiqueta` de las series declaradas: lib/graficoPaneles.js planDeclarado y CandleChart; sin él, igual que antes). El minigráfico de la ventana no los repite (ya lleva su línea de referencia).
- Comprobación indicadores-ventana.js: casos a mano (máximo 120 → 108, 96, 84; con el cierre; últimas 2 velas) y Replay.

## §305 · Ventana «Indicadores»: los puestos con ⚙ y ✕, y configurar al añadir

- Pedido por Sergi el 01/12 (arreglo 3: en el Replay con varios valores no sabía quitar un indicador ni cambiar su periodo: la leyenda de los minigráficos está oculta, §256).
- components/VentanaIndicadores.js: abajo, «En el gráfico:» con cada indicador, su nombre con sus números, ⚙ (onConfigurar) y ✕ (onQuitar). Las medias dicen cuáles son («Medias · EMA 20 · SMA 200», antes «Medias · 1»).
- pages/index.js: al añadir uno se abre su configuración (encima de la ventana); ⚙ = la misma configuración de siempre; ✕ lo quita (como en la leyenda).
- Comprobación indicadores-ventana.js: 2 casos nuevos.

## §306 · Plan: escalones de caída en una parte Buy&Hold (motor)

- Pedido por Sergi el 01–02/12 (boceto bocetos/plan-escalones.html, aceptado: «Sí, empieza»). Ej.: 90 % SPY + 10 % TQQQ; cada −10 % del SPY desde su máximo, 10 puntos más de TQQQ (80/20, 70/30…), opcionalmente solo cuando TQQQ pase a cerrar sobre su EMA 20; vuelve a 90/10 cuando el SPY vuelve a su máximo. Todo configurable (cualquier símbolo en cada sitio).
- lib/planes/pesos.js: campo opcional `escalones` de la pieza «pesos» = { mide: { quien, desde: 'maxHist' | 'maxN', n }, pasos: [{ pct, pesos }], confirma: null | { filas, cuando: 'pasa' | 'esta' }, hondo: 'directo' | 'uno', veces: 'una' | 'cada' } (formato y reglas en el comentario); validaEscalones; simbolosAcciones/simbolosFilas los incluyen (se cargan solos); maximoVelaHasta (máximo de la vela, lib/nivelesCaida.js maximosVela, la misma cuenta que el indicador §304).
- lib/planes/plan.js: decideEscalones al cierre (caída = 1 − cierre ÷ máximo; arma el más hondo no gastado; con «solo cuando», espera; luego pendiente el más hondo o el primero), ejecutaPendiente pasa a los pesos del escalón a la apertura siguiente (con «directo», los de antes quedan gastados), y «volver a los pesos» (sección 2) vuelve a los de PARTIDA y rearma. Esperan mientras una regla «si… entonces…» está en curso. No van con «volver si alguno se separa N puntos». Salida: ejecucion.pesos[id].escalones = { historial (arma / escalon / partida, con caída, lo movido y los pesos), estados (escalón de cada día) }.
- Sin `escalones`, nada cambia. Comprobación nueva plan-escalones.js (a mano: final 8.634,73 €; «solo cuando» directo / uno / se cumple; «cada vez»; validación).
- Pendiente: pantalla (las 4 piezas), «Da el dinero a una estrategia», «Detalle» y ejemplo.

## §307 · Plan: la pantalla de los escalones de caída

- Boceto bocetos/plan-escalones.html (pestaña 1, 4 piezas), aceptado por Sergi el 02/12.
- components/EscalonesPesos.js, en «4 · Reglas» de una parte Buy&Hold (debajo de las reglas «si… entonces…»): «+ Escalones de caída» → 1 · qué los arma (la caída de cualquier símbolo desde su máximo histórico o el de las últimas N velas) · 2 · cada escalón con su caída y sus pesos (uno o varios símbolos, «+ símbolo», papelera; «+ Escalón»; «Rellenar: cada X % → N puntos de A a B · K escalones») · 3 · «Solo cuando» (sin esperar / una condición del catálogo con components/OciosoRegla.js; «el día en que pasa a cumplirse» o «cualquier día que se cumpla»; directo al más hondo o uno cada vez) · cada escalón una vez o cada vez · 4 · la vuelta = «2 · Volver a los pesos» de la parte. Errores en rojo (validaEscalones). Papelera de arriba = sin escalones.
- lib/builder/escalonesPesos.js (puro): rellenaEscalones, escalonesNuevos (el 1.º símbolo de partida, 3 escalones cada 10 % moviendo 10 puntos al 2.º), escalonMas, fraseEscalones («Así se lee»), textos de los «?» con ejemplo.
- lib/builder/planPantalla.js: la parte guarda `escalones` tal cual (símbolos en mayúsculas; filas de «solo cuando» con «Y»); resumen «· 3 escalones». lib/planes/evalua.js: «La parte N sin sus reglas» también sin sus escalones.
- Comprobación nueva plan-escalones-pantalla.js.

## §308 · Escalones: «Solo cuando» sin condición lo dice claro, y «Así se lee tu plan» los nombra
Pedido por Sergi (02/12) al no entender por qué su plan no calculaba (captura: parte 1 al 1 % sin activo y «Solo cuando» = «Cuando se cumpla una condición» sin ninguna).
- lib/planes/pesos.js validaEscalones: con «solo cuando» sin filas, «Escalones: falta elegir la condición de «Solo cuando» (pulsa «+ condición») o elige «Sin esperar a nada».» (antes «de 1 a 6 condiciones»).
- lib/builder/planPantalla.js lineasPlan: la parte Buy&Hold dice «cuando SPY cae desde su máximo, cambia de pesos en 3 escalones (−10 %, −20 %, −30 %)».
- plan-escalones-pantalla.js: 2 comprobaciones más. Ninguna cifra cambia.

## §309 · Escalones: «Da el dinero a una estrategia»
Pedido por Sergi (01/12; decisiones 13 y 14 del boceto bocetos/plan-escalones.html). Un escalón puede, en vez de cambiar los pesos, apartar un % de la parte para una estrategia de tarjetas.
- Formato (lib/planes/pesos.js): paso { pct, dar: { pct (fracción de la parte), de (símbolo del que sale y donde espera; LIQUIDEZ vale), activo, estrategia: foto { id, name, definition, params } } }. validaDar; simbolosEstrategiasEscalones (valor + índices de la estrategia) para datosServidor.
- Motor (lib/planes/plan.js): al actuar el escalón, daDinero aparta pct × valor de la parte (apertura) en unidades de «de» (si no hay tanto, lo que haya): quedan RESERVADAS (subs). Lo reservado no cuenta en los pesos de la parte (valoresPesos, volverPesos y mueve usan libres()). operaSubs: las operaciones de la estrategia en su valor (operacionesDe, las del paso 1) que entran desde ese día; al entrar vende lo reservado de «de» y compra el valor al precio de la operación; al salir, lo cobrado vuelve a comprar «de» (a la apertura o al cierre, como la salida). Con «directo», los escalones «dar» de antes también se dan. Al volver a la partida: lo que está fuera vuelve ya; lo que está dentro, cuando la estrategia venda (decisión 14: no se corta), y se reparte con los pesos de partida. Impuestos de julio: lo reservado baja en la misma proporción que lo vendido. Salida: pesos[id].escalones.operaciones.
- Pantalla (components/EscalonesPesos.js): en cada escalón «Nuevos pesos / Da el dinero a una estrategia» (con «?»): «Da el X % de la parte, que sale de [SPY], a [estrategia] en [QLD]». «Así se lee» lo cuenta.
- Pruebas a mano en plan-escalones.js (escenario D: 865 € apartados, Q a 60, final 8.828,41 €; con stop 8.621,49 €; con vuelta; con impuestos y comisiones) y plan-escalones-pantalla.js.

## §310 · «Detalle»: cuándo actuó cada escalón
- lib/builder/detallePlan.js escalonesDeBloques: por parte con escalones, frases de cada escalón, tramos/tiempo (en qué escalón estaba cada día), filas del historial (escalón, da dinero, llega y espera a «solo cuando», vuelve a la partida) y operaciones de las estrategias. components/PlanDetalle.js TarjetaEscalones: franja, tabla y «Operaciones de las estrategias de los escalones» (puso, resultado). AYUDA_DETALLE.escalones con ejemplo.

## §311 · Ejemplo «90/10 que sube TQQQ por escalones»
- lib/builder/reglasPesos.js EJEMPLOS_PESOS: 90 % SPY + 10 % TQQQ; −10/−20/−30 % del SPY → 80/20, 70/30, 60/40, solo el día en que el TQQQ pasa a cerrar sobre su EMA 20, directo, una vez; vuelve con el SPY en su máximo histórico. Cargar un ejemplo deja la parte sin las reglas y escalones que no traiga el ejemplo.

## §312 · Escalones: «directo» al más hondo al que llegó, y «llega al escalón» una sola vez
Visto con precios reales (ejemplo 90/10, 2016–2025): en marzo de 2020 el SPY llegó al −32 % (escalón 3) y, cuando el TQQQ cruzó su EMA 20 (07/04), la caída era del −22 %: iba al escalón 2. Con «directo al más hondo» (lo pedido por Sergi) ahora va al más hondo al que llegó mientras esperaba (escalón 3). Lo armado se recuerda hasta actuar o volver a la partida, así la tabla del «Detalle» no repite «llega al escalón 1» cada vez que la caída oscila alrededor del −10 %. Ejemplo 90/10 con precios reales: 60.923 € → 66.882 €. Prueba S4 en plan-escalones.js.

## §313 · «Volver a los pesos: solo después de un escalón»; lo armado se olvida en un máximo nuevo
Visto con Sergi en la app (02/12): con «volver cuando el SPY está en su máximo histórico», el ejemplo 90/10 volvía a sus pesos en CADA máximo nuevo (165 veces en 10 años), aunque no viniera de ningún escalón. Sergi eligió la opción A: casilla «Solo después de un escalón» en «2 · Volver a los pesos» (solo con escalones y volver ≠ nunca/banda; volver.soloTrasEscalon en la pieza): sin ningún escalón actuado ni dinero en una estrategia de un escalón, no vuelve. El ejemplo «90/10 que sube TQQQ por escalones» la lleva marcada. Además, en un máximo nuevo (caída 0) se olvida lo que había llegado a armarse (antes un escalón armado en 2020 actuaba en 2022). Con precios reales, 10.000 € 2016–2025: ejemplo 65.647 €; con el escalón 2 dando el 10 % a «1 V50 EMA10/11» en QLD, 55.315 €. Pruebas S6 en plan-escalones.js y la casilla en plan-escalones-pantalla.js.

## §314 · Escalones: fuera la caja «Rellenar», buscadores solo con el símbolo y frase de «Solo cuando»
Pedido por Sergi (03/12) al no entender la caja «Rellenar» (un atajo que reescribía todos los escalones y parecía una regla más del plan): eligió la opción A, quitarla; los escalones se escriben con «+ Escalón». La función rellenaEscalones se queda en lib/builder/escalonesPesos.js (la usa «+ Escalones de caída» para los 3 de partida). En los buscadores de símbolo de los escalones ya no sale el nombre largo al lado («State Street SPDR…»): solo el símbolo, en un campo algo más ancho (11ch; antes «TQQQ» salía cortado). «Así se lee tu plan» decía «espera a que TQQQ cierra…»: ahora «espera a que se cumpla esto: TQQQ cierra…». Ninguna cifra cambia. Comprobaciones en plan-escalones-pantalla.js.

## §315 · Gráfico de caídas debajo de «Cómo crece tu dinero»
Pedido por Sergi (03/12): el típico gráfico «bajo el agua» con las caídas en rojo. La franja de debajo del gráfico del plan (en «Tu dinero» y en «Detalle») tiene dos vistas, «Caídas» (por defecto) y «Dinero ocioso» (la de siempre), con botones a su izquierda; la elegida se recuerda en el navegador (builder_plan_franja) y cambia a la vez en todos los gráficos del plan. En un plan sin ninguna parte con estrategia no hay dinero ocioso: solo «Caídas desde el máximo», sin botones. Las caídas se miden como la «Peor caída» de arriba: sobre el valor de una participación (vl, que empieza en 1), así las aportaciones no tapan la caída (serieCaidas en lib/builder/planPantalla.js; curva.caidas con la de tu plan y la de cada Buy&Hold). Zona roja con su escala (0 % arriba, un múltiplo de 5/10/20 % abajo), la peor marcada con su % y su fecha, los Buy&Hold marcados en la leyenda como línea fina de su color, y al pasar el ratón la fecha y la caída de cada uno. Ninguna cifra cambia. Comprobado en plan-tu-dinero-lista.js (la peor marcada = la de la serie del motor, y el botón «Dinero ocioso» vuelve a la franja de siempre).

## §316 · Cambiar el nombre de un plan
Pedido por Sergi (03/12): no había forma de cambiar el nombre de un plan. Cada pestaña de plan lleva un ✎ (antes de duplicar) y el doble clic en el nombre hace lo mismo: ventana propia «Cambiar el nombre de «X»» con el nombre de ahora. Un plan guardado se renombra en la base al momento (cambiarPlan con el plan guardado tal cual y el nombre nuevo, limpio), SIN guardar los cambios pendientes del plan abierto: el nombre no cuenta en la huella, así que siguen pendientes igual. Un plan nuevo sin guardar solo cambia el nombre de su pestaña. ANCHO_ICONOS de lib/builder/pestanasPlan.js pasa de 84 a 104 px por el ✎. Prueba en comparar-planes.js (apartado 11).

## §317 · Reglas únicas de la parte Buy&Hold: el motor (parte 1 de 4)
Decidido con Sergi (03/12, forma A de bocetos/reglas-unicas.html, con todas las ★): «Volver a los pesos», «Reglas si… entonces…» y «Escalones» pasan a ser UN solo sistema de reglas con las mismas 4 piezas: 1 cuándo se arma (y cuántas veces), 2 y luego espera a (opcional), 3 qué hace, 4 cuándo acaba. Esta parte es solo el MOTOR, al lado del de siempre: una parte Buy&Hold con el campo nuevo `normas` usa el motor nuevo; sin él, todo sigue igual (ninguna cifra cambia; ningún plan guardado lo lleva todavía). Formato y comportamiento en la cabecera de lib/planes/normas.js (validaNormas; normasDesdeViejo y piezaConNormas convierten lo de antes, para la pantalla).
- Condición (piezas 1, 2 y 4): filas del catálogo (cualquier símbolo, diarias/semanales, Y/O; «pasa a cumplirse» o «se cumple»; `no` = cuando no se cumplen), «cae X % desde su máximo» (con el máximo de la vela, como los «Niveles de caída»), el primer día del mes/trimestre/año, «un peso se separa N puntos» y la señal de compra de una estrategia de tarjetas en un valor.
- Qué hace: pasar a unos pesos, volver a los de partida (acaba también las demás en curso y rearma los grupos), reequilibrar a los que tocan, mover un % (de la parte o del símbolo), vender (a un símbolo o repartido entre los demás) o dar un % a una estrategia (lo de §309, ahora en cualquier regla).
- Cuándo acaba: al momento, se queda, vuelve cuando se cumpla algo, vuelve tras N meses o cuando la estrategia venda; a los pesos de partida o a los de antes de la regla; «pero no antes de N meses / N velas».
- Cada regla con SU estado (armada, en curso, gastada): ya no esperan unas a otras. Se arman el día en que su condición PASA a cumplirse (el primer día cuenta si ya se cumple); si varias actúan el mismo día, se aplican de abajo arriba (manda la de más arriba) con una sola vuelta a los pesos. Escalones = reglas de un mismo `grupo` (comparten la pieza 4 de la primera; «directo» al más hondo armado o «uno»); un grupo que se rearma mira la caída tal como está al día siguiente (si sigue, actúa ya, como antes).
- En la respuesta: pesos[id].normas con historial (cumple, actua, norma, que, movido, pesos), estados (por día, bit k = la regla k + 1 en curso) y las operaciones de sus estrategias.
Prueba plan-normas.js: lo de antes convertido da lo mismo al céntimo y en órdenes en 15 casos (escalones en todas sus variantes, «da el dinero a una estrategia», volver cada mes, si se separa, según una condición), y casos a mano (dos reglas el mismo día, espera + mover + volver a los de antes, «no antes de 30 velas», una que no cambiaría nada, validación). Con precios reales, los planes guardados de Sergi convertidos: 78/22 67.723,50 €, 80/20 cada año 60.419,01 € y 90/10 con 3 escalones 84.058,45 € (idénticos, mismas órdenes); «SPY con caídas a QQQ y TQQQ» 47.096,55 → 46.955,47 € (74 órdenes en vez de 75: ya no espera una regla a otra, cambio aceptado). Siguiente: la pantalla (parte 2), el «Detalle» (parte 3) y retirar lo de antes (parte 4).

## §318 · Reglas únicas de la parte Buy&Hold: la pantalla (parte 2 de 4)
Forma A del boceto bocetos/reglas-unicas.html (elegida por Sergi el 03/12). En la parte Buy&Hold quedan tres secciones: «1 · Pesos de partida», «2 · El dinero que le llega» y «3 · Reglas» (components/NormasPesos.js). Fuera, de la pantalla, «Volver a los pesos», «Reglas «si… entonces…»» y «Escalones de caída» (sus componentes ReglasPesos.js y EscalonesPesos.js ya no se usan; se borran en la parte 4).
- Cada regla es una tarjeta de su color plegada a su frase (los escalones de un grupo, con el color del grupo y la etiqueta «escalones»); al abrirla, sus 4 piezas numeradas: 1 · cuándo se arma (condición del catálogo con Y/O, de quién y velas diarias/semanales; «cae un % desde su máximo»; «empieza un mes, trimestre o año»; «un peso se separa N puntos»; la señal de una estrategia de tarjetas) y cuántas veces; 2 · y luego espera a (opcional; con «el día en que pasa a cumplirse / cualquier día»; en escalones, «directo al más hondo / uno cada vez»); 3 · qué hace (pasar a pesos, volver a los de partida, reequilibrar, mover un %, vender, dar un % a una estrategia); 4 · cuándo acaba (al momento, se queda, vuelve cuando…, tras N meses, cuando la estrategia venda; a los de partida o a los de antes; «pero no antes de N meses/velas»). En un grupo, la pieza 4 solo se edita en el escalón 1 y vale para todos.
- Cabecera: ＋▾ añadir escalón (copia con 10 % más de caída y 10 puntos más del que sube; ej. 90/10 → −10 % 80/20 → −20 % 70/30), ↑ (sube la regla o su grupo entero), ⧉ (copia suelta debajo), 🗑 roja (sin preguntar). Pie: «+ Añadir regla» (el primer símbolo cae un 10 % → pesos → vuelve en su máximo histórico) y «Cargar un ejemplo…» (8: «Todo junto», los 5 de antes convertidos, «Refugio» y «SPY que da dinero a una estrategia»; los que usan una estrategia toman la primera de tarjetas; si la parte ya tiene algo, pregunta).
- Decidido por mí: el calendario y «se separa» van siempre «cada vez» (con «una vez» actuarían una sola vez); la frase de la pieza 2 es «espera a esto: …; entonces …» (sin el «espera a que TQQQ cierra» que vio Sergi).
- Guardado: la parte de pantalla lleva `normas` en el formato del motor (lib/builder/normasPesos.js normasMotor: símbolos en mayúsculas). Un plan guardado con lo de antes se ABRE convertido (normasDesdeViejo) y abrirlo no cuenta como cambio (BuilderPlan compara con planConNormas del guardado); se guarda en el formato nuevo la próxima vez que se guarde. Hasta entonces, la portada calcula el guardado con lo de antes (en «SPY con caídas a QQQ y TQQQ», 47.097 € en la portada y 46.955 € al abrirlo: el cambio aceptado en §317).
- «Así se lee» de la parte, resumen de la fila, «Así se lee tu plan», portada y «Comparar planes» cuentan las reglas únicas; la fila «La parte N sin sus reglas» quita todas (comprar y mantener). Todavía NO en «Detalle» ni en las marcas del gráfico (parte 3).
- Comprobaciones: nueva plan-normas-pantalla.js (lo puro a mano: escalones, ↑, ⧉, 🗑, frases, los 8 ejemplos válidos y de ida y vuelta, lo de antes convertido; el montaje con estado dentro del plan). Adaptadas plan-pesos-pantalla.js y plan-solo-pesos.js; retiradas plan-reglas-pantalla.js y plan-escalones-pantalla.js (su pantalla ya no existe).

## §319 · Reglas únicas de la parte Buy&Hold: «Detalle» y marcas del gráfico (parte 3 de 4)
- «Detalle» tiene, por cada parte Buy&Hold con reglas, la tarjeta «Parte N · cuándo actuó cada regla» (components/PlanDetalle.js TarjetaNormas; datos de lib/builder/detallePlan.js normasDeBloques, con ej.pesos[id].normas del motor):
  - una fila por regla con su nombre («Regla 1» / «Escalón 2»), su frase (la de «Así se lee») y una franja de todo el periodo: color = días en curso (bit k de `estados`), raya fina = día en que actuó; a la derecha «actuó N veces · en curso el X % del tiempo» (un ajuste, «al momento» o «se queda así», no queda en curso: solo rayas);
  - «Sin ninguna regla en curso: X % de los días»;
  - tabla Se cumplió · Actuó · Regla · Qué hizo · Movió · Pesos después, con las vueltas («Acaba: vuelve a los pesos de partida / que había antes»);
  - si alguna regla da un % a una estrategia, sus operaciones.
  - «Copiar para Claude» la incluye.
- Motor (lib/planes/plan.js operaNormas): la fila «acaba» apunta ahora también el día en que se cumplió (el cierre anterior), lo que movió y los pesos después; si otra regla actuó ese mismo día, «Movió» va en la suya y la vuelta sale con «—». Solo el historial: ninguna cifra cambia.
- Marcas del gráfico «Cómo crece tu dinero» (lib/builder/planPantalla.js eventosPlan): ▲ «Regla 1 · actúa» / «· acaba» con el día en que se cumplió, qué hizo y lo que movió. En la leyenda, la casilla se llama «Reglas» (antes «Reglas «si… entonces…»»).
- Arreglo de texto: «al mes vuelve…» en lugar de «a los 1 mes vuelve…».
- Comprobación nueva plan-normas-detalle.js (a mano: 30 sesiones, 80 % B + 20 % T; regla 1 caída de T ≥ 40 % → 50/50 un mes; regla 2 cada mes reequilibra; movió 3.500 / 1.350 / 3.510 €; final 11.700 €; franja 22 de 30 días).

## §320 · Reglas en 3 piezas: el motor (parte a)

Pedido por Sergi el 03–04/12 (boceto bocetos/reglas-tres-piezas.html; «planes versátiles para cualquier escenario antes de probar mis estrategias»). Solo el MOTOR (lib/planes/normas.js, lib/planes/plan.js, lib/planes/pesos.js); la pantalla todavía no lo ofrece. Todo son AÑADIDOS: una regla que no los usa calcula igual (plan-normas.js, plan-normas-detalle.js, plan-escalones.js, plan-pesos*.js en verde sin tocarlos).

- Condición LISTA { conds: [cond], … }: varias condiciones con «Y» / «O» (Y antes que O, como las filas). Cualquier condición puede llevar «cuando: 'pasa'» (solo el día en que pasa a cumplirse), «no» y «ultimas: N» (se cumplió en alguna de las últimas N velas, hoy incluida; 1–500).
- Caída con modo 'ha' («ha caído un X % en esta caída»): se sigue cumpliendo aunque rebote, hasta un máximo nuevo (el día en que el máximo de la vela supera al anterior). Sin modo, «está ahora» (lo de siempre).
- Condición «Condición con pasos» ({ conPasos: def }, lib/condiciones/conPasos.js): se cumple el día en que da la señal. En un plan no vale «tu última compra» ni «este valor».
- Condiciones del propio plan, calculadas cada día al cierre: { peso: { simbolo, op: 'mas' | 'menos', pct } } (el peso de un símbolo en la parte) y { caidaPlan: pct } (el valor liquidativo del plan, como «Peor caída», un pct % o más por debajo de su máximo). La caída de UNA parte (con varias partes) queda para más adelante: con una sola parte es lo mismo.
- arma.cuando: 'esta': se arma cualquier día que se cumple (no solo el día en que pasa a cumplirse).
- norma.soloLibre: solo actúa si no hay ninguna otra regla en curso (ni otra de más arriba que vaya a quedar en curso ese día). Caso de Sergi: «100 % en TQQQ o en BTAL, el que dé primero la entrada, hasta que cierre bajo su media».
- «Según lo que haya caído» (hace { tipo: 'escalones', pasos: [{ pct, hace }] }): mira la PRIMERA condición de caída de la pieza 1; por dentro (expandeNormas) es un grupo de reglas, una por escalón con su pct, directo al más hondo, con la pieza 4 de la regla. La respuesta trae pesos[id].normas.origen (de qué regla y escalón es cada una) cuando hay escalones.
- Comprobación nueva plan-normas-tres-piezas.js (a mano, velas inventadas): «ha caído» 10.166,84 € frente a «está ahora» 10.290 €; «últimas 7 velas» actúa y «últimas 3» no; escalones 80/20 y 70/30 → 8.812,39 € y directo al más hondo; o TQ o BT 6.666,67 € (con «cualquier día» 7.500 €); 50 % en cada uno sobre su media 9.761,90 €; peso > 60 % → 16.500 €; caída del plan 15 % → 8.350 €; con pasos → 8.894,24 €; y los avisos.
- Siguiente: la pantalla (3 piezas, «El dinero que le llega» a «Tu dinero») y abrir lo guardado convertido; luego «Detalle» y quitar lo viejo.

## §321 · Reglas en 3 piezas: la pantalla (parte b)

Pedido por Sergi (03/12, boceto bocetos/reglas-tres-piezas.html, «sí a las recomendaciones»). components/NormasPesos.js rehecho; lib/builder/normasPesos.js.

- Cada regla: 1 · CUÁNDO DA LA SEÑAL = una lista de condiciones con «y además / o bien» (arma.conds). Cada condición elige su clase: del catálogo, «cae un % desde su máximo» (con «ha caído (en esta caída)» por defecto o «está ahora»), el peso de un símbolo en la parte, el plan cae un % desde su máximo, empieza un mes/trimestre/año, un peso se separa, la señal de una estrategia o una «Condición con pasos» (el editor del Replay, EditorConPasos). Y sus opciones: «cualquier día que se cumpla / solo el día en que pasa a cumplirse», «se cumple / NO se cumple» y «en las últimas N velas». Debajo: «Se arma el día en que pasa a cumplirse / cualquier día que se cumpla», «cuántas veces» y la casilla «Solo si no hay otra regla en curso». 2 · QUÉ HACE, con «Según lo que haya caído (escalones)»: una tabla de escalones (el 1 lleva el % de la primera caída de la pieza 1; si no hay caída, se pone una delante; «+ Añadir escalón» copia el último con 10 % más y 10 puntos más del que sube). 3 · CUÁNDO ACABA, como antes.
- Fuera «Y luego espera a», el botón ＋▾ y los escalones como reglas enlazadas.
- Lo guardado se abre convertido (enTresPiezas, también lo guardado ya con reglas únicas): «volver», reglas y escalones de antes y la pieza «espera a» pasan a la lista (con «y además»; una caída de la pieza 1 con «espera a» pasa a «ha caído»); un grupo de escalones de caída, a una regla con su tabla. Abrir no cuenta como cambio. Con el motor, sin «espera a», da lo mismo (plan-normas.js: 11 casos idénticos); con «espera a» puede moverse (aceptado por Sergi): en la prueba, «un escalón cada vez» 8.772,52 → 8.580,22 € (ya no hay «un escalón cada vez»: siempre directo al más hondo).
- «El dinero que le llega» sale de la parte y va en «Tu dinero», bajo la aportación, solo si hay aportación mensual: una elección para todas las partes Buy&Hold (cambia todas). La parte queda con «1 · Pesos de partida» y «2 · Reglas».
- «Detalle» y las marcas del gráfico cuentan cada escalón como de su regla («Regla 1 · escalón 2»), con pesos[id].normas.origen. Entre reglas y escalones, como mucho 30 (el motor apunta en 31 cifras qué está en curso).
- Ejemplos nuevos: «TQQQ o BTAL: el primero que cruce su media, al 100 %» y «Mitad en TQQQ y mitad en BTAL, cada uno solo sobre su media» (casos de Sergi del 04/12); todos en 3 piezas.
- Comprobaciones: plan-normas-pantalla.js rehecha (41), plan-pesos-pantalla.js y plan-normas.js al día.

## §322 · Reglas: más sencillas de montar (05/12, pedido por Sergi)
Sergi montó «liquidez → 100 % TQQQ cuando TQQQ cruza su EMA 20» y no entraba en 2022–2024: la regla nueva venía con «Una vez por caída» y, con una condición del catálogo, eso no vuelve a valer hasta un máximo nuevo de TQQQ (el de 2021). Sus tres cambios (dijo «sí» el 05/12):
- «Cuántas veces» empieza en «Cada vez que pase». «Una vez por caída» solo se ofrece si la señal lleva «Cae un % desde su máximo» (vecesDe; si una regla guardada ya la tenía, sigue en la lista). Al cambiar una regla que ya no tiene caída, pasa sola a «Cada vez que pase» (ajustaVeces, en ponNorma). Cambian las cifras solo de las reglas nuevas o de las que se editan así.
- Un solo botón «+ Añadir condición ▾» en «Cuándo da la señal»: cada condición, una fila. Fuera el «+ condición» de dentro de una condición del catálogo (si aún no tiene fila: «Elegir la condición…»). Lo guardado con varias filas en una condición se sigue viendo y editando. En «Cuándo acaba» (una sola condición) el «+ condición» se queda.
- Opciones finas plegadas tras «⚙ más opciones», con una línea amarilla «cambiado: …» si alguna no está como viene: en cada condición (cualquier día / solo el día en que pasa, se cumple / NO, en las últimas N velas), en la regla («Se arma», «Solo si no hay otra regla en curso») y en «Cuándo acaba» (se cumple / NO, cuándo cuenta, «pero no antes de N meses»). «?» nuevo en «Cuántas veces» con ejemplos.
- El motor no cambia. Comprobación: plan-normas-pantalla.js con 5 nuevas.
- Visto al montar la regla de Sergi en la app (TQQQ cruza ↑ su EMA 20 → 100 % TQQQ; vuelve al cruzar ↓; actúa también en 2022–2024): los avisos rojos de las reglas numeran las piezas como en pantalla (1 cuándo da la señal, 2 qué hace, 3 cuándo acaba) y dicen «elígela en el catálogo» en vez de «pulsa «+ condición»».

## §323 · Plan nuevo sin valor ni aportación por defecto (06/12, pedido por Sergi)
- AJUSTES_PLAN (lib/builder/planPantalla.js): activo '' (antes AAPL) y aportacion 0 (antes 300 €/mes). Las partes nuevas «Con una estrategia» tampoco copian el valor de la parte 1 (bloqueNuevo con activo '').
- Sin valor elegido el plan no se calcula y lo dice: «Parte 1: falta elegir el valor en «Valores · dónde se aplica».» (validaPiezaEstrategia en lib/planes/estrategia.js; una pieza con lista ya no exige activo). Donde se resume la parte sale «en ¿?».
- Los planes guardados no cambian (llevan su valor y su aportación). Las comprobaciones que partían de AJUSTES_PLAN ponen AAPL y 300 €/mes a mano; planes-montaje.js comprueba lo nuevo.
- DECIDIDO (06/12, Sergi): con la cartera única, el impuesto de julio se paga como en la realidad: primero la liquidez, luego lo que espera y los activos (a prorrata) y solo al final las operaciones abiertas.

## §324 · El creador y «Validar» sin valor por defecto (06/12, pedido por Sergi)
- «Señales en el gráfico» (components/BuilderSenales.js: simboloInicial '') y la prueba contra el azar (components/BuilderAzar.js: valor '') ya no empiezan en AAPL. Sin valor elegido: «Elige un valor para ver las señales.» (ya existía) y, en Validar, «Elige un valor arriba para comprobar sus precios.»; «Confirmar y probar» apagado hasta elegirlo. No se lee ningún precio hasta entonces.

## §325 · Plan con una sola cartera: formato y conversión (paso 1, commit 1; 06/12)
- Primer commit de la unificación de los planes (boceto bocetos/plan-parte-unica.html, «sí, a todas» de Sergi el 06/12). Solo formato, sin pantalla y sin cambiar el motor: NINGUNA cifra cambia.
- lib/planes/cartera.js (puro): FORMATO 2 = el plan de siempre sin `piezas` ni `reparto`, con `cartera: { piezas, aportaciones, normas, id? }`. Cada pieza es un activo ({ id, tipo: 'activo', simbolo, peso }; 'LIQUIDEZ' = efectivo) o una estrategia (los campos de la pieza estrategia de hoy, con SU ocioso = dónde espera su dinero). Clave de una pieza: el símbolo o '@' + id (con ella la nombrarán las reglas).
- validaCartera; carteraDesdePlan (formato 1 → 2: una parte Buy&Hold → un activo por símbolo con su peso × el % de la parte, un símbolo en dos partes se suma, sus reglas —las de antes, convertidas con piezaConNormas— pasan a la cartera; con varias partes, aportaciones «según los de partida» y avisos: las reglas miran la cartera entera, cada estrategia con su dinero); planDesdeCartera (2 → 1 para el motor de hoy: solo activos → una parte Buy&Hold; una estrategia al 100 % → su parte; lo demás, null hasta el motor nuevo).
- Comprobación plan-cartera.js (en comunes.sh): casos a mano (60 % estrategia + 40 % de SPY 80/TQQQ 20 → 60/32/8; SPY en dos partes → 75 %; «volver cada año» → regla «cada año, reequilibrar»), validación, y la IDA Y VUELTA de los planes guardados de la base local (solo lectura): formato 1 → cartera → formato 1 idéntico en JSON canónico (los 7 de hoy).
- SIGUIENTE (commit 2): el motor con solo activos sobre la cartera (= la parte Buy&Hold de hoy al céntimo).

## §326 · Plan con una sola cartera: el motor la acepta (paso 1, commit 2; 06/12)
- validaPlan, ejecutaPlan, evaluaPlan/referenciasDe, cargaDatosPlan y /api/plan aceptan un plan de formato 2 (lib/planes/cartera.js): planParaMotor lo convierte al formato de siempre (solo activos → la parte Buy&Hold; una estrategia al 100 % → su parte). Una cartera que mezcla activos y estrategias (o varias estrategias) aún no se calcula: validaPlan da AVISO_CARTERA_TODAVIA. Ninguna cifra cambia; la pantalla sigue guardando el formato 1.
- PRUEBA DE ORO con precios reales (plan-cartera.js, apartado 4; caché local con la clave de servicio, solo lectura): los 7 planes guardados, como cartera, dan EXACTAMENTE la misma evaluación (plan y referencias) que hoy en pantalla (los de reglas antiguas, convertidos como los abre la pantalla: 46.955,47 / 67.723,50 / 60.419,01 / 84.058,45 / 177.500,15 / 72.419,05 / 90.213,87 €). A mano: A 50 % y B 50 % → 10.500 €.
- SIGUIENTE (commit 3): estrategias de un valor DENTRO de la cartera, cada una con su dinero y su ocioso (prueba de oro: una estrategia al 100 % = el plan de hoy; caso a mano 80 % SPY / 20 % estrategia).

## §327 · Plan con una sola cartera: activos y estrategias juntos (paso 1, commit 3; 06/12)
- Una cartera con activos y estrategias de UN valor (sin reglas, sin listas) ya se calcula: planDesdeCartera la pasa al formato 1 con los activos en una parte Buy&Hold (cada uno con su peso dentro de ella) y cada estrategia en su parte, y reparto.cuenta 'piezas'.
- lib/planes/plan.js: con reparto.cuenta 'piezas', esBloques da false aunque haya varias partes → el camino de las piezas sueltas: cada pieza con SU dinero (su liquidez; la estrategia, su ocioso como «espera»), sin cuenta común. reparte acepta aportacionesA 'ahora' (en proporción a lo que vale cada pieza a la apertura). Las aportaciones de la cartera: 'partida' → con los pesos, 'atras' → a la más atrasada, 'ahora' → según lo que vale cada una; dentro de los activos, el mismo modo. Con 'liquidez', con reglas o con una lista: AVISO_CARTERA_TODAVIA.
- Impuesto de julio, de momento con la regla de siempre (la liquidez de todas las piezas y, si falta, a prorrata de todo lo que hay); la de la realidad (liquidez → lo que espera y activos → operaciones abiertas, decidida por Sergi) irá en un commit aparte con cifras antes/después.
- Ningún plan guardado cambia (la pantalla no pone cuenta 'piezas'). Comprobación plan-cartera.js apartado 5: a mano 10.971,43 €, aportaciones «ahora» 12.050,38 € y «de partida» 12.051,43 €, y prueba de oro con precios reales (TQQQ con «23 EMA20»: 80 % SPY + 20 % estrategia = 0,8 × solo SPY + 0,2 × solo la estrategia = 58.042,15 €).
- SIGUIENTE (commit 4): listas y varias estrategias con regla del ocioso; luego las reglas sobre cualquier pieza.

## §328 · Plan con una sola cartera: listas y varias estrategias (paso 1, commit 4; 06/12)
- Con reparto.cuenta 'piezas' (una cartera), cada estrategia CON LISTA tiene sus candidatos en datos.listas[id] (como con varios bloques: /api/plan pide una petición por pieza en cuerposLista) y su propio dinero; motivoListaNoCalculable ya no da «Con una lista, sin otras partes» en ese caso. «Slots iguales» también vale (cada lista con sus huchas).
- Cada estrategia con SU regla del dinero ocioso (OCRS, una por pieza; la salida sigue con ociosoRegla = la primera y, si hay varias, ociosoReglas: { id: … }).
- Impuesto de julio con piezas sueltas (pagaImpuestoPiezas): a prorrata de lo que vale cada pieza a la apertura; cada una paga su parte como si fuera sola (la de una lista, con pagaImpuestoLista; las demás, con su liquidez y, si falta, vendiendo a prorrata de lo suyo). La regla de la realidad, aparte.
- Referencias: «la lista a partes iguales» / «Buy&Hold de la vista» de la primera estrategia con lista miran sus candidatos (lista: id).
- Ningún plan guardado cambia. plan-cartera.js apartado 6, a mano: 11.675 €, con impuestos 11.356,75 € y julio 10.486 €.
- SIGUIENTE (commit 5): las reglas sobre cualquier pieza de la cartera (las claves '@id' de las estrategias en las reglas; «pon X % en la estrategia»; bajar % de una estrategia abierta solo quita lo que espera). Luego el impuesto de julio de la realidad y la pantalla.

## §329 · Plan con una sola cartera: reglas sobre cualquier pieza (paso 1, commit 5; 06/12)
- Las reglas de la cartera ya nombran las ESTRATEGIAS por su clave '@' + id (en «pasar a unos pesos», «mover», «vender» y en la condición «el peso de…»); la caída y la señal se siguen midiendo en un símbolo. lib/planes/normas.js y validaPiezaPesos aceptan las claves; simbolosPesos/simbolosAcciones/simbolosFilas no las cuentan como símbolos (clavesEstrategia en lib/planes/pesos.js las da). validaCartera avisa si una regla nombra una estrategia que no está.
- planDesdeCartera: con reglas (o con el dinero nuevo «a la liquidez») y estrategias (como mucho 4), la cartera entera es una parte Buy&Hold que MANDA (la primera, peso 1, con los pesos de TODAS las piezas y las reglas) más cada estrategia en su parte, y reparto.cuenta 'cartera' (lib/planes/plan.js: esSueltas = 'piezas' o 'cartera').
- Motor: todo el dinero nuevo (también el inicial) entra por la que manda. En sus pesos una estrategia vale TODO lo suyo (dentro + lo que espera). Ponerle dinero = dárselo (invierte: espera en su ocioso o, con «compra más acción», a su operación). Quitárselo = sacarlo SOLO de lo que espera (su liquidez y su ocioso; sacaDe), nunca de una operación abierta: «vender» o «mover» de una estrategia que no tiene nada esperando no actúa (nadaQueHacerNorma).
- Referencia nueva «Sin sus reglas» (SINREGLAS_<id de la que manda>) también con estrategias. El impuesto de julio, todavía a prorrata de lo que vale cada pieza (la regla de la realidad, en el commit siguiente).
- Ningún plan guardado cambia (la pantalla aún guarda el formato 1). plan-cartera.js apartado 7, a mano: «vender @e → SPY» no toca la operación abierta y actúa al día siguiente de salir (11.188,57 €); «mover el 10 % de SPY a @e» deja 1.013,33 € en su ocioso (10.870,10 €); aportaciones «de partida» con reglas = sin reglas (12.051,43 €); «a la liquidez» 11.971,43 €. Con precios reales, la cartera por este camino (con una regla que nunca actúa) = la de §327 al céntimo (58.042,15 €).
- Visto de paso (sin tocar): la condición «el peso de SPY» exige las velas de SPY aunque no las use (lo hace desde §320).
- SIGUIENTE: el impuesto de julio de la realidad (liquidez → lo que espera y los activos a prorrata → las operaciones abiertas), con cifras antes/después; luego la PANTALLA de la cartera.

## §330 · El impuesto de julio, como en la realidad (06/12)
- Decisión de Sergi (06/12): la cuenta paga el impuesto de julio 1) con la liquidez (de todas las piezas, a prorrata de la de cada una); 2) si no basta, vendiendo a prorrata de su valor lo que NO es una operación abierta: lo que espera de cada estrategia (su ocioso) y los activos de las partes Buy&Hold; 3) solo si aún falta, de las operaciones abiertas de las estrategias, a prorrata (con lista, su capital asignado baja igual). Lo que sobra de una venta vuelve a la liquidez de la pieza que la hizo.
- lib/planes/plan.js: esAbierta, vendeGrupo, pagaCuenta; los usan pagaImpuestoBase (un valor o una parte Buy&Hold sola: antes vendía a prorrata de TODO, también la operación abierta) y pagaImpuestoPiezas (la cartera: antes cada pieza pagaba su parte por separado). Una lista con «Slots iguales» sigue pagando su parte con sus huchas (pagaImpuestoSlots); una sola lista (pagaImpuestoLista) y varios bloques ya pagaban así.
- Prueba nueva plan-impuesto-julio.js (en comunes.sh), a mano: estrategia EMA 2 en TEST con ocioso OCI; 2019 gana 857,14 € → 162,86 € de impuesto el 1 de julio de 2020 con la operación de 2020 abierta y 1.000 € esperando en OCI: sale todo de OCI y TEST no se toca; final 14.676,70 € (con la regla vieja, 14.668,16 €). Cartera 50 SPY + 50 estrategia: el impuesto sale de SPY y de OCI al mismo % (1,3275 %), TEST no se toca.
- CIFRAS (con precios reales): los 7 planes guardados, IDÉNTICAS (son Buy&Hold, o una estrategia con el ocioso en liquidez y sin aportaciones). Cambian las carteras mezcladas, p. ej. 60 % SPY + 40 % «Solo TQQQ con estrategia», 300 €/mes, ES: ocioso en liquidez 144.294,28 → 145.967,10 € (CAGR 18,82 → 18,98 %); ocioso GLD 181.632,13 → 185.500,52 € (22,29 → 22,58 %).
- comunes.sh: todo en verde salvo dos diferencias esperadas: plan-cartera.js comprobaba la regla vieja (§328: «cada pieza paga su parte») y ahora comprueba que el impuesto sale de la liquidez de la cuenta sin vender nada (mismo final, 10.486 €); planes-estrategia.js «SPY + cartera, con los pesos» (plan de prueba antiguo, sin pantalla) pasa de 212.524,15 a 212.525,51 € (+1,36 €): lo que sobra de una venta ya no se reparte a partes iguales entre las piezas, vuelve a la que vendió. Tras este commit vuelve a ser idéntico a la versión anterior.
- SIGUIENTE: la PANTALLA de la cartera.

## §331 · La cartera única en la pantalla del plan, parte 1: las cuentas (06/12)
- Primer commit de la pantalla de la cartera (boceto bocetos/plan-parte-unica.html). Plan de 4 commits: 1) las cuentas (este); 2) el editor de la cartera (piezas con su %, «＋ Añadir ▾», la estrategia plegada en su fila con «espera en…», reglas debajo); 3) usarlo en el plan (se guarda en formato 2; fuera «Parte 1, Parte 2» y el ocioso de «Tu dinero»); 4) «Así se lee», portada y «Comparar planes».
- lib/builder/carteraPantalla.js (puro, nada lo usa todavía): la cartera en los ajustes (a.cartera, con % en %; pieza activo { id, simbolo, peso } o estrategia con sus opciones de hoy: estId/foto, activo, donde/lista, velas, filtros, ocioso, ociosoRegla, aportacionDentro, apalancamiento); anadePieza (lo que falta para 100 %, o la mitad de la más grande), quitaPieza, cambiaPieza, repartirRestoCartera, clavePieza/pesosParaReglas (las reglas ven cada pieza por su clave: SPY o '@' + id); planDeCartera (→ formato 2) y ajustesDeCartera (un plan guardado → la pantalla; uno de formato 1, convertido con carteraDesdePlan y sus reglas en 3 piezas, como las abre la pantalla desde §321).
- ARREGLO: lib/builder/normasPesos.js pasaba a mayúsculas TODOS los símbolos de las reglas, también '@e1' (→ '@E1', que ya no nombra la estrategia). Ahora una clave que empieza por '@' se queda tal cual. Hasta hoy ninguna regla guardada lleva '@' (no había pantalla): nada cambia.
- Prueba nueva plan-cartera-pantalla.js (en comunes.sh): a mano (añadir, quitar, repartir, claves, máx. 12 piezas, plan válido) e ida y vuelta: carteras inventadas (activos + estrategia, ocioso GLD con su regla, reglas sobre '@e1', comisión fija) abiertas y guardadas = ellas mismas; los 7 planes guardados abiertos y guardados = su cartera convertida, y otra vuelta, idénticos. Ninguna cifra cambia.


## §332 · La cartera única en la pantalla del plan, parte 2: el editor (06/12)
- components/CarteraPlan.js (nuevo; NADA lo usa todavía en la app: entra en el commit siguiente, en lugar de las partes de la tarjeta «Cartera»). Arriba, «Tu cartera» con una barra del % de cada pieza. Una fila por pieza con su %, sus € del dinero inicial y 🗑: 📦 un activo (buscador), 💵 la liquidez (solo una) o ⚙ una estrategia, plegada a una línea («Cruce de medias 50/200 · en AAPL · velas diarias · sin señal, espera en liquidez») que al pulsarla se abre con lo mismo que una parte con estrategia (estrategia, velas, valores con el selector del Backtesting, reparto entre sus valores, filtros del plan), más «Sin señal, su dinero espera en» (liquidez, QQQ, oro u otro activo; si no es liquidez, «Cuándo está dentro: siempre / solo cuando lo diga una regla», components/OciosoRegla.js) y, con aportaciones y un solo valor, «Si llega una aportación con la operación abierta». Debajo: «＋ Añadir ▾» (Un activo / Una estrategia / Liquidez; con lo que falta para 100 % o la mitad de la más grande), «Suman 100 % ✓» o «✕ Suman X %» con «Repartir el resto», «Tus aportaciones van…» (solo con aportaciones), «Reglas de la cartera» (components/NormasPesos.js sobre todas las piezas) con «Cargar un ejemplo» (si la cartera ya tiene algo, pregunta en una línea amarilla) y «Así se lee».
- Las reglas nombran cada estrategia por su clave ('@e1'): en pantalla se ve su NOMBRE. NormasPesos acepta `etiquetas` ({ '@e1': 'Cruce de medias 50/200 (en AAPL)' }): las frases de las reglas las cambian por «nombre» y sus buscadores enseñan «⚙ nombre» (BuscadorValor acepta `muestra(simbolo)`; sin ella, igual que antes). Las condiciones sobre el precio (caídas, filas del catálogo, señal) no ofrecen las estrategias; el peso, pasar a pesos, mover y vender sí. Sin `etiquetas`, NormasPesos es idéntico.
- lib/builder/carteraPantalla.js añade: nombrePieza, dondePieza, etiquetasCartera, muestraClave, conNombres, valoresReglasCartera, lineasCartera («La cartera empieza con 60 % SPY + 40 % con «X» (sin señal, su dinero espera en liquidez).», a dónde van las aportaciones solo si hay, y las reglas), carteraDeEjemplo (los pesos de un ejemplo de reglas pasan a ser activos de la cartera; los 10 ejemplos dan carteras válidas), carteraEnBlanco y AYUDA_CARTERA.
- Prueba nueva plan-cartera-editor.js (en comunes.sh): lo puro y el montaje con estado (vacía → activo 100 % → estrategia 50/50 abierta → liquidez 25/50/25 con 2.500 / 5.000 / 2.500 €; liquidez solo una vez; espera en oro, su regla y vuelta a liquidez; aportaciones; % y «Repartir el resto»; plegar; 🗑; las reglas y «Así se lee» con el nombre y sin «@e1»; ejemplo con y sin pregunta). Ninguna cifra cambia.
- Intermitente arreglado: plan-bloques.js «dos bloques en filas…» falló 1 vez dentro de comunes.sh (esperaba 60 ms fijos tras montar el plan); ahora espera a lo que busca (20 s como máximo). Suelto pasaba siempre.
- Visto de paso (06/12): el disco C: se llenó (19 MB libres) por las 380 copias de `npm run backup` en backups/ (28 GB). Con el OK de Sergi se borraron 370 (las más antiguas y 2 a medias; él lanzó el comando: a mí el sistema de permisos no me deja borrar en masa); quedan las 10 últimas. Pendiente: que `npm run backup` guarde solo las últimas N.

## §333 · npm run backup guarda solo las 10 últimas copias (06/12)
- Pedido por Sergi tras llenarse el disco (§332). scripts/limpiaBackups.js: tras una copia COMPLETA, scripts/backup.js deja 10 carpetas datos_completos_<fecha-hora> en backups/ (la de ahora y las más recientes completas, con su _resumen.json sin errores) y borra las demás, también las copias a medias. Solo toca carpetas con ese nombre exacto; los demás archivos de backups/ (estrategias, SQL de reversión…) no se tocan. `npm run backup -- --sin-limpiar` no borra nada. Una copia que falla no borra nada.
- Prueba nueva limpia-backups.js (en comunes.sh) con copias inventadas en una carpeta temporal: 14 completas + 2 a medias + la de ahora → quedan 10, se borran 7; lo que no es una copia no se toca; otra pasada no borra nada. Probado de verdad: la copia de esta tarde borró las 2 más antiguas y quedaron 10.
- Sin comunes.sh entero: no cambia nada que ejecute la app (solo el script de copias y su prueba).

## §334 · La cartera única en la pantalla del plan, parte 3a: lo que se pide a /api/plan (06/12)
- Primer trozo de «usar la cartera en el plan» (sin cambio en pantalla; nada de la app lo usa todavía). components/backtesting/PlanPorDentro.js, peticionesCartera({ a, estrategiaDe, wlData, universoDatos }): de los ajustes con su cartera (a.cartera) salen el plan (formato 2, planDeCartera) y, por cada pieza de estrategia con lista, la MISMA petición al Backtesting de siempre (peticionPorDentro) con su parte del dinero inicial (dinero inicial × su %). Si el plan que calcula el motor (planParaMotor) es una sola estrategia con lista, va en cuerpoLista (el cálculo de siempre); si es de piezas sueltas (activos + estrategias, varias estrategias o con reglas), en cuerposLista { id de la pieza: petición }, como ya espera /api/plan (§328).
- Con lista, de momento sin apalancar (como planListaCalculable): esas piezas van con ×1 y se dice en `ignorado`. La petición usa la estrategia del plan (estrategiaBloque: la foto guardada o la de ahora); como el Backtesting calcula con la de AHORA por su id, si está borrada o su regla ha cambiado (reglaDeFoto) no se pide y `motivo` lo dice (lo mismo que hacía la pantalla con estPorDentro). Sin valores, el motivo de siempre (motivoSinPeticion); con varias piezas, el motivo empieza por «En «nombre»: ».
- Prueba nueva plan-cartera-calculo.js (en comunes.sh), con la foto de precios de Degiro (sin red) y /api/plan entero: 1) PRUEBA DE ORO: un plan de una estrategia con lista tal como lo calcula hoy la pantalla y ese mismo plan abierto como cartera (ajustesDeCartera → peticionesCartera) piden lo mismo y dan la MISMA evaluación (plan y comparaciones), en 4 casos: EMA20 concentrado máx. 4 con 300 €/mes, oro, impuestos y 0,185 € (178.423,13 €); EMA20 compartido, 0,10 % (24.066,53 €); SuperTrend slots semanales (174.909,47 €); EMA20 concentrado semanales (261.321,98 €). 2) Dos estrategias con lista al 50 % (sin impuestos ni aportaciones, 0,10 %): 36.203,16 € = 21.275,83 + 14.927,33 € (cada una sola con 5.000 €); 40 % MSFT + 60 % EMA20 en 12 valores: su petición con 6.000 € y calcula. 3) Estrategia borrada, regla cambiada, sin valores y ×2 con lista: no se pide / se dice.
- Ninguna cifra cambia (la pantalla no lo usa). SIGUIENTE: 3b, la pantalla con a.cartera siempre (CarteraPlan en lugar de la tarjeta «Cartera», guardar en formato 2, fuera el ocioso de «Tu dinero»).

## §335 · La cartera única en la pantalla del plan, parte 3b: la pantalla (06/12)
- La pantalla del plan (components/BuilderPlan.js) trabaja SIEMPRE con la cartera única (a.cartera, lib/builder/carteraPantalla.js): un plan guardado en formato 1 (con partes) se abre convertido (ajustesDeCartera); «Usar en un plan» abre una cartera con esa estrategia al 100 %; «+ Nuevo plan» abre la cartera VACÍA con «＋ Añadir ▾» (ya no pregunta «📦 Buy&Hold / ⚙ Con una estrategia», §284). La tarjeta «Cartera» es el editor de §332 (components/CarteraPlan.js) en lugar de las partes. Se guarda en formato 2 (planDeCartera).
- Fuera de «Tu dinero» el dinero ocioso: cada estrategia dice en su fila dónde espera su dinero sin señal («Sin señal, su dinero espera en…», con su regla). Lo que colgaba del bloque 1 es de la PRIMERA pieza con estrategia: «Comparar con otras estrategias», las velas de «Detalle» y la línea «La estrategia, tal como la usa este plan» (esta, solo con una estrategia en la cartera; con varias, cada fila dice lo suyo).
- El cálculo: el plan es planDeCartera(a) y lo que se pide a /api/plan sale de peticionesCartera (§334). «Cambios sin guardar» compara con lo guardado abierto igual (planDeCartera de su conversión): abrir un plan no cuenta como cambio. comoMotor (lib/builder/planPantalla.js) deja que ajustesDe, cifrasPlan y detallePlan reciban un plan de formato 2; la portada de Planes y «Comparar planes» lo resumen en una línea (resumenCarteraGuardada: «60 % SPY + 40 % «Cruce de medias 50/200» en AAPL · 2 reglas») y saben si lleva lista (carteraConLista: cifras «al abrirlo»).
- CarteraPlan: vistas del screener como valores (§275), «Abrir la estrategia ›», el apalancamiento solo con una sola pieza de un valor, «Así se lee» a la derecha del plan (asiSeLee false) y, al abrir el selector de valores, los marcados salen arriba y se QUEDAN ahí aunque se marque o desmarque otro (§154; antes de este arreglo, en el editor nuevo, saltaban).
- Arreglos vistos al poner las pruebas al día: 1) una pieza con estrategia sin elegir decía el texto técnico del motor («tiene que ser una de tarjetas (su foto: { id, name… })»): ahora «Pieza 1 (estrategia): falta elegir la estrategia.»; 2) «+ Añadir regla» en una cartera que empieza por una estrategia ponía la estrategia («@id») como símbolo de la caída y la regla salía en rojo: ahora usa el primer activo de la cartera (o SPY) (lib/builder/normasPesos.js, sims).
- Se va el aviso del panel antiguo de filtros de la lista (§153): nadie puede encenderlos desde entonces y ningún plan guardado los lleva.
- Comprobaciones puestas al día con la pantalla nueva: plan-ocioso-regla-pantalla, plan-pesos-pantalla (su sección 3: los activos de la antigua parte Buy&Hold, piezas «activo»: 60 / 32 / 8), plan-por-dentro, plan-solo-pesos, plan-tu-dinero-lista, plan-velas (lo que cambian las velas lo dice en azul la línea de arriba; ya no hay aviso aparte), plan-vista, planes-montaje, planes-pantalla, plan-lista, version-paso2, y antes plan-bloques, plan-filtros-pantalla, plan-normas-pantalla, comparar-planes y borrar. domFalso.js: hasta(cond) espera a lo que busca.
- PRUEBA DE ORO con los 7 planes guardados (plan-cartera.js y plan-cartera-pantalla.js, con la base local): abiertos en la pantalla y guardados = su cartera convertida, otra vuelta idéntica, y la MISMA evaluación al céntimo (8: 46.955,47 €; 9: 67.723,50 €; 10: 60.419,01 €; 11: 84.058,45 €; 13: 177.500,15 €; 14: 72.419,05 €; 15: 90.213,87 €). Ninguna cifra cambia.
- Queda código de las partes que ya no se usa en BuilderPlan (ponValores, ponLista, otroOcioso, extraAbiertos…): se quita en el paso 4 (quitar lo viejo).

## §336 · La fila de cada pieza de la cartera, en una sola línea (06/12)
- Visto por Sergi en su pantalla (V9.1400, plan «SPY (90%) / TQQQ (10%)…»): en la fila de SPY, el nombre largo («State Street SPDR S&P 500 ETF…») empujaba la papelera a una segunda línea. components/CarteraPlan.js: la cabecera de cada pieza ya no se parte (flexWrap nowrap) y la parte del activo (buscador + nombre) encoge con overflow hidden: lo que no cabe es el nombre, con «…» (entero al pasar el ratón).
- Comprobado en la app con el plan 9 estrechando la fila: a 400 px y a 330 px queda en una línea (53 px de alto en lugar de 86) con la papelera dentro. Ninguna cifra cambia.

## §337 · El buscador del activo vuelve a enseñar la lista y la regla nueva nace sin condición (06/12)
- Visto por Sergi en un plan nuevo: al escribir el activo de una pieza no salía la lista de valores, y «+ Añadir regla» ponía ya una regla hecha («Cuando SPY ha caído un 10 % desde su máximo…») sin dejarle elegir.
- Lo primero era culpa de §336: el overflow hidden que acortaba el nombre también recortaba la lista desplegable del buscador. components/BuscadorValor.js: prop opcional `encoge` (el buscador puede encoger dentro de una fila que no se parte: lo que se acorta es el nombre, con «…»); components/CarteraPlan.js la usa y ya no lleva overflow hidden. Sigue en una línea a 420, 360 y 330 px.
- La regla nueva (lib/builder/normasPesos.js normaNueva) nace SIN condición: «Cuándo da la señal» vacía (la elige él en «+ Añadir condición ▾»), «Qué hace» = pasar a los pesos de partida (para cambiarlos) y «Cuándo acaba» = «Se queda así». Mientras no tenga condición, el plan no se calcula y lo dice en rojo: «Regla 1 · 1 (cuándo da la señal): falta elegir la condición (en «+ Añadir condición ▾»).» (lib/planes/normas.js).
- Comprobaciones puestas al día: plan-normas-pantalla (la regla nace vacía; el recorrido elige «Cae un % desde su máximo») y plan-pesos-pantalla. Ninguna cifra cambia.

## §338 · «+ Añadir regla ▾» pregunta primero qué la pone en marcha (06/12)
- Sergi, tras ver §337 («me sigue saliendo directamente la regla»): la regla aparecía ya montada con sus 3 piezas («Pasar a estos pesos» con sus pesos, «Se queda así») sin haber decidido él nada. Eligió la opción A.
- components/NormasPesos.js: «+ Añadir regla ▾» es un desplegable «¿Qué pone en marcha la regla?» con las clases de condición (CLASES_COND.lista). La regla nace con la condición elegida (normaNueva(b, clase)); «Una condición del catálogo» nace vacía y abre el catálogo. «Qué hace» empieza EN BLANCO («Elige qué hace ▾», data-hace-norma vacío) y «Cuándo acaba» en «Se queda así». lib/planes/normas.js: sin «qué hace», «Regla N · 2 (qué hace): falta elegir qué hace (en «Elige qué hace ▾»).».
- components/BuilderPlan.js: con algo en rojo, la derecha ya no enseña las cifras del cálculo anterior (se veían 49.407 € de un plan sin la regla): dice «Tu plan se calculará cuando arregles lo que sale en rojo arriba.».
- Comprobaciones puestas al día: plan-normas-pantalla, plan-pesos-pantalla (también lo de la derecha) y plan-cartera-editor. Ninguna cifra cambia.

## §339 · Condición «Volatilidad anualizada» en el catálogo (07/12)
- Pedido por Sergi para montar la regla de un vídeo: «100 % en TQQQ si la volatilidad anualizada de los últimos 20 días del QQQ está por debajo del 30 %; si no, fuera».
- lib/condiciones/catalogo.js volatilidadAnual (periodo 20, umbral 30 %, lado): r[t] = cierre[t] / cierre[t−1] − 1; desviación estándar MUESTRAL (n − 1, como STDEV de Excel) de los N últimos retornos hasta la vela t incluida × √252 × 100, frente al nivel. Sin dato mientras falte algún cierre de esos N + 1. Pensada para diarias (con semanales también multiplica por √252: la ficha lo dice).
- lib/builder/fichas.js: ficha en el grupo «Volatilidad» («Volatilidad anualizada de 20 velas < 30 %», explicación con ejemplo: 2 % diario × 15,87 = 31,7 %). Vale en todo lo que usa el catálogo (estrategias, filtros, reglas de los planes, Replay, alertas); el dibujo en el gráfico, todavía no.
- Comprobación nueva volatilidad-anual.js (en comunes.sh): cierres 100 · 110 · 99 · 108,9 · 109,989 · 111,08889 con 2 velas → 224,50 %, 224,50 %, 101,02 %, 0 %; hueco; ficha; la regla del vídeo, válida. Ninguna cifra cambia.

## §340 · «Crear nuevo plan» empieza vacío; «la volatilidad» en femenino (07/12)
- Pedido por Sergi: «+ Añadir plan ▾ › Crear nuevo plan» copiaba la cartera del plan abierto; ahora empieza vacío, como «+ Nuevo plan» de la portada (components/BuilderPlan.js creaNuevo; «Duplicar» sigue copiando). Comprobación en plan-pesos-pantalla.js.
- lib/builder/fichas.js: la frase de la volatilidad anualizada (§339) decía «el volatilidad»; ahora «la volatilidad anualizada de 20 velas de QQQ es menor que un 30 %».
- Planes de Sergi montados por mí en la pantalla y guardados el 07/12 (10.000 €, sin aportaciones, 2016–2025, impuestos de España, 0,1 % por orden; la cartera empieza en liquidez y una regla la pasa al 100 % y la devuelve): «QQQ con SMA 225 (dentro sobre la media, fuera bajo ella)» 29.827 €, CAGR 11,56 %, −26,66 %; «TQQQ con SMA 225 (dentro sobre la media, fuera bajo ella)» (la media del propio TQQQ) 210.959 €, 35,69 %, −48,14 %; «TQQQ según la volatilidad del QQQ (20 días bajo el 30 %)» 191.487 €, 34,38 %, −64,24 %. Todo se mira al cierre y se hace a la apertura siguiente (los planes no compran «al cierre»); la liquidez no cobra intereses.
- Arreglo posterior (07/12): plan-cartera.js leía todos los planes guardados como formato 1; con los tres nuevos (ya guardados como cartera, formato 2) fallaba. Ahora solo toma los que tienen piezas; los de formato 2 los prueba plan-cartera-pantalla. comunes.sh: fallos 0.
## §341 · Cómo entra y sale un plan, a la vista; la señal de una estrategia en una regla ya no mira el futuro (07/12)
- Pedido por Sergi: saber en un plan si entra y sale a la apertura de la vela siguiente o al romper el máximo / perder el mínimo de la vela de referencia (como la «23»). Revisión: las REGLAS de la cartera se miran al cierre y lo que hacen se hace a la apertura siguiente; una parte «Con una estrategia» (y «Da el dinero a una estrategia») opera con las ÓRDENES de su estrategia, al precio de cada orden. Opción A elegida por Sergi: decirlo a la vista, sin motor nuevo; para entrar «como la 23» se pone la estrategia como parte de la cartera.
- lib/builder/entraSale.js (nuevo): entraSale(estrategia) → { corta, larga } («Entra al superar el máximo de la vela de la señal · sale con sus stops (en cuanto el precio los toca)»; el tooltip con fraseCompra y los stops); FRASE_REGLAS; entraDentroDelDia(def). components/CarteraPlan.js: línea 🔁 bajo la estrategia al abrir la parte (data-entra-sale). components/NormasPesos.js: línea ⏱ «Las reglas se miran al cierre y lo que hacen se hace a la apertura de la vela siguiente.» encima de las reglas (data-como-actuan).
- ARREGLO (norma de fidelidad): la condición de regla «Sale la señal de una estrategia» actuaba a la apertura del día en que la estrategia compra; con una compra DENTRO del día (rotura, stop, al cierre) eso era mirar el futuro (la regla compraba por la mañana sabiendo que el máximo se rompería). Ahora (lib/planes/plan.js, entradaAlAbrir en lib/planes/estrategia.js): si la estrategia compra a la apertura, igual que antes; si no, a la apertura del día siguiente. La frase de la condición lo dice. Ningún plan guardado usa esa condición: ninguna cifra cambia.
- Comprobación nueva plan-senal-regla.js (velas inventadas: «apertura» compra el 16/03 a 59 → la regla actúa el 16/03; «rotura» compra el 16/03 a 60 → la regla actúa el 17/03; con el motor anterior, el 16/03) en comunes.sh.

## §342 · «Así se lee tu plan», abajo y plegado (07/12)
- Primer commit de la columna derecha del plan en UNA sola página (opción A del boceto bocetos/plan-derecha-unica.html, elegida por Sergi el 07/12: «Tu dinero» y «Detalle» juntos, cada cosa una vez, apartados plegables que se recuerdan).
- components/BuilderPlan.js: «Así se lee tu plan» pasa de arriba de la columna derecha a ABAJO del todo (data-asi-abajo) y empieza PLEGADO: clave nueva del navegador builder_plan_asi_se_lee_2 ('1' = abierto); sin navegador (comprobaciones), abierto como antes. Ninguna cifra cambia.

## §343 · La derecha del plan, UNA sola página con apartados plegables (07/12)
- Segundo commit de la opción A del boceto bocetos/plan-derecha-unica.html (elegida por Sergi el 07/12). Fuera las pestañas «Tu dinero / Detalle»: una sola página con apartados que se pliegan pulsando su título y se recuerdan en el navegador (clave builder_plan_apartados: { id: true = plegado }; de entrada solo «Operaciones» plegado), con «Plegar todo» / «Abrir todo» arriba (a la altura de «Ocultar el panel», fija al bajar). Plegado, cada apartado deja una línea con lo importante. NINGÚN CÁLCULO SE TOCA: mismas cuentas, mismo resultado de /api/plan; solo cambia dónde se ve cada cosa.
- Apartados, en este orden: Resumen (la línea que suma, sin el «✓ = Tienes al final» porque ya no hay otra cifra con la que comparar; la fila de cifras de «Detalle» + la TIR si hay aportaciones + «En el ocioso»; debajo la línea pequeña de valores/fechas/operaciones/órdenes y «Copiar para Claude») · Cómo crece tu dinero (el gráfico de «Tu dinero» con su leyenda, eventos y franja; botones El plan / Parte a parte / Valor a valor; de momento debajo «Dónde está tu dinero cada día» y «El dinero ocioso, día a día», que pasarán a botones de la franja en el commit siguiente) · Gráficos (velas del valor elegido en un desplegable o pulsado en una tabla/barra/historial, con sus operaciones; con un solo valor, el suyo; «Un gráfico por valor») · Frente a no hacer nada (la tabla de alternativas de «Tu dinero»; sustituye a la tabla de Buy&Hold de «Detalle», que tenía las mismas filas) · Año a año, mes a mes y por tramos (botones; «Mes a mes» = Ganancias mensuales; debajo, con un valor, «Cuando tu estrategia cae, ¿qué hace el ocioso?») · Qué aportó cada parte / cada valor · Cuándo actuó cada regla · Operaciones (resultados por operación + historial).
- Se quitan solo las cosas repetidas: tarjetas «Has aportado», «Tienes al final» e «Impuestos y comisiones» (están en la línea que suma), «Cómo crece · El plan» de «Detalle» (era el mismo gráfico) y su tabla de Buy&Hold.
- «Así se lee tu plan» pasa a la columna IZQUIERDA, debajo de todo (bajo «Reglas de la cartera» / «Cargar un ejemplo…»), plegado (pedido por Sergi al ver §342).
- Código: components/PlanDetalle.js es ahora la página entera (Apartado, CLAVE_APARTADOS, Tarjeta con «plano» dentro de un apartado); lo que era de «Tu dinero» lo monta BuilderPlan (paginaDerecha) con las mismas cuentas y se lo pasa hecho (grafico, leyenda, extraCifras, alternativas, anios, tramos, caidas). En la cabecera del Resumen, «2 partes» en lugar de «2 bloques» (vocabulario). Textos de ayuda que hablaban de las pestañas, al día.
- Comprobaciones al día: plan-detalle.js (página única, apartados en orden, sin pestañas, TIR y «En el ocioso» en el Resumen, una sola tabla de alternativas, velas en «Gráficos», «Mes a mes» y «Por tramos», plegar/«Plegar todo»/«Abrir todo» sin calcular otra vez, «Así se lee» a la izquierda), plan-bloques.js, plan-por-dentro.js, plan-tu-dinero-lista.js (pide el libro, como la app); domFalso.js sabe de IntersectionObserver (las velas de «Gráficos» están siempre en la página).
- Visto en la app con la sesión de Sergi (sin guardar nada): «23 EMA20 TQQQ» 90.214 € y «SPY con caídas a QQQ y TQQQ (prueba)» 46.955 €, las cifras de siempre.

## §344 · La franja de «Cómo crece tu dinero» con tres botones; las velas del plan, solo hasta su último día (07/12)
- Tercer commit de la opción A (bocetos/plan-derecha-unica.html). Bajo el gráfico de «Cómo crece tu dinero», tres botones: «Caídas» (de entrada), «Dónde está tu dinero» (valores / ocioso / liquidez cada día, el gráfico que era la tarjeta «Dónde está tu dinero cada día») y «Dinero ocioso» (solo con alguna parte con estrategia; con la regla del ocioso, la franja «en el ocioso / esperando» que era la tarjeta «El dinero ocioso, día a día»; sin ella, la tira de siempre). Se recuerda el elegido (CLAVE_FRANJA, ahora también 'donde'); si no existe en un plan, la primera que haya. Fuera las dos tarjetas de debajo. components/BuilderPlan.js: opcionesFranja / vistaFranja (sustituyen a veCaidas), GraficoPlan y Leyenda con prop franjas (los dibujos y sus «?» los monta paginaDerecha con el detalle del plan). Ninguna cifra cambia.
- Visto por Sergi (captura del plan «TQQQ con SMA 225…»): en «Gráficos» parecía faltar la línea de la última operación. No faltaba: el plan acaba el 31/12/2025 (ahí se vende todo y acaba la línea) y el gráfico enseñaba también las velas de 2026, de después del plan. Ahora AssetSignalChart acepta `hasta` (opcional: sin velas después de ese día; sin él, como siempre: el Backtesting no cambia) y VelasValor le pasa el último día del plan.
- Comprobaciones al día: plan-detalle.js (los tres botones, «Dónde está» debajo del gráfico, «Dinero ocioso» en la franja, «⤢ Ampliar» de «Cómo crece» con «Dónde está» dentro) y plan-bloques.js (el gráfico «Dónde está» por bloques, montado suelto).

## §345 · Los indicadores de las reglas, en «Gráficos» y en un gráfico encima de «Cuándo actuó cada regla» (07/12)
- Cuarto commit de la opción A del boceto bocetos/plan-derecha-unica.html. Nada se calcula distinto: solo se dibuja lo que miran las reglas.
- «Gráficos»: en las velas de un valor salen también los indicadores de las condiciones de las reglas que miran ese valor (p. ej. la SMA 225 de «cuando TQQQ cierra sobre su SMA 225…»), además de los de la estrategia si la hay (antes, solo con una parte con estrategia en velas diarias). Las filas con velas semanales no se dibujan sobre las diarias.
- «Cuándo actuó cada regla»: encima, el gráfico del símbolo que mira la regla (el de su primera fila del catálogo; si no tiene filas, el de su caída o el de su peso) con los indicadores de su condición, fondo naranja los días en que la regla estuvo en curso, ▼ el día en que actuó y ▲ el día en que acabó. Botones «Todo el periodo» / «Un trozo» (un año alrededor del día en que actuó); pulsar una fila de la tabla lleva a ese día. Con varias reglas que miran algún símbolo, un botón por regla. Una regla de calendario o «se separa» no mira ningún símbolo: sin gráfico.
- Código: lib/builder/detallePlan.js miraDeNorma(norma) → { simbolo, filas, todas, semanales } (cada regla de detalle.normas lleva `mira`) y filasReglasDe(detalle, simbolo); components/PlanDetalle.js ReglasVelasCtx + estConReglas(estrategia, filas) (una sola definición para dibujar, con defDeFilas de lib/indicadoresGrafico.js) y GraficoRegla; components/BacktestCharts.js AssetSignalChart con colorZonas (color de zonasFiltro; por defecto el rojo de siempre) y una señal con `texto` en la cabecera en lugar de las cuentas de operaciones. Sin las props nuevas, el Backtesting no cambia.
- Comprobación al día: plan-normas-detalle.js (lo que mira una regla, sus filas en «Gráficos», las medias dibujadas a mano, el gráfico de la tarjeta).

## §346 · «Cómo crece»: «Dónde está tu dinero» dentro del gráfico; Buy&Hold año a año; arreglos vistos por Sergi (07/12)
- Visto por Sergi (captura de «TQQQ 23 EMA20»): «Dinero ocioso» no enseñaba nada y «Dónde está tu dinero» era otro gráfico más alto, con otra línea del tiempo. Ahora «Dónde está tu dinero» (valores o cada parte / ocioso / liquidez, de 0 a 100 %) y «Dinero ocioso» con su regla se dibujan DENTRO del gráfico de «Cómo crece», en el sitio de las caídas: mismo alto (90 px) y cada día en la misma x que las curvas; al pasar el ratón, el dato de ese día. «Dinero ocioso» solo sale si hay algo que enseñar: el ocioso con regla, o un ocioso que no es liquidez (con liquidez, «Dónde está» ya lo dice). Su franja, también de 90 px.
- «Año a año»: columnas «Buy&Hold QQQ» y «Buy&Hold SPY» (y, con lista o vista, el de la lista o la vista) con la rentabilidad de cada año (misma cuenta que la del plan, venta final incluida; anioAnio con `otros`). No estaba en otro sitio: «Frente a no hacer nada» da el periodo entero.
- «Gráficos»: con un solo valor operado, sus velas salen solas (antes, «Elige un valor…»).
- ARREGLADO el aviso «No se han podido guardar tus pestañas … Unexpected end of JSON input»: las pestañas SÍ se guardaban; la base contesta 201 sin texto (return=minimal) y jsonDe (lib/builder/planesGuardados.js) intentaba leer un JSON vacío. Ahora, sin texto = sin datos.
- Comprobaciones al día: plan-detalle.js («Dónde está» dentro del gráfico; «⤢ Ampliar» de «Cómo crece»), planes-pantalla.js (Buy&Hold año a año a mano; «guardado» sin texto). NINGUNA cifra del plan cambia.

## §347 · «Año a año»: la columna del ocioso vacía; fuera el código viejo de las partes (08/12)
- ARREGLADO: en un plan guardado como cartera (formato 2) con una estrategia (p. ej. «TQQQ 23 EMA20»), la columna «% del año en el ocioso» de «Año a año» salía «—» todos los años y faltaban «En el ocioso» y «Caídas frente al ocioso». cifrasPlan (lib/builder/planPantalla.js) buscaba la pieza de estrategia con el nombre «e» (el de los planes de antes); con la cartera se llama de otra forma. Ahora toma la única estrategia, se llame como se llame (también para descorrelacion). Comprobado con los planes guardados: «TQQQ 23 EMA20» da la columna igual que su gemelo antiguo «23 EMA20 TQQQ» (31,3 · 0 · 29,9 … %); el final de TODOS los planes, idéntico.
- En «Año a año», las columnas sin ningún dato no salen (p. ej. «% del año en el ocioso» en un plan sin estrategia).
- LIMPIEZA (paso 4 de la cartera única, §335): fuera de components/BuilderPlan.js todo lo que ya no usaba nada (ponValores, ponLista, el ocioso «Otro…», los bloques extra, eligeTipo, la tarjeta vieja, marcos de bloque, ~50 importaciones) y borrados components/ReglasPesos.js, components/EscalonesPesos.js y lib/builder/escalonesPesos.js (nadie los importaba desde las reglas únicas, §318). La pantalla no cambia.

## §348 · Catálogo: «Ruptura de base ajustada», el primer setup del asesor de entradas (08/12)
- Primer paso del asesor de entradas (bocetos/asesor-entradas.html y asesor-setups.html, aceptados por Sergi el 08/12). Condición nueva en el grupo «Rupturas» del catálogo, con la regla del boceto tal cual.
- CAJA = las n velas seguidas que acaban en t (de 5 a 25; se busca la más larga que valga) con ancho (techo − suelo) ÷ techo de como mucho un 8 %. «Formada, sin romper» al cierre de t: hay caja, su techo está a menos de un 10 % del máximo de 52 semanas (252 velas; con menos historia, las que haya), el cierre está sobre su SMA 50 y el riesgo (techo − suelo) ÷ techo es como mucho un 8 %. «Rompe hoy» en t: la base estaba formada al cierre de t − 1, el máximo de t supera su techo, entrada = techo (o la apertura si abre por encima), stop = suelo, riesgo (entrada − suelo) ÷ entrada como mucho un 8 %, volumen ≥ N veces su media de 50 (0 = no se mira, por defecto) y es la primera vez en 10 velas. Antes de la vela 60, sin dato.
- Ejemplo: caja 100–108 (7,4 %), máximo de 52 semanas 112, cierre 107 sobre su SMA 50 de 101: formada; al día siguiente llega a 110: rompe, entrada 108, stop 100, riesgo 7,4 %. Si abre a 109: riesgo 9 ÷ 109 = 8,3 %: no cuenta.
- Código: lib/condiciones/baseAjustada.js (detalleBase → formada/rompe con techo, suelo, entrada, riesgo, hueco y volumen de cada día: lo usará la pestaña «Oportunidades»; serieBaseFormada, serieRupturaBase), la condición baseAjustada en lib/condiciones/catalogo.js (parámetro momento rompe/formada) y su ficha en lib/builder/fichas.js. No es «solo del valor»: vale también en un índice.
- En una estrategia, como cualquier condición, se mira al cierre y se compra con la orden elegida (p. ej. a la apertura siguiente). Comprar en el techo el mismo día de la ruptura (como en el boceto) necesitará una orden nueva «en el techo de la base»: va con la validación contra el azar (paso 6 del asesor). Tampoco dibuja todavía la caja en el gráfico.
- CASOS DEL SETUP (scripts/comprobaciones/base-ajustada.js, en comunes.sh; con precios reales de la base local): VCEL 24/11 (entrada 60,09, stop 55,60, riesgo 7,47 %), HTHT 06/11, USFD 27/11 y ONC 27/11 saltan; HTHT 16/11 (segunda ruptura, 6 velas después) y KARO 02/12 (directriz bajista bajo su SMA 50) no. Además, a mano con velas inventadas: caja, formada, rompe, hueco, volumen, cerca del máximo, SMA, ancho y «la primera en 10 velas».
- Comprobado aparte: con toda la historia de 58 valores, los mismos días que el prototipo del boceto (3.761 rupturas, ninguna diferencia). Ninguna estrategia ni plan guardado la usa: ninguna cifra cambia.

## §349 · Catálogo: «Taza con asa» y «Pivote episódico», segundo paso del asesor de entradas (08/12)
- Dos condiciones nuevas en «Rupturas», con la regla del prototipo del boceto (bocetos/asesor-setups.html) tal cual. Código: lib/condiciones/setups.js (detalleTaza, detallePivote; la regla entera y un ejemplo numérico en su cabecera), las condiciones tazaConAsa y pivoteEpisodico en lib/condiciones/catalogo.js y sus fichas en lib/builder/fichas.js.
- TAZA CON ASA (momento «rompe el asa hoy» / «formada, sin romper»): asa = caja de 4 a 20 velas (de la más larga a la más corta, vale la primera que cumple todo) con ancho ≤ 10 %; borde izquierdo = el pico más reciente (5 velas a cada lado) entre 25 y 160 velas antes del asa, a ±10 % de la altura del asa y sin máximos más de un 2 % por encima hasta el asa; fondo = el mínimo entre borde y asa. Caída de la taza entre 12 % y 45 %, al menos 8 velas bajando y 8 subiendo, techo del asa entre el 90 % y el 108 % del borde, suelo del asa en la mitad alta, cierre sobre su SMA 50, riesgo (entrada − suelo del asa) ÷ entrada ≤ 8 %. Rompe = el máximo supera el techo del asa; entrada el techo (o la apertura con hueco), stop el suelo del asa. Decidido por mí: como la base ajustada, solo cuenta la primera ruptura en 10 velas (el prototipo saltaba muchos días seguidos con la misma taza).
- PIVOTE EPISÓDICO (una noticia): abre con un hueco ≥ 3 % sobre el cierre de ayer, volumen ≥ 2,5 veces la media de las 50 velas anteriores y cierra a menos de un 2 % del máximo de las 252 velas anteriores. Entrada = cierre, stop = mínimo del día. Volumen 0 o que falta = sin dato (como «Volumen alto»).
- Comprobado aparte con toda la historia de 55 valores: los mismos días que el prototipo (1.729 tazas con la misma regla de 10 velas, 283 pivotes) salvo dos: WMB 11/01/2022 (el suelo del asa cae justo en la mitad de la taza; aquí cuenta, el prototipo lo perdía por el redondeo) e HYLN 2020 (días con volumen 0: sin dato).
- CASOS (scripts/comprobaciones/taza-pivote.js, en comunes.sh, con precios reales): taza HTHT 05/11 (entrada 50,91, stop 47, riesgo 7,68 %), USFD 04/11 y 24/11 saltan; HTHT 16/11 y USFD 27/11 no (a menos de 10 velas de otra). Pivote HAS 20/10 (entrada 109,52, stop 101,40, riesgo 7,41 %), VCEL 05/11 y ONC 05/11 (riesgo 0,2 %: cerró en su mínimo) saltan; HTHT 16/11 no. Además, a mano con velas inventadas: borde, fondo, asa, caídas mínima y máxima, ancho, hueco y riesgo; hueco, volumen y «sin dato» del pivote.
- Lo mismo que la base: en una estrategia se miran al cierre (comprar en el techo el mismo día necesitará la orden nueva) y todavía no se dibujan en el gráfico. Ninguna cifra cambia.

## §350 · Screener: «Fuerza relativa (percentil)», tercer paso del asesor de entradas (08/12)
- Filtro nuevo del piso Técnico con la MISMA fórmula de 12 meses ponderados que la condición «Fuerza relativa» del catálogo, comparada con las empresas del screener. Cambio pequeño en la base (sql/screener_tecnico_fr.sql, con REVERSIÓN, OK de Sergi del 08/12). Detalle, cifras y comprobación en docs/screener.md §31. Ninguna cifra de estrategias ni planes cambia.

## §351 · Screener: la pestaña «Oportunidades», parte 1: el cálculo (08/12)
- lib/screener/oportunidades.js (lo que dan hoy la base ajustada, la taza con asa y el pivote episódico: «A punto» y «Han roto hoy», con entrada, stop y riesgo; riesgo < 3 % marcado como quitado, no borrado) y la ruta pages/api/screener-oportunidades.js (tandas de 10, sin guardar nada). Sin pantalla todavía. Detalle, casos reales y comprobación (oportunidades.js, en comunes.sh) en docs/screener.md §32. Ninguna cifra cambia.

## §352 · Screener: la pestaña «Oportunidades», parte 2: la pantalla (08/12)
- components/ScreenerOportunidades.js: cuarta pestaña del screener con «Han roto hoy» y «A punto: pon la orden para mañana» de los valores que pasan la vista, «Sin validar», «N sin precios» y la línea plegable de los quitados por riesgo de menos del 3 % con su motivo. Un setup que rompe hoy ya no sale también «A punto». Detalle, cifras vistas en la app y comprobación (oportunidades-pantalla.js) en docs/screener.md §33. Ninguna cifra cambia.

## §353 · Screener: «Oportunidades», parte 3: vista previa y ficha (08/12)
- Al pasar el ratón por una fila, vista previa con el gráfico anotado; al pulsarla, la ficha (puntuaciones con su cuenta, orden y stop, botones «Abrir en el gráfico», «Alerta en la entrada» y «＋ Watchlist», gráfico con la caja, el asa, la «U» de la taza y las rayas, comprobaciones y «Por qué sale»). Fuera «Sin validar» (decisión de Sergi: la prueba contra el azar es de las estrategias). Archivos: components/ScreenerOportunidades.js, lib/screener/puntuaciones.js, Grafico con `medida` y `anota` (components/ScreenerCharts.js), velasGrafico con `cuantas`, anadirAWatchlist. Detalle y cifras en docs/screener.md §34. Ninguna cifra cambia.

## §354 · Screener: «Oportunidades» con volumen (08/12)
- Volumen de cada patrón (el día de la ruptura, la sequía dentro de la caja y días que suben ÷ días que bajan), columna «Volumen», casilla «solo con volumen ≥ ×1,5» y pastilla «Volumen» en la ficha; «Ruptura» mide solo la cercanía a máximos. Pedido por Sergi. Detalle en docs/screener.md §35. Ninguna cifra cambia fuera del screener.

## §355 · Screener: «Oportunidades» en miniaturas (08/12)
- Botones «Lista / Miniaturas» en la pestaña: en miniaturas, un gráfico por oportunidad (4 por fila) con el patrón dibujado y orden, stop, riesgo y volumen; pulsar abre la ficha. Pedido por Sergi. Archivo: components/ScreenerOportunidades.js. Detalle en docs/screener.md §36. Ninguna cifra cambia.

## §356 · PC nuevo: restaurar en una base vacía y rutas (09/12)
- Migración al PC nuevo (usuario de Windows distinto). Al restaurar la copia en el Supabase recién creado salieron dos fallos de scripts/copias/restaurar.js: 1) con la base VACÍA, la copia previa («antes de restaurar») fallaba a propósito («el recuento no ve public.strategies»): ahora, si public no tiene tablas, se dice y se salta (no hay nada que guardar); 2) PostgREST se quedaba con la lista de tablas de la base vacía y la app no veía nada (404) hasta reiniciarlo: ahora, tras restaurar, `NOTIFY pgrst, 'reload schema'`. .claude/launch.json con las rutas del usuario nuevo. Ninguna cifra cambia.

## §357 · Las comprobaciones ya no obligan a apagar la app (09/12)
- comunes.sh compila en `.next-pruebas` (variable NEXT_DIST_DIR; next.config.js usa `distDir: process.env.NEXT_DIST_DIR || '.next'`), así que la app encendida, que usa `.next`, sigue funcionando mientras corren las comprobaciones. tesis.js mira la carpeta de esa variable. `.next-pruebas/` en .gitignore. Sin la variable, todo como antes (el lanzador y `npm run build` siguen con `.next`). Para ver en la app un cambio nuevo hay que reiniciarla (el lanzador compila solo si cambió algo). Ninguna cifra cambia.

## §358 · Screener: la galería de setups (09/12)
- «📚 Galería» en «Oportunidades» (docs/screener.md §37): cada patrón con un ejemplo de libro (velas inventadas) y los casos reales de las capturas de Sergi, marcados por la misma regla de la app. lib/screener/galeria.js (puro), components/ScreenerGaleria.js; en components/ScreenerOportunidades.js el tercer botón, GraficoAnotado exportado y sin anotaciones si no hay fila. Comprobación galeria-setups.js en comunes.sh. Las reglas no cambian: ninguna cifra cambia.

## §359 · Screener: la bandera alcista (09/12)
- Condición del catálogo «Bandera alcista» (lib/condiciones/bandera.js, grupo «Rupturas», momento «rompe hoy / formada», volumen opcional) y cuarto patrón de «Oportunidades» y de la galería (lib/screener/oportunidades.js, lib/screener/galeria.js, components/ScreenerOportunidades.js, components/ScreenerGaleria.js; en components/ScreenerCharts.js las anotaciones aceptan líneas: el mástil y el canal). Las líneas se apoyan en las mechas: la regla común de los patrones con líneas. Comprobación nueva bandera.js en comunes.sh. Detalle y cifras medidas en docs/screener.md §38. Las otras condiciones y los planes no cambian: ninguna cifra cambia.
## §360 · Screener: filtros de cada patrón en «Oportunidades» (09/12)
- Cada patrón con su ⚙ y seis filtros (volumen al romper, volumen seco dentro, mercado a favor, fuerza relativa, riesgo, cerca de máximos), guardados con la vista del screener; lo que no pasa, en «quitados» con su motivo. Sustituye a la casilla «solo con volumen ≥ ×1,5». Detalle en docs/screener.md §39. Ni estrategias ni planes cambian: ninguna cifra cambia.
## §361 · Watchlist: el gráfico se abre con los meses de Configuración (09/12)
- Pedido por Sergi: al abrir la Watchlist el gráfico salía a veces con TODO el periodo aunque en Configuración › Gráfico tiene «Meses de historia (vista reciente)» = 6. Causa: al cargar las velas, la librería enseña sola todo el periodo y CandleChart guardaba ese encuadre en savedRangeRef como si fuera un zoom tuyo; si el gráfico se rehacía antes de colocarse, se quedaba con él. Ahora solo se guarda el rango después de colocar el gráfico (rangoColocado), y al entrar en la Watchlist (fuera del Replay) se aplican siempre los meses de Configuración. El botón ⊡/⊞ sigue igual. Ninguna cifra cambia.
- (V9.1428) Sergi lo probó y seguía saliendo todo el periodo. Causa de verdad: los gráficos de debajo (equity, ganancias mensuales, ocupación) van enlazados en el tiempo (syncRef) y al dibujarse ponen todo el periodo (fitContent), que se enviaba al de velas. Ahora esos gráficos solo mueven a los demás cuando los mueves tú (lib/movidoPorTi.js: rueda, arrastrar, teclado en los últimos 800 ms); el de velas manda y su encuadre se envía siempre. En BacktestCharts (4), EquityChart y TlCharts (2).
## §362 · La rueda solo tras un clic, paneles con su desplazamiento y cabecera fija (09/12)
- Pedido por Sergi: 1) en TODOS los gráficos de lightweight-charts la rueda del ratón no acerca ni mueve el gráfico hasta hacer clic en él (al salir, se apaga): CandleChart (antes solo los mini del Replay, §256; aviso «rueda: acercar»), lib/ruedaTrasClic.js en BacktestCharts (4), EquityChart y TlCharts (2), y AssetSignalChart con ruedaTrasClic por defecto. Así se baja por la página con la rueda en cualquier punto. 2) styles/globals.css: .app mide la ventana (height 100vh, overflow hidden) y .main min-height 0: la página ya no se desplaza entera; la cabecera queda siempre a la vista y el panel izquierdo, el centro y el panel derecho se desplazan cada uno por su cuenta. Revisado por mí en la app (1400×860) sección a sección: ninguna queda cortada. Ninguna cifra cambia.
## §363 · Alertas, parte a: «Última comprobación» y el aviso de los círculos (10/12)
- Boceto bocetos/alertas-patrones.html: Sergi aceptó TODAS las recomendaciones (09/12). Orden: a) esto · b) alertas de una lista o una vista con los patrones de «Oportunidades» (resumen al cierre) · c) alertas automáticas en la entrada de los «a punto» · d) la bandeja de la 🔔 · e) los botones del screener y de la lista de la Watchlist.
- Arriba de la pestaña «Alertas», una línea con la última pasada del comprobador de Windows: «Última comprobación: hoy 22:00 ✓» (fuera de horario, «· vuelve el próximo día laborable a las 9:00»), y en amarillo «⚠ El comprobador no pasa desde ayer 22:00 (¿PC apagado o tarea parada?)» si en su horario (lunes a viernes, 9:00–23:00 en España) lleva más de 60 minutos sin pasar, o si la última pasada dio un error. La ruta pages/api/alertas-estado.js (con sesión) lee el registro DocumentosTradingSimulator_alertas_registro.txt (la app corre en el mismo PC); lógica pura en lib/alertas/comprobadorEstado.js; useAlertas la lee con cada recarga (cada minuto). Comprobación alertas-comprobador.js (a mano).
- El aviso de la Watchlist «⚠ Alertas técnicas desactualizadas · ↻ Comprobar alertas ahora» pasa a decir lo que es: «Círculos de condiciones sin calcular · ↻ Calcular» (con un tooltip que explica que no son las alertas). La retirada de la 🔔 vieja (tabla alarms) va aparte, tras comprobar qué sigue en uso (los círculos todavía mezclan sus alarmas). Ninguna cifra cambia.

## §364 · Alertas, partes b y c: alertas de una lista o una vista con los patrones, y alertas automáticas en la entrada (10/12)
- BASE (sql/alertas_ambito.sql, aplicada en LOCAL con el OK de Sergi; REVERSIÓN en el archivo): public.alertas gana `ambito` ('valor' por defecto · 'lista' · 'vista'), `ambito_id` (id de la lista o de la vista) y `padre` (la alerta de lista o vista que creó esta; ON DELETE CASCADE). `simbolo` puede ser null solo en las de lista o vista. Tipo nuevo 'patron'. Política restrictiva: una hija solo cuelga de una alerta propia (con `alertas.padre`: dentro de la subconsulta, `padre` a secas sería el de la otra fila). alertasSeguridad.js con 11 pruebas más. Las 7 alertas de Sergi siguen igual (todas «valor»).
- LÓGICA PURA (lib/alertas/patrones.js): regla { setups, listas: ['rompe','aPunto'], entradaAuto }. filasQueCuentan (sus patrones, sin las quitadas por riesgo < 3 %, con los filtros ⚙ de «Oportunidades» de la vista: motivosFiltro), nuevosAvisos (no repite: la clave es el valor + el patrón formado —base por su techo, taza por su borde, bandera por su pico, pivote por su día— + la lista; al pasar de «a punto» a «ha roto» vuelve a avisar, salvo con entradaAuto, porque ya avisa la hija), planHijas (una «toca al subir, una vez» en la orden de cada «a punto», con regla.clave; si la orden se mueve se cambia el nivel; si el patrón ya no sale se quita la hija que no ha saltado; dos patrones del mismo valor con la misma orden = una sola hija). motor.validaAlerta acepta el ámbito. Comprobación nueva alertas-patrones.js (a mano + montaje y clics de la ventana), en comunes.sh.
- COMPROBADOR (scripts/alertas/comprobador.js, pasadaPatrones): una vez por sesión de Nueva York ya cerrada (la vela de hoy del SPY cerrada; lo hecho, en _patrones.json), para cada alerta de lista o vista: sus valores (los de la lista; o los que pasan la vista, como en el screener —el filtro «Da señal de compra con…» no se aplica aquí y lo apunta—), 2 años de velas de Yahoo, oportunidadesDe, un salto por patrón nuevo (detalle.avisos) y UNA notificación de Windows por alerta («Vista: N nuevas»), y sus hijas. Ensayo con los datos de Sergi (alerta de prueba borrada después): «Rentabilidad y poca deuda» → 30 valores, 8 patrones a punto (CL, COST, LLY, PAYX, VRSK), 6 alertas en la entrada (COST y VRSK con base y taza en el mismo precio).
- PANTALLA: en la ventana «Nueva alerta», «De qué valores: Solo X / Una lista de la Watchlist / Una vista del screener»; con lista o vista, cuál, qué patrones, «Se pone a punto / Ha roto hoy», «Poner sola una alerta en la orden de entrada de cada «a punto»» y su «Así se lee». En la pestaña «Alertas», grupo «De listas y vistas (N)» (🔎, cuántas alertas tiene puestas en la entrada; pulsarla la abre para cambiarla) y las hijas dicen «puesta sola por …». useAlertas lee también los nombres de tus listas y vistas. Ninguna cifra cambia.

## §365 · Alertas de lista o vista: ahora caducan (10/12)
- Visto el 10/12: las alertas de una lista o una vista NO miraban «Caduca» (pasadaPatrones no lo leía; las de un valor sí, en motor.decide). Ahora patrones.caducada(madre, fecha) (fecha = la de la última vela cerrada del SPY; «caduca» incluido, como en las de un valor) y, en el comprobador, una madre caducada se apaga (activa: false) y se BORRAN sus alertas en la entrada que sigan encendidas (las que ya saltaron se quedan en el historial). Con --ensayo solo lo apunta. Prueba a mano en alertas-patrones.js (vale el 14, se apaga el 15, sin fecha nunca).

## §366 · La 🎯 de la barra de dibujar: diana de verdad, cursor de apuntar y sin etiquetas de la estrategia (10/12)
- Pedido por Sergi (captura de ^GSPC). En components/DibujosGrafico.js: el botón lleva el emoji 🎯 (antes un ◎ dibujado); mientras la herramienta está elegida, el contenedor del gráfico lleva data-apuntando="1" y una regla CSS pone un cursor de diana (SVG en data URL; si el navegador no lo pinta, la cruz); y avisa por onApuntando(true/false). En components/CandleChart.js, el envoltorio guarda «apuntando» y propsDelGrafico oculta lo de la estrategia (operaciones con sus etiquetas, eventos, zonas, razonamiento) igual que el 👁, sin tocar el estado del ojo; en el Replay no oculta nada (son tus operaciones). Al hacer clic (o Esc), todo vuelve. Pruebas en dibujos-pantalla.js. Ninguna cifra cambia.

## §367 · Señales de la Watchlist, parte 1: el motor y la ruta (10/12)
- Boceto bocetos/senales-watchlist.html; Sergi dijo «sí, a las 8» (10/12) y pidió dejar la puerta abierta a las velas de 4 h, 1 h y 15 min.
- lib/senales/watchlist.js (puro): una SEÑAL = { nombre, color, fuente: { filas } (filas del catálogo, patrones incluidos; quien 'valor' = cada valor) | { estrategia } (señal de compra de una de tarjetas, diarias, con senalDe del screener), velas ('diarias' | 'semanales', TEXTO para que mañana quepan '4h', '1h', '15m'), parpadea, listas (null = todas), avisar }. haceDe: «de estado» (alguna vez se cumple dos velas seguidas) = cuántas velas lleva la racha de hoy; «de un momento» (cruces, rupturas) = velas desde la última vez, como mucho TOPE_MOMENTO (20). Con semanales se cuenta en la última sesión de cada semana. senalDesdeCondicion pasa las condiciones de la tabla «conditions» a filas del catálogo (cruce de EMA → «rápida encima de la lenta», como contaba /api/status; RSI que cruza → RSI sobre el nivel; precio/MACD) — la «Pérdida 10%» de Sergi (media «MAX») no tiene equivalente.
- pages/api/senales-watchlist.js: POST { senales, simbolos } (10 por llamada), velas cerradas de 5 años por velasCerradasDe (el mismo camino que el screener); no guarda nada.
- Comprobación senales-watchlist.js (a mano, en comunes.sh). Comparado aparte con los 168 valores de la Watchlist de Sergi: «Cruce alcista EMA 10/11» da el mismo «hace N velas» que hoy en los 168. Sin pantalla todavía: en la app nada cambia.

## §368 · Señales de la Watchlist, parte 2: la pantalla (10/12)
- SIN CAMBIOS EN LA BASE: las señales van en la tabla de siempre, public.conditions, con type = 'senal' y la señal entera en params (lib/senales/guardadas.js; guardar/encender/borrar por PostgREST con la sesión, como las alertas). Las condiciones viejas (4 tipos propios) se LEEN ya convertidas (senalDeFila → senalDesdeCondicion) y no se tocan; al cambiar una desde la ventana nueva, su fila pasa a 'senal'. «Pérdida 10%» de Sergi (media «MAX», apagada) no tiene equivalente: se queda en la tabla y no sale.
- components/SenalesWatchlist.js: useSenalesWatchlist (tus señales y, para los valores de las listas elegidas, «hace N velas» pedido a /api/senales-watchlist de 10 en 10, 2 a la vez, guardado en memoria por señal y valor; respeta «en qué listas»), PastillasSenales (una por señal con cuántos la cumplen; pulsar = solo esos, del más reciente al más antiguo; doble clic = cambiarla; «＋ Señal»), VentanaSenal (nombre, color, condiciones del catálogo —filas de FilasAlerta con «y además / o bien»; lo puesto en el valor de ejemplo se mira en cada valor— o señal de una estrategia de tarjetas, velas diarias/semanales, parpadeo, listas, «Así se lee», 🗑 Borrar) y ListaSenales (en «⊞ Gestionar», donde estaba el panel viejo).
- pages/index.js: los puntos de colores de siempre, igual por fuera, ahora con las señales (color y parpadeo de la señal; tooltip con la fecha; clic = cambiar la señal); la 🔔 de filtro y su balanceo, con las señales; fuera el aviso «Círculos de condiciones sin calcular · ↻ Calcular» y el cálculo automático viejo de la Watchlist (refreshAlarmStatus queda solo para el panel viejo de alarmas, sin entrada en el menú). WatchlistCondPanel ya no se usa (el archivo se borra más adelante con el resto de la 🔔 vieja). Comprobación nueva senales-pantalla.js.
- Visto en la app con la sesión de Sergi (10/12): al abrir la página las señales se leían antes de que hubiera sesión (salían vacías): ahora, si salen vacías, se releen a los 2, 5 y 10 s, y cada minuto y al volver a la pestaña. Con sus datos: «Cruce alcista EMA 10/11 · 60», puntos con «desde el …», filtro de la pastilla del más reciente al más antiguo, ventana «Nueva señal» (cancelada) y las 5 señales en «⊞ Gestionar › Notificaciones». OJO: el lanzador no recompiló estos cambios sin commit: compilar a mano (npm run build) para mirarlos.

## §369 · Señales de la Watchlist, parte 3: «🔔 Avisarme» (10/12)
- SIN CAMBIOS EN LA BASE. Una señal con avisar = true tiene UNA alerta en public.alertas: ambito 'lista', ambito_id = su lista o '*' (todas tus listas; cabe en el CHECK de alertas_ambito), tipo 'condicion', regla { senal: id, nombre }, despues 'cada_vez' (lib/senales/avisos.js alertaDeSenal / planAviso). La deja al día lib/senales/guardadas.js sincronizaAviso al guardar, borrar o encender/apagar la señal (useSenalesWatchlist). motor.validaAlerta: una alerta de lista con condición necesita regla.senal.
- Pestaña «Alertas»: sale en «De listas y vistas» con ●, «Señal «nombre»», «Todas tus listas» o «Lista «X»», «tras el cierre» y su «Así se lee»; ✎ apagado y pulsar la fila no abre la ventana de alertas (se cambia en la señal: doble clic en su pastilla). 🗑 la quita; vuelve si se guarda otra vez la señal con «Avisarme».
- Comprobador (scripts/alertas/comprobador.js pasadaSenal, dentro de la pasada de patrones: una vez tras el cierre de Nueva York): lee la señal de conditions, sus valores (los de la lista o todos los de tu Watchlist), 5 años de velas de Yahoo (velasYahoo con rango), senalEnValor, avisa de los que EMPIEZAN ese día (hace 0 con la fecha de la vela del SPY; nuevosDeSenal) y no repite lo ya avisado (detalle.avisos con clave = fecha, lista 'senal'); un salto por valor y UNA notificación por señal («Señal · tus listas: N nuevos»). Señal apagada o borrada: nada.
- Ventana «Nueva señal»: casilla «🔔 Avisarme cuando empiece en un valor de mis listas / esa lista» y su frase en «Así se lee»; 🔔 en la pastilla y en la lista de «Gestionar».
- Pruebas a mano en senales-watchlist.js. Ensayo aparte con datos reales (señal «Cruce alcista EMA 10/11», 25 valores, velas de Yahoo hasta el 09/12): cálculo y frase bien; ese día no empezó en ninguno. SIN PROBAR AÚN la pasada de verdad del comprobador (solo corre con la sesión de Nueva York cerrada).

## §370 · El SuperTrend en la ventana «📈 Indicadores» (10/12)
- Pedido por Sergi al crear una señal con el SuperTrend: no estaba entre los indicadores del gráfico. Tipo nuevo supertrend en lib/indicadores.js (10 velas del ATR × 3, colores alcista/bajista, grosor, trazo, valor en la barra) y su cálculo en components/CandleChart.js con la MISMA función que la condición del catálogo y las estrategias (lib/condiciones/indicadores.js supertrend). lightweight-charts no corta una línea: una serie por tramo de la misma tendencia (verde debajo en subidas, roja encima en bajadas) y otra transparente con todos los valores para la barra de arriba. Se busca por «super», «tendencia», «atr» o «stop».
- Pruebas en indicadores-ventana.js. Visto por mí en la app (^GSPC): se dibuja bien; quitado después (los indicadores de Sergi, como estaban).

## §371 · Señales: «Cada valor de la lista» (10/12)
- Pedido por Sergi (captura): el desplegable «de quién» de la ventana de la señal enseñaba el símbolo de ejemplo (AAPL) y parecía que pedía un valor. FilasAlerta acepta textoValor: en la ventana de la señal sale «Cada valor de la lista» (se sigue guardando como «valor»); los índices siguen elegibles. Prueba en senales-pantalla.js.

## §372 · Fuera la 🔔 vieja y cabeceras con ⚙ (10/12)
- Pedido por Sergi: quitar Configuración › Señales y todo lo de las alertas viejas que ya no se usaba. Fuera: la pestaña «🔔 Señales» de Configuración (umbral, caché, popup y las cuatro casillas «Notificar…», que nada leía), la librería de condiciones vieja de Configuración (pestaña «condiciones_NEVER», inalcanzable), el panel lateral «alarms» (sin entrada desde §223), la ventana «Editar alarma», la de «Nueva alarma de precio» (PriceAlarmQuickForm.js, nunca se abría), refreshAlarmStatus y su estado, fetch/upsert/deleteAlarm, los «vistos» viejos (v50_acked_alarms), WatchlistCondPanel.js y pages/api/status.js. La tabla alarms se queda en la base, sin uso (borrarla sería un cambio en la base: con su OK).
- Watchlist: cabecera «SEÑALES» con ⚙ (ventana «Tus señales», también las apagadas: VentanaListaSenales) y ✎ en cada pastilla (abre la señal; el doble clic sigue). Cabecera de los valores: «N valores» y ⚙ (antes «⊞ Gestionar»: abre el mantenimiento de la Watchlist, ya sin «🔔 Notificaciones»). Pruebas en senales-pantalla.js.

## §373 · «Durante N velas seguidas» en las filas (10/12)
- Pedido por Sergi: poder esperar a que una condición lleve N velas seguidas antes de actuar (p. ej. «SMA225 + EMA20» entrando a la 2.ª vela), opcional en cualquier estrategia y APAGADO por defecto. Combinador nuevo { c: 'seguidas', n, de } (lib/condiciones/nucleo.js seguidas: true si las n últimas velas cerradas son true; false si alguna es false; null si falta alguna), en el intérprete, el exportador, validaCond (n entero 2–100), fraseCond y el calentamiento (n − 1 velas más). En el creador: menú «…» de la fila › «Esperar a que lleve varias velas seguidas» (empieza en 2) → «durante [2] velas seguidas ✕» en la fila; no con «solo la vela en que empieza» (cruza). Sin usarlo, cada definición se guarda byte a byte igual. Vale también en las filas de señales, alertas y planes (misma fila).
- Prueba a mano velas-seguidas.js (cierres 10 10 10 11 12 13 9 9 12 13 14 15 8 con SMA 3: sin nada compra el 05 y el 10; con 2, el 06 y el 11; con 4, solo el 13).

## §374 · Retoques pedidos por Sergi al ver §372–§373 (10/12)
- Watchlist: el ⚙ de «SEÑALES» va en la línea del título (las pastillas, debajo) y el de los valores en la línea «N valores» (el orden, en su propia línea). Antes salían en una fila suelta.
- «Retrasar la señal N velas» (antes «durante N velas seguidas»): en pantalla se escribe el RETRASO (1 por defecto = 2 velas seguidas; lo guardado sigue siendo { c: seguidas, n: retraso + 1 }); siempre visible mientras está puesto (« · Retrasar la señal [1] vela ✕»). ARREGLADO: al escribir 1 desaparecía (con el modelo viejo 1 = sin nada) y al borrar la casilla también podía irse; ahora la casilla vacía o mala da error y la opción se queda. Menú «…»: «Retrasar la señal unas velas» / «Quitar el retraso de la señal».
- Creador: la tarjeta «Cómo compro» va justo debajo de «Compro cuando…» (antes, tras «Vendo cuando…»).

## §375 · «Con una orden en el máximo de la vela de la señal», en una línea (10/12)
- Pedido por Sergi: las dos líneas («Compro solo si el precio sube hasta el máximo de las últimas [N] velas» y «Si no llega, la orden…») parecían decir lo mismo y la casilla N no le sirve (ninguna de sus 5 estrategias con esta orden usa otra cosa que 1). Ahora una sola línea: «La orden va en el máximo de la vela de la señal y compra si el precio llega ahí. Cada vela que pasa sin comprar, la orden [no se mueve: sigue en el mismo precio | baja al máximo de la última vela, si es más bajo | sube …]» con su «?» y ejemplo (52 → 51 → compra a 52 o a 51). La casilla N solo sale si una estrategia guardada trae otro número (para verlo y cambiarlo). El motor no cambia (nivel.velas sigue guardado; con 1, igual que siempre): ninguna cifra cambia.

## §376 · Una venta «a la apertura» no vende lo que la orden compra más tarde ese día (10/12)
- Lo destapó el guardián con «SMA225 + EMA20» tras ponerle Sergi la orden en el máximo (y el retraso): con la orden viva varios días, si al cierre de t se cumple una condición de VENTA (p. ej. cierre < SMA 225, que no la cancela), el motor vendía a la apertura de i y la orden compraba después en i: operación «entra y sale el mismo día» que vende antes de comprar. Ahora (lib/editor/interprete.js compradaDentro): si la posición se abrió en i con una orden en un nivel (máximo, ruptura, swing, línea, SuperTrend, límite; también a la apertura por un hueco), las salidas por condición de i no cuentan; si la condición sigue al cierre de i, vende a la apertura de i + 1. Compras «a la apertura» / «al cierre» y la entrada forzada del azar, como siempre.
- Cifras (precios reales, 18 valores, 2016–2025, sin comisiones): solo cambia «SMA225 + EMA20»: 1.397 → 1.384 operaciones (13 pares «compra y venta el mismo día» desaparecen); ej. AAPL: antes 07/05/2024 184,20 → 07/05 183,45 (−0,41 %) y 09/05 183,07 → 25/07 217,13 (+18,60 %); ahora 07/05 184,20 → 25/07 217,13 (+17,88 %). «1 V50 EMA10/11», «23», «23.1», «23.2», «Swings 2/2» y «Tortugas 20/10»: idénticas. Prueba a mano orden-salida.js.

## §377 · La notificación de Windows lleva a lo que saltó (10/12)
- Pedido por Sergi con la captura de la notificación de las 22:00 («Degiro: 2 nuevas «SuperTrend» · tus listas: 1 nuevo»). Tres cambios: 1) al pulsarla, un solo valor → la app en el gráfico de ese valor (?valor=X); varios o ninguno → la pestaña «Alertas» (?alertas=1), con lo que acaba de saltar arriba; las dos abren la Watchlist con la pestaña «Alertas» y el enlace se quita de la barra de direcciones (pages/index.js, destinoDeUrl); 2) botones «Ver X» por valor (como mucho 3) y «Ver todos» si hay más; 3) una notificación por alerta con título claro: «Degiro · 2 a punto: V, MA» (fraseAvisos) y «Señal «SuperTrend» · empieza hoy en FEIM» (fraseAvisoSenal). Lógica pura en lib/alertas/notificacion.js (enlacesAviso, paraNotificar, destinoDeUrl, listaCorta); cada aviso del comprobador lleva simbolos.
- FALLO arreglado: notificacion.ps1 leía la lista con @( | ConvertFrom-Json): en PowerShell 5.1 eso da UN elemento con toda la lista, y con dos avisos salía una sola notificación con los dos títulos juntos (lo de la captura). Ahora ConvertFrom-Json -InputObject y se recorre aviso a aviso. Comprobación alertas-notificacion.js (casos a mano + sintaxis del .ps1). Probado en el PC de Sergi con dos notificaciones «PRUEBA» y en la app con ?valor=FEIM.

## §378 · Screener: filtro «Aguanta la corrección» (10/12)
- Caída del valor desde el último máximo del SPY menos la caída del SPY, en puntos, con segunda casilla «si el SPY cae al menos [3] %» (se guarda con la vista). Cambio en la base: sql/screener_tecnico_aguanta.sql (refFecha y cierreRef en el técnico; con REVERSIÓN; OK de Sergi). Detalle en docs/screener.md §40. Ninguna cifra de planes ni estrategias cambia.

## §379 · «Guardar como lista» del screener funcionaba a medias; desplegable de «Aguanta» con palabras (10/12)
- Visto por Sergi (captura, 412 valores): «Failed to execute json on Response: Unexpected end of JSON input». Causa: al meter los valores en la lista (watchlist_list_members, Prefer return=minimal) la base responde 201 SIN cuerpo y lib/screener/lista.js solo aceptaba el 204 sin cuerpo (el mismo fallo que §346 en las pestañas de planes). La lista se borraba sola (como está previsto) pero los valores nuevos ya se habían añadido a la Watchlist (369 en el grupo «Screener»; al volver a guardar se reutilizan). Arreglo: jsonDe lee el texto y, vacío, da null. La prueba falsa de screener.js ahora responde como la base de verdad (201 sin cuerpo: json() falla).
- «Aguanta la corrección»: el desplegable con palabras (textoAguanta en lib/screener/opciones.js): «Mejor que el SPY», «5 puntos o más mejor que el SPY», «Mejor, o hasta 5 puntos peor», «Peor que el SPY»…; el «?» explica cada una con ejemplo.

## §380 · Screener: duplicar y borrar, dentro de la pestaña activa (11/12)
- Pedido por Sergi (captura): los botones ⧉ y 🗑 de la vista pasan de la derecha de la línea a la pestaña ACTIVA, junto a ✎ (components/ScreenerPanel.js; mismos data-duplicar y data-borrar-vista). Visto por mí en la app: al cambiar de pestaña, los iconos van con la activa.

## §381 · Screener: «Aguanta la corrección» ya no se queda vacío con un día de desfase (11/12)
- Visto por Sergi (captura de la vista «Aguanta caída»: 0 valores). Causa: los precios del SPY de la caché llegaban a un día más que el técnico de las empresas y el filtro exige el mismo día. Ahora se usa el SPY medido hasta el día de cada empresa (lib/screener/tecnico.js tecnicoHasta, lib/screener/datos.js leerReferencias). Detalle y cifras en docs/screener.md §40. Ninguna cifra de planes ni estrategias cambia.

## §382 · Patrón «Rompe el retroceso»: catálogo, Oportunidades, galería y alertas (11/12)
- Regla de la versión 2 del prototipo (bocetos/galeria-setups-fuente/retroceso.js), afinada con Sergi el 11/12 y llevada a la app en lib/condiciones/retroceso.js (puro, con ejemplo numérico): techo P de las 40 velas anteriores (5–40 velas antes), cierre de P sobre la EMA 200, EMA 50 subiendo y P a menos de un 3 % del máximo de 52 semanas; retroceso del 8 al 25 % con el mínimo al menos 8 velas después de P; cierre de t sobre la EMA 200; línea agresiva desde el último máximo más bajo Q (swing 2/2), apoyada en las mechas (0,5 %), la más inclinada; señal = vela verde que cierra sobre la línea, con la línea en o sobre la EMA 50; orden en el máximo de la señal, viva 5 velas, cancelada si pierde el mínimo del retroceso; stop = mínimo de la vela de la señal; riesgo ≤ 12 %.
- Comparada con el prototipo en los 599 valores (desde 06/2023): mismas entradas día a día salvo 25 de junio–agosto de 2024 (arranque distinto de la EMA 200: el prototipo la calculaba aparte).
- Catálogo: «Rompe el retroceso» en «Rupturas» (CONDICIONES_NIVEL.rompeRetroceso; momento «rompe hoy (salta la orden)» / «señal dada, orden puesta»; parámetros retMin, retMax, velasMin, cerca, riesgo, volumen; calentamiento 601).
- «Oportunidades»: 5.º patrón (SETUPS.retroceso, color naranja); «A punto» = señal dada y orden viva; dibujo con la caída del techo al mínimo y la línea de Q a la señal; sin filtro «volumen seco dentro» (no hay caja). DECIDIDO POR MÍ: aquí NO se quita nada por «posible OPA» (riesgo < 3 %): el stop es el mínimo de una vela, la mitad de las entradas tienen menos del 3 % (TGT 25/03/2026: 2,97 %) y una OPA no dibuja un retroceso del 8 al 25 %.
- Galería: ejemplo de libro (señal en la vela 298, salta el 299: entrada 115,20, stop 111,20, riesgo 3,47 %; el «no», con la línea bajo la EMA 50) y casos reales TGT 25/03/2026 y CRL 23/09/2026.
- Alertas de patrones: claveFila `retroceso|<fecha de la señal>`; la casilla sale sola (SETUPS_PATRON); las alertas ya guardadas siguen con los patrones que tenían.
- Comprobación nueva scripts/comprobaciones/retroceso.js (a mano, catálogo y los dos casos reales) en comunes.sh; puestas al día galeria-setups.js y alertas-patrones.js.

## §383 · Oportunidades: pulsar un patrón enseña solo ese; columnas ordenables (11/12)
- Pedido por Sergi (captura): las pastillas de los patrones no filtraban (solo el ⚙ abría sus filtros). Ahora pulsar el NOMBRE de un patrón enseña solo ese en las dos listas y en «Miniaturas» (se pueden marcar varios; «✕ Ver todos» vuelve); no se guarda. El ⚙ sigue abriendo sus filtros.
- Pulsar una cabecera de las tablas ordena por esa columna (números, de más a menos; textos, de la A a la Z); otra vez, al revés; una tercera, el orden de siempre (fuerza relativa y riesgo). Sin dato, al final. ordenaFilas y COLUMNAS_OPOR en components/ScreenerOportunidades.js.
- La línea de arriba («Base ajustada · Taza con asa · Pivote episódico») nombra ya los cinco patrones.
- Comprobación oportunidades-pantalla.js con pulsaciones de pastillas y cabeceras.

## §384 · «Patrones» en el gráfico (ventana «📈 Indicadores») (11/12)
- Indicador nuevo «Patrones (base, taza, bandera, retroceso, pivote)» (lib/indicadores.js CATALOGO_INDICADORES.patrones; cálculo en components/CandleChart.js TIPOS_INDICADOR.patrones con lib/patronesGrafico.js, puro). Dibuja cada patrón que encuentra la app con la MISMA regla que «Oportunidades»: la caja de la base, la «U» y el asa de la taza, el mástil y el canal de la bandera, la caída y la línea del retroceso; ▲ con su nombre el día que rompe (el pivote, solo la ▲); con «Entrada y stop», sus rayas verde y roja 5 velas; si en la última vela hay uno «a punto», ○ con su orden. Se puede apagar cada patrón y elegir cuántos (los 30 más recientes por defecto).
- Nunca mira el futuro: cada patrón se calcula con las velas hasta su día, y en el Replay el gráfico solo tiene las velas hasta hoy.
- CandleChart: las líneas de tipo «marcas» de un indicador van a las marcas de las velas (porDestino.marcas).
- Comprobación nueva scripts/comprobaciones/patrones-grafico.js (libro de la galería, sin futuro con TGT y CRL reales, catálogo y ventana) en comunes.sh.

## §385 · Alertas: la bandeja de la 🔔 de arriba (11/12)
- Boceto bocetos/alertas-patrones.html (pestaña 4, aceptado el 09/12). La 🔔 de arriba (sigue saliendo solo con avisos sin ver, §222) ya no lleva a la pestaña: abre una BANDEJA (BandejaAlertas en components/PanelAlertas.js) con los últimos 30 avisos de todos los valores, los no vistos arriba y en rojo; «Ver» abre el gráfico del valor con la pestaña «Alertas» y lo marca visto; «✓ Todos vistos»; «Gestionar tus alertas ›»; abajo, la última comprobación. Se cierra con Esc, ✕ o pulsando fuera. «Ver» y «Gestionar» pasan por la guardia de Tesis.

## §386 · Alertas: desde el screener y desde una lista de la Watchlist (11/12)
- «🔔 Avisarme de esta vista» en la barra de la vista guardada del screener y una 🔔 en el menú de cada lista de la Watchlist (junto a ✏ y ✕): abren la ventana «Nueva alerta» ya rellena (alertaDeGrupo: vista o lista, los cinco patrones, rompe y a punto, alertas en la entrada).
- Comprobación nueva bandeja-alertas.js en comunes.sh. Visto por mí en la app de Sergi (bandeja con sus avisos; ventana desde el screener, cancelada; 16 listas con su 🔔).

## §387 · Alertas: «Señal de una estrategia» en un valor (12/12)
- En la ventana «Nueva alerta», «Cuándo» ofrece «Señal de una estrategia»: un desplegable con tus estrategias de TARJETAS de velas DIARIAS (las semanales, más adelante: el motor de la señal mira velas diarias). La regla guarda solo { estrategia: id, nombre }: el comprobador lee la estrategia de la base en cada pasada (si la cambias, la alerta la sigue; si la borras, «la estrategia ya no existe» y no salta). La base no cambia (el tipo «estrategia» ya estaba permitido).
- Motor (lib/alertas/motor.js): solo al cierre, con el MISMO cálculo que «Señales de la Watchlist» y el screener (lib/screener/senales.js senalDe): salta el día en que la señal EMPIEZA (hace 0 velas). Con una orden que se decide al cierre, el aviso dice el cierre; con una orden en un nivel (ruptura, swing…), el día en que la estrategia compra y a qué precio. Por defecto «Cada vez» (se rearma al día siguiente si ya no empieza).
- Comprobador: lee las estrategias de esas alertas (solo las de su dueño) y pide toda la historia del símbolo y de los índices que mira la estrategia.
- Comprobación nueva alertas-estrategia.js (velas inventadas, a mano) en comunes.sh. Con precios reales (1 V50 EMA10/11, AAPL y NVDA, últimas 60 velas) salta los mismos días que la Watchlist da «hace 0»: AAPL 04/11 y 08/12/2026, NVDA 21/09/2026.

## §388 · Alertas: «toca un dibujo» desde la barrita de la línea (12/12)
- En la barrita del dibujo elegido de una línea de tendencia, un rayo o una horizontal sale una 🔔 (gris; amarilla si esa línea ya tiene una alerta encendida, y entonces abre esa para cambiarla). Abre «Nueva alerta» con «El precio toca tu línea del gráfico (hoy está en X; avisa al SUBIR/BAJAR)», sin campo de precio.
- Es una alerta «Toca el precio» (tipo toca: la base no cambia) con regla { nivel, sentido, dibujo: id, firma, movida? } (lib/alertas/dibujo.js). En cada pasada el comprobador lee los dibujos del valor (dibujos_grafico) y pone en nivel el precio de la línea en la vela de hoy (las inclinadas, alargadas a los dos lados). Si la línea ya no está, la alerta se apaga sin saltar. Si se ha movido (firma distinta), el sentido se decide otra vez con el precio de ahora y ese día solo cuenta el precio de ahora (como una alerta recién creada).
- No pinta otra línea en el gráfico (la línea es el dibujo). El aviso dice «AAPL tocó tu línea (109,00)».
- Comprobación nueva alertas-dibujo.js (cuentas a mano) en comunes.sh; dibujos-pantalla.js comprueba la 🔔 de la barrita (solo en tendencia, rayo y horizontal; pide la alerta de esa línea). Ensayo del comprobador con las alertas reales de Sergi: sin errores.

## §389 · Borrada la tabla vieja «alarms» (12/12)
- Con el OK de Sergi (12/12). Desde §372 nada la usaba; sus 3 filas (CNL, CRDO, ALAB) ya estaban copiadas en public.alertas desde §215. Nada de la base dependía de ella.
- Copia antes de borrar en backups/alarms_borrada_20261212.json (fuera de git: filas exactas, columnas, restricciones, índices, política y permisos). SQL y REVERSIÓN en sql/alarms_borrar.sql (aplicado en la base local). sql/security_setup.sql y sql/alertas.sql la nombran todavía: son la historia de cómo se montó.
- Con esto las ALERTAS quedan terminadas (partes a–e del boceto bocetos/alertas-patrones.html).

## §390 · Alerta de una línea: «toca» o «cierra al otro lado» (12/12)
- Pedido por Sergi al ver §388 (creía que avisaba al llegar a la punta de la línea). La ventana de la alerta de una línea deja elegir: «El precio TOCA la línea» (el máximo o el mínimo del día llega a ella; lo de §388) o «El precio CIERRA al otro lado de la línea» (ruptura confirmada, solo al cierre). La segunda es una alerta tipo cierra con regla { nivel, lado, dibujo, firma } (lado: encima si la línea está por encima del precio de ahora; si se mueve, se vuelve a decidir). Textos más claros: la línea cuenta alargada y no espera a la punta dibujada.
- lib/alertas/dibujo.js (ladoDibujo, cambiaFormaDibujo); comprobación alertas-dibujo.js ampliada.

## §391 · Alertas: «Un patrón» en un solo valor y desplegables con buscador (12/12)
- Pedido por Sergi: en «Cuándo» de la ventana «Nueva alerta» (con «Solo X») sale «Un patrón (los de «Oportunidades»)», con las mismas casillas que en una lista o una vista (patrones, «se pone a punto» / «ha roto hoy», alerta sola en la entrada). Es una alerta tipo patron con ambito valor (la base ya lo admitía); el comprobador la trata como las de lista y vista, tras el cierre, con una lista de un solo valor (velas diarias).
- NORMA NUEVA de Sergi (12/12): todo desplegable de la app tiene que poder buscar por texto. En la ventana de alertas, la lista o la vista se eligen con el buscador de siempre (components/BuscadorEstrategia.js, que acepta ahora placeholder, etiqueta y dato, y no pinta el título de un grupo vacío).
- Comprobación alertas-patrones.js ampliada.

## §392 · Alertas: estrategias semanales y buscador de estrategias; ARREGLO de la historia de Yahoo (12/12)
- «Señal de una estrategia» admite también las estrategias SEMANALES: se mira con sus velas semanales (hechas con las diarias, semanalesDesdeDiarias) y solo el día en que cierra la semana: el viernes; si el viernes fue festivo, el lunes siguiente (cierreSemanal en lib/alertas/motor.js). El aviso dice «(semanal)» y «Al cierre de la semana». Avisa la semana de la SEÑAL (la compra, si la orden se ejecuta, es la semana siguiente). Con precios reales (23 EMA20 breakouts en AAPL, NVDA, MSFT y META, 10 años): cada compra de la estrategia llega la semana siguiente a un aviso; los avisos de más son señales cuya orden no llegó a ejecutarse.
- La estrategia se elige con el buscador (BuscadorEstrategia), en dos grupos: «Velas diarias» y «Velas semanales». Si la estrategia guardada ya no existe, lo dice en rojo.
- ARREGLO del comprobador (fallo desde §217): para toda la historia pedía a Yahoo range=max con interval=1d, que devuelve velas de 3 MESES. Con eso, la última vela nunca era la de hoy y las alertas «Condición del catálogo» (y las de estrategia) no podían saltar nunca. Ahora pide period1=0 hasta mañana (velas diarias desde el principio).
- Comprobación alertas-estrategia.js ampliada (semana normal y viernes festivo, con fechas reales).

## §393 · Velas semanales en toda la app, parte 1: la prueba contra el azar también para las semanales (15/12)
- Inventario (12/12): el paso 2 (BuilderAzar + lib/pruebaAzar.js) ya admitía velas semanales (botones «Diarias / Semanales», semanas hechas con las diarias; prueba-azar.js lo comprueba), pero quedaban textos y un botón de cuando no las admitía.
- components/BuilderEditor.js: fuera AVISO_SEMANAL_PASO2; con una estrategia semanal, «Guardar y validar ›» ya no sale apagado con el aviso amarillo (funciona igual que con una diaria). El tooltip de «Velas» dice que con ellas salen «Señales en el gráfico», la prueba contra el azar y los planes.
- components/BuilderSenales.js: fuera la línea amarilla «El paso 2 (prueba contra el azar) aún no admite velas semanales.».
- lib/builder/misListas.js: a una semanal sin prueba le toca «Probarla contra el azar», como a una diaria (antes «Usar en un plan» con la nota «solo admite velas diarias», que era falsa).
- Ninguna cifra cambia (solo textos y un botón). Comprobación planes-montaje.js puesta al día (semanal sin prueba = probarla; ya no queda ningún «no admite semanales»).

## §394 · Velas semanales en toda la app, parte 2: el Replay calcula cada estrategia con SUS velas (15/12)
- Antes, «Señal: una estrategia» del Replay calculaba la estrategia con las velas DEL REPLAY: una semanal en un Replay diario daba señales falsas (con precios reales, «23 EMA20 breakouts» en AAPL: 305 operaciones en vez de 56), sin aviso; y una diaria en un Replay semanal, igual al revés.
- lib/replay/senales.js entradasYSalidasEstrategia({ …, intervalo, diarias }): intervalo = las velas del Replay (sin él, las de la estrategia: lo de antes).
  - Semanal en un Replay diario: semanas hechas con las diarias (también las referencias del filtro) y cada operación en su DÍA con enSuDia de los planes (lib/planes/estrategia.js: apertura = 1.ª sesión, un nivel = 1.ª sesión que lo toca, en un hueco la apertura de ese día, «al cierre» = última sesión). La señal de una orden al cierre o a la apertura siguiente se marca en la ÚLTIMA sesión de su semana (cuando se sabe). Con precios reales (AAPL, NVDA, MSFT, 23 EMA20): mismas operaciones que en semanales, cada una en su semana (56, 50 y 57).
  - Diaria en un Replay semanal: se calcula con las diarias del valor (pages/index.js guarda historiaRep.diarias) y cada fecha va a su semana. Sin las diarias, error que lo dice.
- Las líneas de la estrategia (graficoSenal, opción { intervalo, diarias }) se calculan también con sus velas y se llevan a las del Replay sin mirar al futuro (proyectaSeries: cada día, la última semana CERRADA; cada semana, lo de su último día).
- Varios valores (ReplayVarios, senalesVarios con intervalo): la semanal en diarias, igual. La diaria en un Replay semanal de varios valores no tiene las diarias: se queda sin señales (pendiente, si hace falta).
- Comprobación replay-senales.js ampliada (velas inventadas con su cuenta a mano). Ninguna cifra de planes, Backtesting ni paso 2 cambia; sí las marcas del Replay cuando la estrategia y el gráfico tienen velas distintas.

## §395 · La barra de arriba del gráfico, con color, y la fila de velas de la estrategia (15/12)
- DECISIÓN DE SERGI (15/12): las velas de una estrategia son las de POR DEFECTO; en cualquier sección se puede ver y ejecutar con otras, y la app tiene que dejarlo claro. Boceto bocetos/velas-por-defecto.html: «la mezcla» (★ en la fila de velas donde la hay; pastilla junto al nombre donde no) y la barra «Con color», con el orden de TradingView.
- components/BarraGrafico.js: FilaVelas (15m 1h 4h D W M; 15m, 1h, 4h y M apagadas con «llegará más adelante»; ★ = las velas por defecto de la estrategia; la elegida en AZUL si son las suyas o no tiene, en ÁMBAR si son otras, con su ayuda) y BotonBarra (Indicadores morado, Alerta ámbar, Replay cian).
- pages/index.js: en las dos barras de arriba (normal y pantalla completa), tras el valor: la fila de velas (★ de la estrategia activa; cambia las velas del gráfico como el antiguo D/W, con su pregunta si hay un Replay abierto), «Indicadores» y «Alerta» (nuevo: abre «Nueva alerta» del valor). Fuera el distintivo D/W de la derecha.
- Replay: con una estrategia como señal, «calcular con» y su fila de velas (★ en las suyas). Por defecto, sus velas (§394); con otras, en ámbar (la estrategia no se toca). components/Replay.js: BotonReplay con el estilo nuevo.
- Comprobado en la app con la sesión de Sergi: estrategia activa diaria → D★ en azul; W → ámbar con su ayuda; Replay de ^GSPC con «23 EMA20 breakouts»: W★ 85 entradas · 72 salidas, D (ámbar) 480 · 377. Comprobación nueva barra-grafico.js; replay-grafico.js puesta al día. Ninguna cifra cambia.
- Siguiente: «Sin velas por defecto» como opción de la estrategia y la pastilla donde no hay fila (listas, alertas, Señales de la Watchlist, screener).

## §396 — La estrategia activa en la barra del gráfico, cifras de la vela dentro y Replay sin repetidos (V9.1462)
Pedido por Sergi al ver la §395 (captura de BTC-USD y del Backtest de un valor; boceto bocetos/barra-estrategia.html).
- components/BarraGrafico.js: DesplegableBuscador (botón + lista con buscador sin mayúsculas ni acentos, ✕ para limpiar, Esc cierra, Enter elige la primera; la lista va por portal a document.body en posición fija, para que no la recorte la barra ni la tape el gráfico) y filtraOpciones.
- Estrategia activa: botón verde con su nombre en las dos barras del gráfico (Watchlist, Risk Mgmt y Backtest de un valor, que comparten la barra), a la izquierda de «Indicadores»; lista «De tarjetas» y «De código», con sus velas por defecto. FUERA el selector de la cabecera de arriba del todo y la segunda copia del nombre en la barra. Optimización ya tiene su propio selector de estrategia.
- Cifras de la vela (O H L C y %): dentro del gráfico, arriba a la izquierda, justo bajo la barra (CandleChart sin externalLegendRef; la cajita solo se ve con el ratón sobre una vela). La lista de indicadores baja lo mismo.
- El gráfico llena el alto (height 100 % del contenedor en vez de 100vh − 64 px): «EQUITY» ya no asoma; se ve bajando.
- Replay: no sale el botón de la estrategia activa (el Replay no la usa). La única estrategia es la «Señal», en su barra de abajo, con buscador (grupos Condición / Estrategias). Fuera «calcular con» y «📈 Indicadores» de esa barra: mandan la fila de velas y «Indicadores» de arriba; la ★ de la fila marca las velas por defecto de la estrategia de la señal y la estrategia se calcula con las velas del gráfico (ámbar si no son las suyas). Se deja de ver una semanal situada día a día en un Replay diario (§394): si hace falta, vuelve como opción.
- Comprobado en la app con la sesión de Sergi (1900×930): el gráfico acaba en el borde (930/930); cifras de la vela completas bajo la barra; el buscador del botón filtra «linea» → «Línea bajista + EMA10»; Backtest de un valor con el mismo botón; Replay de ^GSPC con «23 EMA20 breakouts» desde el buscador: W★ en azul, 85 entradas · 72 salidas, sin botón de estrategia activa ni «calcular con». barra-grafico.js puesta al día (19). Ninguna cifra cambia.

## §397 — La señal del Replay se ve entera; «Sin velas por defecto» y la pastilla de velas (V9.1463)
- Arreglo pedido por Sergi (captura): la lista de la «Señal» del Replay se abría por debajo de la pantalla. DesplegableBuscador abre la lista debajo del botón si cabe y, si no, hacia ARRIBA (sitioLista; nunca se sale por la derecha). En la lista de la señal, las estrategias ya no repiten «Estrategia «…»» (van en su grupo).
- «Velas» del creador con tercera opción «Sin velas por defecto»: guarda params.sinVelas = true con intervalo 'diario', así que para CALCULAR (señales del creador, prueba contra el azar, planes, ranking) sigue siendo diaria y ninguna cifra cambia. velasPorDefecto(estrategia) (lib/condicionesSimulacion.js) da 'diario' | 'semanal' | null; se usa para enseñarlo: sin ★ en la fila de velas, y al elegirla como estrategia activa el gráfico se queda con sus velas. No cuenta en la huella de la regla (no crea «versión 2»).
- PastillaVelas (components/BarraGrafico.js): gris = sus velas; ámbar = otras («Diarias · la suya: semanales»); raya de puntos = sin velas por defecto. Columna «Velas» en la lista de Estrategias, con su «?». En el plan, una estrategia sin velas por defecto ya no dice «Diarias · las de la estrategia».
- Las pastillas de alertas, Señales de la Watchlist y screener van con su selector de velas (siguiente paso), cuando allí se puedan elegir.
- Comprobado en la app (1900×930): la lista de la señal, de 508 a 888 px sobre el botón (892); la columna «Velas» (23 EMA20 → Semanales, el resto Diarias); «Sin velas por defecto» en «Swings 2/2» y «Descartar cambios» lo deja como estaba. barra-grafico.js (+8) y planes-montaje.js (columna nueva) al día.

## §398 — Velas por defecto con la fila del gráfico y pastilla legible en claro (V9.1464)
Pedido por Sergi al ver la §397 (captura de la lista de Estrategias en claro).
- El creador elige las velas POR DEFECTO con SelectorVelasDefecto (components/BarraGrafico.js): la misma fila del gráfico (15m 1h 4h D W M; 15m, 1h, 4h y M apagadas hasta que existan) + botón «Sin velas por defecto» (params.sinVelas, calcula en diarias). Sin ★: lo que se elige ES lo de por defecto. Fuera el desplegable «Velas diarias / semanales».
- Fila de velas y pastilla con los colores del tono del Builder (variables --bd-…): en claro se leían mal. Fuera del Builder (la barra del gráfico) siguen los de siempre.
- Comprobado en la app: lista de Estrategias legible en claro y en oscuro; «23 EMA20 breakouts» con W en azul y «Sin velas por defecto» al lado; tono de Sergi dejado en oscuro. barra-grafico.js (+2). Ninguna cifra cambia.

## §399 — Elegir las velas en las alertas, las Señales de la Watchlist y el screener (V9.1465)
Decisión de Sergi del 15/12: las velas de una estrategia son solo las de POR DEFECTO; en cada sitio se puede calcular con otras.
- Pieza común nueva en lib/screener/senales.js: senalConVelas({ def, params, velas, referencias, intervalo, ultimaCerrada }). Con 'diario' = senalDe tal cual. Con 'semanal': semanas CERRADAS hechas con las diarias (semanalesDesdeDiarias, como el paso 1 y los planes); la última semana cuenta si su última sesión es un viernes (corteSemanal); si no (semana a medias o viernes festivo), se usa la anterior hasta que llega una sesión de la semana siguiente. «hace» cuenta semanas y la fecha es la ÚLTIMA SESIÓN de esa semana (no el lunes). senalDe acepta intervalo para el calentamiento (suelo semanal 60).
- Alertas «Señal de una estrategia»: regla.velas ('diario' | 'semanal'; sin ella, las de la estrategia; sin velas por defecto, diarias). En la ventana, «Con qué velas» = la fila del gráfico con ★ en las suyas y ámbar si son otras; elegir las suyas guarda «las de la estrategia». El comprobador usa senalConVelas (con semanales, solo el día en que cierra la semana: cierreSemanal, como §392). Resumen («· semanales») y «Así se lee» dicen las velas.
- Señales de la Watchlist: la señal de una estrategia ya admite «semanales» (antes solo diarias). Al elegir la estrategia salen sus velas por defecto; la fila de velas con ★. La estrategia se elige con buscador (BuscadorEstrategia), no con un desplegable (norma del 12/12).
- Screener «Da señal de compra con…»: entran también las estrategias semanales; tercera casilla «… con velas» (fila mini con ★); la vista guarda filtros.senal.velas (null = las de la estrategia; vistas viejas, null). /api/screener-senales acepta intervalo ('diario' | 'semanal'; sin él, las de la estrategia). La clave de los resultados en memoria lleva las velas. Estrategia con buscador (vacía = filtro apagado).
- Ninguna cifra cambia: sin elegir velas todo calcula como antes (lo de siempre era diario, y una alerta semanal da lo mismo que en §392). Lo que cambia: se pueden pedir semanales donde antes no se podía.
- Pruebas: alertas-estrategia.js (+16: diaria mirada en semanales = semanal, viernes festivo, semanal mirada en diarias, corteSemanal, senalConVelas, ventana), senales-watchlist.js (+4), senales-pantalla.js (buscador y fila), screener.js (+4), screener-senales.js (semanal válida, mensual no).

## §400 — Los patrones en el gráfico semanal (V9.1466)
Parte 4 de «velas semanales en toda la app».
- Indicador «Patrones» con el gráfico en SEMANALES: los patrones se buscan en las velas DIARIAS (sus reglas están pensadas para diarias: «máximo de 52 semanas» = 252 velas) y se dibujan en su semana: lib/patronesGrafico.js patronesDelGraficoSemanal(semanales, diarias, op). Cada fecha pasa al lunes de su semana; una raya que empieza y acaba en la misma semana no se dibuja; lo que cae fuera de las semanas del gráfico, tampoco. Solo cuentan las diarias hasta la última semana del gráfico (en el Replay, nunca el futuro).
- Las diarias: en el Replay, las de su historia (historiaRep.diarias); fuera, se piden una vez a /api/velas, solo con el gráfico en semanales y «Patrones» encendido (pages/index.js diariasPatrones → prop diariasPatrones de CandleChart → ctx de calculaIndicadoresUsuario). Sin la prop, todo igual que antes.
- En el creador, una estrategia SEMANAL que usa un patrón del catálogo (patronesDeRegla) enseña «⚠ base ajustada…: pensado para velas diarias» junto a las velas (tooltip con el porqué). No impide nada.
- Ninguna cifra cambia. Prueba: patrones-grafico.js (+5; TGT semanal: ▲ «Retroceso» en la semana del 23/03/2026).

## §401 — Arreglo: el buscador de «Da señal de compra con…» deja escribir con el filtro apagado (V9.1467)
Visto por mí al comprobar §399 en la app: con el filtro apagado, la casilla se quedaba vacía al escribir (su texto era '' mientras estuviera apagado). Ahora guarda lo escrito siempre; al apagarlo o cambiar de vista se vacía. Prueba en screener.js. Comprobado además en la app (16/12): filtro con «23 EMA20 breakouts» (W ★, 30 calculados, última semana cerrada 11/12) y con D (ámbar, última vela 15/12); ventana «Nueva alerta» y «Nueva señal» con «Con qué velas»; barra del gráfico y botón de la estrategia activa con buscador; patrones en el gráfico semanal (^GSPC, cajas y ▲ «Base» en su semana); aviso de patrones en una estrategia semanal. Todo descartado sin guardar.

## §402 — La orden y el stop del patrón en las estrategias: el motor (V9.1468)
Punto 2a de PATRONES (opción A, elegida por Sergi el 17/12). Sin pantalla todavía (va en el commit siguiente).
- lib/condiciones/patronOrden.js: PATRONES_ORDEN (base ajustada, taza con asa, bandera alcista, rompe el retroceso, pivote episódico), filaPatron (la primera fila de patrón de la señal), quitaPatron y nivelesPatron(velas, c, p) = { alCierre, rompe[i]: { entrada, stop }, marca[t] } con el MISMO detalle de las condiciones (los días de compra son los de «Han roto hoy» de «Oportunidades»).
- Orden nueva { tipo: 'patron' } (lib/editor/interprete.js): compra el día en que el patrón rompe, a su nivel (techo de la caja, asa, línea de la bandera, máximo de la vela de la señal del retroceso) o a la apertura si abre ya por encima. La fila del patrón decide el día y sale de la señal ({ c: 'cierto' }); las demás filas (filtros) se miran al cierre de la víspera, como con las otras órdenes en un nivel. Pivote episódico: compra al CIERRE del día del hueco (las filas, al cierre de ese día). No se cancela. Ejemplo: caja con techo 108 € y suelo 100 €; abre a 107,50 € y llega a 110 € → compra a 108 €, stop 100 €, riesgo 7,4 % (antes, a la apertura del día siguiente).
- Stop nuevo { tipo: 'patron' }: el del patrón (suelo de la caja o del asa, mínimo de la bandera, mínimo de la vela de la señal del retroceso, mínimo del día del pivote), fijo. Con la orden del patrón, el de su ruptura; con otra orden, el que se ve al cierre de la vela de la señal (sin patrón ese día: sin stop). Con el azar del paso 2 (entradas forzadas), el del día anterior a la compra si lo hay.
- definicion.js: los dos tipos, validación (necesitan un patrón en la señal; la orden no se cancela) y frases. screener («Da señal de compra con…»): ORDENES_NIVEL con 'patron' (dice el día en que compró). exporta.js: no se exporta a code_js.
- Ninguna cifra cambia: ninguna estrategia ni plan usa las dos piezas, y sin ellas el intérprete hace lo mismo (la señal es la misma serie).
- Prueba nueva orden-patron.js (en comunes.sh): ejemplos de libro de los 5 patrones con la cuenta a mano (entrada = max(apertura, nivel), stop del patrón), filtros de la víspera, stop del patrón con la compra a la apertura, validación y reales: TGT 25/03/2026 117,50 € / stop 114,01 €, CRL 23/09/2026 290,11 € / 277,41 €, VCEL 24/11/2026 60,09 € / 55,60 € (y el screener dice «hace 0 velas»).

## §403 — La orden y el stop del patrón en el creador (V9.1469)
Segunda parte del punto 2a de PATRONES (motor en §402).
- «Cómo compro»: opción «En la entrada del patrón: el día en que rompe, a su nivel» (TIPOS_ORDEN modo 'patron'; leeOrden / ponModoOrden; quita la cancelación). Bloque con su frase, «?» con el ejemplo de la base (techo 108 €, suelo 100 € → compra a 108 €, riesgo 7,4 %) y aviso rojo si no hay patrón en «Compro cuando…» (faltaPatronOrden; cuenta como error y no deja guardar).
- «Stop de pérdidas»: opción «En el stop del patrón» (TIPOS_STOP 'patron', sin números; lib/editor/piezas.js CAMPOS_STOP.patron = {}, con historialAlEntrar como los demás fijos). Sin patrón en la señal, en rojo (erroresProteccion).
- Frases: fraseCompra («Compro en la entrada del patrón (base ajustada)…»), fraseStopTarjeta, comoEntra (lib/builder/entraSale.js), lineaEjecucion y el dibujo de la regla (BuilderDibujo: rombo «¿Rompe el patrón?»).
- No entra en «Probar cómo compro» de la Optimización (MODOS_ORDEN), porque solo vale con un patrón en la señal.
- Ninguna cifra cambia. Prueba: orden-patron.js (+9: lectura y escritura de la orden, desplegables, avisos, stop nuevo válido, frases) y catalogo.js (7 opciones de «Cómo compro» y 12 stops).

## §404 — Patrón «Triángulo o cuña alcista»: catálogo, Oportunidades, galería, gráfico, alertas y orden del patrón (V9.1470)
Afinado con Sergi el 16/12 (prototipo bocetos/galeria-setups-fuente/triangulo.js, versión 3; candidatas en bocetos/triangulos-candidatas.html). Sus nueve casos buenos (fecha de la señal → compra): ULTA 08/10 → 09/10/2026, TDY 03/08 → 04/08, COO 03/08 → 05/08, EBAY 24/06 → 29/06, MSFT 25/09 → 29/09, PH 03/08 → 04/08, KEYS 15/01 → 21/01, FFIV 03/03 → 04/03 y CSCO 09/07 → 10/07/2026.
- lib/condiciones/triangulo.js (puro; regla entera y ejemplo en su cabecera): figura con la REGLA COMÚN DE LÍNEAS (techo P de 15 a 60 velas antes sin mechas por encima; línea de arriba desde P; la de abajo une dos mínimos; ≥ 3 velas entre apoyos; margen 0,5 %); tipo por la pendiente (umbral 0,1 %/vela): triángulo ascendente, simétrico o cuña descendente; se juntan (alto final ≤ 60 % del inicial); alto inicial entre un 5 % y un 25 % del techo; ceñidas (35 %) y ≥ 2 toques arriba y abajo; cierre sobre la EMA 50, que sube (más alta que 20 velas antes).
- SEÑAL (decisión de Sergi): la vela que CIERRA sobre la línea de arriba (un pinchazo con la mecha no vale). ORDEN (decisión de Sergi, con sus capturas de MSFT y EBAY): orden stop de compra en el máximo de esa vela; cada vela que no la toca la BAJA a su máximo si es más bajo; compra al tocarla (o a la apertura si abre por encima). Se cancela si una vela cierra bajo la EMA 50 o toca el stop; NO caduca (Sergi no quiere límite de velas). Mientras la orden vive no se busca otra señal en el valor. STOP: el último mínimo apoyado en la línea de abajo. Riesgo ≤ 8 % desde el precio de compra.
- Catálogo: condición trianguloAlcista en «Rupturas» («compra hoy (salta la orden)» / «señal dada, orden puesta»; «Qué figura»: cualquiera / ascendente / simétrico / cuña; techo de N a M velas antes; alto mínimo; riesgo; volumen el día que salta, 0 = no se mira). Calentamiento 240 + velas máximas del techo.
- «En la entrada del patrón» y «En el stop del patrón» (§402–403) lo usan sin más (PATRONES_ORDEN): compran el día en que salta la orden, a su precio.
- «Oportunidades»: 6.º patrón (rosa), «A punto» = señal dada con la orden viva (a su nivel de hoy, ya bajada), «Han roto hoy» = ha saltado. Sin quitar por «posible OPA» (la figura mide al menos un 5 %). Filtros ⚙ con volumen al romper y volumen seco dentro (el de la figura). Ficha con sus dos líneas.
- Galería: ejemplo de libro dibujado vela a vela (triángulo ascendente: señal en la vela 175, la orden baja de 101,60 a 101,40 y compra en la 177, stop 97,98, riesgo 3,4 %); su «no» pincha la línea con la mecha y cierra por debajo. Casos reales: los nueve buenos en su día de compra y TDY 31/07/2026 (solo pinchó). Sale de «llegarán» «Cuña / triángulo».
- Gráfico (indicador «Patrones»): sus dos líneas del techo a la señal y ▲ «Triángulo» el día que compra. Alertas de patrones: setup 'triangulo', clave por la vela de la señal (la hija «toca» sigue a la orden cuando baja).
- Comprobación nueva triangulo.js (cuentas a mano con el libro, cancelaciones, hueco, tipo, volumen, Oportunidades, alertas, gráfico, orden del patrón, catálogo y los diez casos reales) en comunes.sh; galeria-setups.js (6 patrones y 7 «llegarán»), alertas-patrones.js y bandeja-alertas.js (seis patrones) puestas al día. Ninguna cifra cambia: ninguna estrategia ni plan usa el patrón.

## §405 — Arreglo: aviso falso «Faltan velas» al pasar de W a D (V9.1471)
Visto por Sergi (captura de TQQQ el 16/12: «los precios de TQQQ llegan hasta el 14/12/2026», con las velas guardadas hasta el 15/12). En el momento de cambiar de velas semanales a diarias, el gráfico aún enseña el resultado semanal (su última vela lleva la fecha de su LUNES, 14/12) mientras el aviso (lib/avisoFechaFinal.js) ya lo comparaba como diario con la última sesión esperada (15/12). Ahora el resultado guarda con qué velas se calculó (result._intervalo, en `run` de pages/index.js) y el aviso usa esas; mientras llega el cálculo nuevo (velas elegidas ≠ las del resultado) no avisa. Ninguna cifra cambia.

## §406 — Patrón «Cambio de estructura alcista»: catálogo, Oportunidades, galería, gráfico, alertas y orden del patrón (V9.1472)
Afinado con Sergi el 16/12 (prototipo bocetos/galeria-setups-fuente/estructura.js; candidatas en bocetos/estructura-candidatas.html). Sus casos buenos: COO (señal 16/10, compra 19/10/2026) y ODFL (25/03 → 26/03/2026). Decisiones suyas: swings de 3 velas y SIN filtro de EMA. El «swing roto» suelto ya existía en el catálogo («El cierre supera el último máximo de swing»).
- lib/condiciones/estructura.js (puro; regla y ejemplo en su cabecera): swings de R velas (se conocen R velas después); BAJADA: máximo A, mínimo más bajo X (más bajo que el último mínimo antes de A; de A a X al menos un 8 %), máximo más bajo B; GIRO: después de B, el último mínimo Y más alto que X; SEÑAL: la primera vela que CIERRA sobre el máximo de B. Orden como en el triángulo (§404): en el máximo de la señal, baja con cada vela de máximo más bajo, se cancela si toca el stop, sin caducidad. STOP: el mínimo de Y; riesgo ≤ 8 %. Mismas compras que el prototipo en 273 de 274 de los 599 valores (la otra, ICE 12/2024, por dónde empieza a mirar cada uno).
- Catálogo «Rupturas» (cambioEstructura: momento, swings, bajada mínima, riesgo, volumen); «En la entrada / En el stop del patrón»; 7.º patrón de «Oportunidades» (verde lima; sin «volumen seco dentro»; sin quitar por «posible OPA»); galería (libro en tramos rectos: señal en la 97, la orden baja de 101,50 a 101,10, compra en la 99, stop 94,40, riesgo 6,6 %; su «no» cierra bajo el nivel; casos COO y ODFL; sale de «llegarán» «Swing roto / cambio de estructura»); indicador «Patrones» (el zigzag y el nivel roto); alertas (clave por la vela de la señal).
- Comprobación nueva estructura.js en comunes.sh; galeria-setups.js (7 patrones, 6 «llegarán»), alertas-patrones.js y bandeja-alertas.js (siete patrones) puestas al día. Ninguna cifra cambia.

## §407 — Patrón «Base plana larga»: catálogo, Oportunidades, galería, gráfico, alertas y orden del patrón (V9.1473)
Afinado con Sergi el 18/12 (prototipo bocetos/galeria-setups-fuente/baseplana.js con toques 5 y arriba 55 %; candidatas en bocetos/baseplana-candidatas.html). Sus casos buenos (fecha de la COMPRA): CASY 09/01/2026, MS 21/05/2026, PNW 26/06/2026, AIZ 30/10/2026, HAS 17/12/2025, ECL 27/01/2026, GS 22/05/2026 y NSC 13/07/2026; no valen MCO 06/01/2026, GL 19/05/2026 (toques poco claros), OMC 27/08/2026 ni DIS 29/10/2026 (base en el fondo).
- lib/condiciones/baseplana.js (puro; regla y ejemplo en su cabecera): base de 30 a 120 velas que acaba la víspera (la más larga que valga), empieza en un máximo a menos de un 3 % del techo; al menos 5 toques (máximos de swing 2/2 a menos de un 3 % del techo, separados ≥ 5 velas); hondo 8–25 %; ≥ 55 % de los cierres en la mitad de arriba; subida previa ≥ 20 % (techo frente al mínimo de las 120 velas antes); techo a menos de un 5 % del máximo de 52 semanas; las 10 últimas velas en la mitad de arriba. SEÑAL: la vela cierra sobre el techo (la víspera no) y sobre su EMA 50. Orden como en el triángulo (§404): en el máximo de la señal, baja con cada vela de máximo más bajo, se cancela si cierra bajo la EMA 50 o toca el stop, sin caducidad. STOP: el mínimo de las 10 últimas velas de la base; riesgo ≤ 8 %. Mismas compras que el prototipo en los 599 valores desde 2016: 905 de 905.
- Catálogo «Rupturas» (basePlanaLarga: momento, velas mínimas y máximas, toques, hondo mínimo y máximo, riesgo, volumen); «En la entrada / En el stop del patrón»; 8.º patrón de «Oportunidades» (marrón claro; la fila lleva `caja` = la base entera, con «volumen seco dentro»; sin quitar por «posible OPA»: una base de un 8 % de hondo no la dibuja una OPA; HAS sale con 2,8 % de riesgo); galería (libro en tramos rectos: base 138–232 de 95 velas con techo 100, fondo 88,40 y 7 toques, señal en la 233, la orden baja de 101,50 a 101,10, compra en la 235, stop 96,77, riesgo 4,3 %; su «no» con solo 3 toques; los 12 casos; sale de «llegarán»); indicador «Patrones» (la caja de la base y el techo discontinuo hasta la señal); alertas (clave por la vela de la señal).
- Visto al medir (sin cambiar, para decidir con Sergi): en 158 de las 905 compras ya hubo otra señal dentro de la misma base (a veces el día después de comprar, con la vela de la compra como techo nuevo). El prototipo hace lo mismo.
- Comprobación nueva baseplana.js en comunes.sh (a mano, ficha y los 12 casos reales); galeria-setups.js (8 patrones, 5 «llegarán»), alertas-patrones.js y bandeja-alertas.js (ocho patrones) puestas al día. Ninguna cifra cambia.

## §408 — «Base plana larga»: cada base rompe una vez (V9.1474)
Decisión de Sergi del 18/12 (opción A), tras ver en §407 que en 158 de las 905 compras la misma base volvía a dar señal poco después de comprar (al día siguiente, la caja de siempre con la vela de la compra como techo nuevo; p. ej. AAPL, señales el 09/01, 17/01 y 25/01/2017 sobre una sola base). Ahora, cuando la orden de una señal SALTA, la base siguiente tiene que empezar después de la vela de esa señal (al menos 30 velas nuevas, con sus 5 toques y lo demás). Si la orden se CANCELA, la base sigue viva: NSC dio una señal el 27/05/2026 que se canceló y la ruptura buena llegó el 10/07 (caso de Sergi; con «cualquier señal gasta la base» se perdía).
- Cifras: en los 599 valores desde 2016, 756 compras (antes 905; las 756 son las mismas del prototipo, ninguna nueva). Los 12 casos de Sergi siguen igual. Ninguna estrategia ni plan guardado usa este patrón.
- lib/condiciones/baseplana.js (buscaBase con `desde`); prueba nueva en baseplana.js (la 236 del libro con la 235 de máximo 102 ya no da otra señal).

## §409 — Patrón «VCP»: catálogo, Oportunidades, galería, gráfico, alertas y orden del patrón (V9.1475)
Condición nueva en «Rupturas» (lib/condiciones/vcp.js, con la regla entera y un ejemplo numérico), afinada con Sergi el 18/12 en cuatro versiones del prototipo (bocetos/galeria-setups-fuente/vcp.js, fuera de git) con las normas de su vídeo (subida fuerte antes, SMA 200 subiendo, caídas que se reducen más o menos a la mitad, pivote con volumen). En internet no se encontraron VCP reales con fecha comprobables: los casos son los de Sergi (RMD 10/06/2021, APH 25/10/2024, MA 24/02/2021, fechas de compra).
- Regla: tras subir al menos un 30 % y a menos de un 10 % del máximo de 52 semanas, con el cierre sobre la EMA 50 y sobre la SMA 200 (que sube frente a 20 velas antes), una base de 20 a 120 velas con al menos 2 CONTRACCIONES. Se cuentan por zigzag (un giro cuenta si recorre al menos un 2,5 %); un rebote dentro de una caída se junta con ella y una pausa en la subida (más pequeña que la siguiente y con techo más bajo) se quita. Fallo de la versión 3 corregido así: tras el mínimo más hondo cogía el máximo más alto de lo que quedaba y se comía contracciones. Cada contracción dura al menos 5 velas, su techo es un máximo de swing 2/2, la primera cae de un 12 a un 40 %, cada una entre 0,25 y 0,7 veces la anterior, la última como mucho un 8 %, los techos a menos de un 10 % del primero.
- Pivote = el techo de la última contracción. Señal = vela que cierra sobre el pivote (la víspera no) y sobre la EMA 50, con volumen de al menos 1,3 veces su media de 50 velas (parámetro, 0 = no se mira; decisión de Sergi: exigir volumen). Orden de Sergi (en el máximo de la señal, baja con cada vela de máximo más bajo, se cancela bajo la EMA 50 o al tocar el stop). Stop = el mínimo de la última contracción; riesgo como mucho un 8 %. Cada base rompe una vez (como §408).
- Medido en los 599 valores (2019–2026): 127 compras con el prototipo, unas 16 al año. La app da 141 de 144 iguales desde 2017; las 3 que faltan tienen días con volumen 0 en las 50 sesiones antes de la señal (la app no mide el volumen con huecos, como la base plana).
- Dónde sale: catálogo, «En la entrada / En el stop del patrón», 9.º patrón de «Oportunidades» (color '#56d4dd', con el zigzag dibujado y el pivote; el gráfico enseña ~90 velas antes de la base para ver la subida), galería (ejemplo de libro −20 → −10 → −5 % con el volumen secándose: compra a 98, stop 92,15, riesgo 6,0 %; el «no» es la misma forma sin volumen), indicador «Patrones» y alertas. Sin quitar por «posible OPA».
- Galería: los casos de hace más de unos 4 años piden sus velas desde 3 años antes de su fecha (desdeCaso en components/ScreenerGaleria.js; velasDe y leerVelasGrafico con `desde`); antes solo había 5 años y RMD y MA (2021) no se podían ver.
- Fuera de LLEGARAN el VCP y la «Base semanal» (decisión de Sergi del 18/12: será la base ajustada o la plana buscadas en velas semanales, cuando los patrones vayan en todas las temporalidades).
- Comprobación nueva scripts/comprobaciones/vcp.js (en comunes.sh): ejemplo de libro a mano, variaciones, zigzag, Oportunidades, alertas, gráfico, orden del patrón y los 3 casos reales. Ninguna cifra cambia.

## §410 — Velas pequeñas, parte 1: tabla de velas de horas (sin pantalla)
- Tablas nuevas public.precios_intradia (simbolo, intervalo '15m' | '1h', ts = inicio de la vela en UTC, OHLC, volumen) y public.precios_intradia_simbolos (rango, revisado, recargado, ajustado_en), con guardar_velas_intradia (única vía de escritura: sesión o clave de servicio; velas CERRADAS, finitas, sin repetidas, máx. 20.000), leer_velas_intradia (por columnas, ts en segundos UTC) y ajustar_split_intradia (precio ÷ factor, volumen × factor; ajustado_en evita aplicarlo dos veces). sql/precios_intradia.sql con REVERSIÓN; aplicada en LOCAL el 20/12/2026 con el OK de Sergi, tras `npm run backup`.
- Por qué: Yahoo solo da 60 días de 15 min y ~730 días de bolsa de 1 h (medido el 19/12; boceto bocetos/velas-pequenas.html, decisiones de Sergi del 20/12). Las de 4 h se juntan de las de 1 h (15:30–19:30 y 19:30–22:00 hora de España) y las mensuales de las diarias: no se guardan.
- Comprobado en una transacción que se deshace (2 velas, split 4:1, lectura) y con roles: anon no lee, authenticated no escribe directamente, la función rechaza velas sin cerrar y peticiones sin sesión. La app aún no la usa: ninguna cifra cambia. Sin comunes.sh (solo SQL y documentación).

## §411 — Velas pequeñas, parte 2: la tarea de cada noche guarda las velas de 15 min y 1 hora (sin pantalla)
- scripts/alertas/velasHoras.js (pasadaVelas): una vez por sesión de Nueva York ya cerrada del todo (su final + 1 hora, para que también haya cerrado su última vela de 1 h; con la tarea L–V 9:00–23:00 cada 15 min, la de las 23:00 o la de la mañana siguiente), para los valores de la Watchlist (de todos los usuarios) y los de las alertas encendidas de un valor, en 15 min y 1 h: pide a Yahoo desde un día antes de la última vela guardada (o, sin nada, todo lo que deja: range=60d / range=730d, que Yahoo cuenta en días de BOLSA; con period1 da solo 2 años de 1 h), ajusta lo guardado si hay un split nuevo (ajustar_split_intradia) y guarda las velas cerradas (guardar_velas_intradia, con la clave de servicio local). Estado en Documentos\TradingSimulator_alertas\_velas.json. Suelto: `node scripts/alertas/velasHoras.js [--solo X,Y] [--forzar] [--desde-cero] [--ensayo]`.
- La lanza el comprobador de las alertas al final de cada pasada (también sin alertas encendidas; no en ensayo ni con precios inventados); sus fallos no tocan las alertas.
- lib/velasHoras.js (puro): filasDeYahoo (precios finitos, horario normal de su bolsa —en su hora, con el verano y con tramos que cruzan la medianoche, como los futuros; cripto sin filtro—, solo velas cerradas, sin repetidas; fuera la «vela» de cierre que Yahoo añade al final de la sesión), splitsDe / splitsPorAplicar, periodoPeticion, ultimaSesionCerrada. Comprobación nueva scripts/comprobaciones/velas-horas.js (a mano, en comunes.sh).
- Primera carga hecha el 20/12/2026 (velas desde el 24/01/2024 en 1 h y 60 días de bolsa en 15 min). La app aún no las usa: ninguna cifra cambia.

## §412 — Velas pequeñas, parte 3: la ruta de las velas de horas para el gráfico (sin pantalla)
- pages/api/velas-horas.js: GET ?simbolo=X&intervalo=15m|1h|4h con sesión → { velas: [{ t (segundos UTC), open, high, low, close, volume, enCurso? }], zona, origen }. Lo guardado (leer_velas_intradia) + lo último de Yahoo (desde un día antes de lo guardado, o todo lo que deja; 422 en salidas a bolsa recientes → por fechas) con la vela EN CURSO; lo cerrado nuevo se guarda con la sesión del usuario (así un valor fuera de la Watchlist también empieza a tener historia). Si la base falla, solo Yahoo; si Yahoo falla, solo lo guardado. Las de 4 h, juntando las de 1 h.
- lib/velasHoras.js: velasGraficoDeYahoo (cerradas + la en curso), velasDeCache, juntaVelas, juntar4h (cada sesión en tramos de 4 h desde su apertura en la hora de su bolsa: en Nueva York 9:30–13:30 y 13:30–16:00 = 15:30–19:30 y 19:30–22:00 en España; sin zona, tramos de 4 h en UTC), mensualesDesdeDiarias (como las semanales: fecha = primer día con sesión del mes) y desfaseZona (hora de España para el gráfico). Pruebas a mano en velas-horas.js.
- Con precios reales (20/12): AAPL 1 h 5.088 velas (cache+yahoo), 4 h 1.453; TTD (fuera de la Watchlist) 15 min se descarga y se guarda. La pantalla aún no la usa: ninguna cifra cambia.

## §413 — Velas pequeñas, parte 4 (a): ver el gráfico con velas de 15 min, 1 hora, 4 horas y mensuales
- Barra del gráfico grande (Watchlist, Risk Mgmt, Backtest de un valor y pantalla completa): FilaVelas con soloVer enciende 15m, 1h, 4h y M. Elegida una, va en GRIS AZULADO (ni «suya» ni «otra»: la estrategia no se dibuja). Las demás filas de velas (alertas, screener, señales) siguen igual: esas temporalidades en gris «llegará más adelante». En el Replay no se ofrecen.
- pages/index.js: estado velasVer (no toca estrategiaIntervalo, así el backtest y la Watchlist siguen con D/W). Horas: /api/velas-horas (§412); mensuales: diarias de /api/velas → mensualesDesdeDiarias. lib/velasHoras.js velasParaVer: fecha = segundos UTC + desfase de la hora de España (una vez por día y tramo de la 1:00 UTC), sin repetidas. propsVer sustituye datos y quita estrategia, marcas, órdenes, posición, filtros, patrones y dibujos; zoom aparte (savedRangeVerRef) y sin enlazar con los gráficos de días (syncRef null). Aviso de una línea encima («hora de España · la estrategia aún no se calcula con estas velas · los dibujos llegarán más adelante»); mientras carga o si falla, lo dice en lugar del gráfico. El botón de Replay se esconde con estas velas.
- components/CandleChart.js: prop rangoBarras (se ven las N últimas: 200 en 15m/1h, 150 en 4h, 120 en M; también al volver a la Watchlist); fechas numéricas en addDays (N velas), en el formato del cursor (dd/mm/aa hh:mm, fechaHora) y en la cabecera de la captura. Sin la prop y con fechas de día, idéntico.
- scripts/backup.js: precios_intradia (3,6 M filas) ya no cabe en una lectura y hacía fallar la copia: queda fuera a propósito (va entera en la copia diaria pg_dump y en la del USB).
- Comprobaciones: barra-grafico.js (soloVer) y replay-grafico.js al día. Ninguna cifra cambia.

## §414 — Velas pequeñas, parte 4 (b): dibujos con hora

- Con 15m, 1h, 4h y M el gráfico grande ya deja dibujar (antes propsVer ponía dibujar:false). Son LOS MISMOS dibujos guardados del valor (tabla dibujos_grafico, sin cambios en la base). La 🔔 de los dibujos (alerta «toca un dibujo») solo sale en D y W: el comprobador mira velas diarias.
- lib/dibujos/geometria.js: un punto puesto en velas de horas se guarda con su hora de España, 'AAAA-MM-DDTHH:MM' (limpiaDibujo lo acepta). escala() reconoce las velas con hora (date = segundos) → intervalo 'horas', paso = el hueco más pequeño entre velas, sesion = horas de las velas de los últimos 10 días. indiceDeFecha en horas: dentro de una vela con decimales; en el hueco de la noche o del fin de semana, la primera vela de después (un punto sin hora cae así en la primera vela de su día); futuro y pasado contando las velas de las sesiones de lunes a viernes. En diarias, semanales y mensuales un punto con hora va a la vela de su día (diasDe ya cortaba la fecha). intervaloDe da 'mensual' (mediana ≥ 20 días): futuro y pasado en meses. desplazaFecha: mover con dv = 0 no cambia la fecha; en diarias, mover un punto con hora conserva la hora.
- lib/dibujos/pantalla.js: fechaCorta con hora («04/01/2024 15:30»; también de una vela con hora, en «tocó el STOP el…») y mueve() con desplazaFecha.
- Ejemplo (comprobación dibujos.js): velas de 1 h del jueves 04/01 y viernes 05/01/2024 de 15:30 a 21:30 (índices 0–13): 21:45 → 6,25; 23:00 → 7; el lunes 08/01 17:30 → 16 (sin fin de semana); el miércoles 15:30 → −7.
- components/DibujosGrafico.js: el conversor miraba esc.dd (solo existe en velas de días): con velas de horas la app se caía al elegir 1h; ahora mira dd o tt. Comprobación nueva en dibujos-pantalla.js (montaje con velas de 1 h: la línea guarda «2024-01-04T15:30»). Visto en la app con APP: línea en 1 h guardada con hora, en D en su sitio; borrada después.
- Dibujos de D y W: se pintan igual que antes (las comprobaciones de antes, sin cambios). Ninguna cifra cambia.

## §415 — Velas pequeñas, parte 4 (c): la vela en curso se pone al día cada minuto

- Opción B elegida por Sergi (19/12): en el gráfico grande (Watchlist y Risk Mgmt, sin Replay, con la pestaña del navegador visible) la última vela se pone al día cada minuto con la bolsa abierta (cada 10 con ella cerrada, para ver cuándo abre), en todas las velas: 15m, 1h, 4h, D, W y M. Se mueven la vela, el volumen y las medias e indicadores que dibuja el gráfico; las señales y operaciones de la estrategia NO se recalculan (se calculan al abrir el valor o cambiar de velas). La primera consulta, un minuto después de abrir el valor (al abrirlo ya viene al día). Línea pequeña abajo a la derecha «vela en curso · al día a las 18:42» (solo con la bolsa abierta), con tooltip.
- pages/api/vela-viva.js (nueva, con sesión, no lee ni guarda nada): 15m / 1h → Yahoo de ese intervalo con range=1d (velasGraficoDeYahoo, con la vela en curso); 4h → las de 1 h de hoy; D/W/M → diarias de 3 meses (descargaYahoo). Devuelve abierta (periodo regular de Yahoo) y la zona de la bolsa.
- lib/velaViva.js fundeVelaViva(data, resp, intervalo, { emaRPeriod, emaLPeriod }): solo toca la última vela (y añade la siguiente si ya empezó); semanas por su lunes (lunesDeSemana) y meses por AAAA-MM, juntando las diarias; 4 h con juntar4h; las EMA de la estrategia que vienen en cada vela (emaR, emaL) con la cuenta de la EMA (EMA de ayer 100, cierre 111, EMA 10 → 102). null si nada cambia (el gráfico no se rehace).
- pages/index.js: dataGrafico = la base (result.chartData o las velas de 15m/1h/4h/M) con lo último encajado, solo mientras sea la misma base y el mismo valor y velas (baseSimRef evita mezclar velas de un valor con las de otro mientras llega el nuevo).
- components/CandleChart.js: prop vistaVivaRef (un contador): cuando el gráfico se rehace por la vela en curso, se queda donde estaba (mismo rango en número de vela; si empezó una vela nueva y se veía la última, corre una) y deja la foto del anterior mientras se rehace (sin destellos). Sin la prop, igual que antes.
- Comprobación vela-viva.js (a mano: diaria, EMA, semanal, mensual, 1 h, 4 h). Visto en la app el sábado 19/12 con APP: la consulta responde «cerrada» y su última vela (18/12, 491,71) = la del gráfico. SIN VER con la bolsa abierta (el lunes 21/12 desde las 15:30). Ninguna cifra cambia.

## §416 — Velas pequeñas, parte 5: el Replay de un valor con velas de 15 min, 1 h, 4 h y mensuales

- El Replay va con las velas del gráfico, también 15m, 1h, 4h y M. Dentro del Replay, pulsar otras velas pregunta como siempre (§263) y empieza uno nuevo.
- lib/replay/horas.js (puro): una vela con hora lleva la fecha como texto 'AAAA-MM-DDTHH:MM' (hora de España), que se ordena, se compara y se guarda como las de días; solo al pintar pasa a segundos (velasGrafico, tradesGrafico, marcasGrafico, cajasGrafico). historiaVer: solo velas cerradas (de /api/velas-horas, o los meses hechos con las diarias; el mes en curso no entra). El motor (lib/replay/motor.js) solo cambia en que acepta esa fecha.
- SEÑAL. La estrategia y las condiciones se calculan con las velas del Replay (fila de velas de arriba, como en D y W, §396). Cada fila puede mirar además «velas diarias» (valor nuevo 'dias') o «velas semanales»: vale el último día o la última semana YA CERRADOS (diasConocidos, serieDeVer). Ej.: a las 16:30 del martes, la SMA 2 diaria es la del lunes; en la última vela del martes, la del martes. Las medias en diarias se dibujan también (graficoDias). Las velas de otros símbolos, de las mismas horas y en diarias.
- CAMBIAR DE VELAS sin ver el futuro (fechaAlCambiar): de 1 h (martes 16:30) a D, el lunes; a 15 min, la de las 17:15; a W, la última semana acabada; a M, el último mes acabado.
- Ventana de empezar: «De 1 hora», botones «Hace 1 mes / 6 meses / 1 año / 2 años» (15 min: «1 semana / 2 semanas / 1 mes»; M: 5, 10 y 20 años); el día elegido empieza en su primera vela. El estado guarda `intervalo`; al abrir un guardado, el gráfico pasa a sus velas (los de antes no lo guardaban: las de D o W del gráfico). El nombre dice «· velas de 1 hora».
- CandleChart: marcas con hora (antes se cortaban al día) y, en el Replay con horas, el zoom solo en número de velas.
- Arreglado de paso: la barra del Replay contaba «vela N de M» con las velas del periodo del gráfico y no con las del Replay (toda la historia).
- scripts/comprobaciones/comunes-rapido.sh: las MISMAS pruebas de comunes.sh (lee su lista), de 6 en 6: ~2,5 minutos en vez de ~15. Una que falle se repite sola al final y se dice.
- Comprobación replay-horas.js (a mano: compra a 100 y stop 98,5 con 50 acciones y 1 € por orden → −77 €). Ninguna cifra de D o W cambia.

## §417 — Velas pequeñas, parte 5 (b): el Replay con varios valores y velas de 15 min, 1 h, 4 h y mensuales

- La ventana de empezar y la pantalla de varios valores (listas, a mano o una vista del screener) van también con esas velas; arriba, 15m 1h 4h D W M (antes, D y S). Mismo motor y mismas reglas que con un valor (§416): fechas con hora, señal con las velas del Replay y filas en «velas diarias» o «semanales» con lo último ya cerrado de CADA valor (senalesVarios, opción serieDe).
- Al cambiar de velas, el nuevo empieza en la última vela ya cerrada entonces (ultimoDia), sin enseñar nada de después; entre D y W, como siempre.
- Las velas de horas de cada valor se piden de 4 en 4 a /api/velas-horas. Comprobación en replay-horas.js. Ninguna cifra de D o W cambia.
- Visto en la app y arreglado: el botón «Replay» no salía con velas de horas; si se pide un día anterior a los datos, se empieza con hasta 100 velas a la vista (inicioConHistoria) y no con una sola; la frase de una media cuenta lo que dura la vela (200 velas de 1 hora = «de un mes», no «de casi un año»); en los gráficos estrechos la cabecera suelta el 🎯 y luego el precio para que Venta y ⚙ se vean enteros.

## §418 — Alertas con velas de 15 min, 1 hora y 4 horas

- Boceto bocetos/alertas-horas.html, aceptado entero por Sergi el 22/12. «Cierra por encima / debajo», una línea dibujada («toca» o «cierra»), «Condición del catálogo» (por fila) y «Señal de una estrategia», en UN valor. «Toca el precio», «Se mueve un %», patrones, listas y vistas, igual que antes. Sin cambios en la base: regla.velas ('15m' | '1h' | '4h') y, en las condiciones, filas[].velas.
- MOTOR: lib/alertas/horas.js (puro). Solo velas CERRADAS; la última de la sesión cierra con la bolsa. Cada una se mira una vez, en orden, desde la última mirada (o desde que la alerta se creó o se cambió) y solo las de hoy: con el PC apagado un rato no se pierden y sale una sola notificación. «Toca un dibujo» mira además la vela en curso. Con velas mezcladas se mira al cierre de las más pequeñas y las demás valen lo último ya cerrado. Si falta la vela de otro símbolo, se deja para la próxima pasada.
- COMPROBADOR: pasadaDeHoras; velas = precios_intradia + 5 días de Yahoo (todo lo que deja si hay hueco); lo último mirado, en Documentos\TradingSimulator_alertas\_horas.json. La tarea de Windows pasa cada 5 minutos (antes 15): instalaTarea.ps1. La notificación dice la vela y abre el gráfico con ella (?valor=X&velas=1h).
- VENTANA: fila «Con qué velas» con «?»; sale con las del gráfico si está en 15m, 1h o 4h. Con 15 min propone «Una vez al día». La 🔔 de una línea sale también en el gráfico de horas.
- FALLO ARREGLADO: sincronizaAviso (lib/senales/guardadas.js) pedía las alertas sin tipo ni ámbito, así que planAviso nunca reconocía la de la señal: cada vez que se guardaba con «Avisarme» se creaba otra, y al quitarlo no se borraba. Además, el comprobador mira una sola vez las repetidas.
- Comprobación alertas-horas.js (a mano: vela de 17:30 a 18:30 cierra en 100,60 → salta).

## §419 — El aviso de una vela de horas no llega 5 minutos tarde

- Visto con una alerta de verdad: la tarea pasó a las 18:45:05, y la vela que cerró a las 18:45 no se da por cerrada hasta 20 segundos después (MARGEN), así que quedaba para las 18:50. Ahora, si la pasada empieza en esos 20 segundos y hay alertas con velas de horas, espera (esperaCierre) y mira entonces.

## §420 — La pestaña «Alertas», por cercanía, y lo que se marca en el gráfico

- Boceto bocetos/alertas-panel.html, opción A y sus cinco ★, aceptado por Sergi el 22/12, que pidió además que la 🔔 y las animaciones se entiendan y que pulsar una alerta la señale en su gráfico.
- TRES PESTAÑAS: «Activas» (las de precio, de más cerca a más lejos, con «le falta un X %» en todos los valores; debajo, las que esperan una señal), «Saltaron» y «Apagadas». Texto entero; Cambiar / Pausar / Borrar al pasar el ratón; buscador. Los precios de los otros valores son los de la última pasada: el comprobador los deja en _precios.json y /api/alertas-estado los devuelve.
- EL PUNTO: verde que late despacio = vigilando; ámbar que late deprisa = menos de un 2 %; amarillo quieto = ya saltó y espera a dejar de cumplirse; hueco = apagada; 🔔 que se balancea = sin ver. Fuera el parpadeo rojo y amarillo de toda la fila. Todo en CSS_ALERTAS; con «reducir movimiento» de Windows, sin animación.
- AVISOS AGRUPADOS (agrupaSaltos): los de una señal o una lista del mismo día son uno, con sus valores al desplegar; la 🔔 cuenta avisos, no valores. También en la bandeja.
- EN EL GRÁFICO, al pulsar una alerta: tarjeta arriba con lo que es y lo que le falta (TarjetaAlerta), su línea más gruesa y continua, o el dibujo iluminado (prop dibujoResaltado; no queda elegido, para que Supr no lo borre), y 🔔 en las velas en las que ya saltó (marcasAlerta, velaDeSalto: una serie invisible que no rehace el gráfico). Con velas de horas, el gráfico pasa a esas velas. Pulsar un aviso abre su valor con la 🔔 en su vela y lo da por visto.
- ALERTAS LEJANAS: a más de un 15 % del precio (LEJOS_PCT) no cuentan para la escala; sale una etiqueta en el borde («🔔 19,16 ↑») y, al pulsarla, el gráfico se encoge para enseñarla mientras está elegida.
- VENTANA: caducidad y nota, en «Más opciones» (abierta si ya tienen algo); el botón apagado se lee y al lado dice qué falta.
- Comprobación alertas-panel.js y un caso nuevo en dibujos-pantalla.js (al probarlo en la app, iluminar un dibujo la tiraba).

## §421 — El panel derecho: las cabeceras no se mueven

- Pedido por Sergi el 22/12. «RESUMEN / ALERTAS» (y «REPLAY») quedan fijas y se desplaza lo de debajo (data-cuerpo-der). En «Alertas» tampoco se mueven sus pestañas, el buscador ni «+ Nueva», y «Última comprobación» queda siempre abajo: solo se desplaza la lista (data-lista-alertas).
- «Líneas ▾», que estaba al final de la lista, pasa a ser un ⚙ junto a «+ Nueva», con el título «Cómo se ven tus alertas de precio en el gráfico»; el «?» va a su lado.
- Visto al probarlo: los «?» de TODA la app juntaban sus líneas en un solo párrafo (BuilderAyuda con white-space normal). Ahora respetan los saltos de línea (pre-line).
- Comprobación en alertas-panel.js. La cabecera de la Watchlist («N valores») queda para su repaso.

## §422 — La alerta de una línea no cambia de criterio sola, y la de una estrategia avisa de la compra y de la venta

- Pedido por Sergi el 22/12. «CIERRA» de una línea: el lado (por encima / por debajo) lo elige él en la ventana y ya no cambia al mover la línea al otro lado del precio (antes, §390, cambiaba solo). «TOCA» sigue igual: es tocar, venga de donde venga.
- ESPERA (regla.espera, conEspera en lib/alertas/motor.js): si con la línea en su sitio nuevo el último cierre ya estaba a ese lado, no salta por eso: espera a un cierre al otro lado y a que la vuelva a romper. Si ayer aún no estaba a ese lado (un retoque el mismo día en que rompe), salta con normalidad. Igual al arrastrar un «Cierra por…» de un precio, y con velas de horas. En la lista, punto amarillo y «espera a que vuelva a cruzarla».
- ESTRATEGIA (regla.avisa): «La entrada y la salida» (por defecto en las nuevas), «Solo la entrada» (lo de antes, y lo que siguen haciendo las que ya había) o «Solo la salida». La venta sale del mismo motor (interpreta con ctx.senalVenta; sin pedirlo, resultado idéntico): decidida al cierre → esa misma noche («vendería a la apertura siguiente»); stop u objetivo → al cierre de esa vela. Una venta, un aviso (regla.ultimaSalida). La entrada y la salida se cuentan por separado: vender el día después de comprar avisa.
- ARREGLADO DE PASO: al cambiar la alerta de un valor con otro en el gráfico, la ventana usaba el precio del gráfico (MNST con el del S&P 500), y «Toca» podía quedar en el sentido contrario al guardar. Ahora usa el suyo (precioDeAlerta).
- De momento, en un valor; las señales de la Watchlist («Avisarme» de una lista) siguen avisando solo de la compra.
- Contrastado con precios reales, día a día (10 estrategias de tarjetas en AAPL, NVDA y MO): 184 ventas, 184 avisos, ninguno de más.
- VISTO, SIN TOCAR (cambiaría cifras): cuando la venta ya está decidida al cierre y al día siguiente se toca además el stop, el intérprete vende al stop y no a la apertura. Ej.: «SMA225 + EMA20» en AAPL el 09/09/2026: apertura 315,49 y venta anotada a 314,90.
- Comprobaciones en alertas-dibujo.js, alertas-estrategia.js y alertas-horas.js.

## §423 — Backtesting con los valores que había en cada momento (primera entrega del «Buscador de joyas»)

- Pedido por Sergi el 23/12, tras ver que sus listas hechas hoy ganan a todo porque ya se sabía qué valores subieron. El buscador irá DENTRO del Backtesting (pestañas «Buscar» y «Comparar»), no en una sección nueva; el Backtesting se queda como banco de pruebas.
- El selector «Universo» del Backtesting (ahora con buscador) añade dos: «Nasdaq-100 entero, el de cada momento» (`ndx_todo`: cada valor recibe entradas solo mientras es miembro; una clase por empresa; desde 2016) y las vistas del screener de Sergi (`vista:<id>`: los que la pasaban cada lunes, lo mismo que en los planes, §274; desde 2011). Todo en lib/universoBacktesting.js.
- Los dos entran en la SEÑAL (puedeEntrar): si un valor entra en la lista y la señal sigue cumpliéndose, se compra. Lo comprado sigue hasta que lo vende la estrategia. Los seis de antes (N más volátiles / con más momentum) no cambian.
- Con cualquier universo se pueden comparar VARIAS estrategias (antes, una). El reparto sigue siendo «Capital concentrado».
- /api/multibacktest: universo.regla 'indice' (señal + Buy&Hold de los miembros) y universo.conReferencias (Buy&Hold del QQQ también con una vista). Sin esos campos, la respuesta de siempre: los planes no cambian.
- LÍMITE: faltan los precios de empresas que ya no cotizan; la pantalla lo dice.
- El plan sigue con su selector (no recibe la prop `vistas`). Comprobación universo-backtesting.js.

## §424 — «Buscar» en el Backtesting: qué combinación gana al S&P 500

Segunda entrega del buscador (la primera, §423). El Backtesting tiene dos pestañas, «Buscar» y «Comparar» (la pantalla de siempre, sin cambios). «Buscar» pasa varias estrategias de tarjetas por varias listas y pone un resultado a cada combinación.

- **Mismo cálculo.** Cada fila se pide a `/api/multibacktest` con el mismo cuerpo que «Comparar» más el campo `buscador: { copias, ordenes, semilla }`. El servidor calcula la cartera como siempre y, en vez de la respuesta larga, devuelve la fila (`lib/buscadorServidor.js`). Sin el campo, la respuesta es idéntica byte a byte.
- **Ajustes.** 01/01/2016–31/12/2025, capital concentrado, 10 posiciones (se puede cambiar), preferencia por momentum de 120 velas como desempate, sin filtros, con el dinero y las comisiones de «Comparar». Cada estrategia, con sus velas (diarias o semanales).
- **Periodos.** 2016–2020 y 2021–2025 son dos trozos de la misma cartera de diez años, no dos carteras nuevas.
- **Resultados** (`resultadoDe`, `lib/buscador.js`). *No gana al índice*: en 2016–2025, igual o menos que ^GSPC. *Prometedora*: le gana. *Demostrada*: además le gana en los dos periodos, gana al 95 % de las copias en los dos y la lista es limpia (Nasdaq-100 de cada momento). *No cuenta como prueba*: listas de la Watchlist, hechas hoy. Las vistas del screener no pasan de *Prometedora*: solo tienen empresas que existen hoy.
- **Copias al azar** (200, solo si gana al índice). En cada valor compran en velas al azar, solo cuando estaba en la lista, con la frecuencia de la estrategia (compras ÷ velas permitidas sin posición), y venden con sus mismas reglas (`entradasForzadas`). Se reparten con el mismo reparto, preferencia y comisiones. La semilla es la combinación: repetir da lo mismo.
- **Orden de compra.** 20 repartos con el orden de cada día al azar; se enseña del 5 al 95 %.
- **Guardado.** En el navegador (`backtesting.buscador`). Cada fila lleva la huella de su regla, valores y ajustes: si nada cambia, no se repite; si cambia, la fila sale atenuada con ⚠.
- **Abrir en «Comparar».** Pone valores, estrategia, reparto, periodo, dinero, comisiones y velas de la fila, y la ejecuta sin filtros (usa `mcPrueba`, como la Optimización, con `deBuscar`). Los filtros guardados no se tocan.
- **Más rápido.** El Buy&Hold a partes iguales recortaba todas las velas en cada fecha: ahora una vez (mismos bits). La pausa de 400 ms entre tandas solo se hace si de verdad se ha llamado a Yahoo (`llamadasYahoo`). R1–R3 y el Nasdaq-100 entero, idénticos por md5.
- **Comprobación:** `buscador.js` (cifras a mano, resultados, fila = «Comparar», copias y pantalla montada).

## §425 — El screener se pone al día solo
Primer paso de «Para hoy» (boceto bocetos/oportunidades-hoy.html). Tarea de Windows propia, precios cada día y cuentas cada semana. Todo en docs/screener.md §47. Ninguna cifra de backtests, planes ni estrategias cambia.

## §426 — «Mejores combinaciones» (antes «Buscar»): guardado en la base, frente al azar y avisos

Segundo paso del boceto aceptado el 23/12 (screener solo → **mejores combinaciones** → Watchlist con «Para hoy» → «Validar»).

- **Nombre:** la pestaña «Buscar» del Backtesting pasa a «🏆 Mejores combinaciones» y su botón, a «Calcular N combinaciones».
- **Base:** tabla nueva `backtesting_combinaciones` (sql/backtesting_combinaciones.sql, con REVERSIÓN; OK de Sergi el 23/12). Una fila por usuario y combinación: `fila` (lo calculado) y `en_hoy` (encendida para «Para hoy»; recalcular no la apaga). `lib/combinaciones.js` lee y guarda; lo que quedaba en el navegador se sube una vez. Seguridad: `combinacionesSeguridad.js`.
- **Tabla:** interruptor «Para hoy» (se guarda; lo usará la Watchlist nueva), velas de cada estrategia, «Frente al azar» (puntos al año sobre la copia típica; en rojo, la estrategia resta), fecha del cálculo y papelera. «Frente al QQQ» sale de la tabla: sigue en el detalle y en la fila del QQQ.
- **Avisos ⚠:** además de la regla y los ajustes, si cambian los filtros de la vista (`reglaDeVista`: filtros encendidos, sectores y universo; las columnas no cuentan) o los valores de tu lista, o si ya no existen. Antes, cambiar un filtro ni avisaba ni se volvía a pedir sin recargar la página.
- **Más rápido:** el periodo acaba en 2025, así que si las velas guardadas ya pasan de ahí no se pregunta a Yahoo (`atajoHasta` en lib/cachePreciosServidor.js, solo con el campo `buscador`). Mismo resultado. Si faltan velas al principio y no se sabe cuándo empezó a cotizar, se pregunta como siempre.
- **«Abrir en Comparar»** guarda antes tus ajustes, y el aviso de «Comparar» lleva «↩ Volver a mis ajustes».
- La base devuelve los campos de un jsonb en otro orden: los ajustes se comparan por su valor (`mismosAjustes`), no como texto.
- **PEG esperado (docs/screener.md §47):** la puesta al día avisa con una notificación de Windows 3 días antes de que caduque el guardado (del 20/11 → desde el 27/12), al caducar (31/12) y si Yahoo vuelve a darlo; una vez cada cosa (`avisoPeg`, `pegAvisado` en _estado.json).

## §427 — «Para hoy» en la Watchlist y la ficha del valor

Tercer paso del boceto aceptado el 23/12 (bocetos/oportunidades-hoy.html). El ranking de siempre se retiró después (§428).

- **Cálculo (`lib/paraHoy.js`, puro; `/api/para-hoy`):** `planDe` añade a las velas cerradas una vela inventada que toca cualquier orden y mira qué hace el motor de siempre: así salen la entrada y el stop de verdad, sin repetir reglas. Si no hay orden y compró en las 3 últimas sesiones (o la última semana), «ya ha entrado». Con semanales, si los días de esta semana ya han tocado la orden, también. Las órdenes que están siempre puestas (rupturas, swings, SuperTrend, línea bajista, patrón) solo salen si el precio está a un 3 % o menos.
- **Riesgo** = (entrada − salida) ÷ entrada. Salida: el stop de la estrategia; si no pone ninguno al comprar (las «23»), la media bajo la que sale, y se avisa de que se puede perder más; si no hay ni eso, el mínimo de 10 velas.
- **Qué valores:** los de cada combinación encendida (`backtesting_combinaciones.en_hoy`, §426), HOY: los que pasan la vista, el Nasdaq-100 del screener o la lista. Orden: pendientes antes que entradas y, dentro, los de más fuerza relativa.
- **Pantalla (`components/ParaHoy.js`):** «Para hoy» arriba de la lista (se pliega y lo recuerda; se recalcula cada media hora y al volver), pestaña «Ficha» a la derecha (por qué está, la operación, acciones para arriesgar lo de tu perfil de Risk Mgmt, la empresa y, plegado, cómo fue cada estrategia en 4 años) y líneas de entrada y salida en el gráfico (`lineasFijas` de CandleChart: no se arrastran).
- **Orden de la lista:** «Cambio de hoy» y «Fuerza relativa», sin nota, medalla ni nombre de estrategia; se recuerdan en el navegador.
- **Días que Yahoo borra** (visto el 23/12: ningún valor tenía el 22/12): si el día está guardado, se usa (`diariasConCache`); antes, lo reciente de Yahoo pisaba lo guardado y el día se perdía en señales, gráficos y backtests. Tampoco se recarga la historia porque falten uno o dos días sueltos si lo demás coincide (`MAX_HUECOS` en lib/cachePrecios.js): recargarla borraba el día de la caché. Si tampoco está guardado, la ficha lo avisa.
- Sin cambios en la base. Comprobación: `para-hoy.js`.

## §428 — Fuera el ranking antiguo de la Watchlist

Pedido por Sergi el 23/12: la nota no predecía qué valores irían mejor.

- La lista ya no lleva nota, medalla, nombre de la mejor estrategia ni el recuadro al pasar el ratón: nombre de la empresa, cambio de hoy y señales. El último cierre sale en el tooltip del valor.
- Órdenes: «Fuerza relativa» (por defecto), «Cambio de hoy» y «Alfabético».
- Fuera el aviso «N activos con las métricas desactualizadas» y sus ajustes, y el ajuste «Mostrar badge de ranking».
- Arreglado: a veces la lista se quedaba sin el cambio de hoy, porque el límite de un minuto se contaba para toda la lista y lo gastaban los 8 valores de muestra del arranque. Ahora va por valor.
- Se quedan, sin tocar: `ranking_results`, su cálculo en el mantenimiento de la Watchlist, la prioridad «score métricas» del Backtesting, su selector de valores y la lista de Estrategias. Ninguna cifra cambia.

## §429 — «Validar» enseña cómo le va a la estrategia en tus listas

Cuarto y último paso del plan del 23/12 (bocetos/oportunidades-hoy.html).

- **«Validar» (`components/BuilderValidar.js`):** las filas de esa estrategia en «Mejores combinaciones» (misma tabla `backtesting_combinaciones`), con un resumen («Prometedora en 2 de 3 listas»), una frase en claro y el detalle de la lista elegida. «Calcular» hace solo las que faltan o han cambiado, en el Nasdaq-100 de cada momento y tus vistas; las listas hechas hoy se ven si ya están calculadas, pero no cuentan.
- **Pieza común (`lib/calculaCombinaciones.js`):** el bucle que estaba en `Buscador.js`, igual; lo usan las dos pantallas. `porQueAntigua` y `resumenDe`, en lib/buscador.js. Una fila calculada con otra regla no entra en el resumen.
- **Lista de Estrategias:** la columna «En tus listas» sustituye a «Prueba contra el azar»; sin nada calculado, a la estrategia le toca «Validarla».
- **La prueba con un solo valor** (`BuilderAzar.js`, tabla `pruebas_azar`) sigue detrás de «Prueba de antes, con un solo valor ›» hasta que Sergi vea la nueva. En los planes, la etiqueta «sin prueba / no pasa» del selector de estrategia sigue mirando esa prueba: cambiarla al retirarla.
- Sin cambios en la base. Ninguna cifra cambia. Comprobación: `validar.js`.

## §430 — Fuera la prueba contra el azar con un solo valor

Pedido por Sergi («No quiero restos»). La sustituyen «Validar» (§429) y «Mejores combinaciones» (§426), que comparan con copias al azar sobre listas enteras. Lo de §43–§46, §49, §59 y §63–§64 sobre esa prueba queda como historia.

- **Retirado:** `BuilderAzar*.js`, `BuilderGuia.js`, `BorrarPrueba.js`, `lib/pruebaAzar.js`, `azarReglas.js`, `azarGraficos.js`, `resultadoAzar.js`, `lib/builder/ayuda.js` y sus comprobaciones (`prueba-azar`, `azar-reglas`, `azar-graficos`, `azar-stops`, `pruebasAzarSeguridad`, `prueba-ema20/`). Siguen los azares de Optimización y Backtesting (`lib/azar.js`, `lib/azarCartera.js`).
- **`lib/fotoEstrategia.js`** (nuevo): la foto de una estrategia, su regla, sus índices y `preparaPeriodo`, sin cambios; lo usan los planes, las alertas, las señales y «Para hoy».
- **Guardar:** siempre sobre la misma estrategia (ya no se crea «· versión 2», que solo existía para no tocar una regla con prueba congelada). Para conservar la anterior, «Duplicar».
- **Borrar una estrategia** (`BorrarEstrategia.js`): borra también sus resultados en «Mejores combinaciones»; los planes se quedan.
- **En su lugar, «En tus listas»:** junto a la versión en el editor, en el selector de estrategia de los planes, en «Comparar planes» y en el texto para Claude.
- **«Señales en el gráfico»** sin valor elegido: caja en el centro que dice qué hacer, un ejemplo y dónde está «Validar»; el buscador, más ancho.
- **Base:** las tablas `pruebas_azar*`, vacías, borradas el 24/12 con el OK de Sergi (`sql/pruebas_azar_retirar.sql`, con REVERSIÓN). Ninguna cifra cambia.

## §431 — «Señales en el gráfico»: la compra hecha antes de las fechas

Sergi vio 0 compras en AAPL con «23.2 SMA225 breakouts» en semanales (2010–2015). No es un fallo de las semanales: la regla compró el 27/07/2009, en las velas previas, y no vendió. Toda la app descarta las compras de antes del periodo (posicionesHeredadas, lib/periodo.js; multibacktest; lib/planes/estrategia.js) y, mientras duran, la regla no compra.

- La pantalla lo dice (`avisoYaDentro`, lib/builder/senales.js) si por eso no hay compras o si tapa más de 60 días; con 0 operaciones, «Sin operaciones en estas fechas». Ninguna cifra cambia. Comprobación: `ya-dentro.js`.
- MEDIDO (10 estrategias de tarjetas × 30 valores, 2016–2025, sin comisiones) frente a «empezar sin nada y poder comprar desde el primer día»: la mediana del resultado es la misma en las 10; «23.2» llega ya comprada en 23 de 30 valores y espera hasta 1.019 días. Cambiarlo en toda la app movería cifras: PENDIENTE de Sergi.

## §432 — La espera hasta la primera compra

Pedido por Sergi: comprar y mantener trabaja desde el primer día y una estrategia espera a su señal; hay que decirlo. Si pasa una semana o más, sale una línea con la fecha, los días y lo que hizo mientras el valor (con varios valores, el S&P 500): en «Resumen» de los planes y en las cifras de «Señales en el gráfico» (lib/esperaCompra.js; `espera-compra.js`). Ninguna cifra cambia.

De dónde sale la regla de «llegar ya comprada»: del calentamiento de los indicadores (V del 04/10/2026, commit daf8fad). Las velas de antes hacen falta para las medias; que la estrategia opere en ellas fue un efecto secundario. Se corrige en §433.

## §433 — La estrategia empieza SIN NADA comprado

Decidido por Sergi (24/12) con el antes y el después delante. Encaja con su norma de fidelidad: el primer día del periodo él no tendría nada.

- **`ctx.desde`** (lib/editor/interprete.js): ve las velas de antes (medias, filtros y órdenes, bien calculados), pero no puede comprar en ellas. Una señal «de estado» (cierre sobre la media) compra el primer día; una «de un momento» (cruce) dada antes no cuenta. Lo pasan preparaPeriodo (planes), backtestActivo (Backtest de un valor, Optimización), runCodeJsAsset (Backtesting, «Mejores combinaciones», «Validar», planes con lista), calculaSenales (creador) y historiaDe (ficha de la Watchlist). Las copias al azar ya empezaban sin nada.
- **No cambia:** «Para hoy», alertas, screener y Replay (miran la situación de hoy) ni las 72 estrategias de código (su run() no lo admite: pueden seguir llegando «dentro»; posicionesHeredadas).
- **`MOTOR` = 2** (lib/buscador.js): las filas de «Mejores combinaciones» de antes avisan y se rehacen.
- **Cifras** (precios reales, 2016–2025): los 11 planes guardados y R1–R3, idénticos. En 31 combinaciones, 15 iguales y ninguna cambia de resultado; las de «23.2» son las que más se mueven (16,9 → 14,6 %; 16,5 → 15,4 %; 23,2 → 22,7 %; 11,1 → 10,0 %).
- El aviso de §431 desaparece (ya no puede pasar en las de tarjetas); queda «La regla no compra ninguna vez en estas fechas». Comprobación: `ya-dentro.js`.

## §434 — El recuadro al pasar el ratón por un valor de la Watchlist

Boceto bocetos/recuadro-watchlist.html, opción B, más las cifras de los analistas (pedido por Sergi el 24/12). `components/RecuadroValor.js` + `lib/recuadroValor.js`.

- **Precio** del último año con su EMA 200 (velas guardadas); **ventas y beneficio** de los 5 últimos ejercicios y «12 m» si son más nuevos (screener_cuentas); **analistas**: consenso, objetivo medio, potencial y rango (/api/fundamentales, Yahoo). Sin cuentas o sin analistas (ETF, índices, oro), no sale esa parte. La proyección dibujada sigue en Fundamentals: aquí aplastaría el precio.
- Sale tras 250 ms con el ratón quieto; hasta entonces no se pide nada. Lo leído vale 30 minutos. Se va al salir, pulsar o desplazar.
- PENDIENTE (visto aquí): screener_cuentas guarda ventas INCOMPLETAS en al menos 32 de 466 empresas (lib/screener/edgar.js prefiere «RevenueFromContract…» a «Revenues», que es el total: ADM 24.956 → 80.269 M$, URI 3.695 → 16.099, SEZL 236 → 450). El recuadro solo avisa si el cambio de apartado hunde un año a menos de la mitad.
- No sale en el Replay (enseñaría el futuro). Ninguna cifra cambia. Comprobación: `recuadro-valor.js`.

## §435 — El tono claro en TODA la app

Pedido por Sergi (24/12). El botón ☀/☾ cambia ya todas las pantallas, con los colores de «Papel gris» (lib/temas.js). En oscuro no cambia nada.

- **Cómo** (`lib/tono/`): los ~700 colores escritos en los componentes no se han tocado. Al compilar (`jsconfig.json`, `jsxImportSource`), cada elemento pasa sus colores por `T(…)`: `#1a2d45` → `var(--k-1a2d45, #1a2d45)`. En oscuro nadie define esa variable y vale el de siempre; en claro se define con su pareja, que calcula `color.js` (fondos oscuros → papel, letras claras → oscuras; verde, rojo y amarillo conservan su color, más oscuros; los más usados, fijados a mano).
- **Código nuevo:** no hay que hacer nada con `style={{ color: '#…' }}`, `fill` ni `stroke`. Un color puesto a mano (`el.style.color = …`, `setAttribute`) va con `T(…)`; un `innerHTML`, con `THtml(…)`; un lienzo propio, con `tinta(…)`; lightweight-charts, con `cargaGraficos()` en vez de `import('lightweight-charts')` (al cambiar de tono repinta sin perder el zoom). `tono.js` avisa si se escapa alguno.
- **Fuera:** «Mantenimiento Watchlist» y el de estrategias ya eran claros en los dos tonos (`@jsxImportSource react`). En Tesis, los colores de letra guardados en el texto se cambian solo al verlos (`CSS_TEXTO_CLARO`).
- **OJO:** la caché de compilación de Next no se entera si cambia `jsxImportSource` o la carpeta a la que apunta: si algún color sale sin pasar, apartar `.next/cache/webpack` y compilar.
- Revisado en la app midiendo el contraste de todos los textos de cada pantalla. Comprobación: `tono.js`.

## §436 — «Cruza» también se puede retrasar

Hacía falta para pasar a tarjetas «23.3 EMA20 y MACD» (25/12), cuyo stop sube cuando el histograma del MACD lleva dos velas bajando. «Retrasar la señal N velas» sale ya en las filas con «cruza»: se cumple una sola vez, N velas después del cruce, si la condición ha seguido cumpliéndose. Se guarda como `{ c: 'cruza', de: { c: 'seguidas', n, de } }`; el motor ya lo calculaba. Lo guardado no cambia. Comprobación: `velas-seguidas.js`.

## §437 — «Buy&Hold de la lista» en «Mejores combinaciones»

Pedido por Sergi (25/12): ver lo que vale la elección de cada lista por sí sola, para no atribuir a la estrategia lo que pone la lista.

- **Qué hace** (`lib/mantenerLista.js`): el primer día compra todos los valores de la lista a partes iguales y los mantiene hasta el último. Si la lista cambia, a la apertura vende lo que sale y ese dinero va solo a lo que entra (la regla del Buy&Hold de una vista en los planes, §277). Sin máscara (tus listas de hoy), quien aún no cotiza tiene su parte guardada. Con las comisiones de «Comparar»; sin impuestos ni dividendos, como el resto.
- **Dónde:** se elige con las estrategias (`MANTENER`, id «buyhold», no está en la tabla strategies). Sus filas salen arriba como «Referencia», sin interruptor de «Para hoy», y no cuentan en «N prometedoras de M». No depende de las posiciones.
- **Columna «Frente a la lista»** (también en «Validar», que calcula el Buy&Hold que falte): puntos al año de la estrategia menos ese Buy&Hold. El detalle pregunta «¿Mejora a mantener la lista?» y enseña las dos caídas.
- **OJO:** en las vistas, la lista de cada lunes sale solo de empresas que existen hoy: el Buy&Hold también se beneficia de eso.
- **«¿Gana también sin X?»** (detalle): el valor que más pesa al final y lo que habría dado la lista sin él. En el Nasdaq-100, NVDA es el 42 % del final: 22,0 % al año con ella y 15,7 % sin ella (comprobado con una cuenta aparte).
- Las filas de antes no cambian. Comprobaciones: `buscador.js` (a mano: 1.650 €, 1.645,50 € con comisión, 1.560 € si un valor deja de cotizar) y `validar.js`.

## §438 — «Buy&Hold» como estrategia de tarjetas, que respeta los filtros

Pedido por Sergi (25/12), para sustituir a «0 No Strategy».

- **Condición «Siempre (comprar y mantener)»** (`siempre`, grupo «Calendario»). Con ella se puede guardar una estrategia sin venta ni stop; sin ella, sigue haciendo falta alguno.
- **La regla** `esCompraYMantiene` (lib/operacionesPorFiltro.js): compra «Siempre», a la apertura, sin stops, ventas ni filtros propios. Se reconoce por la regla, no por el nombre.
- **Backtesting › Comparar, multicartera y «Backtest de un valor»:** sin filtros, una compra el primer día hasta el final. Con filtros (de mercado, del activo o varios), las mismas operaciones que «0 No Strategy»: dentro mientras el filtro deja, fuera cuando bloquea; se decide al cierre y se actúa a la apertura siguiente. Con un universo que cambia, solo compra lo que está en la lista ese día.
- **Las demás estrategias, como siempre:** el filtro solo decide si se compra (borra las entradas en días bloqueados), no vende.
- **En los planes**, el filtro va en la señal: solo decide cuándo se compra. Para salir, una regla de la cartera.
- **«Mejores combinaciones», «Validar» y el resumen de Estrategias** la miden como «Buy&Hold de la lista» (§437): la lista entera, no unas posiciones (`paraListas`).
- Comprobación: `comprar-mantener.js` (con filtro de mercado, del activo y los dos, frente a una cuenta aparte).

## §439 — Aviso: vistas con filtros que no se conocen en el pasado

Al preguntar Sergi cómo se calcula una vista (25/12) se vio que «Mejores combinaciones» y «Validar» no decían algo que los planes y el Replay sí dicen: el PEG esperado solo se conoce desde el 17/06/2024. «Crecer a buen precio» y «Alerta de precio caro» se aplican SIN ese filtro en 2016–2024: son otra lista, más amplia. «Aguanta la corrección» no se conoce nunca (por eso esa vista da lo mismo que «Sin filtros»).

- `avisoDePasado` (lib/buscador.js): ⚠ junto a la lista, y en el detalle. Ninguna cifra cambia. La comprobación exige que avise de TODO filtro que falte en las fotos.

## §440 — «Capital invertido», a lo que vale y no a lo que costó

Visto por Sergi (25/12): «Buy&Hold» salía invertido al 31,1 % y «B&H Diversif.» al 100 %. Cap.inv € y % medían el COSTE de las posiciones abiertas, partido por un patrimonio que sí crecía. Ahora cuentan su valor de cada día (coste + lo que han subido o bajado), en la cartera y por activo (`_metricasEjeCompleto` y su gemela `metricasCartera`).

- **Cambia solo esa medida** (y lo que sale de ella: «Dinero invertido» en «Mejores combinaciones», «CAGR / capital invertido» en la prueba A). Ganancias, caídas y operaciones, iguales.
- Degiro, compartido, 27/12/2016–24/12/2026: Buy&Hold 31,1 → 100 % · 23.2 51,0 → 77,8 · 23 57,1 → 62,7 · RSI cruces 48,5 → 50,2.
- `MOTOR` = 3: las filas de «Mejores combinaciones» avisan y se rehacen.
- La otra diferencia entre las dos (28,74 y 28,47 % al año) es buena: una compra a la apertura del primer día y la otra cuenta desde su cierre.

## §441 — «B&H Diversif.» compra a la apertura del primer día

Pedido por Sergi (25/12): «Buy&Hold» y «B&H Diversif.» tienen que comprar en el mismo momento. En el Backtesting (Comparar), B&H Diversif., sus filas por valor, B&H SP500 y B&H QQQ contaban desde el CIERRE del primer día; ahora desde su APERTURA (`precioDeCompraBH`; sin apertura, el cierre).

- Degiro, 27/12/2016–24/12/2026: B&H Diversif. 122.142 → 124.835,22 €, igual que «Buy&Hold» sin comisiones, en compartido y en slots. Con 0,36 € por compra, «Buy&Hold» se queda en 124.781,29 €: los B&H siguen sin pagar comisión.
- No cambian las estrategias, ni «Mejores combinaciones», ni los planes. «B&H universo» (Nasdaq-100 por años) y «Backtest de un valor» siguen contando desde el cierre.
- Comprobado aparte, con una cuenta escrita desde cero, el backtest de Sergi con «Buy&Hold» y «Activo > EMA 10»: 2.744 operaciones, 12,05 %, caída 24,3 %, invertido 60,0 %, final 31.166 € frente a 31.169 €.

## §442 — Backtesting › Comparar: un solo desplegable «Valores»

Sergi (25/12) no distinguía «Universo» del desplegable de listas. Ahora hay uno, `components/backtesting/PanelValores.js`, con buscador y cuatro grupos: marcarlos a mano · tus listas, tal como están hoy · vistas del screener, como estaban cada semana · Nasdaq-100.

- Elegir una lista marca justo sus valores (antes había que elegirla y pulsar «Todos»). Si quitas alguno: «Degiro · 11 de 12».
- «＋ Lista», junto al buscador, suma otra lista a lo marcado y pasa a «A mano», con lo marcado arriba (antes, segunda lista + «Todos»).
- Al venir de «Mejores combinaciones» o volver a tus ajustes, si lo marcado es justo una lista, se dice cuál (`mcListFilter`: '' = deducir, null = a mano).
- `PanelUniverso` y `SelectorValores` siguen debajo con props opcionales; los planes los usan sin ellas y no cambian. Ninguna cifra cambia. Prueba: `valores-unico.js`.

Además, fuera del código: «24 Ruptura con volumen» en tarjetas y borradas las 8 de máximos y rupturas de código (backups/maximos_codigo_borradas_20261225.json). La de código compraba un día más tarde de lo que decía su descripción; la de tarjetas, a la apertura siguiente (612 de 613 operaciones iguales a la de código corregida).

## §443 — Condición «Impulse MACD»

Para pasar a tarjetas la última estrategia de código (25/12, OK de Sergi). Condición `impulse` { n: 34, senal: 9, estado } en «Osciladores», más «El Impulse MACD gira o cruza» (con «cruza»). Vale donde el catálogo: estrategias, filtros, alertas y Replay.

- Línea (`impulseMacd` en indicadores.js): la EMA «sin retraso» de (máximo + mínimo + cierre) / 3, lo que sobresale de la banda formada por las medias suavizadas (SMMA) de los máximos y de los mínimos; dentro de la banda, 0. Señal: su media simple.
- Estados: sube · baja · por encima de 0 · por debajo de 0 · en 0 · por encima o por debajo de su señal. «Sube» y «baja» miran su último cambio: si repite valor (varias velas en 0), siguen igual.
- Dibujo en su propio panel: en «Señales en el gráfico», línea y señal; en el Replay, el Backtesting y los planes, barras y señal.
- Ninguna cifra cambia. Prueba con cuentas a mano: `impulse.js`.
- De paso: en «Señales en el gráfico», la casilla de un stop que sube con otra condición decía «bajo su media ( )» con un número vacío; ahora solo lleva sus velas (`camposDePrueba`).

## §444 — El gráfico grande dibuja solo los indicadores de la estrategia

Visto por Sergi (26/12): al elegir una estrategia de MACD en el gráfico (Watchlist, Risk Mgmt, Backtest de un valor) no salía el MACD. El motor solo declara las medias y los niveles; los osciladores solo se dibujaban en el creador, el Replay y el Backtesting. Ahora `/api/datos` completa el `grafico` con `completaGrafico` (lib/indicadoresGrafico.js), la misma pieza que usan los demás:

- RSI, MACD, Impulse MACD, cambio en %, ATR (cada uno en su panel, con su nivel), Bollinger, máximo y mínimo de N velas, la media de un stop y la línea de tendencia bajista. Estas dos últimas, nuevas también en el Replay, el Backtesting y los planes.
- Se calculan con las velas de antes del periodo, así que valen desde la primera vela. Nada se dibuja dos veces y los indicadores añadidos a mano no se tocan.
- Solo dibujo: ninguna cifra cambia. Prueba: `indicadores-estrategia.js`.
- Y elegir en ese desplegable la estrategia que ya estaba puesta ya no deja el gráfico en «Cargando datos…» (fallo de antes): no hace nada.

## §445 — Las condiciones del gráfico, a la vista («⚙ 10 años · 10.000 €») y «Sin estrategia»

Primer paso para retirar «Backtest de un valor» (decidido con Sergi el 26/12, boceto optimizacion-validar.html). Su capital, periodo, comisiones y filtros mandaban también en la Watchlist y en Risk Mgmt, donde no se veían.

- `components/BotonCondiciones.js`: botón en las dos barras del gráfico, junto a la estrategia (no en el Replay). Dice periodo y capital siempre; en ámbar «· N filtros» si hay alguno encendido. Al pulsarlo, las piezas de siempre: CondicionesSimulacion (prop `siempreAbierto`, sin temporalidad, que está en la fila de velas) y los dos FiltrosPanel. Mismo estado y mismo guardado que antes: ninguna cifra cambia.
- «Sin estrategia», la primera del desplegable verde: solo el gráfico. Se recuerda al recargar. Arreglado de paso: sin estrategia, cambiar de valor, de velas o de periodo no cambiaba las velas.
- Prueba: `boton-condiciones.js`.

## §446 — «Optimización», dentro de «Validar»: ¿aguanta si cambio un poco los números?

Decidido con Sergi el 26/12 (boceto optimizacion-validar.html): sustituye a la pantalla «Optimización» antigua, que solo admite estrategias de código (ya no queda ninguna). La antigua no se retira hasta que Sergi vea esta.

- `lib/optimizaListas.js`: `numerosDe` saca los números de la definición; uno que la regla repite (la SMA 225 de la compra, la cancelación y el stop) es UNO y cambia en todos sus sitios. `casillas`: 9 con un número (4 pasos por lado) o 25 con dos. `veredicto`: miran las de al lado (2 por lado, o las 8 que la rodean): AGUANTA si ≥ 3 de cada 4 ganan al S&P 500 y la típica conserva ≥ 2/3 de la ventaja; A MEDIAS si solo lo primero; DEPENDE DEL NÚMERO si no. Sin ventaja propia, no hay resultado.
- El cálculo es el de «Mejores combinaciones» (cuerpoDe) con `definicionEditor` y sin copias al azar: la casilla de tus números da la misma cifra que la tabla de «Validar».
- `components/OptimizacionListas.js`: bajo la tabla de «Validar», con la lista de la fila elegida; diarias o semanales; «Abrir una copia con estos números» (en el creador, sin guardar). Lo calculado se guarda en el navegador (validar.optimizacion) y deja de valer si cambia la regla, la lista, las velas, los ajustes o MOTOR.
- Fuera, por ahora: elegir los números con unos años y probarlos en los siguientes. Los parámetros «$» de una definición no se ofrecen (ninguna tarjeta los usa).
- Prueba: `optimizacion.js`.

## §447 — «Optimización»: pestaña propia, recomienda y guarda como estrategia nueva

Pedido por Sergi al ver la §446 (quedaba abajo del todo, no se veía dónde se elegía la lista ni cuál era la suya). Boceto optimizacion-pestana.html.

- «Validar» tiene dos pestañas: «¿Funciona en tus listas?» (la tabla y su detalle, igual que antes) y «Optimización». Cada fila de la tabla lleva «Optimizar ›». La lista se elige en un desplegable con buscador (`DesplegableBuscador`, tipo «lista»). Cambiar de pestaña no para el cálculo.
- ★ = los números de tu estrategia; borde azul = la casilla que miras, con su detalle por periodos junto a la tuya y al S&P 500. Fuera los bordes a rayas y cualquier mención en pantalla a «las de al lado»: Sergi vio que confundían. La regla entera está en los «?».
- La app RECOMIENDA (`recomienda`, lib/optimizaListas.js). Cada casilla se juzga por la mediana de lo que ganan ella y las que la rodean. Recomienda otra solo si gana más que la tuya en 2016–2020 y en 2021–2025, y más que el S&P 500; si esa mediana supera en 1 punto o más (`MEJORA_MINIMA`) a la de la tuya; si 3 de cada 4 de las que la rodean ganan al S&P 500; y si no está en un borde. Si no, «Quédate con la tuya» y por qué. A igualdad, la más parecida a la tuya.
- Si lo mejor queda en un borde, calcula 2 números más por ese lado, como mucho dos veces (`mapaDe`). Donde el número no puede seguir (un stop de 1 vela) no es borde. Se deduce de lo guardado: no se apunta aparte.
- Se elige mirando el pasado, sin apartar años para comprobarlo: la pantalla dice siempre «no está demostrada».
- «Guardar como estrategia nueva» sustituye a «Abrir una copia con estos números»: solo sale si la casilla no es la tuya (o son otras velas), propone nombre, no deja repetirlo y la guarda sin salir de «Validar» (`guardaNueva`, components/BuilderPanel.js). La original no cambia.
- Ninguna cifra cambia: el cálculo de cada casilla es el de la §446. Pruebas: `optimizacion.js` y `validar.js`.

En la §447, además: el detalle enseña la peor caída del S&P 500 y el mapa dice qué día se calculó, con «Volver a calcular». Lo calculado no caduca: el periodo es fijo (2016–2025) y la clave cambia con la regla, la lista, las velas, el dinero, la comisión o la versión del cálculo.

## §448 — Retirada «Backtest de un valor»

Con el sí de Sergi (26/12), después de que su contenido tuviera otro sitio:

- El gráfico, el resumen y las operaciones ya estaban en la Watchlist y en Risk Mgmt. Capital, periodo, comisiones, filtros y «Sin estrategia», en las barras del gráfico (§445).
- Color y marcadores: 🎨 en cada fila de «Estrategias» (`components/AspectoEstrategia.js`). Guarda solo lo que se cambia; «El de siempre» quita los marcadores guardados. Si es la estrategia del gráfico, se vuelve a pedir.
- No se llevan: el % por operación (el gráfico calcula siempre con el 100 %), el capital y los años de cada fila (mandan los del botón ⚙) y la tabla ⊞ de todas las estrategias, con las notas del ranking antiguo y el interruptor para desactivarlas (la sustituye la portada de «Estrategias»; ninguna estaba desactivada).
- «Probar» de la Optimización antigua y del Editor abren el gráfico de la Watchlist. Borrados StrategyEditorPanel, StrategyManager y StrategiesManager (este último no se usaba).
- Ninguna cifra cambia. Prueba: `aspecto.js`.

## §449 — «Faltan velas» conoce los festivos de Nueva York

El 26/12 decía «Faltan velas: … hasta el 24/12/2026» porque el 25 la bolsa cerró. `lib/festivosNY.js` calcula los festivos por regla (sin lista que mantener). Contrastado con las velas de AAPL de 2006 a 2026: ningún festivo de más, y solo se escapan los 5 cierres extraordinarios (02/01/2007, 29 y 30/10/2012, 05/12/2018, 09/01/2025). Los de otras bolsas no se cuentan. Solo cambia el aviso. Prueba: `festivos.js`.

## §450 — Retirados la Optimización antigua y el Editor clásico

Con el sí de Sergi (26/12), después de ver la «Optimización» nueva (§447). Comprobado antes: las 22 estrategias se leen enteras en las tarjetas y ninguna usa parámetros «$» ni histéresis.

- La Optimización antigua solo admitía estrategias de código, y ya no queda ninguna. Se van también sus tablas por año, el walk-forward y el azar valor a valor.
- El Editor clásico: lo que hacía se hace en las tarjetas. Si una estrategia llevara algo que las tarjetas no enseñan, el creador lo dice; sigue contando y se conserva al guardar.
- «Backtesting» pasa a «Crear», debajo de «Estrategias» (decidido el 23/12), y desaparece el grupo «Por trasladar».
- Borrados: OptimizacionPanel, EditorPanel, DiagramaEditor, ConditionEditorPanel y ConditionsManager (estos dos no se usaban), /api/optimiza, lib/optimizacion, lib/conclusiones, lib/edge, lib/rejillaParametros y lib/editor/exporta. De lib/azar se queda lo que usan Backtesting y «Mejores combinaciones»; la mediana, la media y el percentil pasan a lib/estadistica.
- Borrada la estrategia «R-V50 EMA10/11 (SP500 over EMA)», de formato antiguo (copia en backups/rv50_antigua_borrada_20261226.json).
- Ninguna cifra cambia. Prueba: `aspecto.js`.

## §451 — Validar el sistema entero: la lista, la estrategia y el filtro de mercado

Decidido por Sergi (26/12, boceto `bocetos/validar-sistema.html`, con sus seis recomendaciones). El detalle de una combinación
(`components/backtesting/DetalleSistema.js`, en «Validar» y en «Mejores combinaciones») responde a tres preguntas y da una CONCLUSIÓN que
sustituye en toda la app a «Demostrada / Prometedora / No gana al índice». La regla, pura, en `juicioDe` (`lib/buscador.js`):

- **¿Aporta la lista?** Mantenerla frente a mantener TODO el screener sin elegir (`TODO`, vista:0: tiene la misma ventaja de «empresas que siguen
  existiendo») y frente al S&P 500. En los dos periodos, sí; solo en los 10 años, no está claro. El Nasdaq-100, solo frente al S&P 500.
- **¿Aporta la estrategia?** En los 10 años gana a mantener la lista y al S&P 500; para el sí, además a la lista en los dos periodos y al 95 % de
  las copias al azar en los dos.
- **¿Aporta el filtro de mercado?** Siempre el mismo: no comprar con el SPY bajo su media de 200 sesiones (40 semanas). Sí = gana al menos un 10 %
  más por punto de caída sin costar más de 1 punto al año. Se calcula con un botón (`calculaFiltro`) y se guarda en la fila (`filtro`); al
  recalcular la fila se pierde.
- Estrategia sí: «Úsala» (o «Busca otra lista» si la lista no aporta). Estrategia dudosa: «No está claro». Estrategia no: según la lista, «Mejor
  mantén la lista», «No está claro» o «Descártala». Listas hechas hoy: «No cuenta como prueba». Sin sus referencias: «Falta la referencia».

`conReferencias` (`lib/calculaCombinaciones.js`) añade delante las referencias que falten o ya no valgan. Encima de las cifras, «CAGR» y «Peor
caída»; la barra más larga es el CAGR más alto del panel y las demás van en proporción (pedido por Sergi). Ninguna cifra cambia. Sin cambios en la base.

## §452 — Mantener una lista entera en un plan

En un plan, una estrategia que solo compra y mantiene (`esCompraYMantiene`: tu «Buy&Hold») aplicada a una vista del screener o a una lista a mano,
sin filtros, COMPRA LA LISTA ENTERA a partes iguales y la sigue (`mantieneLista`, lib/planes/estrategia.js): cada lunes vende lo que sale y, con ese
dinero, compra solo lo que entra. Antes compraba solo hasta «máx. N» posiciones. Es la MISMA regla de la referencia «Buy&Hold de la vista (sigue la lista)» (§277):
`plan-vista.js` comprueba que da lo mismo día a día, con aportaciones, comisiones, el 1 % y los impuestos de julio. Con el Nasdaq-100 o con filtros, como antes.

- En la pieza no salen velas, reparto ni «dónde espera el dinero»: siempre está comprada (lo que sobra, en liquidez). En la tabla de alternativas no salen
  las dos filas que serían el mismo plan.
- «Mantener esta lista en un plan ›» en el detalle de una combinación (referencia o «Mejor mantén la lista»): plan nuevo, sin guardar.
- Una vista en un plan admite hasta 600 valores distintos (eran 150), como el Backtesting. /api/plan pasa también la máscara de las vistas con varias piezas.
- Ningún plan guardado cambia: ninguno usa «Buy&Hold» con una lista.
- Arreglado: desde §335, un plan nuevo con una lista o una vista no se calculaba («Faltan velas en la caché: .»): pedía las velas de un símbolo vacío.

## §453 — El Nasdaq-100 entero en los planes y aviso de la empresa que pesa demasiado

- «Valores · dónde se aplica» de un plan: un solo desplegable «Lista» con buscador (la que marques abajo, el Nasdaq-100 entero, tus vistas). El Nasdaq-100
  entero (universo `ndx_todo`) es el del Backtesting: cada empresa solo mientras está en el índice, desde 2016, con cuántas empresas faltan. Vale para cualquier
  estrategia; con «Buy&Hold» se compra entero y se siguen sus cambios (§452). Referencia «Buy&Hold del Nasdaq-100 (lo sigue)».
- Aviso ⚠ en el «Resumen» del plan (`empresaQueMasPesa`) si una empresa pasa del 25 % del dinero (y de vez y media lo que le tocaría con «máx. N posiciones»), y en
  «Validar» si pesa ≥ 25 % al final de «Mantener la lista», con lo que habría dado sin ella. Solo avisa: por decisión de Sergi (26/12) la app no recorta ni
  rebalancea dentro de una lista, salvo que algún día lo diga el plan (opción aparte, sin hacer).
- Ninguna cifra cambia.

## §454 — Fuera la prioridad «Ranking por métricas» y el recálculo diario de las notas antiguas

- «Criterio de entrada» (Backtesting y planes con lista) ya no ofrece «Ranking por métricas (sesgo futuro)»: ordenaba compras del pasado con una nota de hoy.
  Quitada también del cálculo y de la petición (`scoreMap`). Unos ajustes viejos que la llevaran pasan a «Alfabético» (`mergeAsignacionMc`). Ningún plan la usaba.
- Al abrir la app ya no se recalculan las notas del ranking antiguo (ni su ajuste en Configuración › Ranking). A mano se siguen calculando en el mantenimiento
  de la Watchlist; `ranking_results` no se toca. Quedan usándolas: ese mantenimiento y el orden de los valores en el selector de Backtesting y planes.
- Ninguna cifra cambia con los demás criterios.

## §455 — La ficha del valor: cómo fue cada estrategia, a 3, 5 y 10 años

- «Cómo fue cada estrategia en X» (ficha de la Watchlist): botones 3 / 5 / 10 años, CAGR y peor caída (con los cierres de cada día) de cada estrategia de tarjetas y de
  comprar y mantener, de mayor a menor CAGR; «Ver» la pone como estrategia activa en el gráfico. Si se deja abierta, se abre sola en el siguiente valor.
- `historiaDe` / `medidasDe` (lib/paraHoy.js): empieza sin nada, cada operación con todo el dinero, sin comisiones; con semanales, cada operación en su día (`enSuDia`).
  /api/para-hoy con historia pide 15 años de velas (los que haya en la caché).
- Sustituye a la idea del ranking («la mejor estrategia de cada valor»). Medido (26/12, 680 valores, 2016–2025): la mejor de los 5 años anteriores repite el 8 % de las veces
  (azar, 5 %) y da casi lo mismo que la mejor de otro valor; por eso el aviso.

## §456 — Retirado el ranking antiguo entero

- Pedido por Sergi (26/12) tras medir su idea y ver §455. Fuera: las columnas de notas y métricas del «Mantenimiento Watchlist» (con Actualizar, Recalcular y Estrategia activa /
  Top estrategia), Configuración › Ranking, el puesto en el selector de valores, /api/ranking-activo, lib/metricasRanking.js y lib/rankingRecalculo.js. `cagrSimple` pasa a lib/utils.js.
- El mantenimiento se queda con: símbolo, nombre, tipo, listas (añadir, quitar, crear, renombrar, borrar, mover varios), buscador, «Analizar» candidatos, editar y eliminar. Se abre por símbolo.
- El selector de valores de Backtesting y planes ordena por nombre. Borrar una estrategia ya no toca `ranking_results` (vacía; copia de sus filas en backups/).
- Los ajustes del ranking (`settings.ranking`) se quitan al leer los ajustes y desaparecen de la base con el siguiente guardado.

## §457 — Borrada la tabla vacía `ranking_results`

- Con el sí de Sergi (26/12), tras el §456. Tenía 0 filas y nada dependía de ella; ningún código la lee ni la escribe. `sql/ranking_results_borrar.sql` (con REVERSIÓN: estructura, índices, política y permisos), aplicado en la base local el 27/12.

## §458 — Cada media móvil con su temporalidad y su tipo de línea

- Pedido por Sergi (27/12) para operar pullbacks en velas pequeñas viendo medias diarias. En «Medias móviles», cada media tiene «velas» (Gráfico, 15m, 1h, 4h, D, W, M) y «línea» (continua, discontinua, puntos, rayas). El nombre lleva la temporalidad («EMA20 D»). Sirve en el gráfico grande y en el Replay (uno o varios valores).
- `lib/mediasVelas.js` (puro) y `components/useVelasMedias.js`. Sobre velas más pequeñas que las de la media, cada vela usa las grandes YA CERRADAS más el precio de esa vela: sin futuro, y al cerrar coincide con la media de esa temporalidad. Sobre velas más grandes, no se dibuja. Con 15m la media solo tiene los ~60 días que da Yahoo. Ninguna cifra cambia. Prueba: `medias-velas.js`.

## §459 — Condición «Vela pequeña» (RETIRADA, §468)

- Pedida por Sergi (27/12): recorrido (máximo − mínimo) de la vela ≤ 1/n del de la anterior (3 = un tercio). En «Rupturas» del catálogo. Prueba: `vela-pequena.js`.

## §460 — Condición «Falsa ruptura del mínimo» (RETIRADA, §468)

- Pedida por Sergi (27/12, de un vídeo): la vela baja del último mínimo de swing confirmado (2/2), hecho hace más de 3 velas, y cierra por encima; solo la primera que lo pierde. En «Rupturas». Prueba: `falsa-ruptura.js`.

## §461 — Condición «Al azar»

- Pedida por Sergi (27/12) para tener una estrategia que compre y venda por sorteo y compararla con las suyas. En «Calendario»: una de cada N velas de media, con número de sorteo.
- El sorteo sale de la fecha, el número y cierre ÷ apertura de la vela (no cambia con los splits): se repite igual siempre, es distinto en cada valor y no mira el futuro. Prueba: `al-azar.js`. Ninguna cifra guardada cambia.

## §462 — «Validar»: volver a calcular cuando la estrategia ha cambiado

- Visto por Sergi (27/12): al cambiar la regla, la fila calculada solo llevaba un ⚠ y ya no tenía botón. Ahora hay un aviso arriba con «↻ Volver a calcular», otro en cada fila vieja y sus cifras salen atenuadas. No se recalcula solo (tarda cerca de un minuto por lista). Lo mismo si cambian los filtros de la vista o los ajustes. Ninguna cifra cambia.

## §463 · El S&P 500 con las empresas de cada momento

Las vistas del screener parten de las empresas de HOY: las que se hundieron o fueron compradas no están, y eso favorece cualquier prueba. El
Nasdaq-100 entero (§423) ya usaba las de cada fecha; ahora también el S&P 500 («S&P 500 de cada momento», `sp500_todo`), en «Validar»,
«Mejores combinaciones», «Comparar» y los planes.

- **Miembros:** `node scripts/universoSp500.js --guardar` los reconstruye desde Wikipedia (la lista de hoy, deshaciendo la tabla de cambios) y los
  guarda en `universo_miembros` con indice «SP500», desde 2010. Contraste con la lista del artículo a cada 1 de enero: idéntica en 2018, 2024 y
  2025; 2–5 diferencias en 2014–2017; peor antes de 2012. De 2019 a 2023 el artículo no trae la lista legible entera. No cambia la estructura de la base.
- **Precios:** `node scripts/llenaCachePrecios.js --universo SP500 --desde 2005-01-01` y después `node scripts/universoSp500.js --revisa`: Yahoo
  da a veces, con el símbolo de una empresa desaparecida, los de OTRA (Dell, EMC, Sandisk…). Un tramo vale si sus precios cubren el 60 % de su
  paso por el índice; si no, `excluido_motivo` = «sin precios: …»: no se compra y cuenta entre los que faltan.
- **Código:** `INDICES_BT` y `esIndiceBt` (lib/universoBacktesting.js) sustituyen a las comparaciones con el Nasdaq-100. La base da 1.000 filas por
  lectura: los miembros y los símbolos se leen por páginas.
- **Límite:** siguen faltando los precios de casi todas las desaparecidas: el resultado puede salir mejor de lo real, y la pantalla dice cuántas son.

REVERSIÓN: `DELETE FROM public.universo_miembros WHERE indice = 'SP500';`

## §464 · Las vistas del screener, con las empresas que estaban en el índice en cada fecha

Una vista aplicaba en el pasado los filtros con las cuentas de cada fecha, pero «S&P 500» y «Nasdaq-100» eran los miembros de HOY: de 511 empresas
que ya cotizaban en 2016, 166 no estaban entonces en ninguno de los dos. Ahora /api/replay-vista (Replay, Backtesting, «Validar» y planes) usa los
miembros de cada lunes (`miembrosDelDia`, lib/screener/enFecha.js, con `universo_miembros`). La pantalla del screener, que mira hoy, no cambia.

- **Las que salieron:** `cargaScreener.js` baja también las cuentas de las que estuvieron en un índice desde 2011 y tienen precios. Entran en
  `screener_empresas` sin ninguna marca: la pantalla no las lee, y no cuentan en el técnico ni en los percentiles de hoy. Tras la primera carga,
  `fotosScreener.js --todas`. En las fotos sí cuentan (mediana del P/S del sector y percentil de fuerza), porque existían.
- **«Tus listas»** siguen siendo las de hoy: una vista que las lleve avisa con ⚠ de que no es una prueba limpia. «Todo el screener», la referencia
  de «Validar», ya no las cuenta.
- **Cambian las cifras** de todo lo calculado con una vista (combinaciones, planes y Replays): las filas viejas avisan con ⚠. Límite de valores
  distintos por vista: 900 (eran 600).

## §465 · En el pasado, «Tus listas» no cuentan

Sergi usa sus listas para operar hoy y las quiere en sus vistas, pero en un cálculo del pasado son trampa: las hizo sabiendo cuáles subieron. Con los
miembros de cada fecha, `evaluaFoto` (lib/screener/enFecha.js) ya no mira `en_listas`: vale para todo lo que pide /api/replay-vista (Replay,
Backtesting, «Validar», «Mejores combinaciones» y planes). El screener, la Watchlist y «Para hoy» usan `evaluaVista` y siguen contándolas.

- **En pantalla:** una línea en el plan y en el detalle de «Mejores combinaciones» (`SIN_TUS_LISTAS`, lib/builder/vistaPlan.js); se va el ⚠ de §464.
- **Una vista que solo mire «Tus listas»** da un error que lo explica. Una lista concreta se puede seguir probando aparte.
- **Cambian las cifras** de las vistas que las llevaban: sus filas avisan con ⚠ y hay que volver a calcularlas; las que no, siguen al día.

## §466 · La caída con operaciones cerradas, entre paréntesis

Pedido por Sergi: el Max Drawdown (vela a vela, desde el pico) mezcla dinero perdido con ganancias en pantalla que se devuelven antes de vender. Detrás
de él sale ahora, en gris y con su explicación al pasar el ratón, la mayor caída del dinero contando solo las operaciones ya cerradas
(`components/CaidaCerrada.js`, `textoCaidaCerrada`).

- **Dónde:** «Resumen» de la Watchlist (Compuesta y Simple), la comparativa del Backtesting (fila de cada estrategia: `maxDDCompound`, que ya se
  calculaba) y las cifras de «Señales en el gráfico» (`caidaCerrada`, lib/ddVelaAVela.js). Buy&Hold no la lleva: solo tiene una operación.
- **Manda la de siempre:** una estrategia que aguanta las pérdidas sin vender tendría aquí una caída pequeña. Ninguna cifra anterior cambia.
- **Ejemplo comprobado con una cuenta aparte:** «23 EMA20 breakouts» en BTC-USD, 12/2016–12/2026. Semanal: −72,3 % (−30,1 %). Diaria: −54,5 % (−48,2 %).

## §467 · «En el ocioso», con varias estrategias en la cartera

Con dos estrategias con lista, «Tu dinero» decía «En el ocioso −71 % · en valores, el 171 %»: sumaba la parte invertida de cada estrategia, que es sobre
SU dinero. Ahora `cifrasPlan` la saca del reparto diario del libro, como «Dinero en valores». Solo cambia esa cifra y la de cada año; el resto, igual.

## §468 · Fuera del catálogo «Vela pequeña» y «Falsa ruptura del mínimo»

Sergi las probó y no le merecieron la pena. No las usaba ninguna estrategia, plan, alerta, señal, vista, replay ni tesis. Se van con sus fichas, su cálculo
(`falsaRupturaDe`) y sus pruebas. Ninguna cifra cambia. Para recuperarlas: commits 0c773d7 (§459) y 7f0a155 (§460).

## §469 · El motor no compra con la venta ya cumplida

Norma de fidelidad: si al cierre de la señal ya se sabe que habría que vender, no se compra. Son dos casos (`ventaCumplida`, lib/editor/interprete.js):

- **La condición de venta ya se cumple** al cierre de la vela de la señal.
- **El stop ya está por encima de ese cierre** (nivel de la vela, mínimo de velas, swing, SuperTrend o patrón). Ejemplo: cierra a 100 con el stop en 104.

Forma parte de la señal, como los filtros: vale para el Backtesting, «Validar», planes, Replay, alertas, «Para hoy» y el screener. Una señal de un momento se
pierde; una de estado compra cuando la venta deja de cumplirse. **No se aplica** a las órdenes en un nivel (compran más tarde, a otro precio: §376) ni a la
entrada forzada de las copias al azar. Un hueco que abre por debajo del stop no se sabe la víspera: esa compra y su venta en la misma apertura siguen.

**Cifras** (612 empresas, 2016–2025): solo cambian 3 de las 34 estrategias. «Azar» en el Nasdaq-100 11,85 → 11,93 y en el S&P 500 9,16 → 6,02; «24 Ruptura con
volumen» 7,31 → 7,36 y 4,03 → 2,69; «Fuerza de seis meses, sale en mínimo de 100», 4 de 2.456 operaciones y la misma cartera. Por eso NO se sube `MOTOR`
(lib/buscador.js): se recalculan solo las filas de esas estrategias. Prueba: scripts/comprobaciones/venta-cumplida.js.

## §470 · «Cómo vendo»

Tarjeta nueva del creador, entre «Vendo cuando…» y «Protección»: «Cómo compro» al revés. Dos formas, una para todas las condiciones de venta:

- **A la apertura de la vela siguiente a la señal** (lo normal, como siempre). La definición no cambia: sin `def.ordenVenta`.
- **Con una orden en el mínimo de la vela de la señal** (`ordenVenta: { tipo: 'minimo', ajuste: 'fijo' | 'soloSube', cancelar? }`). Rige desde la vela
  siguiente; vende si el precio baja hasta ahí (si abre por debajo, a la apertura). Ejemplo: mínimo en 97 → baja a 96, vende a 97; abre a 93, vende a 93; no
  baja de 98, no vende.

Reglas: la orden nunca baja; otra señal con el mínimo más alto la sube; con «Cancelar la orden si…» se quita al cierre en que se cumple. Con un stop vende el
que esté más alto. El tope de velas y un objetivo que abre ya por encima van antes (venden a la apertura). El mínimo de N velas, el de swing, el SuperTrend y
el stop del patrón no están aquí porque ya son stops de «Protección». «Al cierre» se descartó: Sergi vende a mercado con la vela cerrada, y medido no da ventaja.

La alerta de salida avisa al poner o subir la orden (`senalVenta.tipo = 'orden'`) y al vender. Las órdenes de venta no cuentan en el embudo de señales.
**Ninguna cifra cambia** en lo guardado. Prueba: scripts/comprobaciones/como-vendo.js (con la condición «cierra bajo la EMA», las mismas operaciones que el
stop `emaMinimo`).

## §471 · «Restaurar copia» repone los permisos de los archivos de las tesis

Desde la restauración en el PC nuevo (09/12/2026) no se podía ver ni subir ninguna imagen ni adjunto de las tesis («new row violates row-level security
policy», HTTP 400). Las tres políticas del bucket `tesis-archivos` son de `storage.objects`, y `restaurar.js` solo recupera de storage las FILAS.

- Repuestas con `sql/tesis_archivos_permisos.sql` (las mismas de `sql/tesis_adjuntos.sql`; se puede repetir; lleva su reversión).
- `restaurar.js` lanza ese mismo SQL al final de la restauración, en la misma transacción, vengan o no en la copia, y falla con un aviso claro si al acabar
  no están las tres. `--prueba` también lo comprueba.
- Si se añade otra política a `storage` o `auth`, hay que ponerla en ese SQL: del volcado no sale.

## §472 · «Usar en un plan» lleva lo mismo que «Validar»

Antes, desde «Validar», el plan salía sin lista, con máx. 4 posiciones y orden alfabético; «Validar» usa 10 y momentum 120, así que no daba lo mismo.

- «Usar en un plan ▾» lleva la LISTA de la fila elegida (en «Optimización», la suya), las POSICIONES y el CRITERIO (`listaParaPlan`, lib/buscador.js, con el
  mismo `reglasDeReparto` que el cálculo). Arriba del menú: «Irá con: Vista «X» · 10 posiciones · entra antes la que más ha subido». Vale para un plan nuevo y para
  añadirla a uno guardado; si ese plan ya usa la estrategia, se abre sin cambiar nada y lo dice. «Buy&Hold» lleva la lista entera, sin posiciones. El dinero,
  las comisiones y los impuestos son los del plan. Desde «Crear» no hay lista: la pieza sale como siempre.
- «Posiciones» en «Validar» (1 a 20, el tope de un plan). No calcula nada solo: las listas salen «Sin calcular» hasta que se pide. «Ya calculadas: 5 · 10» cambia
  de un número a otro. Vale también para «Optimización», cuyos mapas ya dependían de los ajustes.
- Cada número guarda sus filas: las de siempre (el número de «Mejores combinaciones») conservan su clave; las demás, `estrategia|lista|5`. Solo las lee «Validar»
  (`leerCombinaciones(ctx, { variantes: true })`): Estrategias, Planes, «Mejores combinaciones» y «Para hoy» siguen con las de siempre. Sin cambios en la base;
  al borrar la estrategia se borran todas.

**Ninguna cifra cambia.** Pruebas: scripts/comprobaciones/validar.js. Contraste en la app (fuerza de seis meses, Nasdaq-100, 5 posiciones): «Validar», con 0,36 € por
compra, 40,45 % y −39,63 %; el plan que sale del botón, sin comisión ni impuestos, 40,45 % y −39,63 %. Con los del plan (0,1 % y España), 35,4 %.

## §473 · Fuera el «cálculo 1» de los filtros del Backtesting

Los filtros del panel (Backtesting) y del botón ⚙ del gráfico tenían dos cálculos, C1 y C2. Queda uno, el que era C2, sin botones; el campo `calculo` de los
filtros guardados en el navegador se ignora. Ningún plan, estrategia ni alerta de la base los usaba.

- **Sin dato, no se compra.** El C1 dejaba comprar mientras la media no existía. Ejemplo: META cotiza desde mayo de 2012; con «valor > EMA 200» semanal, en
  febrero de 2016 no tenía 200 semanas y el C1 la compraba. Vale también si no se pueden descargar las velas del filtro (antes operaba sin él): se avisa.
- **El índice, con toda su historia.** El C1 calculaba la media del S&P solo desde el primer día del valor.
- Comparaciones estrictas (>, no ≥).
- En «un valor» (gráfico de la Watchlist, `lib/backtestActivo.js`) las series de los filtros llevan su propio calentamiento, como en el Backtesting: antes el
  índice se recortaba al primer día del valor y las semanas se pedían cortas. Con «sin dato, no se compra» habría bloqueado compras válidas.

La carga de velas anteriores al periodo (para que las medias lleguen dibujadas el primer día) no cambia.

**Cifras** (lista Degiro, 2016–2025; 7 filtros × 8 estrategias): iguales en 55 de 56, R3 incluida (21.769,29 €); «23 EMA20 breakouts» con S&P y valor > EMA 200,
84.091 → 78.935 €. En empresas jóvenes cambia más: cruce de EMA 20 con S&P > EMA 200, 31.508 → 24.506 €. Medido con bocetos/estudio-sistemas/c1-c2.js.
Prueba: scripts/comprobaciones/filtros-backtest.js.

## §474 · Los filtros del Backtesting forman parte de la señal, como en los planes

Antes: la estrategia corría sin ver el filtro y luego se borraban las compras que no dejaba; con la compra se perdía la operación entera. Ahora el motor de las
tarjetas recibe el filtro (`ctx.filtro`, `filtroDeSenal` en lib/filtros.js) y lo mira al cierre de la señal, igual que las filas de un plan (`filtrosExtra`):
una señal «de estado» compra cuando el filtro vuelve a dejar; una «de un momento» (cruce), bloqueada, se pierde.

- Ejemplo: valor plano a 100 que desde d10 cierra a 104, 106…; el filtro deja desde d13. Compra a la apertura de d14, a 110 (antes no compraba nunca).
- Sitios: Backtesting (una y varias estrategias; el mapa del filtro se hace ANTES de ejecutar), gráfico de un valor y panel del activo.
- «Buy&Hold» sigue entrando y saliendo con el filtro. Las fuentes de código (ya no hay ninguna guardada) conservan el camino antiguo (`filtraPorEntrada`).
- La marca ⊘ la pone el intérprete: una por racha de velas bloqueadas, solo en órdenes con nivel.

**Cifras** (lista Degiro, 2016–2025, concentrado máx. 4): R1, R2 y R3, iguales (R3 compra en un cruce). «Fuerza de seis meses, sale en mínimo de 100» con S&P > EMA 10,
60.695 → 208.930 €; SuperTrend 10/3 con S&P > EMA 10, 54.693 € igual.

**Diferencia que quedaba**: para una EMA 200 el panel cargaba 600 velas previas y la fila de un plan 250 (la R3 como plan daba 21.617,62 € en vez de 21.769,29 €). Resuelta en §476.
Prueba: scripts/comprobaciones/filtros-backtest.js (incluye panel = fila de plan con la misma historia).

## §475 · Aviso: la comparación con Buy&Hold no es justa mientras el filtro no tiene datos

Pedido por Sergi (29/12). Una empresa que acaba de salir a bolsa no tiene aún la media del filtro: la estrategia no puede comprar y «Buy&Hold» sí. Se avisa en una
línea, con la fecha desde la que la comparación sería justa y un «?» con el ejemplo y el detalle por valor, en los resultados del Backtesting y en «Resumen» del gráfico.

- Fecha justa = la vela siguiente a la primera en la que TODOS los filtros encendidos tienen dato (`comparacionJusta`, lib/filtros.js); con varios valores, la del último.
  Ejemplo: cotiza desde su vela 1, EMA 200 en la 200 → puede comprar a la apertura de la 201. Poniendo esa fecha de inicio, el aviso desaparece.
- Un valor que no llega a tener dato en todo el periodo se dice aparte. Hasta 10 días de retraso no se avisa. Con una vista o un índice «de cada momento», tampoco.
- Solo mira los FILTROS, no las medias de la propia estrategia.
- Viaja en `avisosFiltros.sinMedia`; lo pinta components/AvisoComparacion.js. Prueba: filtros-backtest.js, parte 5.
- De paso: el «?» de los filtros en ⚙ se abría detrás de su ventana (`zIndex` en vez de `zIndice`).

(El commit de §474 salió con el título de §473 por error: V9.1547 es «los filtros forman parte de la señal».)

## §476 · Los filtros de un plan cargan la misma historia que los del Backtesting

Una EMA necesita unas 3 veces su periodo para asentarse. Los filtros del Backtesting ya cargaban 3 × periodo (lib/periodo.js); las filas de filtro de un plan (`filtrosExtra`),
solo su periodo o las 250 velas de siempre. Ahora también 3 × (`velasFilasExtra`, lib/editor/historia.js); una fila semanal sobre velas diarias, × 5.

- Ejemplo: EMA 200 → 600 velas (antes 250); EMA 50 semanal → 50 × 3 × 5 = 750 diarias (antes 286); EMA 50 diaria → 150, caben en las 250 de siempre: igual.
- La condición que ya pide toda la historia (caída desde el máximo histórico) no se multiplica. Sin filas añadidas en el plan no cambia nada.
- LÍMITE: un plan en velas diarias lee 6 años de antes del periodo (unas 1.500 velas): alcanza para una media de hasta 500.
- Ningún plan guardado el 29/12 llevaba filas de filtro en sus estrategias: ninguno cambia.

**Cifras** (Degiro, 2016–2025, concentrado máx. 4 salvo la EMA 20, en slots; 9 de 42 pruebas cambian y las 35 comparables quedan idénticas al panel):

| Filtro | Estrategia | Antes | Ahora |
|---|---|---|---|
| S&P > EMA 200 | Fuerza de seis meses, sale en mínimo de 100 | 188.990 € | 177.559 € |
| S&P > EMA 200 | Fuerza de un año | 139.847 € | 137.683 € |
| Valor > EMA 200 | Fuerza de un año | 147.866 € | 147.155 € |
| Valor > EMA 200 | EMA 20 de prueba | 28.952 € | 29.198 € |
| S&P > EMA 50 semanal | RSI de 50 con volumen | 67.756 € | 109.908 € |
| S&P > EMA 50 semanal | Fuerza de seis meses, sale en mínimo de 100 | 174.575 € | 164.016 € |
| S&P > EMA 50 semanal | Fuerza de un año | 137.134 € | 135.016 € |
| S&P > EMA 50 semanal | EMA 20 de prueba | 20.554 € | 21.547 € |
| S&P > EMA 50 semanal | EMA 20 de prueba, solo TSLA | 39.083 € | 42.890 € |

Pruebas: filtros-extra.js (velas que carga cada fila) y filtros-backtest.js (panel = fila de plan, cada uno con su propia carga).
De paso: el botón «Después de impuestos (cálculo 2)» de Comparar pasa a «Después de impuestos».

## §477 · Replay: la media y las ▲ de la estrategia, bien puestas

Dos fallos vistos por Sergi en ^GSPC semanal con «23.6 EMA20 breakouts…» (29/12). Solo el dibujo: las operaciones ya se calculaban bien.

- **La media.** `graficoSenal` leía el intervalo de `valoresDe`, que solo devuelve los parámetros de la lista: salía siempre «diario» y en un Replay
  semanal dibujaba la EMA 20 DIARIA (22/10/2018: 2.779; la semanal, 2.805). Ahora lo lee de los parámetros guardados.
- **Las ▲.** Con una orden «stop» (en el máximo de la vela de la señal: las 23, V50, SMA225 + EMA20) la ▲ salía en las velas en que la orden ESPERABA:
  280 ▲ para 140 compras, ninguna en su vela. Ahora sale en la vela en que COMPRA (`ESPERAN_PRECIO`, lib/replay/senales.js). «Señal ⏭» salta a esas
  velas. `ORDENES_NIVEL` (alertas, «Para hoy», screener) no cambia. Con orden a la apertura siguiente, la ▲ sigue en la vela de la señal.
- **El recuento** junto a la señal: las que han salido desde que empezó el Replay hasta hoy (antes, las de toda la historia, también las futuras).

## §478 · Replay: la orden recién puesta, elegida; flechas, Supr y panel que se mueve

Pedido por Sergi el 29/12. Igual con un valor y con varios (lib/replay/borrador.js: `teclaLinea`, `pasoPrecio`, `sigueElegida`, `lineaDeOrden`).

- Al poner una orden queda ELEGIDA su entrada. ↑ ↓: 0,1 % (Mayús, 1 %) y como poco un céntimo. SUPR: en la entrada cancela la orden; en el stop o
  el objetivo, quita solo ese. Una orden a mercado también queda elegida (Supr la cancela). Esc o un clic fuera: deja de estarlo.
- Al mover la ENTRADA (teclas, arrastrando o en su casilla), el stop y el objetivo la acompañan al mismo %. Ej.: 100 / 95 / 110 → entrada a 120:
  114 / 132. Ya no existe el aviso «no puede pasar al otro lado de su stop».
- El panel Compra / Venta / ⚙ se ARRASTRA (por ⠿ o por cualquier hueco) y recuerda el sitio (localStorage `replay.panel`); doble clic en ⠿: a su
  sitio. Se guarda la distancia al borde más cercano: abajo, crece hacia arriba. En la rejilla de varios valores va en la cabecera y no se mueve.

## §479 · Replay: la misma cabecera con uno y con varios valores, curva como en Backtesting y Watchlist oculta

Pedido por Sergi el 29/12.

- `CabeceraReplay` (components/Replay.js), de lado a lado y también en pantalla completa: título, «?», velas (★ = las de la estrategia de la
  señal), señal de hoy, pestañas (Gráfico · Operaciones · Curva del capital; con varios, además «Por valor», «Por fila» y el orden) y, siempre
  arriba a la derecha, «✕ Salir del Replay» en rojo relleno. Es el ÚNICO botón de salir: fuera los del panel, la barra de abajo y «⏪ Replay»
  encendido. La fila de velas de la barra del gráfico no sale en el Replay (está en la cabecera).
- La WATCHLIST se oculta al empezar un Replay de un valor (enseña datos de HOY). «☰ Ver Watchlist» la saca; al salir, vuelve sola.
- La CURVA es `components/EquityChart.js` (el de Backtesting): ejes, zoom, fecha y valores al pasar el ratón, peor caída marcada; líneas que se
  encienden y apagan. Con varios valores, también el Buy&Hold del S&P 500. EquityChart gana dos opciones, `nombres` y `conFecha`; sin ellas, igual
  que antes. `curvaGrafico` (lib/replay/horas.js) pasa las horas a segundos.
- De paso: en pantalla completa el gráfico no llenaba el alto (quedaba una franja vacía); arreglado.

## §480 · Replay: preguntar si se guarda al salir

Pedido por Sergi el 29/12 (la mayoría de sus Replays son pruebas y tenía 67 guardados). Igual con uno y con varios valores.

- `sesionReplay(ctx, { id, nombre, estado }, avisa)` (lib/replay/guardados.js) lleva el guardado de un Replay abierto, con las peticiones EN COLA.
  Mientras practicas se guarda una COPIA desde la primera orden (o «Ejecutar solo»), por si se cierra el navegador. Solo avanzar velas no guarda nada.
- Al salir (`VentanaSalirReplay`): «Guardar» (con nombre) · «Salir sin guardar» · «Cancelar». Nuevo sin órdenes: sale sin preguntar. Uno ya guardado:
  pregunta solo si ha cambiado (`huella`), y «Salir sin guardar» lo deja como estaba. El nuevo que no se guarda borra su copia.
- También pregunta al cambiar de velas, abrir otro Replay, cambiar de valor o ir a otra sección (en estos dos ya se ha cerrado: «Cancelar» lo vuelve a
  abrir donde estaba). Con la ventana abierta, ▶ se para y las teclas del Replay no actúan. Si la base falla, la ventana lo dice y sigue abierta.
- Cambiar el nombre de uno guardado se guarda al momento. Los que ya había en «Mis replays» no se han tocado.
- De paso: abrir un Replay guardado estando en Fundamentals o Risk Mgmt vuelve a la Watchlist (antes se abría sin verse).

## §481 · Replay: «Compra» y «Vende», puntos de señal y partir de cero

Pedido por Sergi el 30/12. Igual con uno y con varios valores.

- La barra tiene dos cajas, «Compra» y «Vende» (`LadoSenal`, components/Replay.js), cada una con las estrategias y las condiciones por separado. Vacía (✕) =
  esa señal no se busca. Sustituyen a «Señal», al selector «a qué salta» y a «Sale con» de ⚙. Al elegir una estrategia en «Compra», «Vende» se pone con la misma.
- `senalesPar` (lib/replay/compraVende.js) junta las dos: misma estrategia → sus operaciones; una de cada → la entrada de una y las salidas de la otra en el
  mismo motor (`ctx.entradasForzadas` / `ctx.salidasForzadas` del intérprete, que sin usarse no cambian nada); dos condiciones → a la vela siguiente.
- MARCAS (`marcasPar`): ● en la vela en que la orden se pone o cambia de precio (compra, morado, encima; venta, naranja, debajo); ▲ ▼ al ejecutarse. En la vela
  de la ejecución no hay punto de ESA orden; si al cierre se pone la contraria, sí. Se ocultan en «👁 Marcas» (`replay.verSenales` del navegador). Las
  operaciones propias acaban en ▼ (antes, un círculo) y no se repite la flecha de la estrategia en la misma vela.
- «Señal ⏭ / ⏮» van a los puntos y, si la orden no lleva punto (sigue un nivel vela a vela, objetivo, tope de tiempo), a la compra o venta.
- SE PARTE DE CERO: `desde` = el día en que empieza el Replay; ni órdenes ni operaciones de antes. S&P semanal, 23.6, desde el 05/02/2018: puntos 05, 12 y
  19/02, compra el 26/02 a 2.757,37; antes arrastraba una compra de 2016. Cambia lo que hace «Ejecutar solo» (acordado).
- Con una vista del screener, «Ejecutar solo» ya no copia compras de valores que ese día no estaban en la lista (solo se filtraban las señales).
- «Sin dinero» dice por qué cuando el % elegido no llega para una acción.
- Pruebas a mano: replay-compra-vende.js.

## §482 · Replay: panel de órdenes, etiquetas, cruz y lupa

- Panel de órdenes en dos líneas: botones en una fila, ganancia grande en € y %, y la ayuda en un «?».
- Etiquetas como en la Watchlist, también «All» (capital, resultado, caída y días: `tradesDe` con las velas), y el recuadro al pasar el ratón. En el Replay las
  cajas empiezan más abajo (`cajasDesde`): la barra tapaba la primera. Con varios valores, botón 🏷 / % / All.
- Al marcar un precio: cruz de 1 píxel y lupa centrada en el cursor (components/LupaReplay.js; se apaga en ⚙ «Lupa»). Líneas de las órdenes, 1 píxel.
- Fuera la 🎯 suelta; el doble clic en el gráfico sigue.

## §483 · La lupa, herramienta del gráfico; puntos de señal más pequeños

Pedido por Sergi el 30/12.

- components/LupaGrafico.js: 🔍 en la barra vertical, debajo del cursor (Watchlist y Replay; con varios valores, junto a 🏷 / % / All). Sigue al ratón centrada
  en él y sigue encendida al dibujar o marcar una orden. Copia los lienzos y los SVG de encima (dibujos, órdenes), a 2,5 aumentos. «Tamaño» (80–320) sale al
  encenderla y con ▾. Encendida o no y tamaño: `grafico.lupa` del navegador. Fuera «Lupa» de ⚙ y LupaReplay.js; la cruz fina al marcar, en CruzMarcar.js.
- Puntos de señal (compraVende.js): van como texto «●» (el círculo de lightweight-charts no baja de 9 píxeles), en morado y naranja más vivos, con su pareja
  para el tono claro. Las flechas, del mismo tamaño y con esos colores.

## §484 · Lupa: cruz fina siempre, flechita visible, tamaño desde 60 y aumentos

Pedido por Sergi el 30/12.

- Con la lupa encendida (Watchlist y Replay) la cruz es la fina y continua de marcar una orden, con su precio: CruzMarcar.js con `sigue`. Se dibuja por encima de la
  lupa, así no engorda con los aumentos; la del gráfico se esconde mientras el ratón está en las velas y, en los paneles de abajo, sale continua. Al apagarla vuelve todo.
- La ▾ de la configuración, dibujada (antes era un carácter que se veía como un punto). «Tamaño» 60–320; «Aumentos» 1,5–5, de medio en medio (de serie 2,5).
  Las dos se guardan en `grafico.lupa`.

## §485 · Lupa: ajustes solo con la flechita y Esc para quitarla

Pedido por Sergi el 30/12. Al encender la lupa ya no salen sus ajustes: solo con la flechita. Esc la apaga; si hay una orden o un dibujo a medias, o algo elegido,
esa pulsación cancela eso y la siguiente quita la lupa. Con un gráfico ampliado (varios valores), primero la lupa y después el tamaño.

## §486 · «Señales en el gráfico»: todos los indicadores de la estrategia, a la vista

Pedido por Sergi (punto 7, boceto del 30/12). Ninguna cifra cambia.

- `indicadoresDe` (lib/builder/senales.js): UN panel por indicador, con `niveles: [{ valor, uso: 'compra' | 'venta' }]`. Antes, el mismo indicador con dos
  listones (compra y venta) salía en dos paneles iguales.
- Paneles nuevos: volumen (barras; en color las que pasan el listón, su media y el listón), volatilidad anualizada y cambio en N velas con el nivel 0 cuando la
  condición es «sube». Líneas nuevas sobre el precio: margen de la media, caída desde el máximo (N velas o histórico) y cerca del máximo. Los patrones se dibujan
  con los números de la regla (`patronesDe`; lib/patronesGrafico.js, `numeros`, `formadas`, `desde`).
- Las mismas piezas en Watchlist, Backtesting, planes y Replay (lib/indicadoresGrafico.js); los patrones no, que ya tienen su casilla en 📈 Indicadores.
- La fuerza relativa frente a las demás solo la calcula el servidor: en el creador no tiene panel, solo su franja.
- Pantalla (components/BuilderSenales.js): paneles bajos que se pliegan con un clic en su nombre, el valor de la vela del ratón en el nombre, una sola fila de
  fechas, la cruz en todos a la vez, y las casillas de números plegadas en «Probar otros números».
- lib/condiciones/indicadores.js: `mediaVolumenPrevia` y `volatilidadAnualizada`; la condición y el dibujo usan la misma cuenta.
- Pruebas: indicadores-paneles.js (cada línea dibujada, contra lo que decide la condición en cada vela).

## §487 · Screener: filtros técnicos «diarios», tu estrategia en una fila y aviso en Charts

Pedido por Sergi (punto 7, boceto del 30/12). Solo textos y sitio: los mismos valores pasan los mismos filtros. Ver docs/screener.md.

## §488 · Validar: ¿ayuda la lista a esta estrategia?

Pedido por Sergi (punto 7, boceto del 30/12). Las rentabilidades no cambian; cambia la conclusión de 7 combinaciones, de «Descártala» a «Busca otra lista».

- El detalle (Validar y Mejores combinaciones) empieza con «¿Ayuda la lista a esta estrategia?»: la misma estrategia, con los mismos ajustes, comprando solo en la
  lista o en todas las empresas. Sí = gana más en los dos periodos; No = gana menos en los dos; si no, No está claro. Después, «¿Y comprar la lista entera y
  mantenerla?» (la de antes), la estrategia y el filtro de mercado.
- `conTodas` (lib/buscador.js) busca la fila de la misma estrategia, regla, motor y ajustes cuya `reglaLista` es la de `TODO`: sirve la de una vista sin filtros. Si no
  hay ninguna, `conReferencias` la añade al calcular (se guarda en `vista:0` y no sale en las tablas) y el detalle tiene su botón. MOTOR no sube.
- `porLista`: ni la lista ni la estrategia aportan, pero con todas las empresas gana al S&P 500, a comprarlas y mantenerlas, y a sí misma con la lista → «Busca otra
  lista». En la tabla y en el resumen va justo antes de «Descártala»: no tapa un «No está claro». Sin la referencia, la conclusión de siempre. No se mira en listas hechas hoy ni en la propia lista sin filtros.
- «Todo el screener» pasa a llamarse «Todas las empresas», y los «?» dicen cuáles son: las 613 que entre 2016 y 2025 estaban en el S&P 500 o en el Nasdaq-100 de cada
  fecha y siguen en bolsa.

## §489 · Velas semanales: el precio de los huecos de dentro de la semana y el momentum en días

Pedido por Sergi (31/12). Dos fallos que solo afectaban a las velas SEMANALES; en diario no cambia nada (R1–R3 iguales).

- **Huecos dentro de la semana.** Orden de compra en 100: el martes llega a 98 y el miércoles abre en 104. Antes compraba a 100, un precio que no existió; ahora a
  104. Igual al vender: stop en 92, el jueves no baja de 94 y el viernes abre en 90 → vende a 90. La vela semanal lleva esos huecos en `saltos`
  (lib/velasSemanales.js; solo si los hay) y el motor pide el precio a `precioAlSubir` y `precioAlBajar`: órdenes de compra, stops, orden de venta y objetivos.
  Quien compra en un salto no ve el mínimo de los días anteriores (`velaDesdeElSalto`). En la semana de la compra, una venta no mira los huecos de bajada: no se
  sabe si fueron antes. Los planes de un solo valor ya lo hacían (`diaDeLaSemana`).
- **Momentum.** Se pide en días y se contaba en velas: «120» eran 120 semanas (2,3 años). Ahora, N / 5: 120 días = 24 semanas. Lo mismo el «máximo de 52 semanas»:
  52 velas, no 252. `creaPuntuador` reconoce las velas semanales por sus fechas. La fuerza relativa se pide en velas: igual que antes.
- **Sin tocar:** las órdenes puestas a mano en el Replay con velas semanales siguen llenándose a su nivel aunque haya un hueco dentro de la semana.

**Cifras.** Degiro, 2016–2025, concentrado con 10: 23.6 de 24,9 a 22,5; 23 de 28,6 a 27,8; Régimen alcista de 24,2 a 25,2; RSI cruces de 19,8 a 18,4. En listas de cada
momento cambian más, porque cambia qué valores se eligen: «Régimen alcista» en el S&P 500 pasa de 13,7 a 6,0 (deja de superar al índice) y la 23.6 de 5,2 a −2,0.
`MOTOR` no sube: se recalcularon solo las 53 filas de las estrategias semanales. Prueba: scripts/comprobaciones/semanal-fiel.js.

## §490 · Planes con Bitcoin (opera en fin de semana) y con hasta 8 estrategias

Pedido por Sergi (31/12). El plan se lleva por sesiones de la bolsa de EE. UU.; una operación de la 23.6 en Bitcoin un sábado lo paraba («cae fuera de las fechas del
plan»), y con más de 4 estrategias no calculaba.

- **Días sin sesión** (`enSesiones`, lib/planes/estrategia.js): la compra o la venta de un día sin sesión pasa a la sesión siguiente A SU PRECIO, el de verdad. Compra el
  sábado a 105, vende el sábado siguiente a 107: el lunes 16/03 vale 10.000 / 105 × 110 = 10.476,19 € y al final 10.190,48 €, aunque el domingo de la venta se hunda a
  90. Se guarda el día real (`realEntrada`, `realSalida`). Una compra sin sesión después dentro del periodo no ha ocurrido; una venta así deja la operación abierta. Vale
  también para los festivos de EE. UU. y para las listas. Si todo cae en sesión, la misma lista: los planes de antes no cambian.
- **Aproximación:** entre el viernes y el lunes el plan no ve el dinero moverse: impuestos, comisión y gráfico llevan la fecha de la sesión (un sábado 31/12, el año siguiente).
- **Tope:** `MAX_ESTRATEGIAS_CARTERA` = 8 (antes 4), más los activos. Nueve colores de pieza. Cada estrategia con lista alarga el cálculo.
- **Pantalla:** con un valor «-USD» o «-EUR», la pieza dice «Lo que opere en fin de semana sale el lunes, a su precio real».

Prueba: scripts/comprobaciones/plan-fin-de-semana.js (a mano; con y sin reglas; cinco estrategias iguales = una).

## §491 · Reglas de un plan: «Ajustar según la volatilidad», y «cada día» y «cada semana»

Pedido por Sergi (31/12): la volatilidad objetivo, pero como pieza GENERAL («quiero una app que valga para todos los escenarios»). Boceto: bocetos/volatilidad-objetivo.html.
Ningún número ni símbolo viene puesto por la app: la regla nace con el primer activo de la cartera, el objetivo vacío y sin apalancado.

- **Qué hace.** Multiplicador = objetivo ÷ volatilidad anualizada (la cuenta de la condición de §339: desviación muestral de los N últimos retornos × √252), con un TOPE. Hasta ×1,
  esa parte de la cartera va a los activos normales y lo demás a «lo que sobra»; por encima de ×1, (multiplicador − 1) ÷ (veces − 1) va al apalancado. El resto de la
  cartera vuelve a sus pesos de partida. Ej., 10.000 €, 60 % ajustado, objetivo 25 %: volatilidad 20 % → ×1,25 → 5.250 € normal, 750 € apalancado ×3, 4.000 € el resto; 40 % →
  ×0,63 → 3.750 €, 2.250 € sobran.
- **Se elige:** el %, el objetivo, qué símbolo se mide y con cuántas velas, uno o varios activos normales con su %, con o sin apalancado (y por cuánto multiplica), el tope, a dónde
  va lo que sobra, y el margen («solo si el multiplicador se aparta más de…», con «y siempre al empezar el año»). Se une a cualquier condición y a «Vuelve cuando…»: mientras
  la regla está en curso, sigue ajustando.
- **Primer día.** Con un calendario en la señal, se aplica ya al comprar el primer día, con la volatilidad del cierre anterior, si lo demás que pide se cumplía.
- **Aportaciones:** «según los pesos de partida» usa los últimos que puso la volatilidad.
- **Calendario:** las reglas admiten «cada día» (se arma todos los días en que se cumple lo demás) y «empieza una semana nueva».
- **Límites.** Ajusta activos, no estrategias (una estrategia decide cuándo vende). En valores que cotizan los 7 días (Bitcoin), × √252 mide un 17 % menos que × √365.
- **Se ve** en «Cuándo actuó cada regla» («Volatilidad 20 % → multiplicador ×1,25») y, en los gráficos, la volatilidad con la línea del objetivo.

Código: lib/planes/normas.js (`validaVolatilidad`, `pesosVolatilidad`, `multiplicadorAhora`), lib/planes/plan.js (`prepNormas`, `decideNormas`), components/NormasPesos.js (`volEd`).
Los planes guardados no cambian. Prueba: scripts/comprobaciones/plan-volatilidad.js (a mano). Contraste con cuenta aparte (QQQ 60 y oro 40, objetivo 25 %, 21 velas, cada mes, margen
0,5; sin impuestos, 0,1 %): mismos días y multiplicadores; en 12 cálculos difiere entre 0,01 y 1,7 % (el mayor, por dos fechas con el cambio justo en el margen: 0,5005 y 0,5002).
Con impuestos, 2016–25: tope ×3 60.381 € (19,7/−29,9); ×2 53.715 € (18,3/−31,1); ×1,5 47.584 € (16,9/−28,1); ×1 37.544 € (14,2/−26,5).

## §492 · «Añadir regla»: menú propio y opaco

El desplegable del navegador se transparentaba sobre lo de debajo (captura de Sergi, 31/12). Ahora es un botón que abre su lista dentro de la tarjeta, como «＋ Añadir» de la cartera. Mismas opciones y mismo resultado; ninguna cifra cambia. Código: components/NormasPesos.js (`data-menu-regla`).

## §493 · Fuera el botón «Apalancamiento ×2 / ×3» de los planes

Sergi (31/12): todo es al contado; el único apalancamiento es el que ya lleva dentro el ETF (TQQQ). Ningún plan guardado lo usaba y ninguna cifra cambia. El motor sigue entendiendo `apalancamiento` (1, 2, 3) para que la huella de los planes guardados no cambie. Volver atrás: el bloque `data-apalancamiento-pieza` de components/CarteraPlan.js.


## §494 · Textos del stop que sube «Siempre» y de las estrategias sin condiciones de venta

En la «23.7» (stop que sube al mínimo de cada vela, sin condiciones de venta) la pantalla decía «vende al día siguiente de comprar», «cada vez que siempre se cumple», «las últimas 1 velas», «vendo a la apertura de la vela siguiente» y un ejemplo de otra condición. Ahora la condición de un stop tiene su propia nota (tarjeta 'stop' en fichas.js), su frase y su ejemplo (`ejemploStop`), y lo de vender a la apertura solo sale si algo vende así (`vendePorSenal`: condiciones de venta o «a las N velas»), en la regla, la línea de ejecución y el dibujo. Solo textos: el motor no cambia y ninguna cifra tampoco. Prueba: stop-condicion.js.

## §495 · Backtesting: la lista de valores ya no desaparece al desplegar las secciones de arriba

En «Comparar», con «Condiciones» y «Modo de asignación» desplegados, la lista de valores se quedaba con 0 px de alto (flex sin mínimo) y no había nada que bajar. Ahora tiene 380 px como mínimo (`altoMin` en SelectorValores.js, solo desde PanelValores.js; en los planes, igual que antes) y el panel entero se desplaza hasta ella. Ninguna cifra cambia. Prueba: valores-unico.js.

## §496 · Backtesting › Comparar: un solo botón «Valores»

Antes había un desplegable «Valores», otro «＋ Lista» y la lista de casillas al final de la barra. Ahora hay un botón «Valores» debajo de «Ejecutar»; los dos quedan fijos arriba al bajar por el panel. Dentro (`components/backtesting/PanelValores.js`, ventana opaca en un portal), un único buscador encuentra a la vez:

- **Tus listas**: casilla que marca o quita todos sus valores; «–» si solo hay algunos. Se suman varias.
- **Valores sueltos**: los que ya estaban marcados al abrir salen primero y no cambian de sitio mientras se marca.
- **Listas que cambian con el tiempo** (vistas del screener, Nasdaq-100 y S&P 500): van solas. Al marcar una lista o un valor se deja de usar y se empieza solo con él; su × vuelve a lo que había marcado.

Arriba, lo elegido con su ×, «Quitar todo», «Marcar los N que se ven» (con búsqueda o ★) y ★ favoritos. Intro marca el primer resultado. El botón dice la lista si los valores marcados son justo los suyos.

`mcListFilter` desaparece de la página. `SelectorValores.js` vuelve a ser solo el de los planes (fuera `sumaLista` y `altoMin` del §495, que ya no hace falta). `PanelUniverso` con `soloAvisos` pinta solo los avisos. Ninguna cifra cambia. Prueba: `scripts/comprobaciones/valores-unico.js`.

## §497 · Backtesting › Comparar: «Valores (6)» y botón «Estrategias»

Pedido por Sergi el 01/01/2027. `components/backtesting/BotonElegir.js` es la pieza común (botón, ventana, buscador, elegidos con ×, acciones y lista) de los dos botones, fijos bajo «Ejecutar»:

- **Valores**: dice cuántos hay («Valores (6): AAPL, MSFT, NVDA y 3 más»; «Valores (2): Crypto»). En la ventana, los valores sueltos van abajo del todo: listas, vistas, índices y valores.
- **Estrategias**: sale de su apartado plegable. Buscador sin acentos, lo elegido con el color de su curva y la casilla «◈ Multicartera» con dos o más (no cuenta como estrategia).

Ninguna cifra cambia. Prueba: `scripts/comprobaciones/valores-unico.js` (`backtesting-panel.js` ya no compara PanelEstrategias con la versión anterior).

## §498 · Planes: el botón «Valores» del Backtesting; y la etiqueta del gráfico, de más a menos

Pedido por Sergi el 01/01/2027.

- **Planes** (`components/CarteraPlan.js`): «Valores · dónde se aplica» usa `PanelValores` (el de Backtesting › Comparar, §496–497) con `plano`. `onElige({ universo, simbolos })` recibe cada cambio entero: el universo y los valores son del mismo plan y dos cambios seguidos se pisarían. Con una vista o un índice pasa a «Capital concentrado», como antes. `conAvisos` solo con los más volátiles o con más momentum; de las vistas y los índices ya avisa la pieza. Se retira `components/backtesting/SelectorValores.js` (nadie más lo usaba). Un plan guardado se abre y se calcula igual.
- El aviso de un índice entero dice el suyo («Leyendo el S&P 500…», «Desde 2010»): antes siempre decía Nasdaq-100 y 2016.
- **Etiqueta del gráfico** (`BacktestCharts.js`, `deMasAMenos`): las curvas salen de más a menos dinero en el día señalado, como se ven en el gráfico.

Ninguna cifra cambia. Pruebas: `valores-unico.js`, `plan-lista.js`, `plan-vista.js`.
