// Base skeleton wrapper with CSS variables
export function SkeletonBase({ children, className = '', delay = 0, pulse = false }) {
  const style = {
    ...(pulse ? { animationDelay: `${delay}ms` } : { animationDelay: `${delay}ms` }),
  }

  const animationClass = pulse ? 'skeleton-pulse' : 'skeleton-animate'

  return (
    <div
      className={`${animationClass} ${className}`}
      style={style}
    >
      {children}
    </div>
  )
}

/* Page header skeleton - mimics Header component layout */
export function SkeletonHeader({ staggerDelay = 0 }) {
  const titleDelay = 50 + staggerDelay
  const subtitleDelay = 100 + staggerDelay

  return (
    <header className="px-5 pt-3 pb-4">
      <SkeletonBase
        className="h-7 w-3/4 rounded bg-edge"
        delay={titleDelay}
      />
      <div className="mt-2 flex items-center gap-2">
        <SkeletonBase
          className="h-1.5 w-1.5 rounded-full bg-glow"
          pulse={true}
          delay={subtitleDelay}
        />
        <SkeletonBase
          className="h-4 w-2/5 rounded bg-edge"
          delay={subtitleDelay + 50}
        />
      </div>
    </header>
  )
}

/* Album card skeleton - matches AlbumCard dimensions */
export function SkeletonAlbumCard({ staggerDelay = 0 }) {
  const squareDelay = staggerDelay
  const titleDelay = 100 + staggerDelay
  const artistDelay = 150 + staggerDelay
  const countDelay = 200 + staggerDelay

  return (
    <button
      type="button"
      className="w-36 shrink-0 text-left rounded-xl focus-visible:ring-2 focus-visible:ring-glow"
      disabled
    >
      {/* Square artwork placeholder - 1:1 aspect ratio */}
      <SkeletonBase
        className="aspect-square w-full rounded-lg bg-edge"
        delay={squareDelay}
      />
      {/* Title line */}
      <div className="mt-2 truncate text-sm font-semibold">
        <SkeletonBase
          className="h-4 w-4/5 rounded bg-edge"
          delay={titleDelay}
        />
      </div>
      {/* Artist name line */}
      <div className="text-xs truncate">
        <SkeletonBase
          className="h-3 w-3/4 rounded bg-edge"
          delay={artistDelay}
        />
      </div>
      {/* Track count line */}
      <div className="text-xs truncate">
        <SkeletonBase
          className="h-3 w-2/5 rounded bg-edge"
          delay={countDelay}
        />
      </div>
    </button>
  )
}

/* Album card skeleton for horizontal rows - with grid texture placeholder */
export function SkeletonAlbumCardHorizontal({ staggerDelay = 0 }) {
  const squareDelay = staggerDelay
  const titleDelay = 100 + staggerDelay
  const artistDelay = 150 + staggerDelay

  return (
    <div className="flex-shrink-0 mr-4">
      {/* Square artwork placeholder with gradient effect */}
      <div className="mb-2">
        <SkeletonBase
          className="aspect-square w-20 rounded-lg bg-edge"
          delay={squareDelay}
        />
      </div>
      <div
        className="truncate text-sm font-semibold text-bright"
      >
        <SkeletonBase
          className="h-4 w-4 rounded bg-edge"
          delay={titleDelay}
        />
      </div>
      <div
        className="text-xs font-tech truncate text-mute"
      >
        <SkeletonBase
          className="h-3 w-3 rounded bg-edge"
          delay={artistDelay}
        />
      </div>
    </div>
  )
}

/* Track row skeleton - matches TrackRow dimensions */
export function SkeletonTrackRow({ staggerDelay = 0 }) {
  const numberDelay = 0 + staggerDelay
  const squareDelay = 50 + staggerDelay
  const titleDelay = 100 + staggerDelay
  const artistDelay = 150 + staggerDelay
  const durationDelay = 200 + staggerDelay

  return (
    <li className="py-3">
      <div className="flex w-full items-center gap-3 rounded-xl border border-edge bg-panel2 px-3 py-3 min-w-0 overflow-x-hidden">
        {/* Rank position - electric lime for highlight */}
        <span
          className="flex-none w-6 text-center font-tech text-sm"
        >
          <SkeletonBase
            className="h-5 w-5 rounded bg-glow"
            pulse={true}
            delay={numberDelay}
          />
        </span>

        {/* Square artwork placeholder */}
        <div className="relative flex-none h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge overflow-hidden">
          <SkeletonBase
            className="absolute inset-0"
            delay={squareDelay}
          />
        </div>

        {/* Text area - flex column with title and artist */}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">
            <SkeletonBase
              className="h-4 w-3/5 rounded bg-edge"
              delay={titleDelay}
            />
          </div>
          <div className="truncate text-xs font-tech uppercase tracking-wider">
            <SkeletonBase
              className="h-3 w-2/4 rounded bg-edge"
              delay={artistDelay}
            />
          </div>
        </div>

        {/* Duration text at end */}
        <span className="font-tech flex-none text-[11px]">
          <SkeletonBase
            className="h-3 w-1/3 rounded bg-edge"
            delay={durationDelay}
          />
        </span>
      </div>
    </li>
  )
}

/* Playlist item skeleton - matches PlaylistsPage item layout */
export function SkeletonPlaylistItem({ staggerDelay = 0 }) {
  const squareDelay = 0 + staggerDelay
  const nameDelay = 100 + staggerDelay
  const countDelay = 150 + staggerDelay

  return (
    <div className="flex w-full items-center gap-3 rounded-xl border border-edge bg-panel2 px-4 py-4 overflow-hidden">
      <div className="relative h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge overflow-hidden">
        <SkeletonBase
          className="absolute inset-0"
          delay={squareDelay}
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-tech text-bright truncate text-base">
          <SkeletonBase
            className="h-5 w-3/5 rounded bg-edge"
            delay={nameDelay}
          />
        </div>
        <div className="text-xs font-tech truncate text-pulse/90 uppercase tracking-wider">
          <SkeletonBase
            className="h-3 w-2/5 rounded bg-edge"
            delay={countDelay}
          />
        </div>
      </div>
    </div>
  )
}

/* Button skeleton - matches primary button style */
export function SkeletonButton({ staggerDelay = 0 }) {
  return (
    <button
      type="button"
      disabled
      className="mx-3 mb-4 flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-tech uppercase tracking-wider"
    >
      <div className="h-5 w-5 rounded bg-edge skeleton-animate" style={{ animationDelay: `${staggerDelay}ms` }} />
      <span className="h-4 w-16 rounded bg-edge skeleton-animate" style={{ animationDelay: `${staggerDelay + 50}ms` }} />
    </button>
  )
}

/* Section header skeleton */
export function SkeletonSectionHeader({ staggerDelay = 0 }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-lg font-bold">
        <SkeletonBase
          className="h-6 w-1/2 rounded bg-edge"
          delay={staggerDelay}
        />
      </h2>
      <SkeletonBase
        className="h-1.5 w-1.5 rounded-full bg-glow"
        pulse={true}
        delay={staggerDelay + 50}
      />
    </div>
  )
}

/* Horizontal album row skeleton - for home page album row */
export function SkeletonAlbumRow({ count = 5, staggerBase = 0 }) {
  return (
    <div className="-mx-5 flex gap-4 overflow-x-auto px-5 pb-3">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonAlbumCardHorizontal key={i} staggerDelay={staggerBase + i * 100} />
      ))}
    </div>
  )
}

/* List skeleton for track lists */
export function SkeletonTrackList({ count = 3, staggerBase = 0 }) {
  return (
    <ul className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonTrackRow
          key={i}
          number={i + 1}
          staggerDelay={staggerBase + i * 150}
        />
      ))}
    </ul>
  )
}

/* Default export for convenience */
export default SkeletonBase