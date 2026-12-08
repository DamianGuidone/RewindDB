import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import type { DockZone } from '../layout/layoutState';
import { Icon, type IconName } from './Icons';
import { ResizeHandle } from './ResizeHandle';

export interface DockPanelProps {
  panelId: string;
  title: string;
  icon: IconName;
  zone: DockZone;
  open: boolean;
  pinned: boolean;
  width?: number;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  badge?: string;
  headerExtra?: ReactNode;
  onOpenChange: (open: boolean) => void;
  onPinnedChange: (pinned: boolean) => void;
  onWidthChange?: (width: number) => void;
  children: ReactNode;
}

const isVerticalZone = (zone: DockZone) => zone.startsWith('left') || zone.startsWith('right');

/**
 * UC-38a: panel dockeable genérico. Abierto = header + contenido + separador
 * de resize en el borde interior; contraído = tira de ícono; auto-oculto
 * (no fijado y cerrado) se asoma con peek al hover/foco y se retrae al salir.
 * El contenido nunca se remonta: sólo cambia su visibilidad.
 */
export function DockPanel({
  panelId,
  title,
  icon,
  zone,
  open,
  pinned,
  width,
  defaultWidth = 460,
  minWidth = 280,
  maxWidth = 900,
  badge,
  headerExtra,
  onOpenChange,
  onPinnedChange,
  onWidthChange,
  children,
}: DockPanelProps) {
  const { t } = useI18n();
  const vertical = isVerticalZone(zone);
  const onRight = zone.startsWith('right');
  const [peek, setPeek] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const effectivelyOpen = open || peek;
  const autoHidden = !open && !pinned;
  const effectiveWidth = width ?? defaultWidth;

  useEffect(() => {
    if (open) setPeek(false);
  }, [open]);

  function handlePointerEnter() {
    if (autoHidden) setPeek(true);
  }

  function handlePointerLeave(event: React.PointerEvent) {
    if (!autoHidden) return;
    const next = event.relatedTarget as Node | null;
    if (next && rootRef.current?.contains(next)) return;
    setPeek(false);
  }

  function handleFocusOut(event: React.FocusEvent) {
    if (!autoHidden) return;
    const next = event.relatedTarget as Node | null;
    if (next && rootRef.current?.contains(next)) return;
    setPeek(false);
  }

  if (!effectivelyOpen) {
    return (
      <div
        ref={rootRef}
        className={`dock-strip dock-strip-${zone}`}
        onPointerEnter={handlePointerEnter}
        onFocus={handlePointerEnter}
      >
        <button
          type="button"
          className="icon-button dock-strip-button"
          aria-label={t('DockExpand')}
          aria-expanded={false}
          title={title}
          onClick={() => onOpenChange(true)}
        >
          <Icon name={icon} />
        </button>
        <span className="dock-strip-title" aria-hidden="true">{title}</span>
      </div>
    );
  }

  return (
    <section
      ref={rootRef}
      className={`dock-panel dock-panel-${zone}${peek ? ' dock-peek' : ''}`}
      style={vertical ? { width: effectiveWidth } : undefined}
      role="tabpanel"
      id={`panel-${panelId}`}
      aria-label={title}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handlePointerEnter}
      onBlur={handleFocusOut}
    >
      <div className="dock-header">
        <h2 className="dock-title">
          <Icon name={icon} /> {title}
        </h2>
        {badge && <span className="dock-badge">{badge}</span>}
        <span className="dock-spacer" />
        {headerExtra}
        <button
          type="button"
          className="icon-button"
          aria-pressed={pinned}
          aria-label={t(pinned ? 'DockUnpin' : 'DockPin')}
          title={t(pinned ? 'DockUnpin' : 'DockPin')}
          onClick={() => onPinnedChange(!pinned)}
        >
          <Icon name={pinned ? 'check' : 'close'} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-expanded={open}
          aria-label={t(open ? 'DockCollapse' : 'DockExpand')}
          title={t(open ? 'DockCollapse' : 'DockExpand')}
          onClick={() => onOpenChange(!open)}
        >
          {onRight ? (open ? '›' : '‹') : open ? '‹' : '›'}
        </button>
      </div>
      <div className="dock-body">{children}</div>
      {onWidthChange && vertical && (
        <ResizeHandle
          orientation="vertical"
          invert={onRight}
          value={effectiveWidth}
          min={minWidth}
          max={maxWidth}
          label={t('DockResize', [title])}
          onChange={onWidthChange}
          onReset={() => onWidthChange(defaultWidth)}
        />
      )}
    </section>
  );
}
