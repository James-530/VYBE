import { useEffect, useState, useCallback, useMemo, useRef } from 'react'

// Letters for the fast scroller index
const LETTERS = ['#', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z']

function FastScroller({ tracks, sortId, isActive, scrollContainerRef }) {
  // Only show when sorted by title alphabetically
  const isTitleSort = sortId === 'title-asc' || sortId === 'title-desc'
  const [activeLetter, setActiveLetter] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [dragLetter, setDragLetter] = useState(null)
  const [dragY, setDragY] = useState(0)
  const rafRef = useRef(null)
  const stripRef = useRef(null)

  // Get the first character of a title, normalized for grouping. Accents are
  // folded away ("É" → "E") so section keys match the sort, which treats them
  // as equal via localeCompare sensitivity 'base'.
  const getSectionKey = useCallback((title) => {
    const firstChar = (title || '')
      .trim()
      .charAt(0)
      .toUpperCase()
      .normalize('NFD')
      .replace(/[^A-Z]/g, '')
    if (!firstChar) return '#'
    return firstChar
  }, [])

  // First track index for each section letter — recomputed only when the
  // sorted list changes, not on every frame.
  const sections = useMemo(() => {
    if (!isTitleSort || !tracks.length) return []
    const sectionMap = new Map()
    for (let i = 0; i < tracks.length; i++) {
      const key = getSectionKey(tracks[i].title)
      if (!sectionMap.has(key)) sectionMap.set(key, i)
    }
    return LETTERS.filter((letter) => sectionMap.has(letter)).map((letter) => ({ letter, index: sectionMap.get(letter) }))
  }, [tracks, isTitleSort, getSectionKey])

  // Stops any running jump animation so a new tap or drag wins.
  const cancelScroll = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  // Scroll to the nearest section after the given letter in list order; if
  // none exists that way, fall back to the closest one before it.
  const scrollToLetter = useCallback((letter) => {
    const available = sections.map((s) => s.letter)
    if (!available.length) return
    let target
    if (sortId === 'title-desc') {
      // List runs Z→A, so the next section on screen is the closest letter
      // below the missing one, and the fallback is the first listed section.
      target = [...available].reverse().find((l) => l <= letter) || available[0]
    } else {
      target = available.find((l) => l >= letter) || available[available.length - 1]
    }
    const section = sections.find((s) => s.letter === target)
    const container = scrollContainerRef.current
    const trackElements = container?.querySelectorAll('[data-track-index]')
    const targetElement = trackElements?.[section.index]
    if (!targetElement || !container) return
    cancelScroll()
    // Manual rAF scroll instead of scrollIntoView smooth — WebView smooth
    // behavior varies (same pattern as ScrollToTop.jsx).
    const start = container.scrollTop
    const end = targetElement.getBoundingClientRect().top + start - container.getBoundingClientRect().top
    const maxScroll = container.scrollHeight - container.clientHeight
    const distance = Math.min(Math.max(end, 0), maxScroll) - start
    // Duration scales with distance (150–400ms) so drags through many
    // letters don't lag and short hops still animate.
    const duration = Math.min(400, 150 + (Math.abs(distance) / 1000) * 50)
    const startTime = performance.now()
    const step = (now) => {
      const progress = Math.min((now - startTime) / duration, 1)
      const ease = 1 - Math.pow(1 - progress, 3)
      container.scrollTop = start + distance * ease
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        rafRef.current = null
      }
    }
    rafRef.current = requestAnimationFrame(step)
  }, [sections, sortId, scrollContainerRef, cancelScroll])

  // Handle tap on a letter (missing letters fall through to the next
  // available section via scrollToLetter). Cancel any running jump on unmount.
  useEffect(() => cancelScroll, [cancelScroll])
  const handleLetterClick = useCallback((letter) => {
    setActiveLetter(letter)
    scrollToLetter(letter)
  }, [scrollToLetter])

  // Find which letter the finger/mouse is over and jump to it. Missing
  // letters fall through to the next available section via scrollToLetter.
  const handleDragMove = useCallback((clientY) => {
    const scrollerElement = stripRef.current
    if (!scrollerElement) return

    const scrollerRect = scrollerElement.getBoundingClientRect()
    const relativeY = clientY - scrollerRect.top
    const letterHeight = scrollerRect.height / LETTERS.length
    const letterIndex = Math.min(Math.max(Math.floor(relativeY / letterHeight), 0), LETTERS.length - 1)
    const letter = LETTERS[letterIndex]

    setDragLetter(letter)
    // The drag bubble is fixed inside the stagger-transformed list wrapper,
    // so its top is relative to that wrapper, not the viewport. The strip
    // spans the wrapper top-to-bottom, so stripRect.top === wrapper top.
    setDragY(clientY - scrollerRect.top)
    setActiveLetter(letter)
    scrollToLetter(letter)
  }, [scrollToLetter])

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return
    handleDragMove(e.clientY)
  }, [isDragging, handleDragMove])

  // Touch/mouse event handlers
  const handleTouchStart = useCallback((e) => {
    setIsDragging(true)
    handleDragMove(e.touches[0].clientY)
  }, [handleDragMove])

  const endDrag = useCallback(() => {
    setIsDragging(false)
    setDragLetter(null)
    document.body.style.userSelect = ''
  }, [])

  // Attach global listeners for drag so the finger can move off the slim
  // strip without losing the gesture. touchmove must be non-passive for
  // preventDefault to stop the page scroll behind the gesture.
  useEffect(() => {
    if (!isDragging) return
    const onTouchMove = (e) => {
      e.preventDefault()
      handleDragMove(e.touches[0].clientY)
    }
    document.addEventListener('touchmove', onTouchMove, { passive: false })
    document.addEventListener('touchend', endDrag)
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', endDrag)
    return () => {
      document.removeEventListener('touchmove', onTouchMove)
      document.removeEventListener('touchend', endDrag)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', endDrag)
    }
  }, [isDragging, handleDragMove, endDrag, handleMouseMove])

  // Sync active letter with scroll position. The song list scrolls inside its
  // own container (scrollContainerRef), not the window, and scroll events
  // don't bubble — same capture-phase pattern as ScrollToTop.jsx.
  useEffect(() => {
    if (!isActive || isDragging || !isTitleSort) return

    let rafId = 0
    let ticking = false
    const onScroll = (event) => {
      if (event.target !== scrollContainerRef.current) return
      if (event.target.clientWidth === 0 || event.target.clientHeight === 0) return
      const container = scrollContainerRef.current
      if (!container) return
      const trackElements = container.querySelectorAll('[data-track-index]')
      if (!trackElements.length) return
      if (ticking) return
      ticking = true
      rafId = requestAnimationFrame(() => {
        ticking = false
        const containerRect = container.getBoundingClientRect()
        // Binary search for the first track whose bottom edge is below the
        // main top — O(log n) rects per frame instead of O(n).
        let lo = 0
        let hi = trackElements.length - 1
        let visibleIndex = -1
        while (lo <= hi) {
          const mid = (lo + hi) >> 1
          if (trackElements[mid].getBoundingClientRect().bottom > containerRect.top) {
            visibleIndex = mid
            hi = mid - 1
          } else {
            lo = mid + 1
          }
        }
        if (visibleIndex === -1) return
        const track = tracks[visibleIndex]
        if (track) setActiveLetter(getSectionKey(track.title))
      })
    }

    document.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('scroll', onScroll, true)
      cancelAnimationFrame(rafId)
    }
  }, [scrollContainerRef, tracks, isActive, isTitleSort, isDragging, getSectionKey])

  // Don't render if not active or not title sort or one or fewer sections
  if (!isActive || !isTitleSort || sections.length <= 1) return null

  return (
    <>
      <div
        ref={stripRef}
        data-fast-scroller
        className={[
          isActive
            ? 'fixed right-2 top-32 bottom-[calc(9.5rem_+_env(safe-area-inset-bottom))]'
            : 'absolute right-0 top-0 bottom-[calc(9.5rem_+_env(safe-area-inset-bottom))]',
          'z-10 flex flex-col items-center justify-center px-1 touch-none select-none',
        ].join(' ')}
        onTouchStart={handleTouchStart}
        onTouchEnd={endDrag}
        onMouseDown={(e) => {
          e.preventDefault()
          setIsDragging(true)
          handleDragMove(e.clientY)
          document.body.style.userSelect = 'none'
        }}
        aria-label="Fast scroll alphabetical index"
        role="navigation"
      >
        {LETTERS.map((letter) => {
          const hasSection = sections.some((s) => s.letter === letter)
          const isCurrent = activeLetter === letter

          return (
            <button
              key={letter}
              type="button"
              onClick={() => handleLetterClick(letter)}
              className={[
                'flex-none w-5',
                'text-[10px] leading-none',
                'font-tech uppercase tracking-wider',
                'flex items-center justify-center',
                'py-[2.5px]',
                hasSection ? 'text-pulse/70' : 'text-edge',
                isCurrent && 'text-glow text-glow-neon',
              ].join(' ')}
              aria-label={`Jump to ${letter === '#' ? 'numbers and symbols' : letter}`}
              aria-current={isCurrent ? 'true' : undefined}
            >
              {letter}
            </button>
          )
        })}
      </div>

      {/* Floating letter indicator near the finger while dragging. Inline
          transform would fight the pop-in keyframes (APK WebView), so the
          bubble is centered with a fixed height and negative top offset. Its
          top is relative to the transformed list wrapper (the containing
          block for fixed children), so dragY is stored wrapper-relative. */}
      {isDragging && dragLetter && (
        <div
          key={dragLetter}
          className={[
            'menu-enter pointer-events-none fixed right-10 z-50',
            'bg-panel2 border border-edge rounded-lg',
            'flex items-center justify-center w-14 h-14 -mt-7',
            'font-tech text-2xl text-glow text-glow-neon',
          ].join(' ')}
          style={{ top: dragY }}
          aria-hidden="true"
        >
          {dragLetter === '#' ? '0-9' : dragLetter}
        </div>
      )}
    </>
  )
}

export default FastScroller
