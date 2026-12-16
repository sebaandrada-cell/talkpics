# TalkPics: instrucciones para Claude Code

App gratuita de comunicación aumentativa (CAA) con fotos y pictogramas para personas autistas no hablantes y sus familias. La hizo Sebastián para su hija Amelia y la comparte con familias, escuelas y asociaciones. PWA de un solo archivo, sin compilación y sin servidor.

Responde en español, directo y sin relleno. Distingue hecho comprobado de suposición. Si su premisa es falsa, díselo antes de hacer nada.

## Reglas fijas (no se negocian)

1. Gratis y sin ánimo de lucro. Solo donaciones voluntarias (PayPal en la web; Bizum a petición por el formulario).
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

## Estructura

| Archivo | Qué es |
|---|---|
| `TalkPics.html` | Toda la app (HTML+CSS+JS). ~800 KB, ~3.000 líneas muy largas. Datos en IndexedDB del dispositivo |
| `index.html` | Web de presentación en 23 idiomas (`<span data-xx>`). ~390 KB |
| `sw.js` | Service worker. `VERSION` = versión publicada |
| `tests/smoke.mjs` | Prueba smoke: 23 idiomas, 390×844 y 320 px, sin peticiones externas |
| `.github/workflows/` | `smoke.yml` (cada push/PR) y `gitleaks.yml` |
| `bg/` | Quitar fondo de fotos en el dispositivo (ONNX + U²-Net, ~19,5 MB). No mover |
| `video/` | Vídeo demo por idioma de la web |
| `docs/NOTAS-TECNICAS.md` | Detalle técnico de cada función (inglés). Consultar con `grep`, nunca entero |

Web: https://sebaandrada-cell.github.io/talkpics/ · Enlaces cortos: https://tinyurl.com/talkpics-caa (web) y https://tinyurl.com/talkpics-app (app). Licencia CC BY-NC-SA 4.0. Pictogramas ARASAAC (CC BY-NC-SA, Gobierno de Aragón, autor Sergio Palao): mantener siempre la atribución.

## Cómo publicar una versión

1. Rama desde `TalkPics`: `git switch TalkPics && git pull && git switch -c claude/<tema>`.
2. Subir `VERSION` en `sw.js` y `APP_VER` en `TalkPics.html` al mismo valor (`talkpics-vNN`). Si difieren, las familias ven avisos de actualización falsos.
3. Si las familias deben enterarse: entrada en `NEWS` con textos en todos los idiomas.
4. Texto nuevo de interfaz: añadirlo también en `LANG_PACKS` (hi, bn, id, ur, tr, vi), o esos idiomas lo muestran en inglés. Reglas con left/right necesitan su espejo `[dir=rtl]` (he, ar, ur).
5. Probar: `npm install --no-save playwright@1.63.0 && npx playwright install chromium && node tests/smoke.mjs` (corre igualmente en el PR).
6. PR en borrador contra `TalkPics`. Él fusiona. Pages publica en 1-2 min; la CDN puede servir lo viejo unos 10 min.
7. Comprobar el despliegue con la API: `gh api repos/sebaandrada-cell/talkpics/pages/builds/latest`.

## Estado a 16 dic 2026

- Publicada **v48** (PR #62, commit 65e0017): cabecera del editor sin scroll lateral a 320-375 px, titular turco, árabe «ذوي التوحّد». Revisión del 16 dic: smoke 46/46, axe 0 fallos, offline OK, ninguna petición a terceros.
- 23 idiomas. Revisión nativa hecha en nepalí (AutismCare Nepal Society, con crédito en la app) y vietnamita parcial ("con" → "tôi", v46). Sin revisar: hi, bn, id, ur, tr y el resto de los añadidos después de es/ca/en.
- Google Play: prueba cerrada, sin testers suficientes. El keystore está en su Mac y la contraseña en el llavero de Apple: nunca en el repo.
- **En curso: pictogramas ARASAAC en las tarjetas iniciales** (ver abajo).

## ARASAAC en las tarjetas iniciales (en curso)

Plan aprobado el 16 dic:
- Instalaciones nuevas: pictogramas ARASAAC por defecto, **empaquetados en la app** (sin conexión).
- Emojis como opción en Ajustes. Familias actuales sin cambio automático: botón para pasarse a ARASAAC y para volver.
- 98 tarjetas (84 base + 14 del paquete de salud), 90 pictogramas distintos. La escala de dolor (4 tarjetas) se queda con emoji.
- Él aprobó todos los pictogramas propuestos tal cual. Lista nombre→id: `propuesta_ids.json` en la carpeta de proyecto (te la pasa él; también vale la tabla de la propuesta).
- Peso: 0,97 MB a 300 px o 1,96 MB a 500 px (PNG). Recomendado 300 px.
- Atribución CC BY-NC-SA visible en Ajustes y en impresión/OBZ (ya existe `araCreditText()`).
- Bloqueo anterior: el contenedor en la nube no llegaba a `static.arasaac.org`. Desde Claude Code en su Mac es probable que sí haya red: probar con `curl -sI https://static.arasaac.org/pictograms/2276/2276_300.png`.

**Siguiente paso:** descargar los 90 PNG a 300 px (`https://static.arasaac.org/pictograms/{id}/{id}_300.png`), decidir formato de empaquetado (carpeta `pict/` cacheada por `sw.js` en caché propia, como `bg/`), migración que no toque instalaciones existentes, opción en Ajustes, textos en 23 idiomas, smoke, v49, PR.

## Pendientes (cada uno con su siguiente paso)

1. **ARASAAC en tarjetas**: ver sección anterior.
2. **Probar en móvil/tablet real**: modo avión, botón "Buscar actualizaciones", TalkBack/VoiceOver. Siguiente: pedirle a él que lo pruebe con una lista corta de comprobaciones.
3. **Google Play**: confirmar estado de la prueba cerrada y testers. Siguiente: preguntarle qué ve en Play Console.
4. **Revisores nativos hi/bn/id/ur/tr/vi**: hojas enviadas el 7 dic. Siguiente: esperar; si alguien devuelve una hoja, aplicarla en un PR.
5. **21 ramas viejas ya fusionadas**: borrarlas es decisión suya. Siguiente: preguntarle una vez.
6. **Assistive Tech News**: artículo aprobado pero su formulario daba error 503. Siguiente: reintentar el envío.
7. **DM de Instagram** (119 cuentas en tandas de 15/día): los envía él, o Claude desde su Chrome si dice "envíalos".
8. **Esperando respuesta** (no insistir antes de finales de enero): CRAIF (videollamada en inglés desde la semana del 4 ene), UIT/WSIS, Zero Project, 7 cartas de testimonio, AutismCare Nepal, AAC Language Library, OpenAAC.
9. **Premios 2027**: WSIS presentada (voto público 5 abr-2 may). Zero Project #ZeroCall28 abre ~mayo. Discapnet previsible ~febrero (sin publicar). Tech4Good ~abril.

## Contactos y en qué punto están (sin correos: están fuera del repo)

| Entidad | Estado |
|---|---|
| Ceapat-Imserso | La recomienda y mandó carta de apoyo. La carta NO se cita en la web, solo en candidaturas |
| AutismCare Nepal Society | Revisó el nepalí; crédito en la app. Pendientes 3 preguntas y carta |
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
- En textos nuevos: "23 idiomas". No prometer "sin rastreo" con esas palabras si la web no lo dice igual.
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
