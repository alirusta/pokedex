import { useCallback, useEffect, useRef, useState } from 'react'
import { isSpriteLoaded, markSpriteLoaded } from '../services/spriteCache'
import styles from './SpriteViewer.module.css'
import hw from './RotomHardware.module.css'
import { useBezelLight } from '../hooks/useBezelLight'
import { RotomChassisTop } from './RotomHardware'

const MIN_ZOOM = 1
const MAX_ZOOM = 5
const BUTTON_STEP = 0.5
const WHEEL_STEP = 0.25
const DOUBLE_ZOOM = 2.5

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function clampPan(x, y, zoom, size) {
  if (zoom <= MIN_ZOOM || !size || size.width <= 0 || size.height <= 0) {
    return { x: 0, y: 0 }
  }
  const maxX = Math.max(0, (size.width * (zoom - 1)) / 2)
  const maxY = Math.max(0, (size.height * (zoom - 1)) / 2)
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
 * Applies drag/wheel/pinch transforms directly to the <img> DOM node inside rAF so
 * zooming and panning trigger zero React re-renders per frame.
 */
function SpriteCanvas({
  src,
  alt,
  isHighRes,
  isShiny,
  backdrop,
  isZoomed,
  zoomRef,
  panRef,
  spriteElRef,
  canvasSizeRef,
  onApplyZoom,
  onApplyPan,
  onCanvasResize,
  onToggleDoubleZoom,
  onSpriteError,
  t,
  isFullscreen,
}) {
  const canvasRef = useRef(null)
  const imgRef = useRef(null)
  const pointersRef = useRef(new Map())
  const dragRef = useRef(null)
  const pinchRef = useRef(null)
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 })
  const [loadedSrc, setLoadedSrc] = useState(() =>
    isSpriteLoaded(src) ? src : null,
  )

  const isLoading = Boolean(src) && loadedSrc !== src && !isSpriteLoaded(src)

  // Attach transform directly to the <img> on mount so React never clobbers live pan/zoom
  const attachSpriteEl = useCallback(
    (node) => {
      imgRef.current = node
      spriteElRef.current = node
      if (node) {
        const { x, y } = panRef.current
        const z = zoomRef.current
        node.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${z})`
      }
    },
    [panRef, spriteElRef, zoomRef],
  )

  // Catch already-cached images whose load completed before React attached onLoad
  useEffect(() => {
    if (!src || isSpriteLoaded(src)) return
    const img = imgRef.current
    if (!img || !img.complete || img.naturalWidth === 0) return
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      markSpriteLoaded(src)
      setLoadedSrc(src)
    })
    return () => {
      cancelled = true
    }
  }, [src])

  // Cache canvas dimensions with ResizeObserver so pointermove never forces layout
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return

    const updateSize = () => {
      const rect = el.getBoundingClientRect()
      canvasSizeRef.current = { width: rect.width, height: rect.height }
      onCanvasResize()
    }

    updateSize()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateSize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [canvasSizeRef, onCanvasResize])

  const ensureCanvasSize = useCallback(
    (el) => {
      if (
        canvasSizeRef.current.width <= 0 ||
        canvasSizeRef.current.height <= 0
      ) {
        const rect = el.getBoundingClientRect()
        canvasSizeRef.current = { width: rect.width, height: rect.height }
      }
    },
    [canvasSizeRef],
  )

  // Non-passive wheel listener so zooming over the canvas never scrolls the page
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return

    function handleWheel(event) {
      event.preventDefault()
      ensureCanvasSize(el)
      const delta = event.deltaY < 0 ? WHEEL_STEP : -WHEEL_STEP
      onApplyZoom(zoomRef.current + delta, { smooth: false })
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [ensureCanvasSize, onApplyZoom, zoomRef])

  function handlePointerDown(event) {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    const el = canvasRef.current
    if (!el) return

    ensureCanvasSize(el)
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
        el.classList.add(styles.canvasDragging)
      }
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values())
      dragRef.current = null
      pinchRef.current = {
        startDist: Math.max(1, pointerDistance(p1, p2)),
        startZoom: zoomRef.current,
      }
      el.classList.add(styles.canvasDragging)
    }
  }

  function handlePointerMove(event) {
    if (!pointersRef.current.has(event.pointerId)) return

    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })

    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [p1, p2] = Array.from(pointersRef.current.values())
      const dist = pointerDistance(p1, p2)
      const nextZoom =
        pinchRef.current.startZoom * (dist / pinchRef.current.startDist)
      onApplyZoom(nextZoom, { smooth: false })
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
      const nextPan = clampPan(
        dragRef.current.originX + dx,
        dragRef.current.originY + dy,
        zoomRef.current,
        canvasSizeRef.current,
      )
      onApplyPan(nextPan)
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
      canvasRef.current?.classList.remove(styles.canvasDragging)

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

  function handleImageLoad() {
    if (!src) return
    markSpriteLoaded(src)
    setLoadedSrc(src)
  }

  function handleImageError() {
    if (src) setLoadedSrc(src)
    onSpriteError()
  }

  const stageClass = [
    styles.canvas,
    isFullscreen ? styles.canvasFullscreen : '',
    backdrop === 'dark' ? styles.canvasDark : styles.canvasLight,
    isShiny && backdrop === 'light' ? styles.canvasShinyLight : '',
    isZoomed ? styles.canvasZoomed : '',
  ]
    .filter(Boolean)
    .join(' ')

  const spriteClass = [
    styles.sprite,
    isHighRes ? styles.spriteAuto : styles.spritePixel,
    isLoading ? styles.spriteLoading : '',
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
      {isLoading && (
        <span
          className={`${styles.loadingPill} ${backdrop === 'dark' ? styles.loadingPillDark : ''}`}
          role="status"
          aria-live="polite"
        >
          {t.spriteLoading}
        </span>
      )}

      {src ? (
        <img
          ref={attachSpriteEl}
          src={src}
          alt={alt}
          draggable={false}
          className={spriteClass}
          onLoad={handleImageLoad}
          onError={handleImageError}
        />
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
  onReset,
}) {
  const [zoomDisplay, setZoomDisplay] = useState(MIN_ZOOM)
  const [backdrop, setBackdrop] = useState('light')
  const [isFullscreen, setIsFullscreen] = useState(false)

  const zoomRef = useRef(MIN_ZOOM)
  const panRef = useRef({ x: 0, y: 0 })
  const spriteElRef = useRef(null)
  const canvasSizeRef = useRef({ width: 0, height: 0 })
  const rafIdRef = useRef(null)
  const dialogRef = useRef(null)
  useBezelLight(dialogRef)

  const applyDomTransform = useCallback(() => {
    rafIdRef.current = null
    const img = spriteElRef.current
    if (!img) return
    const { x, y } = panRef.current
    const z = zoomRef.current
    img.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${z})`
  }, [])

  const scheduleTransform = useCallback(
    (smooth = false) => {
      const img = spriteElRef.current
      if (img) {
        img.classList.toggle(styles.spriteSmooth, smooth)
      }
      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(applyDomTransform)
      }
    },
    [applyDomTransform],
  )

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current)
      }
    }
  }, [])

  const applyPan = useCallback(
    (nextPan) => {
      panRef.current = nextPan
      scheduleTransform(false)
    },
    [scheduleTransform],
  )

  const applyZoom = useCallback(
    (rawZoom, { smooth = false } = {}) => {
      const nextZoom =
        Math.round(clamp(rawZoom, MIN_ZOOM, MAX_ZOOM) * 100) / 100
      zoomRef.current = nextZoom

      if (nextZoom <= MIN_ZOOM) {
        panRef.current = { x: 0, y: 0 }
      } else {
        panRef.current = clampPan(
          panRef.current.x,
          panRef.current.y,
          nextZoom,
          canvasSizeRef.current,
        )
      }

      scheduleTransform(smooth)
      setZoomDisplay((prev) => (prev === nextZoom ? prev : nextZoom))
    },
    [scheduleTransform],
  )

  const handleCanvasResize = useCallback(() => {
    if (zoomRef.current > MIN_ZOOM) {
      panRef.current = clampPan(
        panRef.current.x,
        panRef.current.y,
        zoomRef.current,
        canvasSizeRef.current,
      )
    } else {
      panRef.current = { x: 0, y: 0 }
    }
    const img = spriteElRef.current
    if (img) {
      img.classList.remove(styles.spriteSmooth)
      const { x, y } = panRef.current
      img.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${zoomRef.current})`
    }
  }, [])

  const resetZoom = useCallback(() => {
    applyZoom(MIN_ZOOM, { smooth: true })
  }, [applyZoom])

  const toggleDoubleZoom = useCallback(() => {
    if (zoomRef.current > MIN_ZOOM + 0.05) {
      applyZoom(MIN_ZOOM, { smooth: true })
    } else {
      panRef.current = { x: 0, y: 0 }
      applyZoom(DOUBLE_ZOOM, { smooth: true })
    }
  }, [applyZoom])

  // Open the native fullscreen <dialog> lightbox when toggled on
  useEffect(() => {
    const dialog = dialogRef.current
    if (isFullscreen && dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [isFullscreen])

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
    // Close only on the backdrop itself, not on the chassis frame around the LCD
    const dialog = dialogRef.current
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    if (!inside) dialog.close()
  }

  function renderViewerBody(fullscreenMode) {
    const isDark = backdrop === 'dark'
    const zoomPercent = Math.round(zoomDisplay * 100)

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
          isZoomed={zoomDisplay > MIN_ZOOM}
          zoomRef={zoomRef}
          panRef={panRef}
          spriteElRef={spriteElRef}
          canvasSizeRef={canvasSizeRef}
          onApplyZoom={applyZoom}
          onApplyPan={applyPan}
          onCanvasResize={handleCanvasResize}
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
            onClick={() =>
              applyZoom(zoomRef.current - BUTTON_STEP, { smooth: true })
            }
            disabled={zoomDisplay <= MIN_ZOOM}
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
            onClick={() =>
              applyZoom(zoomRef.current + BUTTON_STEP, { smooth: true })
            }
            disabled={zoomDisplay >= MAX_ZOOM}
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
        className={`${hw.chassis} ${styles.dialog}`}
        aria-label={`${dexNumber} ${displayName} — ${t.viewerFullscreenLabel}`}
        onClose={() => setIsFullscreen(false)}
        onClick={handleDialogBackdropClick}
      >
        <RotomChassisTop
          title={t.viewerFullscreenLabel}
          onReset={
            onReset
              ? () => {
                  dialogRef.current?.close()
                  onReset()
                }
              : undefined
          }
          resetLabel={t.lensResetAria}
        />
        <div className={`${hw.lcd} ${styles.dialogLcd}`}>
          {isFullscreen && renderViewerBody(true)}
        </div>
      </dialog>
    </>
  )
}
