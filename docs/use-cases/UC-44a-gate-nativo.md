# UC-44a — GATE de decisión: empaquetado nativo (paso 26)

- **ID:** UC-44a
- **Issue:** [#107](https://github.com/DamianGuidone/RewindDB/issues/107) · Cola #83 · Plan `docs/PLAN_LAYOUT_ESCRITORIO.md`
- **Rama:** `feat/gate-44a-decision` (desde `main`; Etapa 51)
- **Estado:** Cerrado el 2026-12-08 · **Decisión del usuario: Tauri 2 + PWA** (registrada en la issue #107). **Actualización posterior del mismo día:** tras revisar la PWA instalada, el usuario decidió quedarse con la PWA **por ahora** y priorizar el docking real estilo VS ([`../PLAN_DOCKING_VS.md`](../PLAN_DOCKING_VS.md), UC-45): **UC-44b se posterga hasta completar UC-45** — la decisión Tauri 2 + PWA de este gate sigue vigente, no se cancela

> Este documento **no** implementa nada: es la comparación y la recomendación para que el usuario elija. UC-44b (paso 27) no arranca sin su OK explícito a una tecnología.

## Contexto y restricciones (del repo hoy)

- La app es una **SPA** (React + Monaco local) servida por la **API .NET 10** (Minimal APIs, `localhost`), que además concentra motores de BD, journal, orígenes y secretos (sólo por variables de entorno del servidor; el navegador nunca recibe passwords).
- Distribución actual: `dotnet tool` (NuGet, publicación manual pendiente de API key) + GitHub Releases/Pages. La **PWA ya es instalable** (UC-29: manifest, iconos, service worker network-first).
- El layout completo vive en `localStorage` (`rewinddb.layout.v1`, origen `http://localhost:<puerto>`): **si la ventana nativa carga la SPA servida por la propia API** (mismo origen), el layout y la sesión se conservan sin migración.
- Requisitos de UC-44b según el plan: ventana propia con ícono, instalador, **abrir `.sql` desde el Explorador** del SO, y auto-actualización básica.
- Público objetivo: desarrolladores/DBAs técnicos (ya usan terminal y NuGet), en Windows ante todo (entorno actual del proyecto).

## Opciones

### 1) Tauri 2 (Rust + WebView del SO)

- **Cómo:** app de escritorio mínima en Rust que compila la API como **sidecar** (`dotnet publish` self-contained, un binario por arquitectura), la lanza al abrir, espera `/api/health` y carga `http://localhost:<puerto libre>` en su ventana. Al cerrar, termina el sidecar. Segunda instancia / archivos `.sql`: plugin single-instance + asociación de archivos del instalador; el wrapper pasa la ruta a la SPA (query o endpoint local) para abrirla/focalizarla.
- **A favor:** instalador de pocos MB (en Windows usa WebView2, preinstalado en Windows 10/11), consumo de memoria muy inferior a Electron, superficie de ataque menor, actualizaciones con `tauri-plugin-updater` firmadas servidas desde GitHub Releases. El código Rust del wrapper es fino (configuración + plugins, no lógica de negocio).
- **En contra:** suma toolchain Rust a CI (compila, más lento pero viable en GitHub Actions) y una curva de aprendizaje si hay que tocar el wrapper; binarios sidecar por RID (win-x64/arm64, linux, macOS) — hay que publicar la API por plataforma; el webview varía por SO (WebView2 en Windows es Chromium completo y es el target principal; WebKit en macOS/Linux puede diferir en CSS/Monaco menor).

### 2) Electron (Node + Chromium empaquetado)

- **Cómo:** proceso principal en TypeScript que lanza el mismo sidecar .NET (`child_process`), ventana Chromium propia; instalador NSIS y auto-update (`electron-updater`) desde GitHub Releases; asociación de archivos estándar.
- **A favor:** la experiencia más predecible entre SO (Chromium idéntico en todos lados, Monaco sin sorpresas) y el camino más rápido/poblado de ejemplos; todo el wrapper en el stack JS/TS que ya domina el proyecto.
- **En contra:** instalador de ~150–200 MB y consumo de memoria alto (Chromium completo + runtime .NET sidecar en paralelo): desproporcionado para una herramienta local de este tamaño. **Ya fue descartado en UC-29** por peso; este gate lo re-evalúa sólo por completitud. Sigue siendo la vía rápida si la prioridad fuera salir ya y el tamaño no importara.

### 3) PWA reforzada (sin wrapper nativo)

- **Cómo:** quedarse con la PWA instalable de UC-29 y reforzarla: prompt de instalación guiado, `file_handlers`/`launchQueue` para recibir `.sql` abiertos desde el Explorador cuando la PWA está instalada como handler (Chromium), atajos de app, y la API se sigue levantando como hoy (`dotnet tool`/servicio).
- **A favor:** costo cero de empaquetado y de toolchain; un solo artefacto (el bundle web + API); actualizaciones instantáneas al recompilar; ya funciona.
- **En contra:** no es una app de escritorio «de verdad»: sin ventana/ícono propios garantizados ni presencia en taskbar como aplicación, la asociación de archivos depende del navegador/SO y sólo aplica con la PWA instalada, y el arranque de la API sigue siendo manual. Cumple «liviano», no «nativo».

> Fuera de las tres opciones del plan no se evalúa un host WebView2 en .NET: agregaría una cuarta vía al gate; si el usuario la prefiere, se abre su análisis en UC-44b.

## Comparativa

| Criterio | Tauri 2 | Electron | PWA reforzada |
| --- | --- | --- | --- |
| Tamaño instalador | Muy chico (WebView2 del SO) | ~150–200 MB | Nulo (instala el navegador) |
| Memoria en reposo | Baja | Alta (Chromium + .NET) | La del navegador |
| Toolchain CI | Rust + .NET + Node | Node + .NET | Node + .NET (actual) |
| Sidecar API .NET | Sí, por RID | Sí, por RID | Proceso manual actual |
| Abrir `.sql` desde el Explorador | Asociación + single-instance | Asociación estándar | Sólo con PWA instalada (Chromium) |
| Auto-actualización | Plugin updater firmado | electron-updater | Inherente a la web |
| Consistencia webview | WebView2 ≈ Chromium (Windows) | Chromium total | Según navegador |
| Esfuerzo estimado UC-44b | Medio | Medio-bajo | Bajo (pero no «nativo») |
| Antecedente en el repo | — | Descartado en UC-29 (peso) | Implementada en UC-29 |

## Recomendación

**Tauri 2 como empaquetado nativo, manteniendo la PWA como canal liviano permanente**, y reconfirmar el descarte de Electron (peso desproporcionado para esta herramienta; su única ventaja sería velocidad de salida). Fundamento: el público es técnico y Windows-first (WebView2 pleno), el instalador chico y el bajo consumo calzan con una herramienta que ya corre una API local, y cargar la SPA desde la propia API conserva origen, layout persistido y garantías de seguridad sin migración. La PWA reforzada queda como vía de acceso rápido (ya existe) y como contingencia, sin bloquear la vía nativa.

## Decisión requerida (usuario)

- [x] **Tauri 2** — empaquetado nativo liviano recomendado (UC-44b con sidecar .NET). **← DECISIÓN DEL USUARIO (2026-12-08)**
- [ ] **Electron** — wrapper Chromium rápido y predecible, aceptando ~150–200 MB.
- [ ] **PWA reforzada** — sin wrapper nativo; reforzar instalación y manejo de archivos en la PWA actual.

## Criterios de aceptación del gate

- [x] Comparativa y recomendación documentadas en esta spec, con el contexto real del repo.
- [x] La issue #107 queda abierta y enlazada hasta la elección; ningún código de empaquetado entra antes del OK.
- [x] **Decisión explícita del usuario registrada** (Tauri 2 + PWA, 2026-12-08, en la issue #107) — UC-44b desbloqueada para su propio paso con spec previa.
