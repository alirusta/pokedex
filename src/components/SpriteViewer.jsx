import { useCallback, useEffect, useRef, useState } from 'react'
import styles from './SpriteViewer.module.css'

const MIN_ZOOM = 1
const MAX_ZOOM = 5
const BUTTON_STEP = 0.5
const WHEEL_STEP = 0.25
const DOUBLE_ZOOM = 2.5

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function clampPanForCanvas(x, y, zoom, canvasEl) {
  if (zoom <= MIN_ZOOM || !canvasEl) return { x: 0, y: 0 }
  const rect = canvasEl.getBoundingClientRect()
  const maxX = Math.max(0, (rect.width * (zoom - 1)) / 2)
  const maxY = Math.max(0, (rect.height * (zoom - 1)) / 2)
  return {
    x: clamp(x, -maxX, maxX),
    y: clamp(y, -maxY, maxY),
  }
}

function pointerDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/**
 * Interactive zoom & pan canvas shared between the in-LCD viewer and fullscreen dialog.
 * Supports non-passive mouse wheel zoom, pointer drag pan, two-finger pinch zoom,
 * and double-click / double-tap (1× ↔ 2.5×).
 */
function SpriteCanvas({
  src,
  alt,
  isHighRes,
  isShiny,
  backdrop,
  zoom,
  pan,
  zoomRef,
  panRef,
  activeCanvasRef,
  onApplyZoom,
  onSetPan,
  onToggleDoubleZoom,
  onSpriteError,
  t,
  isFullscreen,
}) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const el = canvasRef.current
    activeCanvasRef.current = el
    return () => {
      if (activeCanvasRef.current === el) {
        activeCanvasRef.current = null
      }
    }
  }, [activeCanvasRef])
  const pointersRef = useRef(new Map())
  const dragRef = useRef(null)
  const pinchRef = useRef(null)
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)

  // Non-passive wheel listener so zooming over the canvas never scrolls the page
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return

    function handleWheel(event) {
      event.preventDefault()
      const delta = event.deltaY < 0 ? WHEEL_STEP : -WHEEL_STEP
      onApplyZoom(zoomRef.current + delta, el)
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [onApplyZoom, zoomRef])

  function handlePointerDown(event) {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    const el = canvasRef.current
    if (!el) return

    el.setPointerCapture(event.pointerId)
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })

    if (pointersRef.current.size === 1) {
      pinchRef.current = null
      dragRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        originX: panRef.current.x,
        originY: panRef.current.y,
        moved: false,
      }
      if (zoomRef.current > MIN_ZOOM) {
        setIsDragging(true)
      }
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values())
      dragRef.current = null
      pinchRef.current = {
        startDist: Math.max(1, pointerDistance(p1, p2)),
        startZoom: zoomRef.current,
      }
      setIsDragging(true)
    }
  }

  function handlePointerMove(event) {
    if (!pointersRef.current.has(event.pointerId)) return
    const el = canvasRef.current
    if (!el) return

    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })

    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [p1, p2] = Array.from(pointersRef.current.values())
      const dist = pointerDistance(p1, p2)
      const nextZoom =
        pinchRef.current.startZoom * (dist / pinchRef.current.startDist)
      onApplyZoom(nextZoom, el)
      return
    }

    if (
      pointersRef.current.size === 1 &&
      dragRef.current &&
      zoomRef.current > MIN_ZOOM
    ) {
      const dx = event.clientX - dragRef.current.startX
      const dy = event.clientY - dragRef.current.startY
      if (Math.hypot(dx, dy) > 4) {
        dragRef.current.moved = true
      }
      const nextPan = clampPanForCanvas(
        dragRef.current.originX + dx,
        dragRef.current.originY + dy,
        zoomRef.current,
        el,
      )
      onSetPan(nextPan)
    }
  }

  function handlePointerEnd(event) {
    if (!pointersRef.current.has(event.pointerId)) return
    const wasPinch = Boolean(pinchRef.current)
    const wasMoved = Boolean(dragRef.current?.moved)
    pointersRef.current.delete(event.pointerId)

    if (pointersRef.current.size === 1) {
      // One finger left after a pinch: re-anchor drag so the sprite doesn't jump
      const [remaining] = Array.from(pointersRef.current.values())
      pinchRef.current = null
      dragRef.current = {
        startX: remaining.x,
        startY: remaining.y,
        originX: panRef.current.x,
        originY: panRef.current.y,
        moved: true,
      }
      return
    }

    if (pointersRef.current.size === 0) {
      dragRef.current = null
      pinchRef.current = null
      setIsDragging(false)

      // Touch double-tap fallback (touch-action: none can suppress synthetic dblclick)
      if (
        event.type === 'pointerup' &&
        event.pointerType === 'touch' &&
        !wasPinch &&
        !wasMoved
      ) {
        const now = Date.now()
        const prev = lastTapRef.current
        if (
          now - prev.time < 300 &&
          Math.hypot(event.clientX - prev.x, event.clientY - prev.y) < 24
        ) {
          lastTapRef.current = { time: 0, x: 0, y: 0 }
          onToggleDoubleZoom()
        } else {
          lastTapRef.current = {
            time: now,
            x: event.clientX,
            y: event.clientY,
          }
        }
      }
    }
  }

  const stageClass = [
    styles.canvas,
    isFullscreen ? styles.canvasFullscreen : '',
    backdrop === 'dark' ? styles.canvasDark : styles.canvasLight,
    isShiny && backdrop === 'light' ? styles.canvasShinyLight : '',
    zoom > MIN_ZOOM ? styles.canvasZoomed : '',
    isDragging ? styles.canvasDragging : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      ref={canvasRef}
      className={stageClass}
      role="region"
      aria-label={t.viewerStageAria}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      onDoubleClick={onToggleDoubleZoom}
    >
      {src ? (
        <div
          className={`${styles.spriteTransform} ${isDragging ? styles.spriteTransformInstant : ''}`}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          <img
            src={src}
            alt={alt}
            draggable={false}
            className={isHighRes ? styles.spriteAuto : styles.spritePixel}
            onError={onSpriteError}
          />
        </div>
      ) : (
        <span className={styles.noSprite}>{t.noSprite}</span>
      )}
    </div>
  )
}

/**
 * Full in-LCD sprite viewer with zoom (1×–5×), pan, Light/Dark backdrop,
 * optional fullscreen <dialog> lightbox, and live docked stage controls.
 */
export function SpriteViewer({
  src,
  alt,
  isHighRes,
  isShiny,
  dexNumber,
  displayName,
  formSwitcherSlot,
  controlsSlot,
  onSpriteError,
  t,
  onClose,
}) {
  const [zoom, setZoom] = useState(MIN_ZOOM)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [backdrop, setBackdrop] = useState('light')
  const [isFullscreen, setIsFullscreen] = useState(false)

  const zoomRef = useRef(MIN_ZOOM)
  const panRef = useRef({ x: 0, y: 0 })
  const dialogRef = useRef(null)
  const activeCanvasRef = useRef(null)

  const setPanBoth = useCallback((nextPan) => {
    panRef.current = nextPan
    setPan(nextPan)
  }, [])

  const applyZoom = useCallback(
    (rawZoom, canvasEl = null) => {
      const nextZoom =
        Math.round(clamp(rawZoom, MIN_ZOOM, MAX_ZOOM) * 100) / 100
      zoomRef.current = nextZoom
      setZoom(nextZoom)

      const targetCanvas = canvasEl ?? activeCanvasRef.current
      if (nextZoom <= MIN_ZOOM) {
        setPanBoth({ x: 0, y: 0 })
      } else if (targetCanvas) {
        setPanBoth(
          clampPanForCanvas(
            panRef.current.x,
            panRef.current.y,
            nextZoom,
            targetCanvas,
          ),
        )
      }
    },
    [setPanBoth],
  )

  const resetZoom = useCallback(() => {
    zoomRef.current = MIN_ZOOM
    setZoom(MIN_ZOOM)
    setPanBoth({ x: 0, y: 0 })
  }, [setPanBoth])

  const toggleDoubleZoom = useCallback(() => {
    if (zoomRef.current > MIN_ZOOM + 0.05) {
      resetZoom()
    } else {
      zoomRef.current = DOUBLE_ZOOM
      setZoom(DOUBLE_ZOOM)
      setPanBoth({ x: 0, y: 0 })
    }
  }, [resetZoom, setPanBoth])

  // Open the native fullscreen <dialog> lightbox when toggled on and re-clamp pan to the active canvas
  useEffect(() => {
    const dialog = dialogRef.current
    if (isFullscreen && dialog && !dialog.open) {
      dialog.showModal()
    }
    if (zoomRef.current > MIN_ZOOM && activeCanvasRef.current) {
      setPanBoth(
        clampPanForCanvas(
          panRef.current.x,
          panRef.current.y,
          zoomRef.current,
          activeCanvasRef.current,
        ),
      )
    }
  }, [isFullscreen, setPanBoth])

  // Escape exits the LCD viewer only when the fullscreen <dialog> is not open
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== 'Escape') return
      if (isFullscreen || dialogRef.current?.open) return
      onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isFullscreen, onClose])

  function handleDialogBackdropClick(event) {
    if (event.target === dialogRef.current) {
      dialogRef.current.close()
    }
  }

  function renderViewerBody(fullscreenMode) {
    const isDark = backdrop === 'dark'
    const zoomPercent = Math.round(zoom * 100)

    return (
      <div
        className={`${styles.viewer} ${fullscreenMode ? styles.viewerFullscreen : ''}`}
      >
        <div className={styles.topBar}>
          <button
            type="button"
            className={styles.backBtn}
            onClick={
              fullscreenMode ? () => dialogRef.current?.close() : onClose
            }
            aria-label={
              fullscreenMode ? t.viewerExitFullscreenAria : t.viewerBackAria
            }
          >
            <span aria-hidden="true">←</span>
            <span>{t.backLabel}</span>
          </button>

          <div className={styles.identity}>
            <span className={styles.dexNumber}>{dexNumber}</span>
            <span className={styles.name}>{displayName}</span>
          </div>

          <div className={styles.topActions}>
            <button
              type="button"
              className={`${styles.iconBtn} ${isDark ? styles.iconBtnActive : ''}`}
              onClick={() =>
                setBackdrop((prev) => (prev === 'light' ? 'dark' : 'light'))
              }
              aria-pressed={isDark}
              aria-label={
                isDark
                  ? t.viewerBackdropToLightAria
                  : t.viewerBackdropToDarkAria
              }
              title={isDark ? t.viewerBackdropLight : t.viewerBackdropDark}
            >
              {isDark ? (
                <svg
                  className={styles.svgIcon}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                </svg>
              ) : (
                <svg
                  className={styles.svgIcon}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
              <span className={styles.backdropText}>
                {isDark ? t.viewerBackdropDark : t.viewerBackdropLight}
              </span>
            </button>

            <button
              type="button"
              className={styles.iconBtn}
              onClick={
                fullscreenMode
                  ? () => dialogRef.current?.close()
                  : () => setIsFullscreen(true)
              }
              aria-label={
                fullscreenMode
                  ? t.viewerExitFullscreenAria
                  : t.viewerFullscreenAria
              }
              title={
                fullscreenMode
                  ? t.viewerExitFullscreenAria
                  : t.viewerFullscreenLabel
              }
            >
              {fullscreenMode ? (
                <svg
                  className={styles.svgIcon}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3" />
                </svg>
              ) : (
                <svg
                  className={styles.svgIcon}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
                </svg>
              )}
            </button>
          </div>
        </div>

        <SpriteCanvas
          src={src}
          alt={alt}
          isHighRes={isHighRes}
          isShiny={isShiny}
          backdrop={backdrop}
          zoom={zoom}
          pan={pan}
          zoomRef={zoomRef}
          panRef={panRef}
          activeCanvasRef={activeCanvasRef}
          onApplyZoom={applyZoom}
          onSetPan={setPanBoth}
          onToggleDoubleZoom={toggleDoubleZoom}
          onSpriteError={onSpriteError}
          t={t}
          isFullscreen={fullscreenMode}
        />

        {/* Compact zoom pill controls: − · 100% (reset) · + */}
        <div className={styles.zoomBar}>
          <button
            type="button"
            className={styles.zoomBtn}
            onClick={() => applyZoom(zoomRef.current - BUTTON_STEP)}
            disabled={zoom <= MIN_ZOOM}
            aria-label={t.viewerZoomOutAria}
          >
            −
          </button>
          <button
            type="button"
            className={styles.zoomResetBtn}
            onClick={resetZoom}
            aria-label={t.viewerResetZoomAria}
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            className={styles.zoomBtn}
            onClick={() => applyZoom(zoomRef.current + BUTTON_STEP)}
            disabled={zoom >= MAX_ZOOM}
            aria-label={t.viewerZoomInAria}
          >
            +
          </button>
        </div>

        {formSwitcherSlot && (
          <div className={styles.formDock}>{formSwitcherSlot}</div>
        )}

        <div className={styles.controlsDock}>{controlsSlot}</div>
      </div>
    )
  }

  return (
    <>
      {!isFullscreen && renderViewerBody(false)}

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-label={`${dexNumber} ${displayName} — ${t.viewerFullscreenLabel}`}
        onClose={() => setIsFullscreen(false)}
        onClick={handleDialogBackdropClick}
      >
        {isFullscreen && renderViewerBody(true)}
      </dialog>
    </>
  )
}
