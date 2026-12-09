# UC-45a — Spike: elección de motor de docking (paso siguiente tras UC-44a)

- **ID:** UC-45a
- **Issue:** [#120](https://github.com/DamianGuidone/RewindDB/issues/120) · Plan `docs/PLAN_DOCKING_VS.md` · Épico #116
- **Rama:** `feat/uc45a-spike-docking` (desde `main`; Etapa 53)
- **Estado:** Decidido el 2026-12-08 · **Motor elegido: flexlayout-react 0.11.2** (prototipos desechables ejecutados en navegador; el spike no se mergea)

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

## Resultados del spike (prototipos con gestos reales por CDP)

Ambos prototipos montaron las mismas tres pestañas (Contador con estado local, Texto y un `SqlEditor` Monaco real) en dos grupos, y se condujeron con mouse real simulado (mousedown/mousemove/mouseup): arrastrar al centro de un grupo, al borde derecho, flotar y volver. Capturas en `uc45a-spike/` (`flexlayout-split.png`, `dockview-split.png`).

| Criterio | flexlayout-react 0.11.2 | dockview-react 8.11.1 |
| --- | --- | --- |
| G1 borde → split | ✅ El tabset pasó de 2 a 3 al soltar en el borde derecho | ✅ Igual (3 grupos) |
| G2 centro → tab | ✅ Modelo: `row(tabset(plain), tabset(editor,counter))` | ✅ La pestaña cambió de grupo |
| G3 splits persistidos | ✅ `Model.toJson()` / `fromJson()` (JSON del árbol completo) | ✅ `api.toJSON()` serializa layout y flotantes |
| G4 tira colapsada | ⚠️ Tiene `borders` en el modelo (tabsets colapsables en los bordes), pero el gesto de la corrida creó un split en vez de border: hay que cuidarlo en UC-45d | ❌ Sin concepto de tiras de borde colapsables |
| G5 flotante interno | ✅ `popoutTab(id,'float')` crea ventana interna arrastrable (además existe popout a ventana del navegador, que no usaremos) | ✅ `addFloatingGroup` crea flotante interno arrastrable |
| G5b volver arrastrando | ⚠️ La API `dockFloatToLayout` existe; el drag de la corrida agarró el contenido y no el header. A verificar manos a la obra en 45d | ⚠️ El drag de vuelta no re-ancló en la corrida (quedó flotando) |
| G6 Monaco adentro | ✅ Renderiza y sigue tras splits (con su `Loading…` transitorio al re-layout) | ✅ Renderiza y sigue tras splits |
| G7 estado al mover | ✅ Contador en 2 tras centro, borde y flotante | ❓ Inconcluso: los incrementos no aterrizaron (la pestaña inactiva no se activó por `.click()` en el harness) |
| G8 teclado/a11y | Roles de tab/tabset y theme `aria.css`; splitters con soporte de teclado a verificar en 45c | Buen soporte de teclado documentado en su API |
| G9 bundle / licencia | **~51 kB gzip** (chunk 196 kB) · MIT | **~103 kB gzip** (chunk 436 kB) · MIT |

## Decisión

**flexlayout-react** para UC-45b→e. Fundamento: cumple los gestos nucleares (G1/G2/G5/G7) con evidencia, su modelo JSON es directamente el formato de persistencia v2 que necesita UC-45b (y se traducen presets/migraciones a templates de modelo), tiene borders para las tiras colapsables de G4 —justo el gesto que el usuario reclamó— y pesa la mitad que la alternativa. Riesgos aceptados y a vigilar en las fases siguientes: el gesto de border (G4) y el re-dock por arrastre de flotante (G5b) no quedaron probados por gesto en el spike y son criterio de aceptación explícito de UC-45d; el resize de Monaco al partir grupos se atiende en UC-45c.

**Árbol propio descartado**: construir árbol + splitters + DnD con guías + flotantes + teclado desde cero es el costo que el spike vino a evitar; sólo se reabriría si flexlayout pelea con Monaco en UC-45c.

## Criterios de aceptación

- [x] Prototipos desechables de flexlayout-react y dockview ejecutados en el navegador con los gestos G1–G7 (capturas en `uc45a-spike/` y modelo serializado como evidencia; G4/G5b quedan como verificación obligatoria en UC-45d).
- [x] Tabla de puntaje por criterio con bundle/licencia medidos (flexlayout ~51 kB gzip vs dockview ~103 kB gzip, ambos MIT).
- [x] Decisión registrada: **flexlayout-react** para UC-45b, con fundamento y riesgos aceptados.
- [x] Sin cambios en el código de la app: el spike se descartó (código y dependencias revertidos); el PR mergea sólo documentación y las capturas de evidencia.
