import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import type { DockZone, FloatingRect } from '../layout/layoutState';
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
  /** UC-40a: altura para zonas inferiores. */
  height?: number;
  defaultHeight?: number;
  minHeight?: number;
  maxHeight?: number;
  onHeightChange?: (height: number) => void;
  badge?: string;
  headerExtra?: ReactNode;
  /** UC-40a: expone el panel como tabpanel (sólo para paneles raíz sin tabs internos). */
  asTabPanel?: boolean;
  onOpenChange: (open: boolean) => void;
  onPinnedChange: (pinned: boolean) => void;
  onWidthChange?: (width: number) => void;
  /** UC-41a: al soltar en una zona del overlay, el panel se reancata ahí. */
  onZoneChange?: (zone: DockZone) => void;
  /** UC-41a: el shell muestra/oculta el overlay de zonas durante el arrastre. */
  onDragStateChange?: (dragging: boolean, hoverZone: DockZone | null) => void;
  /** UC-43a: rectángulo flotante; null/undefined = anclado. */
  floating?: FloatingRect | null;
  /** UC-43a: desanclar/anclar y persistir mover/redimensionar (null = anclar). */
  onFloatingChange?: (rect: FloatingRect | null) => void;
  /** UC-43b: z-index inline del modo flotante (base 35 + orden). */
  zIndex?: number;
  /** UC-43b: marca la ventana flotante activa (al frente). */
  floatingActive?: boolean;
  /** UC-43b: trae la ventana al frente al tocarla o enfocarla. */
  onBringToFront?: () => void;
  children: ReactNode;
}

const isVerticalZone = (zone: DockZone) => zone.startsWith('left') || zone.startsWith('right');
const isBottomZone = (zone: DockZone) => zone.startsWith('bottom');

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
  height,
  defaultHeight = 220,
  minHeight = 160,
  maxHeight = 560,
  onHeightChange,
  badge,
  headerExtra,
  asTabPanel = false,
  onOpenChange,
  onPinnedChange,
  onWidthChange,
  onZoneChange,
  onDragStateChange,
  floating,
  onFloatingChange,
  zIndex,
  floatingActive,
  onBringToFront,
  children,
}: DockPanelProps) {
  const { t } = useI18n();
  const vertical = isVerticalZone(zone);
  const bottom = isBottomZone(zone);
  const onRight = zone.startsWith('right');
  const [peek, setPeek] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const effectivelyOpen = open || peek;
  const autoHidden = !open && !pinned;
  const effectiveWidth = width ?? defaultWidth;
  const effectiveHeight = height ?? defaultHeight;

  useEffect(() => {
    if (open) setPeek(false);
  }, [open]);

  // UC-43a: rectángulo vivo durante mover/redimensionar; se persiste al soltar.
  const isFloating = !!floating;
  const [liveRect, setLiveRect] = useState<FloatingRect | null>(floating ?? null);
  useEffect(() => {
    if (floating) setLiveRect(floating);
  }, [floating]);
  const rect = liveRect ?? floating ?? null;

  function defaultFloatingRect(): FloatingRect {
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
    const width = clamp(vertical ? effectiveWidth : 560, Math.min(minWidth, vw - 16), Math.max(minWidth, vw - 32));
    const height = clamp(bottom ? effectiveHeight : 340, 200, Math.max(200, vh - 32));
    const x = clamp((vw - width) / 2, 8, Math.max(8, vw - width - 8));
    const y = clamp(Math.round(vh * 0.12), 8, Math.max(8, vh - height - 8));
    return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
  }

  function toggleFloating() {
    if (!onFloatingChange) return;
    onFloatingChange(isFloating ? null : defaultFloatingRect());
  }

  /** UC-43a: arrastra la ventana flotante desde el título. */
  function startWindowMove(event: React.PointerEvent) {
    if (!isFloating || !rect) return;
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = { ...rect };
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    let active = false;
    let current = origin;

    function onMove(next: PointerEvent) {
      if (!active) {
        if (Math.hypot(next.clientX - startX, next.clientY - startY) < 4) return;
        active = true;
      }
      current = {
        ...origin,
        x: Math.max(0, Math.min(next.clientX - (startX - origin.x), Math.max(0, vw - 80))),
        y: Math.max(0, Math.min(next.clientY - (startY - origin.y), Math.max(0, vh - 40))),
      };
      setLiveRect(current);
    }

    function finish(commit: boolean) {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finishUp);
      window.removeEventListener('pointercancel', finishCancel);
      if (!active) return;
      if (commit) onFloatingChange?.(current);
      else setLiveRect(origin);
    }

    const finishUp = () => finish(true);
    const finishCancel = () => finish(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finishUp);
    window.addEventListener('pointercancel', finishCancel);
  }

  /** UC-43a: redimensiona la ventana flotante desde la esquina inferior derecha. */
  function startCornerResize(event: React.PointerEvent) {
    if (!isFloating || !rect) return;
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = { ...rect };
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    let active = false;
    let current = origin;

    function onMove(next: PointerEvent) {
      if (!active) {
        if (Math.hypot(next.clientX - startX, next.clientY - startY) < 4) return;
        active = true;
      }
      current = {
        ...origin,
        width: Math.max(260, Math.min(origin.width + (next.clientX - startX), vw)),
        height: Math.max(180, Math.min(origin.height + (next.clientY - startY), vh)),
      };
      setLiveRect(current);
    }

    function finish(commit: boolean) {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finishUp);
      window.removeEventListener('pointercancel', finishCancel);
      if (!active) return;
      if (commit) onFloatingChange?.(current);
      else setLiveRect(origin);
    }

    const finishUp = () => finish(true);
    const finishCancel = () => finish(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finishUp);
    window.addEventListener('pointercancel', finishCancel);
  }

  function handlePointerEnter() {
    if (autoHidden) setPeek(true);
  }

  /** UC-43b: el foco dentro de la ventana flotante la trae al frente. */
  function handleFocusIn() {
    handlePointerEnter();
    if (isFloating) onBringToFront?.();
  }

  function handlePointerLeave(event: React.PointerEvent) {
    if (!autoHidden) return;
    const next = event.relatedTarget as Node | null;
    if (next && rootRef.current?.contains(next)) return;
    setPeek(false);
  }

  // UC-41a: arrastre del header por puntero (umbral de 4px para no pisar clics).
  const dragRef = useRef<{ startX: number; startY: number; active: boolean; zone: DockZone | null } | null>(null);

  function zoneAtPoint(clientX: number, clientY: number): DockZone | null {
    const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    const zoneEl = el?.closest?.('[data-zone]') as HTMLElement | null;
    return (zoneEl?.dataset.zone as DockZone | undefined) ?? null;
  }

  function startHeaderDrag(event: React.PointerEvent) {
    if (!onZoneChange) return;
    event.preventDefault();
    dragRef.current = { startX: event.clientX, startY: event.clientY, active: false, zone: null };

    function onMove(next: PointerEvent) {
      const drag = dragRef.current;
      if (!drag) return;
      if (!drag.active) {
        if (Math.hypot(next.clientX - drag.startX, next.clientY - drag.startY) < 4) return;
        drag.active = true;
        onDragStateChange?.(true, null);
      }
      const zone = zoneAtPoint(next.clientX, next.clientY);
      if (zone !== drag.zone) {
        drag.zone = zone;
        onDragStateChange?.(true, zone);
      }
    }

    function finish(commit: boolean) {
      const drag = dragRef.current;
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finishUp);
      window.removeEventListener('pointercancel', finishCancel);
      window.removeEventListener('keydown', onKey);
      if (!drag?.active) return;
      onDragStateChange?.(false, null);
      if (commit && drag.zone && drag.zone !== 'center') {
        onZoneChange?.(drag.zone);
      }
    }

    const finishUp = () => finish(true);
    const finishCancel = () => finish(false);
    const onKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') finish(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finishUp);
    window.addEventListener('pointercancel', finishCancel);
    window.addEventListener('keydown', onKey);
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
        role="region"
        aria-label={title}
        className={`dock-strip dock-strip-${zone}${isFloating ? ' dock-floating-strip' : ''}`}
        style={isFloating && rect
          ? { position: 'fixed', left: rect.x, top: rect.y, ...(zIndex !== undefined ? { zIndex } : {}) }
          : undefined}
        onPointerEnter={handlePointerEnter}
        onPointerDownCapture={isFloating ? () => onBringToFront?.() : undefined}
        onFocus={handleFocusIn}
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
      className={`dock-panel dock-panel-${zone}${isFloating ? ' dock-floating' : ''}${isFloating && floatingActive ? ' dock-floating-active' : ''}${peek ? ' dock-peek' : ''}`}
      style={isFloating && rect
        ? { position: 'fixed', left: rect.x, top: rect.y, width: rect.width, height: rect.height, ...(zIndex !== undefined ? { zIndex } : {}) }
        : vertical ? { width: effectiveWidth } : bottom ? { height: effectiveHeight } : undefined}
      role={asTabPanel ? 'tabpanel' : undefined}
      id={`panel-${panelId}`}
      aria-label={title}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerDownCapture={isFloating ? () => onBringToFront?.() : undefined}
      onFocus={handleFocusIn}
      onBlur={handleFocusOut}
    >
      <div className="dock-header">
        <h2
          className={onZoneChange || isFloating ? 'dock-title dock-draggable' : 'dock-title'}
          title={isFloating ? t('DockRedockHint') : onZoneChange ? t('DockDragHint', [title]) : undefined}
          onPointerDown={isFloating ? startWindowMove : onZoneChange ? startHeaderDrag : undefined}
          onDoubleClick={isFloating ? () => onFloatingChange?.(null) : undefined}
        >
          <Icon name={icon} /> {title}
        </h2>
        {badge && <span className="dock-badge">{badge}</span>}
        <span className="dock-spacer" />
        {headerExtra}
        {onFloatingChange && (
          <button
            type="button"
            className="icon-button"
            aria-pressed={isFloating}
            aria-label={t(isFloating ? 'DockDock' : 'DockFloat')}
            title={t(isFloating ? 'DockDock' : 'DockFloat')}
            onClick={toggleFloating}
          >
            <Icon name={isFloating ? 'dock' : 'float'} />
          </button>
        )}
        <button
          type="button"
          className="icon-button"
          aria-pressed={pinned}
          aria-label={t(pinned ? 'DockUnpin' : 'DockPin')}
          title={t(pinned ? 'DockUnpin' : 'DockPin')}
          onClick={() => onPinnedChange(!pinned)}
        >
          <Icon name={pinned ? 'pin' : 'unpin'} />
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
      {isFloating && onFloatingChange && (
        <div
          role="separator"
          aria-label={t('DockResize', [title])}
          className="dock-float-resize"
          onPointerDown={startCornerResize}
        />
      )}
      {onWidthChange && vertical && !isFloating && (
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
      {onHeightChange && bottom && !isFloating && (
        <ResizeHandle
          orientation="horizontal"
          value={effectiveHeight}
          min={minHeight}
          max={maxHeight}
          label={t('DockResize', [title])}
          onChange={onHeightChange}
          onReset={() => onHeightChange(defaultHeight)}
        />
      )}
    </section>
  );
}
