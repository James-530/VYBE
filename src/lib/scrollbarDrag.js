const FALLBACK_SCROLLBAR_SIZE = 8
const HIT_SLOP = 12
const MIN_THUMB_SIZE = 24
const DRAG_THRESHOLD = 3
const INTERACTIVE_SELECTOR = 'button, a, input, textarea, select, [role="button"]'

function toPixels(value) {
  const parsed = parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function buildDragState(el, axis, layout) {
  const isVertical = axis === 'y'
  const scrollSize = isVertical ? el.scrollHeight : el.scrollWidth
  const viewportSize = isVertical ? el.clientHeight : el.clientWidth
  const trackLength = layout.trackLength
  const maxScroll = Math.max(0, scrollSize - viewportSize)
  const naturalThumb = scrollSize > 0 ? trackLength * (viewportSize / scrollSize) : trackLength
  const thumbSize = Math.min(trackLength, Math.max(MIN_THUMB_SIZE, naturalThumb))
  const dragRange = Math.max(1, trackLength - thumbSize)

  return {
    el,
    axis,
    layout,
    pointerStart: 0,
    dragging: false,
    startScroll: isVertical ? el.scrollTop : el.scrollLeft,
    maxScroll,
    thumbSize,
    dragRange,
    scrollPerPixel: maxScroll / dragRange,
  }
}

function getBottomOverlayTop() {
  const nav = document.querySelector('nav')
  if (!nav) return Infinity
  const rect = nav.getBoundingClientRect()
  return rect.height > 0 ? rect.top : Infinity
}

function findScrollbarHit(target, x, y) {
  const bottomLimit = getBottomOverlayTop()
  let el = target instanceof Element ? target : target?.parentElement

  while (el && el !== document.body && el !== document.documentElement) {
    const rect = el.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) {
      const style = getComputedStyle(el)
      const borderTop = toPixels(style.borderTopWidth)
      const borderRight = toPixels(style.borderRightWidth)
      const borderBottom = toPixels(style.borderBottomWidth)
      const borderLeft = toPixels(style.borderLeftWidth)

      const overflowY = style.overflowY
      const canScrollY =
        (overflowY === 'auto' || overflowY === 'scroll') &&
        el.scrollHeight > el.clientHeight + 1

      if (canScrollY) {
        const measuredWidth = el.offsetWidth - el.clientWidth - borderLeft - borderRight
        const trackWidth = measuredWidth > 0 ? measuredWidth : FALLBACK_SCROLLBAR_SIZE
        const trackRight = rect.right - borderRight
        const trackLeft = trackRight - trackWidth
        const top = rect.top + borderTop
        const bottom = Math.min(rect.bottom - borderBottom, bottomLimit)
        const trackLength = bottom - top

        if (
          trackLength > 0 &&
          x >= trackLeft - HIT_SLOP &&
          x <= trackRight + HIT_SLOP &&
          y >= top &&
          y <= bottom
        ) {
          return buildDragState(el, 'y', {
            isVertical: true,
            crossStart: trackLeft,
            crossSize: trackWidth,
            trackStart: top,
            trackLength,
          })
        }
      }

      const overflowX = style.overflowX
      const canScrollX =
        (overflowX === 'auto' || overflowX === 'scroll') &&
        el.scrollWidth > el.clientWidth + 1

      if (canScrollX) {
        const measuredHeight = el.offsetHeight - el.clientHeight - borderTop - borderBottom
        const trackHeight = measuredHeight > 0 ? measuredHeight : FALLBACK_SCROLLBAR_SIZE
        const bottom = Math.min(rect.bottom - borderBottom, bottomLimit)
        const trackBottom = bottom
        const trackTop = trackBottom - trackHeight
        const left = rect.left + borderLeft
        const right = rect.right - borderRight
        const trackLength = right - left

        if (
          trackLength > 0 &&
          y >= trackTop - HIT_SLOP &&
          y <= trackBottom + HIT_SLOP &&
          x >= left &&
          x <= right
        ) {
          return buildDragState(el, 'x', {
            isVertical: false,
            crossStart: trackTop,
            crossSize: trackHeight,
            trackStart: left,
            trackLength,
          })
        }
      }
    }

    el = el.parentElement
  }

  return null
}

function updateOverlay(drag) {
  const { overlay, thumb, layout, el, axis, maxScroll, dragRange, thumbSize } = drag
  if (!overlay) return

  const scrollPos = axis === 'y' ? el.scrollTop : el.scrollLeft
  const thumbOffset = maxScroll > 0 ? (scrollPos / maxScroll) * dragRange : 0

  if (layout.isVertical) {
    Object.assign(overlay.style, {
      left: `${layout.crossStart}px`,
      top: `${layout.trackStart}px`,
      width: `${layout.crossSize}px`,
      height: `${layout.trackLength}px`,
    })
    Object.assign(thumb.style, {
      left: '0px',
      top: `${thumbOffset}px`,
      width: '100%',
      height: `${thumbSize}px`,
    })
  } else {
    Object.assign(overlay.style, {
      left: `${layout.trackStart}px`,
      top: `${layout.crossStart}px`,
      width: `${layout.trackLength}px`,
      height: `${layout.crossSize}px`,
    })
    Object.assign(thumb.style, {
      left: `${thumbOffset}px`,
      top: '0px',
      width: `${thumbSize}px`,
      height: '100%',
    })
  }
}

// Android WebView does not reliably paint its native scrollbar during
// programmatic scrollTop changes, so draw the scrollbar while dragging.
function createOverlay(drag) {
  const track = document.createElement('div')
  track.className = 'scrollbar-drag-track'
  track.setAttribute('aria-hidden', 'true')
  Object.assign(track.style, {
    position: 'fixed',
    zIndex: '60',
    pointerEvents: 'none',
    background: 'var(--color-night)',
    borderRadius: '4px',
  })

  const thumb = document.createElement('div')
  thumb.className = 'scrollbar-drag-thumb'
  thumb.setAttribute('aria-hidden', 'true')
  Object.assign(thumb.style, {
    position: 'absolute',
    background: 'var(--color-pulse)',
    borderRadius: '4px',
    boxShadow: '0 0 8px rgba(62, 230, 255, 0.3)',
  })

  track.append(thumb)
  document.body.append(track)
  drag.overlay = track
  drag.thumb = thumb
  updateOverlay(drag)
}

function removeOverlay(drag) {
  if (!drag?.overlay) return
  drag.overlay.remove()
  drag.overlay = null
  drag.thumb = null
}

export function enableScrollbarDrag() {
  let drag = null

  const onTouchStart = (event) => {
    if (drag) {
      removeOverlay(drag)
      drag = null
    }
    if (event.touches.length !== 1) return
    if (event.target instanceof Element && event.target.closest(INTERACTIVE_SELECTOR)) return

    const touch = event.touches[0]
    const hit = findScrollbarHit(event.target, touch.clientX, touch.clientY)
    if (!hit) return

    drag = {
      ...hit,
      pointerStart: hit.axis === 'y' ? touch.clientY : touch.clientX,
    }
    createOverlay(drag)
  }

  const onTouchMove = (event) => {
    if (!drag) return
    const touch = event.touches[0]
    if (!touch) return

    const pointer = drag.axis === 'y' ? touch.clientY : touch.clientX
    const delta = pointer - drag.pointerStart

    if (!drag.dragging) {
      if (Math.abs(delta) < DRAG_THRESHOLD) return
      drag.dragging = true
    }

    if (event.cancelable) event.preventDefault()

    const next = Math.min(
      drag.maxScroll,
      Math.max(0, drag.startScroll + delta * drag.scrollPerPixel)
    )

    if (drag.axis === 'y') {
      drag.el.scrollTop = next
    } else {
      drag.el.scrollLeft = next
    }
    updateOverlay(drag)
  }

  const onTouchEnd = (event) => {
    if (event.touches.length !== 0) return
    if (drag) removeOverlay(drag)
    drag = null
  }

  const onTouchCancel = () => {
    if (drag) removeOverlay(drag)
    drag = null
  }

  document.addEventListener('touchstart', onTouchStart, { capture: true, passive: true })
  document.addEventListener('touchmove', onTouchMove, { capture: true, passive: false })
  document.addEventListener('touchend', onTouchEnd, { capture: true, passive: true })
  document.addEventListener('touchcancel', onTouchCancel, { capture: true, passive: true })

  return () => {
    if (drag) removeOverlay(drag)
    drag = null
    document.removeEventListener('touchstart', onTouchStart, true)
    document.removeEventListener('touchmove', onTouchMove, true)
    document.removeEventListener('touchend', onTouchEnd, true)
    document.removeEventListener('touchcancel', onTouchCancel, true)
  }
}
