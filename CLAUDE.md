# PrepCoach: instrucciones para Claude

Claude lee este archivo al abrir cualquier chat nuevo sobre este repositorio. Aquí está todo lo necesario para seguir el trabajo sin el chat anterior.

**Privacidad:** el repositorio es **público**. Nunca escribas aquí ni en ningún archivo del repo nombres de atletas, datos de salud, correos ni respaldos.

## 1. Qué es
- PrepCoach es una app de nutrición deportiva para un coach. Tiene cuestionario, requerimientos, planificación por etapas, menú diario, recetario, distribución de comidas, descarga de la planificación en PDF, seguimiento diario y semanal, y Población general.
- Está hecha en JavaScript sin frameworks y sin paso de compilación.
- Repositorio: `csarftnss-lgtm/APP`, rama `main`.
- App publicada: https://csarftnss-lgtm.github.io/APP/ (GitHub Pages, desde `main`).
- Rama de trabajo del chat en la nube: después de subir a `main`, también `git push -f origin main:<rama-del-chat>` si el entorno la exige.

## 2. Reglas del usuario (textuales, siempre vigentes)
1. "El repositorio de GitHub es la versión oficial. Antes de cada cambio, descarga la última versión del repositorio."
2. "Los datos de mis atletas se guardan en el navegador (localStorage/IndexedDB con claves "prepcoach-…"). No cambies esas claves ni la estructura de los datos sin agregar una migración que conserve lo que ya existe."
3. "No cambies el nombre del repositorio ni la dirección de la app."
4. "Después de cada cambio, prueba la app, súbelo al repositorio (commit y push a main) y confírmame cuando GitHub Pages lo haya publicado."
5. "Si conviene, separa el index.html en archivos (css/styles.css, js/app.js, js/foods.js) para que editar sea más fácil, sin cambiar el funcionamiento." (Esto ya está hecho.)

Forma de trabajar con el usuario:
- Responde **siempre en español**, de forma concisa y explicando el porqué.
- Si un pedido es ambiguo o tiene un problema de criterio, analízalo con ojo crítico y propone algo antes de implementarlo.
- Al terminar, resume qué cambió y cómo probarlo en la app.

## 3. Flujo de cada cambio
1. `git pull origin main`.
2. Edita `js/app.js`, `css/styles.css` o `js/foods.js`.
3. Revisa la sintaxis con `node --check js/app.js`.
4. Prueba con Playwright (sección 4). Al menos debe pasar esto: carga sin errores de consola, ingreso, navegación por las rutas, la función nueva y la persistencia tras recargar.
5. Haz commit en español con un título corto que describa el cambio, y `git push origin main`.
6. Confirma la publicación. Busca la ejecución "pages build and deployment" del commit y espera a que el job `deploy` termine en `success`; luego avísale al usuario que ya está publicado.
   - En el chat en la nube no hay herramientas MCP de GitHub: usa `gh api` (REST). `gh api "repos/csarftnss-lgtm/APP/actions/runs?head_sha=<SHA>" --jq '.workflow_runs[] | select(.name=="pages build and deployment") | "\(.status) \(.conclusion) \(.id)"'` y después `gh api repos/csarftnss-lgtm/APP/actions/runs/<id>/jobs --jq '.jobs[] | "\(.name) \(.conclusion)"'`. La ruta `…/pages` está bloqueada por el proxy.
   - `sleep` está bloqueado: para esperar entre consultas, `timeout 15 tail -f /dev/null` dentro de un bucle.
   - Para confirmar, revisa también que la app en línea ya tenga el cambio: `curl -s "https://csarftnss-lgtm.github.io/APP/js/app.js?x=$RANDOM" | grep -c '<texto nuevo>'`.

## 4. Cómo probar (Playwright ya viene instalado: `require('playwright')`)
- **Servidor:** copia el repo bajo una carpeta `APP` para que la ruta coincida con Pages.
  ```bash
  rm -rf $SCRATCH/site/APP && mkdir -p $SCRATCH/site/APP && tar --exclude=.git -cf - . | tar -xf - -C $SCRATCH/site/APP
  python3 -m http.server 8765 --directory $SCRATCH/site   # en segundo plano
  ```
  Luego abre `http://localhost:8765/APP/`. Repite la copia después de cada edición (`rsync` no está instalado en el contenedor).
- **Comparar con la versión publicada:** sirve `git archive HEAD` (antes del commit) en otro puerto (`mkdir -p $SCRATCH/site-old/APP && git archive HEAD | tar -x -C $SCRATCH/site-old/APP`, puerto 8766) y compara el texto de cada ruta (`#app` `innerText`); toda diferencia debe ser intencional.
- **Ingreso:** la app pide usuario y clave. Para probar sin la clave, pon en localStorage `prepcoach-auth` con el valor de la constante `AUTH_HASH` de `js/app.js` y recarga. No copies ese valor en archivos nuevos.
- **Rutas:** se guardan en localStorage `prepcoach-route` (`inicio` = selección de usuarios, `atleta` = resumen del atleta, `cuestionario`, `plan/req`, `plan/planif`, `plan/menu`, `plan/dist`, `plan/minuta`, `plan/alimentos`, `seg`, `acceso`, `pg`). Fija la clave y recarga, o navega con `#/ruta`.
- **Importar un respaldo:** usa `setInputFiles('#json-input', archivo)` y luego confirma en `#modal-root .btn.primary`.
- **Leer el estado:** está en IndexedDB `prepcoach`, store `kv`, clave `state`.
- **Google Drive (simulado):** no se puede entrar a la cuenta real del usuario. Sirve un GIS falso en `https://accounts.google.com/gsi/client` (define `google.accounts.oauth2.initTokenClient`, cuyo `requestAccessToken` llama al `callback` con `{ access_token: 'tok-…', expires_in: 3600 }`) e intercepta `https://www.googleapis.com/**` con un Drive en memoria compartido entre varios contextos (equipos): búsqueda `files?q=`, crear carpeta, metadatos, `alt=media`, carga reanudable (`uploadType=resumable` → `Location` → `PUT`). Responde con cabeceras CORS (incluida `Access-Control-Expose-Headers: Location`). Para simular «sin internet», aborta esas rutas: `ctx.setOffline` no corta las rutas interceptadas. Simula como el real: `md5Checksum` y `headRevisionId` según el contenido, y `version` que vuelve a subir sola después de cada carga; prueba también con una respuesta de `PUT` mínima (`{kind, id, name, mimeType}`).
- **PDF (pdfmake 0.2.7 desde cdnjs):**
  - Si cdnjs no responde en el contenedor, instala `npm i pdfmake@0.2.7` en el scratchpad.
  - Sirve `build/pdfmake.min.js` y `vfs_fonts.js` con `page.route('https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/*', …)`.
  - Revisa el PDF descargado con `pdfinfo`, `pdftotext` y `pdftoppm`.
- **Celular:** también prueba en un viewport de unos 390 px. No debe haber scroll horizontal.

## 5. Arquitectura
- `index.html` solo tiene la estructura y carga `css/styles.css`, `js/foods.js` y `js/app.js`.
- **Distribución:** cada comida (`.dm-item`) usa áreas de grilla: arriba el nombre y la comida de ejemplo, abajo la imagen y la hora con las indicaciones; desde 1600 px van en tres columnas (imagen · comida de ejemplo · hora e indicaciones).
- **Ancho:** `.app` no tiene ancho máximo: usa todo el ancho de la ventana, así que al bajar el zoom del navegador el contenido se amplía en vez de quedar centrado. El panel lateral (`.plan-layout`) mide `clamp(256px, 13vw, 300px)`. La vista previa del documento mantiene el ancho de una hoja A4.
- **Apariencia (rediseño visual, diciembre de 2026):**
  - Un modo oscuro (por defecto, el que más usa el coach) y un solo modo claro (`data-pc-theme="light"` en `<html>`). Ya no hay paletas (Coral/Pizarra) ni efecto vidrio. localStorage `prepcoach-theme` = `{ mode }`; un valor antiguo con `palette` se sigue leyendo (la paleta se ignora). Diálogo «Apariencia»: Oscuro / Claro (`THEME_PREV`).
  - Inter en todo (sin Barlow) y etiquetas en minúscula normal; las cifras grandes usan dígitos proporcionales (con tabulares, Inter separa el signo menos). Acento azul (`--accent`; para texto, `--accent-text`). Macros: P azul, C durazno, G celeste, kcal grafito claro. Estados en pastilla con punto de color (`.pill.ok/warn/bad/slow`; Lento sigue azul). Ítem activo del panel lateral y del índice del cuestionario en negativo, sin barra de color.
  - Tipos de día: el dato `dt.color` sigue con la paleta de siempre (`DAY_COLORS`); en pantalla se ven con los tonos nuevos (`DAY_TONES`, por `dcol()` en cada lugar donde se dibujan). `dayScheme` también pasa el color por `dcol()`, así que la minuta, el calendario y el PDF usan los mismos tonos (Entrenamiento durazno, Descanso azul).
  - **Documento impreso (fase 5):** el PDF (planificación, minuta del portal e informe), la vista previa y el HTML para imprimir usan colores fijos del modo claro en `DOC` (`acc` azul para barras y filetes, `accInk` para texto, `fill`/`soft`/`line` neutros, `th` para encabezados de tabla, `cur` para la semana actual), definidos antes de `MINUTA_RULES`. No queda dorado ni beige.
    - Títulos y etiquetas en minúscula normal (sin `toUpperCase` ni `letter-spacing`): títulos de sección con barra azul y fondo gris, número en azul (`secTitle`, `sec`, `.pd-sec-title`), «eyebrow» azul, encabezados de las tablas de datos en gris (`infoTable`, `.pd-info th`), filete azul bajo cada etapa.
    - Informe: cifras en una franja con divisiones (como `.kpi-strip`), línea negra bajo el encabezado (igual que la portada de la planificación), semana actual en celeste (`DOC.cur`).
    - Los colores de estado (`ST_INK`, `PILL`) no cambian. La letra del PDF sigue siendo Roboto (Inter obligaría a incrustar sus archivos).
  - **Cifras clave (fase 2):** franjas de cifras en un recuadro con divisiones (`.kpi-strip`, celdas `kpiCell`; 4 columnas, 2 hasta 1100 px y 1 bajo 380 px), con la explicación en texto chico bajo cada cifra (`.k-note`).
    - Panel (las dos vistas): `wkSeg` (segmentos por semana o por etapa; la vigente achurada), pastillas de variación (`dpill`, `.ok/.warn/.bad`: % del cambio en la etapa, % de la meta de pasos, % de semanas en la meta), `dscale` (5 puntos de la escala 0–5) y `.dpair` (sueño y energía).
    - Resumen del atleta: `homeKpis` (etapa y semana, peso actual con % desde el inicio de la etapa, «Cómo va la etapa» y las kcal de hoy con su tipo de día y macros); sin etapa, etapa, último peso y cómo va.
    - Requerimientos y Distribución: `targetTiles` va dentro de `.tg-wrap` (consulta de contenedor: 2 columnas bajo 560 px; la barra fija de la Distribución, siempre 4) y la adecuación es una pastilla. El objetivo energético lleva «± x % vs GET».
  - **Encabezados de recuadro (fase 2):** ícono en una ficha (`chIc`) y, donde hay un destino real, el botón ↗ (`chGoTab` a una pestaña del Seguimiento, `chGoHref` a una ruta). El ↗ no aparece en la vista del cliente, y ni el ícono ni el ↗ se imprimen. Los encabezados con número de sección o punto de color no cambian, y los de gráficos solo llevan ícono (a la derecha va la leyenda).
  - **Gráficos (fase 3):**
    - Peso y composición del Panel (`chartSVG`): la meta va como franja rayada (patrón SVG), la media de 7 días es la línea principal con su último valor en una pastilla (`last`), la marca «Hoy» y el inicio de cada etapa en una pastilla («E2 · Mini cut» si cabe; si no, «E2»: `marks[].long`). La composición va en azul con área rayada (`bodySeries`, `scrColor`).
    - Tarjeta flotante (`cxShow`, `cxHide`): al pasar el mouse, o al tocar y deslizar de lado en el celular, muestra el día con cada serie que tenga `name` (la meta se interpola). Sus datos quedan en el mapa `CX` (atributo `data-cx` = id), no en el HTML. Reemplaza los `<title>` de cada punto.
    - Bajo 640 px de ancho, el gráfico se dibuja con menos ancho (440) y letra más grande; al cruzar ese ancho se vuelve a dibujar (`chartNarrow`, en el `resize`).
    - **En el informe impreso** (fase 5): `segReport` sube `CH_PRINT` mientras arma el informe, y entonces `chartSVG` dibuja lo mismo que en la pantalla (franja rayada, último valor y etapas en pastillas), siempre ancho, con letra 12, el rayado más suave y sin «Hoy» ni tarjeta flotante (no se guarda en `CX`). `printSvg` cambia las variables por `PRINT_COLORS`. pdfmake (svg-to-pdfkit) sí dibuja `<pattern>`. Ya no existe `chartSVGPrint`.
    - Tabla de semanas del Panel: en las semanas de pérdida, el % logrado es una mini barra con el rango rayado y un punto del color del estado (`logBar`); en las demás, la pastilla de siempre.
    - Macros frente a la meta (Distribución y total del día del Menú diario): `adqBar`, escala hasta 125 % (`ADQ_MAX`), zona adecuada (95–105 %) rayada y una marca en el 100 %.
    - Calorías de la semana: barras rayadas con el color de su tipo de día y el día de hoy en sólido, con su nombre en una pastilla.
    - Plan › Planificación (gráfico de la etapa): la meta también va rayada en gris.
  - **Pantallas (fase 4):**
    - Panel (las dos vistas): «Cómo va» es la tarjeta destacada (`.status-hero.is-hero`), la única con degradado (azul a durazno, igual en los dos modos), con el título en una pastilla (`.sh-chip`) y el estado con su punto (`.st-dot`). Solo en la pantalla (`@media screen`): al imprimir es un recuadro normal. El «Estado del acceso» sigue sin degradado.
    - Selección de usuarios: los atletas en una lista tipo tabla (`athRowData`: etapa vigente con fechas, semana con `wkSeg`, último peso con fecha y «Cómo va» con `stageNow`), con títulos de columna (`.us-th`). La tabla se ve cuando el recuadro mide 780 px o más (consulta de contenedor `usc`); en angosto, bajo el nombre va una línea con el estado (punto de color), la semana, el peso y la etapa. Hasta 1300 px los recuadros Atletas y Población general van uno bajo el otro.
    - Saludo con la fecha (`todayLong`, «domingo 6 de diciembre»): en la selección de usuarios (junto al «Hola» con `PRO_NAME`) y en el Resumen del atleta («Hola, … ¿Qué vas a trabajar hoy?»).
    - Avisos (`.callout`): fondo suave y un ícono al comienzo (`::before` con máscara SVG): neutro (i gris), `info` (i azul), `alert-callout` y `warn` (triángulo, fondo durazno) y `bad` (círculo, fondo magenta). No llevan ícono `.gd-banner` (ya tiene uno), `.callout-edit` ni `.callout.row`. Para un aviso de color, usa estas clases en vez de `style="border-color:…"`.
  - Plan aprobado: fases 0 (prototipo del Panel), 1 (base en toda la app), 2 (cifras clave y encabezados), 3 (gráficos), 4 (pantallas) y 5 (PDF: planificación, minuta e informe) hechas.
- **Barra superior:** nunca debe sacar la página de la pantalla.
  - `#athlete-select` mide como máximo 240 px (190 hasta 1560 px y 160 hasta 1360 px); los nombres largos se cortan con «…». Su tamaño está en el CSS, no en línea.
  - Se compacta por etapas. Hasta 1560 px, «Salir» y Drive quedan como íconos; Drive conserva el texto si pide conectar, reconectar o elegir versión. «Guardado» (texto en `.ss-t`; `setSaveState` también pone el `title`) solo aparece mientras guarda o si falla, con su texto: un punto verde suelto junto a la nube parecía decir que Drive estaba conectado. Hasta 1360 px se ocultan también el nombre de la app y todo texto de Drive. Desde 1100 px rigen las reglas de siempre.
  - Respaldo: `.mainnav` tiene `min-width: 0` y scroll propio, así que si algo no cabe se desplaza el menú y no la página.
  - Probado sin desbordes ni menú escondido de 1101 a 1940 px, con mouse y con pantalla táctil, y con Drive desconectado, al día y en conflicto.
- `js/app.js` es una sola IIFE con toda la lógica, de unas 6.500 líneas.
- `js/foods.js` define `window.SEED_FOODS` como `[name, porcion, gpp, kcal, p, c, g]` y, al final, `window.EXCHANGE_TABLES` (tablas de intercambio de porciones).
- **Persistencia:**
  - El estado `S` vive en IndexedDB `prepcoach` → `kv` → `state`. Si falla, usa localStorage `prepcoach-state`.
  - Otras claves de localStorage: `prepcoach-theme`, `prepcoach-route`, `prepcoach-collapsed`, `prepcoach-sb` y `prepcoach-auth`. `prepcoach-auth` también puede estar en sessionStorage.
  - **No cambies ninguna clave.**
- **Sincronización con Google Drive** (solo en GitHub Pages, modo local):
  - El estado `S` (el mismo JSON que un respaldo ⬇) se guarda en `PrepCoach - datos.json`, dentro de la carpeta `PrepCoach` del Drive del coach. Permiso `drive.file`: la app solo ve los archivos que ella crea. ID de cliente OAuth en `GD_CLIENT` (no es secreto); origen autorizado: `https://csarftnss-lgtm.github.io`.
  - `GD_CLIENT` es del proyecto de Google Cloud de la cuenta de Google actual del coach (la única que usa; diciembre de 2026). Ese proyecto está en modo «Prueba»: solo pueden conectar los correos de «Usuarios de prueba». Con `drive.file`, una llave nueva no ve los archivos creados con la anterior.
  - **Cambio de llave** (`gdRelink`): `prepcoach-drive` guarda con qué llave se conectó (`client`) y el token de sessionStorage también (`c`). Si `GD_CLIENT` cambia, `gdState` olvida `fileId`, `folderId` y las huellas (no los datos), el token anterior no se usa y cada equipo que estaba conectado ve «Vuelve a conectar Google Drive». «Conectar» abre el selector de cuenta (`select_account`). El primer equipo crea la carpeta y el archivo en el Drive nuevo; los demás, si tienen datos distintos, ven «Ya hay datos de PrepCoach en tu Drive» (la versión que no se elige se descarga). El Drive anterior no se toca. «Desconectar» también olvida `fileId` y `folderId`, para poder conectar otra cuenta.
  - Acceso con Google Identity Services (`loadGis`, `gdAuth`): token de 1 h, que solo se puede pedir con un toque (Google abre una ventana). La primera vez `prompt: 'select_account'`; al reconectar, `''`.
  - Claves nuevas: localStorage `prepcoach-drive` = `{ on, fileId, folderId, ver, fp, hash, rh, dirty, changedAt, at, dev, client }` y sessionStorage `prepcoach-drive-token` = `{ t, exp, c }`.
  - `save()` → `gdChanged()` marca `dirty` y sube 4 s después (`gdSync`). También sincroniza al abrir (si el token sigue vigente), al volver a la pestaña (`visibilitychange`) y al volver internet (`online`).
  - **Cambio en Drive = cambio de contenido**: se compara la huella `gdFp` (`md5Checksum` de Drive; si falta, `headRevisionId`) con `fp`. **No uses `version`**: Drive la sube sola poco después de cada carga, y la app creía que otro equipo había guardado (preguntaba en cada cambio). Si la huella difiere, baja el archivo y compara su texto (`rh` = `gdHash` del texto en Drive) con lo último que este equipo subió o bajó (`rh`, o `hash` en equipos de la versión anterior); si es igual, Drive no cambió de verdad.
  - `gdSync`: si Drive cambió y aquí no, baja y reemplaza (`gdApply`, con `migrate`). Si aquí cambió y Drive no, sube (`gdUpload`, carga reanudable). Si cambiaron los dos, o es la primera vez en un equipo con datos propios, pregunta (`gdAsk` → `gdPick`); la versión que no se elige se descarga como respaldo. Un equipo sin datos usa los de Drive sin preguntar. `gdHash` evita subir lo que no cambió.
  - Indicador en la barra superior (`gdIndicator`, `#gd-state`, menú `gdMenu`) y aviso en la vista cuando hay que reconectar o elegir versión (`gdBanner`). `gdOff` desconecta este equipo y conserva los datos.
- **Respaldo:**
  - ⬇ exporta todo `S` en JSON; ⬆ lo importa y reemplaza el estado.
  - Las imágenes van dentro del JSON como data URL, así que un respaldo puede pesar varios MB.
- **Estado:**
  - `S = { v, foods[], athletes[], activeId, recipes[], foodsSeedN, pg }`.
  - `S.pg = { clients: [{ id, nombre, creado }], activeId }`: usuarios de Población general, aparte de los atletas.
  - Cada atleta tiene `{ id, q, req, dayTypes[], activeDay, tracking:{config, weeks, daily}, ui, calendar, portal, planif… }`.
- **Migraciones:**
  - `migrate(s)` y `migrateAthlete(a)` se ejecutan al cargar y al importar.
  - Las conversiones de una sola vez usan banderas en `tracking.config`: `reqsSeeded`, `signedObj`, `weeksByDate`, `rangos`, `gainNivel` (las etapas de ganancia con % semanal pasan a `nivel: 'sem'`) y `kcal7700` (un atleta que ya existía sin `req.kcalKg` queda con 7000; los nuevos parten con 7700), y además `a.planif.movedToStages` y `S.foodsSeedN`.
  - La bandera se lee **antes** de `Object.assign(base.config, existente)`, porque los valores por defecto la dejarían en `true`.
  - Todo cambio de estructura nuevo lleva su propia bandera y conserva los datos que ya existen.
- **Helpers de UI:**
  - Campos enlazados: `I(path,{num,live,ph,cls,attrs,value})`, `SEL`, `D`, `TA`, `F`.
  - En la ruta del campo, `@` apunta a `S`, `#` al estado transitorio `T`, y sin prefijo al atleta activo `A()`.
  - Los botones usan `data-action="x"`, que llama a `actions.x`.
  - `commit()` guarda y vuelve a dibujar.
  - `live:true` vuelve a dibujar mientras se escribe.
- **Calorías de la semana** (Plan › Requerimientos, bajo «Objetivos por tipo de día», `weekKcalCard`):
  - Barras («manual»): las kcal de cada día según «Objetivos por tipo de día» (`calcTargets`: objetivo ± % o kcal a mano). Líneas: mantenimiento (GET) y objetivo diario de la calculadora (`rc.obj`, color `--vz-5`); la etiqueta de la línea más alta va encima y la de la otra debajo. La TMB no se muestra (aprobado por el usuario).
  - 5 recuadros en 3 grupos: «Mantenimiento» (GET × 7); «Según la calculadora» (`obj × 7` y su déficit o superávit frente a GET × 7); «Manual · objetivos por tipo de día» (suma de los 7 días y su déficit o superávit). Cada déficit lleva kg/sem y % del peso (`kcalKg`). La franja de los recuadros manuales usa los colores de los tipos de día.
  - Si la semana manual se aleja de la de la calculadora (≥ 70 kcal), un aviso explica qué ajuste por tipo de día lo causa y el % semanal que resulta.
  - Qué tipo toca cada día (`weekPlan`): lo marcado ahí (`a.req.semana`, 7 ids de tipo de día, campo opcional, sin migración); si no, los `diasEntreno` de la etapa vigente (o de la primera que los tenga); si no, los del cuestionario (`q.diasEntreno` o, en su defecto, los días con «Tipo de entrenamiento» anotado); si no, todo descanso.
- **Cuestionario › índice lateral:** se contrae a una franja con los números de cada sección (botón «Ocultar índice», `.q-collapse` → `toggleSidebar`; clase `.q-collapsed`). Usa la misma preferencia que el panel lateral de Plan y Seguimiento (`sbCollapsed`, localStorage `prepcoach-sb`): contraer uno contrae los tres. En el celular el índice ya no se muestra.
- **Cuestionario › Recordatorio de 24 h:** el nombre de cada comida (`q.rec[i].comida`) es un campo editable (`.rec-meal`, con un lápiz en el título de la columna); sin migración, porque el dato ya existía.
- **Cuestionario › Nivel de actividad física:** arriba, el selector «Días de entrenamiento y de descanso» (`qTrainPick`, acción `toggleQDay`) guarda `q.diasEntreno` (0 = lunes … 6 = domingo; los demás son descanso; vacío = «sin indicar»). Va en `newQ`; en atletas antiguos lo completa `Object.assign` del `migrate` con `[]`, sin cambiar nada más. La tabla semanal muestra «Entrenamiento» / «Descanso» bajo cada día (`qDayTag`). En pantallas angostas el selector usa etiquetas cortas y dos filas (consultas de contenedor). Tocar un día (`cycleWeekDay`) pasa al siguiente tipo y no cambia la etapa; `resetWeekPlan` borra `a.req.semana`.
- **Etapas** (`tracking.config.stages`):
  - Cada etapa tiene tipo, fechas, requerimientos y metas.
  - `LOSS_TYPES` = Pérdida de grasa, Mini cut y Preparación competencia.
  - Requerimientos (`s.reqs[idTipoDía]`): con `s.macroMode` ausente o `'g'` se anotan `{kcal, p, c, g}` en gramos y al lado se ve su g/kg. Con `'gkg'` se anotan `{pk, ck, gk}` en g/kg; los gramos salen del peso de referencia (`stageRefPeso`: peso inicial de la etapa o, si falta, el promedio de los 7 días previos, el de la 1.ª semana o el peso de Requerimientos) y las kcal se calculan solas. `stageTargets` resuelve ambos modos; al cambiar de modo (`setMacroMode`) se convierten los valores.
  - En gramos, las kcal se anotan a mano y la columna «Suma de macros» va sumando P×4 + C×4 + G×9 a medida que se escribe cada macro (parcial mientras falte alguno) y muestra la diferencia con las kcal anotadas.
  - «Copiar de la etapa anterior» (`copyPrevReqs`, desde E2) copia los `reqs` de la etapa i-1 y su `macroMode`; si la etapa ya tiene valores, pide confirmar.
  - Objetivos: flechas para subir y bajar cada uno (`moveObjetivo`, si hay 2 o más); el número sale de la posición, así que se actualiza solo, también en el documento. «Copiar de la etapa anterior» (`copyPrevObjs`) copia los objetivos escritos de la etapa i-1. Si la etapa está vacía, los copia directo; si ya tiene objetivos, pregunta si sumarlos (sin repetir) o reemplazarlos.
- **Rangos de pérdida** (solo en etapas de pérdida):
  - `RANGOS`: `mod` (Moderado) va de 0,5 a 1 % semanal y `cons` (Conservador) de 0,3 a 0,5 %. `pers` usa `rmin` y `rmax`.
  - Bajo el rango se marca **Lento**, en azul (no significa malo). Dentro del rango, **Adecuado**. Sobre el rango, **Rápido**.
  - Los **tramos** `{desde, rango, rmin, rmax}` cambian el rango desde la semana n **dentro de la misma etapa**.
  - Las demás etapas usan % buscado ± tolerancia, salvo la ganancia por nivel y la recuperación (abajo).
- **Ganancia de masa muscular** (`MUSCLE_GAIN`: Ganancia de masa muscular y Volumen):
  - `s.nivel`: `'nov'` 1–2 %, `'int'` 0,5–1,5 %, `'adv'` hasta 0,5 % del peso **al mes** (`NIVELES`), `'pers'` (`gmin`–`gmax`, al mes) o `'sem'` (% semanal fijo en `objetivo`, como antes; `isGainLvl` es falso). Sin elegir: alerta.
  - `gainInfo`: promedio de la semana frente al de 4 semanas antes (o al de la semana 1 mientras no haya 4), llevado a % al mes. Con menos de 4 semanas de distancia: «En observación» (referencia). `gainStatus`/`judgeGain`: Lento / Adecuado / Rápido. Bajo el % semanal se ve el ritmo al mes (`rateNote`).
  - Reverse diet sigue con su % semanal.
- **Recuperación post competencia** (`REC_TYPE`, `stageKind` = `'rec'`): meta de aumento total `recMin`–`recMax` (vacíos = 5–10 %) desde el peso inicial de la etapa (`stageRefPeso`). `recInfo`/`judgeRec`: Lento si va bajo el ritmo mínimo lineal para llegar al mínimo, «Sobre la meta» si ya pasó el máximo. La semana 1 sí se evalúa.
- **Descanso de la dieta** (`DIET_BREAK`, en `ETAPAS` después de Mini cut; `stageKind` = `'signed'`): calorías de mantenimiento por 1–2 semanas dentro de una pérdida. Sin `objetivo` escrito, la meta es mantener el peso: 0 % ± la tolerancia (`stageObjNum`, que usan `stageTarget` y `stageObjTxt`). Su semana 1 siempre es de ajuste (`adjWeek`; `adjStatus` muestra el % como referencia), y la pérdida que sigue también parte con semana de ajuste, porque sigue a una etapa que no es de pérdida. Desde la semana 2: En ritmo / Por encima / Por debajo. Criterio aprobado por el usuario.
- **Semana de ajuste** (`adjWeek`, `adjStatus`): la semana 1 de una pérdida o ganancia no se evalúa (agua, glucógeno, volumen de comida), salvo que la etapa siga a otra del mismo sentido (≤ 15 días antes). Si el peso no se movió hacia donde debía: «No bajó» / «No subió» con el ajuste inicial (factor de actividad ± 0,2 o kcal ± 10 %). El descanso de la dieta siempre tiene semana de ajuste.
- **Semanas:**
  - `timeline(a)` arma las semanas por etapa (con caché en WeakMap). La semana 1 parte en la fecha de inicio de la etapa.
  - Hay una semana previa (`pre`) y bloques `gap` entre etapas.
  - Los datos semanales se guardan con la fecha ISO de inicio como clave (`wkKey`).
  - **Se mueven con la etapa:** al cambiar el inicio o el fin de una etapa (`setStageDate`, desde `calPick` y los campos de fecha), cada clave de `tracking.weeks` pasa al inicio de la misma semana de la misma etapa, o de la semana previa a la primera etapa (`weekSlots` → `moveWeeks`). Una clave que ya cae dentro de su semana nueva no se mueve. Si esa semana ya no existe (la etapa se acortó) o ya tiene datos, la clave queda donde estaba. Si se borra la fecha, la app recuerda dónde estaba cada dato (`wkSnap`, transitorio) hasta que se elige la fecha nueva. Un aviso dice cuántas semanas se movieron. Los datos diarios no se mueven, porque van por fecha real.
  - Una semana se evalúa con al menos 3 pesajes (`minWeighs`).
  - `prevInfo` compara con los 7 días anteriores; en la semana 1, si no hay pesajes, usa el peso inicial de la etapa. Si tampoco hay, busca el bloque de 7 días con pesajes más cercano, hasta 4 semanas atrás (`prevBlock`), y lleva el cambio a % por semana (`weeklyPct`).
  - **Datos incompletos:** con menos pesajes del mínimo, o comparando con un bloque más antiguo, el % se calcula igual (`logradoInfo().partial`, `rolling7().partial`) y se muestra con la marca «Faltan datos» (`partialTag`). La semana no se evalúa: el estado queda en gris y el mensaje da el % como referencia.
  - El Panel muestra `rolling7`, la media de 7 días frente a los 7 días anteriores (en ganancia por nivel y recuperación, el estado de la última semana con pesajes), y `rolling14`: la tendencia de 14 días frente a los 14 anteriores, en %/sem (y %/mes).
  - El gráfico muestra una banda con la meta (`expectedAt`, `bandRates`, `bandMode`: rango de pérdida, ritmo de ganancia o meta de recuperación con `recBandAt`), la media móvil de 7 días y la de 14 (`movingAvg(…, w)`, línea punteada). En el gráfico de cada etapa, la variable `ma14`.
  - **Panel › Por etapa / Todo el proceso** (`panelModeSeg`, acción `panelMode`, guardado en `a.ui.panelAll`, campo opcional de `ui`, sin migración): «Por etapa» es el Panel de siempre, con «Etapa a consultar» (`ui.panelStage`, compartido con el Registro diario y el Seguimiento semanal, que no cambian). «Todo el proceso» (`segPanelAll`) va desde la semana previa a la primera etapa hasta la semana de hoy (o la última, si el proceso terminó). Lo nuevo (semanas que pasan y etapas que se agregan) aparece solo, porque sale de `timeline`.
    - «Cómo va»: el de la etapa en curso (o la última que empezó), con «Ver la etapa». Cambio total desde el peso de partida de E1 (`stageP0`) hasta la media de 7 días actual del proceso (`rolling7`/`rolling14` sobre una etapa ficticia `{inicio de E1, fin de la última}`), ritmo promedio (%/sem) y tendencia de 14 días aunque cruce etapas.
    - Indicadores del proceso: semana del proceso, peso actual, semanas en la meta (las evaluadas con estado `ok` frente a las evaluadas), pesajes, pasos y escalas.
    - Tabla «Etapas del proceso»: meta (`stageMetaShort`), ritmo promedio y estado de cada etapa (`stageNow`, el mismo «Cómo va» del Panel por etapa). Tocar una etapa (`panelGoStage`) la abre en «Por etapa». Los pesos van en el resumen (abajo), no se repiten aquí.
  - **Resumen de pérdida de peso** (`weightSummary`, en las dos vistas, después de los indicadores; «de aumento de peso» si el total sube): una fila por etapa que ya empezó y al pie «Todo el proceso», con peso inicial, final y diferencia (kg y %). En «Por etapa» se marca la etapa elegida (`tr.is-sel`).
    - Peso inicial: `stageP0` (el anotado en la etapa o, si falta, la media de los 7 días previos o la de su 1.ª semana). Peso final: la media de 7 días al último pesaje de la etapa (`rolling7`); en la etapa en curso, el actual. Total: del peso inicial de E1 a la media de 7 días más reciente del proceso (`processWeight`, que también usa `segPanelAll`).
    - Pesos con 2 decimales y la diferencia calculada con los valores que se ven, para que la resta cuadre. Si la suma de las etapas no da el total (días entre etapas o un peso inicial anotado distinto del final anterior), la nota lo explica. Debajo de cada peso va su origen (`.wsum-src`, oculto en el celular).
  - **Qué se ve en el gráfico del peso** (Panel, por etapa y todo el proceso): la leyenda también elige (`chartPick`, acciones `chartSeries` y `chartAll` = «Ver todo»). Se guarda por atleta en `a.ui.chartOff` (claves ocultas: `dots` peso diario, `ma7`, `ma14`, `goal` meta de la etapa, `marks` inicio de etapa; campo opcional de `ui`, sin migración). Siempre queda al menos una de `dots`/`ma7`/`ma14` (`chartShow` las muestra si la lista las ocultara todas). `weightLines`, `weightChart` y `processChart` reciben `show(k)`; la escala se ajusta a lo visible, y con `marks` el eje parte en el inicio de la primera etapa (`chartSVG(…, { xFrom })`). El PDF usa la misma elección y su leyenda solo lleva lo visible. Los gráficos de Plan › Planificación no cambian.
  - **Informe en PDF para el cliente** (botón «Descargar PDF» del Panel, `segPdfBtn`, acción `segPdf`): exporta lo que se ve, la etapa que se consulta (`progreso-eN-<nombre>.pdf`) o todo el proceso (`progreso-proceso-<nombre>.pdf`). Sin los mensajes de cada estado (son indicaciones para el coach): solo la etiqueta (Adecuado, Lento…).
    - `segReport(a)` arma bloques neutros (`stats`, `h`, `table` con filas `{cells, st, cur, bold}` o `{group}`, `chart`, `note`); `segReportPdf` los dibuja con pdfmake (A4 vertical, `pdfKit`/`pdfDoc`) y `segReportHtml` en HTML para imprimir, si el generador no carga (`savePdf` → `deliverDoc`). Las celdas del HTML llevan su alineación (`.l`/`.r`), porque el CSS de la minuta alinea a la derecha.
    - Por etapa: 12 cifras (estado, meta, duración, peso inicial, final o actual y diferencia, cambio semanal o ritmo al mes o aumento acumulado, pesajes, pasos, adherencia, sueño/energía, saciedad), gráfico del peso y tabla de semanas. Todo el proceso: 12 cifras del proceso, resumen de pérdida de peso con meta, ritmo y estado por etapa (`weightSummaryData`, lo mismo que en pantalla), gráfico con la meta de cada etapa e inicio de etapas (`processChart`) y todas las semanas agrupadas (`processWeeks`). Si hay medidas, la composición corporal (`bodyChart`). Al final, una nota que explica los términos.
    - Gráficos: el SVG de `chartSVG` (con `CH_PRINT` > 0, ver «Gráficos (fase 3)») pasa por `printSvg` (sin zonas invisibles ni `<title>`, colores fijos de `PRINT_COLORS`) y va como nodo `svg` de pdfmake. La leyenda no se escribe («línea continua…»): cada elemento lleva su muestra dibujada como en la pantalla (`LEGEND_SVG`/`legendSvg`: punto, media de 7 días, media de 14 días punteada, franja rayada de la meta, trayectoria punteada, inicio de etapa, composición), un SVG de 18 × 10 pt que usan el PDF y el HTML, con nombres cortos (`{ k, label }`, en el PDF con `noWrap`). Un título seguido de tabla va como primera fila de la tabla (`headerRows: 2`, `keepWithHeaderRows`), y uno seguido de gráfico va en un bloque `unbreakable`, para que nunca queden solos al pie de una hoja. Fechas y metas con `noWrap`.
  - En «Todo el proceso»:
    - Gráfico con la meta de cada etapa desde su propio peso de partida (`stageGoalSeries`) y líneas verticales en el inicio de cada etapa (`chartSVG(…, { marks })`). Tabla de todas las semanas agrupadas por etapa (`tr.grp-row`; la semana previa va con E1, los días entre etapas como «Sin etapa»), con las mismas filas del Panel por etapa (`panelWeekRow`). Composición corporal de todo el proceso.
  - **Registro diario › semana actual** (`segDaily`): la semana que contiene hoy (solo si hoy cae dentro de sus días; sin el respaldo de `currentWeek`) lleva la cabecera con tinte y barra del color de acento (`tr.week-row.wk-now`), la etiqueta «Semana actual · día n de m» (`.wk-now-pill`) y la misma barra a la izquierda de sus días (`tr.in-now`). Si hoy no cae en ninguna semana de la lista, no se marca ninguna. Solo es visual, sin datos nuevos. Al abrir el Registro diario (otra vista, otro atleta, otra pestaña o recién cargado; en `render`, con `view !== lastView` o sin tabla diaria antes) baja solo a esa semana (`scrollNowWeek`): la deja arriba de la tabla, bajo los títulos de las columnas, y la página solo baja hasta la tabla si la semana quedaría fuera de la pantalla (celular). Al redibujar en la misma vista (escribir un peso) no se mueve. No cambia la etapa que se consulta.
- **Días de pesaje por defecto:** lunes, miércoles y sábado (`[0, 2, 5]`) en etapas nuevas; con 3 o menos días y ninguno de fin de semana, aviso en la etapa.
- **Perímetros:** 9 sitios del libro; el 5 es el ombligo (`ombligo`). `sumAbd(w, nav)` = sobre + ombligo + bajo; en los gráficos la suma va sin ombligo si algún registro de la serie no lo tiene (`absNav`), para comparar con los anteriores.
- **Menú diario › hora de cada comida:** el encabezado de cada comida tiene el nombre y, debajo, la hora (`.meal-time-in`, enlazada a `…meals.<i>.time`, texto libre como en Distribución). Es el mismo dato de Distribución y la minuta. Cambiar la hora no reordena las comidas.
- **Menú diario › orden de los alimentos:** cada alimento de una opción tiene flechas para subir y bajar (`lineMove`, acción `moveLine`, columna `.c-mv` que no se imprime); en una opción por pasos, también los alimentos de cada fuente (si tiene 2 o más). El orden es el del arreglo `foods`, así que se ve igual en la minuta, la distribución, el PDF y el portal. El foco queda en la flecha del alimento movido (`refocus`).
- **Menú diario › «Del recetario»** (en la fila de opciones de cada comida, con la cantidad de recetas): abre un selector (`recipePickHtml`, acción `mealFromRecipe`) con buscador (`data-rp-search` → `filterRecipePick`, filtra sin redibujar), primero las recetas de ese tiempo de comida y luego las demás, y la casilla «Usarla como opción principal (★)». Tocar una receta (`pickRecipe`) la agrega como opción nueva de esa comida con `recipeOption` + `addOptToMeal` (si la comida solo tiene una opción vacía, ocupa su lugar), las mismas funciones que usa «Agregar a una comida» del Recetario.
- **Menú diario › comida lista** (marca de trabajo del coach): a la izquierda de cada comida, una casilla (`.meal-done`, botón con `role="checkbox"`, acción `mealDone`; es un botón para que tocarla no pliegue la comida) guarda `m.listo = true` (al desmarcar se borra el campo; opcional, sin migración). La comida se ve en verde (`.meal.is-done`: borde, encabezado y número) solo en pantalla (`@media screen`): no se imprime, no va en la minuta, el PDF ni el plan publicado (`planSnapshot` arma sus campos uno a uno). Cada tipo de día tiene sus propias marcas; al duplicar un tipo de día o un plan, la copia parte sin marcas.
- **Menú diario › mover comidas:** en el encabezado de cada comida (si hay 2 o más), flechas ↑ ↓ (`.meal-mv`, la misma acción `moveMeal` de la Distribución, que mueve dentro del tipo de día visible). La comida se intercambia con la vecina y las dos cambian de número (01 ⇄ 02; sus opciones, 1.1 ⇄ 2.1) en todas partes. Para que el cambio se note, las dos se deslizan a su lugar nuevo (`mvSlide`, animación FLIP con `data-meal-id` en `.meal` y `.dm-item`; sin animación con «reducir movimiento») y la movida queda resaltada un momento (`.mv-flash`). La página solo la sigue (`scrollBy`) si su encabezado quedaría fuera de la pantalla (comidas abiertas y altas); antes quedaba siempre quieta y parecía que no se movía. Sin aviso (`toast`): tapaba sus flechas. El foco sigue en su flecha. En el celular las flechas y el basurero van en el primer renglón, junto al número.
- **Menú diario › aportes del encabezado** (`.meal-main`, se ven con la comida contraída o con 2 o más opciones): «★ Opción n.m» y las cifras en 14,5 px y negrita, cada macro con su color (`.mm-v`); en modo claro, C y G en un tono más oscuro solo en este texto.
- **Menú diario › mover opciones** (comida con 2 o más opciones): en la barra de la opción visible, «Mover» con flechas izquierda / derecha (`optMove`, acción `moveOpt`, no se imprime). La opción se intercambia con la vecina y las dos cambian de número (1.2 ⇄ 1.1) en las pestañas, la minuta, la distribución, el PDF y el portal, porque el número sale de la posición en `m.options`. La ★ (`m.sel`), la pestaña visible (`m.active`) y la marca de alimentación actual siguen a su opción; la comida de ejemplo de la Distribución (`m.ej`) y el recetario van por id. El foco queda en la flecha (`refocus`).
- **Menú diario › eliminar opción:** el botón dice «Eliminar opción N.M» (comida.opción), y la confirmación nombra la opción, su nombre y la comida (`delOpt`, `data-n`).
- **Menú diario › copiar y pegar** (`clip`, transitorio): «Copiar» de una opción o de un alimento muestra «Pegar» en todas las comidas (también de otros tipos de día). Se pega **una sola vez**: `pasteClip` y `pasteLine` dejan `clip = null` (pedido del usuario). Una opción se pega en la opción visible si está vacía (p. ej., recién creada con «+ Opción»); si no, como opción nueva.
- **Menú diario:** el encabezado «total del día» compara la suma de las opciones ★ con las metas de la etapa elegida en «Metas de la etapa» (`menuStageOf`, guardada en `a.ui.menuStage`; por defecto, la vigente `currentStage`). Si no es la vigente, se avisa. La Distribución y el documento (minuta y distribución, en la vista previa y el PDF) usan esas mismas metas (`menuTargets`) y lo indican (`menuStageNote`). El resumen del atleta y el plan publicado al cliente siguen con la etapa vigente.
- **Opción por pasos** (`isSteps(o)`):
  - Es un tipo de opción de comida, junto a las normales (botón «Por pasos»). Si la comida solo tenía una opción vacía, la reemplaza.
  - `o.steps = [{ id, name, macro: 'c'|'p'|'g'|'kcal', sel, items: [{ id, foods: [línea…] }] }]`; `o.foods` queda vacío. Parte con Carbohidratos (c), Proteínas (p), Ensaladas (kcal) y Frutas (c), editables. Cada fuente (`item`) tiene uno o más alimentos.
  - En cada lista cuenta la fuente ★ (`sel`): `optLines(o)` da las líneas que suman (`optTotals`, total del día, Distribución). `optAllLines(o)` da todas (para imprimir y saber si un alimento se usa).
  - Cada fuente muestra su aporte, el % de la meta del día (etapa elegida) en el macro de su lista y la diferencia frente a la ★.
- **Diferencias frente a la ★** (`diffTag`): en «Equivalencia con ★», en la fila de diferencia de la tabla y en las fuentes por pasos, menos = verde (`less`), igual = azul (`same`, con margen `DIFF_TOL`: ±10 kcal y ±1 g) y más = rojo (`more`). Igual para kcal y los tres macros.
  - Al imprimir (`optPrint`) van todas las fuentes de cada lista («Carbohidratos · elige 1»); una fuente con varios alimentos va en una fila («Lechuga + Tomate»). Igual en el portal del cliente (`planSnapshot` incluye `steps`), el recetario y copiar/pegar.
  - Campo opcional: las opciones existentes no cambian, así que no hubo migración.
- **Menú diario › Intercambio de porciones** (`viewExchange`, `a.ui.menuView = 'intercambio'`): pestaña y entrada del menú lateral justo después del último tipo de día (antes de Resumen), con el ícono `swap`. Muestra las tablas de `window.EXCHANGE_TABLES` (al final de `js/foods.js`): `{ id, name, kcal, p, c, g, items: [[alimento, gramos, medida casera]] }`, cada fila = 1 porción, equivalente a cualquier otra del grupo. Por ahora solo Frutas (34, de la planilla del usuario; 1 porción = 60 kcal · 15 g de carbohidratos). Son las mismas para todos los atletas. Una nota dice que es una referencia rápida, no un cálculo exacto: en déficit avanzado conviene pesar en gramos; en mantenimiento, volumen o recomposición es útil (si la etapa vigente es de pérdida, lo recuerda). Para sumar grupos, agrégalos al final de `EXCHANGE_TABLES`. También es un apartado del documento (abajo); la pestaña lleva su casilla «Se imprime en Descargar planificación» y «Ver en la vista previa» (`exPreview`).
- **Menú diario › Resumen** (`viewMenuSummary`, `a.ui.menuView = 'resumen'`): pestaña y entrada del menú lateral después de Intercambio de porciones y antes de Recetario. Arriba, una tabla con el total de cada tipo de día (suma de las opciones ★, `dayTotals`) frente a la meta de la etapa elegida (`menuTargets`) y su adecuación. Debajo, una tarjeta por tipo de día con lo que aporta cada comida (kcal, P, C, G y % de las kcal del día de su opción ★, sin los alimentos) y, al pie, el total, la meta y la adecuación. Tocar una comida (`summaryMeal`) abre su tipo de día. En el celular la tabla de arriba deja solo kcal, meta y adecuación.
- **Recetario:**
  - Está en `S.recipes` y es global, compartido entre atletas.
  - Se guarda desde una opción del menú y se agrupa por tiempo de comida.
  - Se puede agregar como opción en cualquier comida de cualquier tipo de día.
  - Vista: `a.ui.menuView = 'dia' | 'intercambio' | 'resumen' | 'recetas'`.
- **Descargar planificación:**
  - `planDocBody` dibuja la vista previa y `planPdfDef` arma el PDF.
  - `a.ui.docOff` lista los apartados que no se imprimen: `planif`, `cal`, `min:<idTipoDía>`, `inter`, `dist` y `seg`. Los apartados se renumeran.
  - **Intercambio de porciones** (`inter`, en `DOC_SECS` después de la minuta y antes de la Distribución): hoja vertical con la nota (`EX_NOTE_B`, `EX_NOTE`), cada grupo de `EXCHANGE_TABLES` en dos columnas (`exHalves`) y un ejemplo de equivalencia (`exExample`). Vista previa y HTML: `exchangeDocHtml` (clases `.pd-ex-cols`, `.pd-ex-t` en `MINUTA_RULES`); PDF: `inter` en `planPdfDef`. Las kcal y macros de 1 porción solo van con `docMac`. Como todos los apartados, se imprime salvo que se desmarque (en atletas antiguos también aparece: el documento suma una hoja).
  - `a.ui.docStageOff` lista las ids de las etapas que no se imprimen (casillas «Etapas en la Planificación y el calendario»). `docStages` da las que se imprimen y `docStagesAll`, todas. Siempre queda al menos una, y cada etapa conserva su número (E2…). Si se desmarca alguna, el calendario (`calDocData`) solo muestra y cuenta los días dentro de las fechas de las etapas que se imprimen.
  - `a.ui.docMacros` (`docMac`): si es `true`, la minuta y la distribución muestran kcal y macros; por defecto no (el atleta solo ve alimentos y cantidades). La Planificación siempre muestra los requerimientos.
  - La primera hoja lleva la portada y el índice (`id: 'indice'`), con enlaces y número de hoja (`pageReference`) a cada apartado (`sec-<clave>`) y a cada minuta (`min-<idTipoDía>`). Cada apartado parte en hoja nueva y el pie de las hojas 2..N lleva «Volver al índice» (`pdfDoc(..., idx = true)`). Las ids de pdfmake no se pueden repetir en un documento.
  - Los datos bajo los títulos van en tablas, con los nombres arriba y los valores abajo: en cada etapa los requerimientos (una fila por tipo de día), el objetivo y los demás datos (`stageTables`), y el resumen del seguimiento (`docSegInfo`). Ambas vistas usan los mismos datos (`{head, rows, right}`): `infoTableHtml` para la vista previa e `infoTable` en `planPdfDef`.
  - «Editar notas» (`T.docNotes`, transitorio): en la vista previa por hojas, cada nota que se imprime queda marcada (`noteSpot`, clase `nt-edit`) y se edita al tocarla (`editNote`, modal). Se guarda en su dato de siempre: objetivos de cada etapa (`tracking.config.stages.<i>.objetivos.<j>`, con «+ Agregar objetivo» = `addObjNote`, que ocupa el primer espacio en blanco; un objetivo vaciado se quita), notas de la opción (`…options.<i>.notes`) y notas generales del día (`dayTypes.<i>.notes`) del Menú diario; indicaciones de cada comida (`…meals.<i>.indic`) y recuadros «Cómo organizarte» / «Tip» (`distNotes.org|tip`) de la Distribución. Los espacios vacíos muestran «+ …». Fuera de ese modo, la vista previa y el PDF no cambian.
  - La nota al pie del resumen del seguimiento («Peso: promedio de los días… Escalas (0-5)…») solo se ve en la vista previa, con la etiqueta «No se imprime» (`pd-screen-only`): no va en el PDF ni en la impresión.
  - La minuta va en horizontal.
  - **Opción de la alimentación actual** (`isCurOpt`): por defecto, la opción 1 de cada comida en el Menú diario (no la 1.ª que se imprime: la minuta omite las opciones sin alimentos y las numera de nuevo) parte de lo que la persona come hoy, con los ajustes del plan. En la minuta horizontal (vista previa y PDF) su título pasa a ser una franja oscura «Opción N · Actual ajustada» en el mismo renglón (`CUR_SHORT`, `.mg-cur`; en el PDF, `d.cur` en `minutaGridData`) y la celda lleva un tinte más fuerte (`soft2`). La explicación («Actual ajustada = tu alimentación actual, con los cambios del plan…», `CUR_HEAD_NOTE`) va en el encabezado de la minuta, a la derecha del título (`minutaHeadRight`), donde no suma altura: con una línea aparte la minuta de Descanso pasaba de 1 a 2 hojas. En la minuta de una columna (HTML) y en el portal va la etiqueta completa «Tu alimentación actual, ajustada» (`CUR_LABEL`).
    - La marca sigue a su opción al moverla (`curOptOf`, `setCurOpt`): en la 1.ª no lleva campo; en otro lugar va `actual: true` y la 1.ª queda con `actual: false`. Sin marca en la comida: la 1.ª con `actual: false` y ninguna con `true`. Campo opcional, sin migración (los datos de antes se leen igual).
    - La casilla «Basada en su alimentación actual» (`optActual`) va en la opción marcada, esté donde esté, o, si la comida no tiene ninguna, en la opción visible (así se puede marcar otra). La pestaña lleva la etiqueta «actual». En todo el atleta se desactiva con la casilla de Descargar planificación (`docActual` → `a.ui.docActual = false`).
    - Las copias no se llevan la marca (duplicar, pegar, «Copiar a otro día» como opción nueva). Al eliminar la opción marcada, ninguna otra queda marcada; se puede marcar otra en su casilla. El plan publicado (`planSnapshot`) lleva `actual` solo si la opción lo tiene.
  - Las cantidades largas usan la clase `mg-q-long`.
  - Si una minuta no cabe, la vista previa muestra «Ocupa N hojas en el PDF».
- **Base de alimentos:**
  - `addSeedFoods` agrega una sola vez los alimentos nuevos de `SEED_FOODS` desde el índice 150 (`SEED_BASE`), salvo que ya exista uno con el mismo nombre.
  - Para sumar alimentos a la base de todos los usuarios, **añádelos al final de `js/foods.js`**, nunca en medio.
- **Ingreso y selección de usuarios:**
  - El inicio de sesión usa usuario y clave provisorios (los conoce el usuario; la seguridad se verá después).
  - Tras ingresar se ve `viewSelect` (ruta `inicio`) con dos recuadros: Atletas (lista tipo tabla) y Población general.
  - Elegir un atleta lleva a su resumen (`atleta`, `viewHome`). Elegir un usuario de Población general lleva a `pg` (en blanco por ahora).
  - El menú superior empieza con «Usuarios» para volver a la selección (`ATH_ROUTES` define los apartados del atleta).
- **Portal del cliente:** solo funciona dentro del artifact de Claude; en GitHub Pages está en modo local.

## 6. Cargar un atleta desde planillas (Drive)
Los datos viven en el navegador del usuario, así que se pasan con un respaldo:
1. El usuario exporta un respaldo (⬇) y lo sube al chat junto con el enlace de la carpeta de Drive del atleta.
2. Lee las planillas: cuestionario, seguimiento, minuta e imágenes.
   - Los conectores de Google (Drive, Sheets, Docs, Slides, Calendar) usan la cuenta de Google actual del coach (la única desde diciembre de 2026). Las planillas deben estar en ese Drive o compartidas con esa cuenta; las de la cuenta anterior dan «Requested entity was not found» / «Permission denied».
   - Si el conector de Sheets responde «Permission denied» con una planilla que Drive sí ve, léela con `read_file_content` del conector de Drive.
3. Con un script, fusiona **solo** el atleta indicado, que ya debe existir en la app; búscalo por nombre en `athletes[].q.nombre`.
4. Comprueba que los demás atletas, los alimentos y las recetas queden idénticos.
5. Prueba la importación en local y entrega el JSON con `SendUserFile`. El usuario lo importa con ⬆.

Criterios ya aprobados por el usuario:
- Los macros salen de la hoja de Seguimiento.
- Para etapas de pérdida: Moderado, y Conservador como tramo desde la semana en que la planilla pasa a 0,5 %.
- 12 semanas.
- Carga solo las opciones de menú completas. Si una opción completa no tiene nombre, ponle uno descriptivo.
- Un almuerzo "por pasos" va como una sola opción, con una combinación de referencia y las alternativas en notas. (Ahora existe la opción por pasos: pregunta al usuario si la usa al cargar planillas.)
- Si la planilla excluye la colación del total, usa «Sin colación (es opcional)» como opción principal ★.
- Las imágenes van como JPEG en data URL, de máximo 1400 px y calidad 82.
- Avisa al usuario de cualquier inconsistencia que encuentres sin corregirla por tu cuenta (macros que no cuadran, alimentos que el atleta no come, pesos distintos entre hojas).

## 7. Ideas pendientes (propuestas, ninguna pedida todavía)
- Del libro *The Muscle and Strength Pyramid: Nutrition* (v3), aún no pedidas: rango de pérdida sugerido según el % de grasa (y déficit máximo), mínimos de proteína según grasa y fase, mínimos de grasas y carbohidratos, ecuación con factores para quienes entrenan fuerza, mantenimiento real desde el seguimiento, ajuste sugerido al estancarse (±100–200 kcal, esperar 2 semanas, pasos con tope), lectura de perímetros en el Panel, comparar fotos, diet break y refeed, disponibilidad energética, ciclo menstrual, rendimiento, fibra/frutas/verduras/agua, registro de peak week, planificación de la temporada, suplementos con dosis por peso y objetivos en niveles.
- Campos semanales de ajuste y comentario del coach.
- Alertas de intervención y meta de adherencia.
- Escala diaria de hambre de 1 a 7.
- Cambios de macros con fecha dentro de una etapa, y rangos de macros.
- Panel: gráfico del % frente a la meta, pasos semanales, promedios de los últimos 7 días, variación de perímetros.
- Controles irregulares.
- Importar historial con revisión de los datos.
- Autorregistro del cliente fuera del artifact.
- Reglas para etapas de volumen y mantención.
- Que una minuta larga quepa en una hoja, por ejemplo con fotos más chicas.
- Convertir la «Fruta a elección» en líneas de alimento (ya existen Naranja y Mandarinas en la base).
