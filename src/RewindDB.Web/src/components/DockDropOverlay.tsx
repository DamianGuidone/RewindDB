import { useI18n } from '../i18n/I18nProvider';
import type { DockZone } from '../layout/layoutState';

const ZONE_KEYS: Record<DockZone, string> = {
  left: 'DockZoneLeft',
  'left-middle': 'DockZoneLeftMiddle',
  center: 'DockZoneCenter',
  'right-middle': 'DockZoneRightMiddle',
  right: 'DockZoneRight',
  'bottom-middle': 'DockZoneBottomMiddle',
  bottom: 'DockZoneBottom',
};

export interface DockDropOverlayProps {
  /** Zona bajo el puntero (null = ninguna). */
  hoverZone: DockZone | null;
  /** Zona actual del panel arrastrado (se marca como origen). */
  currentZone: DockZone;
  /** UC-41b: zonas extra deshabilitadas (modo mover pestaña). Por defecto sólo `center`. */
  disabledZones?: DockZone[];
  onHover: (zone: DockZone | null) => void;
  onDrop: (zone: DockZone) => void;
}

/**
 * UC-41a: overlay de las siete zonas durante el arrastre de un header.
 * La zona centro no recibe paneles (el editor vive ahí).
 */
export function DockDropOverlay({ hoverZone, currentZone, disabledZones, onHover, onDrop }: DockDropOverlayProps) {
  const { t } = useI18n();
  const zones: DockZone[] = ['left', 'left-middle', 'center', 'right-middle', 'right', 'bottom-middle', 'bottom'];

  return (
    <div
      className="dock-drop-overlay"
      role="dialog"
      aria-label={t('DockDropHere')}
      onPointerLeave={() => onHover(null)}
    >
      {zones.map((zone) => {
        const disabled = zone === 'center' || (disabledZones?.includes(zone) ?? false);
        const isCurrent = zone === currentZone;
        const isHover = hoverZone === zone && !disabled;
        return (
          <button
            key={zone}
            type="button"
            disabled={disabled}
            data-zone={zone}
            className={[
              'dock-drop-zone',
              `dock-drop-${zone}`,
              isHover ? 'active' : undefined,
              isCurrent ? 'current' : undefined,
              disabled ? 'disabled' : undefined,
            ].filter(Boolean).join(' ')}
            aria-label={t(ZONE_KEYS[zone])}
            onPointerEnter={() => { if (!disabled) onHover(zone); }}
            onClick={() => { if (!disabled) onDrop(zone); }}
          >
            {t(ZONE_KEYS[zone])}
          </button>
        );
      })}
    </div>
  );
}
