# TalkPics: instrucciones para Claude Code

App gratuita de comunicación aumentativa (CAA) con fotos y pictogramas para personas autistas no hablantes y sus familias. La hizo Sebastián para su hija Amelia y la comparte con familias, escuelas y asociaciones. PWA de un solo archivo, sin compilación y sin servidor.

Responde en español, directo y sin relleno. Distingue hecho comprobado de suposición. Si su premisa es falsa, díselo antes de hacer nada.

## Reglas fijas (no se negocian)

1. 100 % gratis y sin ánimo de lucro. Sin donaciones ni peticiones de dinero en ningún sitio: ni app, ni web, ni textos públicos (decisión del 28 dic 2026).
2. Sin rastreo: nada de analítica, contadores de visitas, cookies de terceros ni registros de uso. Al abrir la app no sale ninguna petición a terceros.
3. Funciona sin conexión. Todo lo nuevo tiene que ir empaquetado o en caché del service worker.
4. A su hija solo se la nombra como "Amelia" en material público: ni edad, ni diagnóstico, ni fotos, ni escenas de casa.
5. Ninguna clave, contraseña, keystore ni token en los archivos del repo. Hay un check `gitleaks` obligatorio.
6. Ningún correo, mensaje o publicación en su nombre sin enseñarle antes el borrador y tener su OK.
7. Ramas: los PR van contra `TalkPics` (la que publica GitHub Pages). `main` está vacía a propósito: no tocarla, no usarla de base.
8. No fusionar PR sin su OK. Crear rama corta (`claude/<tema>`), PR en borrador, y él fusiona o dice "fusiona".
9. No cambiar nombres ni rutas de archivos públicos (`TalkPics.html`, `index.html`, `sw.js`, `bg/`, `video/`): los QR impresos y los enlaces compartidos apuntan ahí.
10. No cambiar la esencia: accesible para todos, también para quien no tiene dinero. Solo mejoras sin coste de mantenimiento.
11. Lo nuevo va apagado por defecto y se activa en Ajustes (mantener el candado). Las familias actuales no deben notar cambios que no pidieron.
12. Los textos públicos hablan de lo que hace TalkPics. Sin comparar con otras apps o webs ni criticarlas (decisión del 30 dic 2026). Se quedan los créditos, las fuentes citadas y lo necesario para explicar una función.

## Estructura

| Archivo | Qué es |
|---|---|
| `TalkPics.html` | Toda la app (HTML+CSS+JS). ~1 MB, ~3.700 líneas muy largas. Datos en IndexedDB del dispositivo |
| `index.html` | Web de presentación en 26 idiomas (`<span data-xx>`). ~390 KB |
| `guia.html` | Guía para familias (modelar con las tarjetas), en español e inglés, enlazada desde «Cómo funciona» de la web. No revisada por logopedas: no decir lo contrario. Si cambia el nombre de una tarjeta o de un ajuste que cita, cambiarlo también aquí |
| `terms.html` | Condiciones de uso en inglés, español y francés, enlazadas en el pie de la web. El francés es el texto enviado en PDF a Autisme Info Service el 30 dic 2026: si se cambia, poner fecha nueva y cambiar los tres idiomas. No revisadas por un abogado |
| `sw.js` | Service worker. `VERSION` = versión publicada |
| `tests/smoke.mjs` | Prueba smoke: 26 idiomas, 390×844 y 320 px, sin peticiones externas. Y acciones del editor (copia, grabar, borrar, varias fotos, restaurar, cuándo se pide el almacenamiento) |
| `tests/webkit.mjs` | iPhone y iPad en WebKit, el motor de Safari (corre en el PR; no sustituye a un aparato real) |
| `.github/workflows/` | `smoke.yml` (cada push/PR) y `gitleaks.yml` |
| `bg/` | Quitar fondo de fotos en el dispositivo (ONNX + U²-Net, ~19,5 MB). No mover |
| `buscar/` | 1.571 pictogramas de ARASAAC y sus nombres en 26 idiomas, para buscar sin internet (14 MB). Solo se descargan si la familia lo pide. No mover |
| `video/` | Vídeo demo por idioma de la web |
| `docs/NOTAS-TECNICAS.md` | Detalle técnico de cada función (inglés). Consultar con `grep`, nunca entero |

Web: https://sebaandrada-cell.github.io/talkpics/ · Enlaces cortos: https://tinyurl.com/talkpics-caa (web) y https://tinyurl.com/talkpics-app (app). Licencia CC BY-NC-SA 4.0. Pictogramas ARASAAC (CC BY-NC-SA, Gobierno de Aragón, autor Sergio Palao): mantener siempre la atribución.

## Cómo publicar una versión

1. Rama desde `TalkPics`: `git switch TalkPics && git pull && git switch -c claude/<tema>`.
2. Subir `VERSION` en `sw.js` y `APP_VER` en `TalkPics.html` al mismo valor (`talkpics-vNN`). Si difieren, las familias ven avisos de actualización falsos.
3. Si las familias deben enterarse: entrada en `NEWS` con textos en todos los idiomas.
4. Texto nuevo de interfaz: añadirlo también en `LANG_PACKS` (hi, bn, id, ur, tr, vi, nb, da, sv), o esos idiomas lo muestran en inglés. Reglas con left/right necesitan su espejo `[dir=rtl]` (he, ar, ur).
5. Probar: `npm install --no-save playwright@1.63.0 && npx playwright install chromium && node tests/smoke.mjs` (corre igualmente en el PR).
6. PR en borrador contra `TalkPics`. Él fusiona. Pages publica en 1-2 min; la CDN puede servir lo viejo unos 10 min.
7. Comprobar el despliegue con la API: `gh api repos/sebaandrada-cell/talkpics/pages/builds/latest`.

## Estado a 31 dic 2026

- **Portada de la web** (solo `index.html`, sin versión nueva): bajo los botones, lista `.facts` con «Gratis, hoy y siempre», «Funciona sin internet» y «La app no recopila datos de nadie» (pedido por él el 29 dic). El sujeto es siempre «la app»: el formulario de la web es aparte y lo explica `privacy.html`. Traducción automática en los idiomas añadidos.
- **v68** (PR en borrador, rama `claude/arreglos-v68`): ocho arreglos de la revisión del 31 dic, sin cambios de aspecto ni textos nuevos. En inglés y catalán, renombrar una tarjeta de inicio en el primer campo ya cambia lo que dice (antes mandaba `nameEn`/`nameCa`); «A → Z» ordena por el nombre que se ve; una foto que no se puede leer avisa con `hReadFail` y no bloquea las demás; una grabación que no suena se dice con la voz del dispositivo y la frase sigue; «volver a la copia de antes de actualizar» ya no vuelve a ARASAAC al reabrir; una copia .json solo se acepta con imágenes y sonidos `data:`; cerrar el menú de compartir no descarga ni apaga el aviso de copia; `guia.html`, `privacy.html` y `terms.html` se guardan para abrir sin internet. Seis pruebas nuevas en la smoke (`v68-…`). Sin entrada en `NEWS`. Queda de esa revisión: cada toque reescribe todas las fotos (`onSelect` → `save()`), lento con más de 100 fotos; con todas las barras encendidas caben pocas tarjetas en móviles pequeños; textos de `index.html`.
- **v67**: noruego (bokmål), danés y sueco en la app, la web, el buscador sin internet y el vídeo. Traducción automática sin revisión nativa: no decir lo contrario. Los nombres de ARASAAC en sueco y noruego traían erratas y palabrotas; corregidos en `buscar/nombres.json`, pero la búsqueda por internet los enseña tal cual. Sin entrada en `NEWS`. `terms.html` pasa a 26 idiomas con fecha 31 dic.
- **v66**: arreglo. La v65 reutilizó la clave `shareHelp` y pisó la ayuda de «Compartir / Exportar la aplicación» en los 23 idiomas; la nueva se llama `shareStripHelp` y la prueba smoke avisa si `V65_STR` repite una clave. Antes de añadir un bloque de textos, buscar cada clave con `grep`.
- **v65** (PR #86, fusionado y publicado el 29 dic): cuatro opciones nuevas, todas apagadas hasta activarlas en Ajustes. «📌 Tarjetas siempre a la vista» (`urg`, `urgIds`, fila `#urgbar` de hasta 4 tarjetas igual en todas las categorías; propone No, Ayuda, Baño y Me duele). En la agenda, «⏱️ Temporizador» (`schedtimer`, círculo que se vacía, 1 a 30 min, solo en memoria) y «🚫 Marcar hoy no» (`schedno`, `schedNo`, botón 🚫 en modo editor; el paso sale tachado y se dice «Hoy no»). «📤 Compartir la frase como imagen» (`stripShare`, botón junto a la frase; lleva la atribución de ARASAAC; si el aparato no comparte archivos, descarga). La guía explica cómo dejar el aparato fijo en la app (Acceso guiado y Fijar aplicaciones). Traducción automática en 22 idiomas (`V65_STR`). Sin probar en móvil real: compartir en iPhone y el sonido del temporizador.
- **v64** (rama `claude/buscador-sin-conexion`, PR #83, fusionado): Ajustes → «🔎 Buscar pictogramas sin internet» (`#findBox`, apagado hasta que se pulsa). Descarga `buscar/` a su propia caché (`tp-buscar-1`), que sobrevive a las actualizaciones; el buscador enseña primero lo descargado y añade lo de internet. Nombres con traducción automática sin revisar en uk, lv, hi, ja, ne, bn, id, ur, vi y parte de tr (`fndMt`). Selección hecha por Claude, no por logopedas: no decir lo contrario.
- **v63** (PR #82, fusionado): icono nuevo, un bocadillo con una foto dentro (elegido por él el 29 dic), en los PNG de la app, `og.png` y la cabecera de la web. `favicon.png` lleva una versión con una sola montaña porque se ve a 16 px. Los archivos conservan su nombre a propósito: desde Chrome 144 un icono solo cambia en las apps ya instaladas si cambia su URL en el manifest, y entonces sale un aviso. Así las familias actuales siguen viendo el círculo verde hasta que reinstalen.
- **v62** (PR #81, fusionado): en el móvil se ven todas las categorías a la vez (`settings.catgrid`), en 2 filas de 4; en horizontal, en una columna al lado. Encendido en instalaciones nuevas; a las familias actuales se les ofrece en modo editor (`#catWarn`, `catNote`) y en Ajustes. Cinco arreglos: cada categoría empieza arriba; en horizontal caben tarjetas enteras; las instalaciones nuevas ya no llevan 4 comidas con el mismo dibujo que otra; «Guardar» del editor se llama «Hacer copia» (`lblBackup`); en modo editor, tocar una tarjeta la edita. Traducción automática.
- **v61** (PR #79, fusionado): política de privacidad al día (ARASAAC, voces en línea, formulario, menores), enlace a ella en Ajustes, pie de la web y formulario. No escribir que «cumple» ni que está «certificada».
- **v60** (PR #78, fusionado): fuera las donaciones. En la app, el bloque «Apoya TalkPics» de Ajustes; en la web, PayPal, Bizum, los 10 € sugeridos y el motivo «Ayuda con el pago» del formulario. La sección `#precio` se queda (hay enlaces a ella) y dice que es gratis.
- **v59** (PR #77, fusionado): en iPhone y iPad, dentro del navegador y solo en modo editor, aviso (`#iosWarn`) para usar el icono de la pantalla de inicio, con los pasos. Safari y el icono guardan los datos **por separado**: si la familia ya tiene cosas, primero copia .json y luego restaurar dentro del icono. Se cierra para siempre con ✕ (`iosNoteOff`). Traducción automática.
- **v58** (PR #75, publicada el 23 dic): ajuste «👆 No abrir la tarjeta en grande» (`stripStay`, apagado por defecto, debajo del largo de la frase): al formar frases la tarjeta se oye y se suma sin abrirse. Traducción automática.
- **v57** (PR #74, publicada el 23 dic): pack opcional de 24 palabras básicas («yo», «mira», «dame»…), con ARASAAC. Botón en Ajustes, apagado hasta que se pulsa, y botón para quitarlo. Traducción automática en 22 idiomas, avisada en Ajustes (`coreMt`); si una persona nativa revisa un idioma, dejar su `coreMt` en "". No está hecho con logopedas: no decirlo.
- **v55** (PR #72, publicada el 23 dic): el almacenamiento persistente ya no se pide al abrir (Firefox enseñaba su aviso encima de la bienvenida), sino al guardar la primera foto o grabación; quien ya tenía fotos, al entrar en modo editor. La web de presentación ya no lo pide.
- **v54** (PR #71, publicada el 23 dic): ARASAAC también para las familias que ya usaban la app y pictogramas sin recortar (ver abajo).
- **v53** (23 dic): el aviso de «Guardar» se conserva al cerrar la app (clave `dirty` de IndexedDB) y lo apaga también la copia .json; una grabación cancelada ya no pasa a otra tarjeta; borrar tarjeta pide dos toques; varias fotos van a la categoría abierta; una copia .json manipulada no ejecuta código. La prueba smoke comprueba estas cinco acciones.
- v52 (PR #69): leer la frase de corrido y voz hasta 1.8. v51 (PR #68): nepalí «वर्ग».
- v50 (PR #66, 16 dic): revisión con DeepSeek de zh-hans, zh-hant, ja y ko (tratamiento coherente, sin «他»/«あなた», un solo término para pictograma, palabras de Taiwán). Antes, v49 (PR #64): pictogramas ARASAAC en las tarjetas iniciales (ver abajo). Antes, v48 (PR #62): cabecera del editor sin scroll lateral a 320-375 px, titular turco, árabe «ذوي التوحّد».
- 26 idiomas. Revisión nativa hecha en nepalí (AutismCare Nepal Society, con crédito en la app) y vietnamita parcial ("con" → "tôi", v46). zh-hans, zh-hant, ja y ko revisados por IA (DeepSeek, v50), no por nativos. Al revisar con IA: comparar cada propuesta con el texto actual (DeepSeek quita los U+FE0F de los emojis y a veces se come frases) y no aceptar cambios en fldName/fldNameLoc/phName ni en el dos puntos de las etiquetas aria. Sin revisar: hi, bn, id, ur, tr y el resto de los añadidos después de es/ca/en.
- Google Play: prueba cerrada, sin testers suficientes. El keystore está en su Mac y la contraseña en el llavero de Apple: nunca en el repo.

## ARASAAC en las tarjetas iniciales (v49, publicada)

- Instalaciones nuevas: pictogramas ARASAAC por defecto, empaquetados en `pictos/<id>.webp` (90 archivos, 400 px, unos 860 KB; desde v57 hay 24 más, del pack de palabras básicas), precacheados por `sw.js` en su propia caché `tp-pictos-1`: funciona sin conexión.
- Desde **v54** (23 dic, pedido por él) también las familias que ya usaban la app pasan a ARASAAC al actualizar (migración `pictoV54`), salvo quien eligió «Volver a los emojis» (`pictoStyle:"emoji"`). Nunca toca fotos ni tarjetas renombradas o cambiadas. En modo editor sale un aviso (`#picWarn`, `pictoNote`) con «Volver a los emojis» en un toque; también en Ajustes → "🖼️ Dibujos de las tarjetas de inicio", y la copia de antes de actualizar lo deshace todo.
- v56: una tarjeta de inicio cuenta como «dibujo de la app» si su imagen es PNG (emoji) o SVG (escena); antes se exigía el mismo PNG píxel a píxel y en su iPhone «Arroz con salsa de tomate» se quedó con emoji. La migración `pictoV56` repasa las instalaciones con ARASAAC elegido. Fotos y pictogramas del buscador son JPEG y no se tocan.
- v54: los pictogramas (`p.arasaac`) se ven enteros en la tarjeta (`.img.pict`, `contain` sobre blanco); las fotos siguen llenando (`cover`).
- `PICTO_IDS` (nombre en castellano → id) en `TalkPics.html`. La escala de dolor (4 tarjetas de salud) se queda con emoji.
- Atribución: las tarjetas convertidas llevan `arasaac:true` (impresión y OBZ), más `pictos/LICENSE.txt`.
- Detalle técnico completo en `docs/NOTAS-TECNICAS.md`. Sin probar en móvil real ni con lector de pantalla.

**Siguiente paso:** probarlo en un móvil real (instalación nueva sin conexión y el botón de Ajustes en una instalación existente).

## Pendientes (cada uno con su siguiente paso)

1. **ARASAAC en tarjetas**: publicado en v49. Falta probarlo en móvil real (va junto con el punto 2).
2. **Probar en aparatos reales** (la v58 pasó el 26 dic en simulación: móviles, tablets, actualización desde v48, v52 y v53, sin conexión y axe sin fallos). Falta lo que no se simula: voz en iPhone, icono de inicio con copia y restaurar, y TalkBack/VoiceOver.
3. **Google Play**: confirmar estado de la prueba cerrada y testers. Siguiente: preguntarle qué ve en Play Console.
4. **Revisores nativos hi/bn/id/ur/tr/vi**: hojas enviadas el 7 dic. **nb/da/sv**: hojas hechas el 31 dic, sin enviar. Siguiente: esperar; si alguien devuelve una hoja, aplicarla en un PR.
5. **Ramas viejas**: borradas en diciembre; quedan las de los últimos PR ya fusionados.
6. **Assistive Tech News**: artículo aprobado pero su formulario daba error 503. Siguiente: reintentar el envío.
7. **DM de Instagram** (119 cuentas en tandas de 15/día): los envía él, o Claude desde su Chrome si dice "envíalos".
8. **Esperando respuesta** (no insistir antes de finales de enero): CRAIF (videollamada en inglés desde la semana del 4 ene), UIT/WSIS, Zero Project, 7 cartas de testimonio, AutismCare Nepal, AAC Language Library, OpenAAC.
9. **Premios 2027**: WSIS presentada (voto público 5 abr-2 may). Zero Project #ZeroCall28 abre ~mayo. Discapnet previsible ~febrero (sin publicar). Tech4Good ~abril.

## Contactos y en qué punto están (sin correos: están fuera del repo)

| Entidad | Estado |
|---|---|
| Ceapat-Imserso | La recomienda y mandó carta de apoyo. La carta NO se cita en la web, solo en candidaturas |
| AutismCare Nepal Society | Revisó el nepalí; crédito en la app. Respondió el 17 dic: confirma los textos del nombre y de la búsqueda ARASAAC, pide «वर्ग» en vez de «श्रेणी» (v51) y manda carta de apoyo para WSIS y Zero Project |
| Vietnam Autism Network | Pidió "tôi" (hecho, v46). Revisará la hoja vi |
| Beit Issie Shapiro (Israel) | Revisión de he/ar pendiente; carta pedida |
| Asociación Letona de Autismo | Las familias la usan sin quejas; carta pedida |
| Aprenem Autisme | Entrevista aprobada, se publica en diciembre (avisan ellos); carta pedida |
| CEIP Las Cañadas (Mijas) | La valoran en enero para su protocolo de SAAC; se les envió guía y tablero |
| CRAIF (Francia) | Videollamada en inglés en enero |
| Autisme suisse romande | La añadió a su caja de herramientas |
| CALL Scotland, Ace Centre, Communication Matters | En valoración / exigen certificación Open AAC |
| OpenAAC, AAC Language Library | Sin respuesta |
| Zero Project, UIT (WSIS) | Consultas y recordatorios enviados el 16 dic |
| Accessibility Clinic | Pidió pago: no contestar |

Los correos de contacto y el detalle de cada hilo están en la carpeta de proyecto de Claude, no aquí.

## Decisiones ya tomadas (no volver a plantearlas)

- Sin analítica ni contador de visitas, aunque se pierda saber cuántos la usan. Pruebas de impacto: cartas de entidades y testimonios.
- Idioma por defecto inglés; luego el del navegador; `?lang=` manda. Selectores sin banderas.
- Tira de frases con varios pictogramas, horario y demás: apagados por defecto.
- Zoom con dos dedos permitido; doble toque bloqueado.
- Sin iPhone/App Store por ahora. Sin voces neuronales empaquetadas por ahora.
- Sin barrido por conmutador ni predicción de palabras (por ahora).
- Ningún correo ni teléfono personal visible en la web: contacto por formulario (Web3Forms).
- Repo público. No se reescribe el historial de git.
- En textos nuevos: "26 idiomas". No prometer "sin rastreo" con esas palabras si la web no lo dice igual.
- LinkedIn: solo actualizaciones cortas (ya hubo post de presentación).

## Trucos aprendidos

- **Antes de enviar cualquier correo, mirar Enviados** (`in:sent to:x`). El 14 dic se reenviaron 12 correos duplicados por no hacerlo.
- **El conector de Gmail envuelve los enlaces en `google.com/url`**, incluso en el texto visible. Correos con enlaces: escribirlos y enviarlos desde Gmail web en su Chrome (Claude in Chrome), o sin enlaces con el conector.
- Para adjuntar con el conector, los PDF tienen que pesar poco (sin emojis ni fuentes incrustadas).
- Emojis: separarlos con `emojiParts` (grafemas), nunca `[...str]`. Rompió 5 tarjetas en v46.
- `api.arasaac.org` devuelve 404 cuando no encuentra nada: es "sin resultados", no error. Rechaza `ja` y `ne`.
- Desde la nube no se abre github.io: comprobar despliegues con la API de Pages.
- Buscar correos de redacción: `"@dominio" contact` limitado al dominio, en la web oficial.

## Cómo gastar pocos tokens

- **Nunca leer `TalkPics.html` ni `index.html` enteros** (~300.000 tokens entre los dos). Buscar y leer solo el trozo:
  `grep -n "fitHeader" TalkPics.html | cut -c1-200`
  y luego `Read` con `offset` y `limit` pequeños. Las líneas son muy largas: recortar con `cut -c`.
- No leer `docs/NOTAS-TECNICAS.md` entero: `grep -n "<función>" docs/NOTAS-TECNICAS.md`.
- Una tarea por sesión. Al acabar, `/clear` antes de empezar otra. Si la sesión se alarga, `/compact`.
- Pedir cambios concretos ("cambia X en la función Y"), no "revisa toda la app".
- No correr la prueba smoke en bucle: solo al final, y repetir solo lo que falló.
- Para trabajo simple (textos, traducciones), usar Sonnet (`/model`); Opus para cambios delicados.
- Claude Console (la API) se paga aparte con créditos; no gasta el plan Max. Claude Code con la cuenta Max sí usa el plan.
