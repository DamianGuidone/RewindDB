# UC-45a — Spike: elección de motor de docking (paso siguiente tras UC-44a)

- **ID:** UC-45a
- **Issue:** [#120](https://github.com/DamianGuidone/RewindDB/issues/120) · Plan `docs/PLAN_DOCKING_VS.md` · Épico #116
- **Rama:** `feat/uc45a-spike-docking` (desde `main`; Etapa 53)
- **Estado:** Especificado antes del prototipo · En progreso

## Objetivo

Decidir el motor del docking real estilo VS con **evidencia de prototipos desechables**, no con opiniones: flexlayout-react vs dockview vs árbol propio. El prototipo **no se mergea** (sólo queda esta decisión documentada); UC-45b implementa el motor elegido sobre `main`.

## Criterios medibles (los gestos del usuario)

| # | Gesto / propiedad | Cómo se prueba en el spike |
| --- | --- | --- |
| G1 | Soltar una pestaña en el **borde** de un grupo lo parte y crea un grupo nuevo | Drag CDP al borde derecho del grupo destino; captura + modelo resultante |
| G2 | Soltar en el **centro** la apila como pestaña del grupo | Drag CDP al centro; captura + modelo |
| G3 | **Splits proporcionales persistidos** | Mover un splitter, serializar el modelo, recargar y comparar |
| G4 | **Tira colapsada arrastrable** (sacar una pestaña desde el grupo colapsado) | Colapsar grupo, drag desde su tira |
| G5 | **Flotante** que sale y vuelve arrastrando (no sólo por API) | Drag fuera del área / botón de API como respaldo; re-dock por drag a una guía |
| G6 | **Monaco adentro de un grupo** redimensiona sin romperse al partir/mover | Editor real (`SqlEditor`) en una pestaña; captura tras split |
| G7 | El **estado del contenido** sobrevive al mover la pestaña | Pestaña con contador local: incrementar, mover de grupo, verificar valor |
| G8 | **Teclado/a11y** de splits y tabs | Revisión de la API/roles del motor + tabulación manual básica |
| G9 | **Bundle y licencia** | Tamaño del chunk del spike en el build + campo `license` del paquete |

**Regla de decisión:** gana la candidata que cumpla G1–G7 con gestos reales (no sólo API) y menor riesgo en G8/G9. Si ninguna cumple G1/G2/G5 por gesto, se elige árbol propio y UC-45c/d absorben ese costo (documentado).

## Criterios de aceptación

- [ ] Prototipos desechables de flexlayout-react y dockview ejecutados en el navegador con los gestos G1–G7 (capturas y modelo serializado como evidencia).
- [ ] Tabla de puntaje por criterio con bundle/licencia medidos.
- [ ] Decisión registrada (motor elegido para UC-45b) con fundamento y riesgos aceptados.
- [ ] Sin cambios en el código de la app: el PR mergea sólo documentación (el spike se descarta).
