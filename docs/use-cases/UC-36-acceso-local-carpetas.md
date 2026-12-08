# UC-36 — Acceso libre al árbol de archivos local

- **ID:** UC-36
- **Issue:** [#77](https://github.com/DamianGuidone/RewindDB/issues/77)
- **Rama:** `feat/secuencia-drag-compare` (misma rama de trabajo que UC-35, commits separados)
- **Estado:** Implementado el 2026-12-08 · Raíces locales por defecto, restricción explícita intacta

## Problema (pedido del usuario)

Recorrer carpetas desde la GUI estaba limitado al directorio de trabajo + temporal del sistema, lo que obliga a configurar `AllowedRoots` para cualquier carpeta real de scripts. La herramienta corre como proceso **local** (la API sirve en `localhost` desde la máquina del usuario): la restricción por defecto no protege de nada que el propio usuario no pueda hacer en su escritorio, pero sí vuelve inusable el flujo básico.

## Diseño

- `AllowedPathPolicy` sin configuración explícita: las raíces por defecto pasan a ser las **unidades locales fijas** de la máquina (DriveInfo `Fixed`+Ready; en sistemas no-Windows, la raíz del filesystem) más directorio de trabajo y temporal. La política sigue canonicalizando y comparando por prefijo: es el mismo mecanismo, más amplio por defecto.
- **Configuración explícita manda:** si `RewindDB:AllowedRoots` está definido, no se expande nada (comportamiento actual). Quien exponga la API necesita restringirlo.
- Sin cambios de contrato: `/api/scripts/browse` ya devuelve las raíces como nodos (`C:\`, `D:\`…) y el `FolderTree` las muestra arriba; los endpoints de contenido siguen exigiendo extensión `.sql`.
- Aviso de arranque actualizado + textos del manual (tip de archivos, configuración, troubleshooting) y docs (`GUI_MANUAL.md`, `MANUAL_USUARIO.md` §11) con la advertencia: con los valores por defecto, la API es para `localhost`; no exponerla a la red sin `AllowedRoots`.

## Criterios de aceptación

- [x] Sin configuración, el explorador permite recorrer cualquier carpeta de las unidades locales (probado: la raíz del filesystem de trabajo está permitida).
- [x] Con `AllowedRoots` explícito, el comportamiento restringido actual no cambia (tests existentes).
- [x] Textos/docs describen el default nuevo y la advertencia de exposición; tests en verde.
