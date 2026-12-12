# VYBE Design System

## Mode

**Operate** - Visitor completes playback tasks on mobile device.

## Visual Identity

**Dark, minimalist music player aesthetic.** High contrast between text and background, clean layouts with generous spacing.

## Color Palette (Tailwind tokens)

```
--color-night:   #0b0d12  (page background)
--color-panel:   #151823  (cards, nav bar)
--color-panel2:  #1e2332  (raised surfaces, placeholders)
--color-edge:    #262b3a  (borders)
--color-mute:    #9aa0b5  (secondary text)
--color-bright:  #f2f4fa  (primary text)
--color-glow:    #a78bfa  (accent, active states)
```

## Typography

- **Font:** system-ui, Segoe UI, Roboto, sans-serif
- **Primary text:** `text-bright` with `font-semibold` for titles
- **Secondary text:** `text-mute` with `text-xs` or `text-sm`

## Spacing Scale

- **xs:** 0.5rem (0.5, 1, 1.5rem)
- **sm:** 1rem (2, 2.5, 3rem)
- **md:** 1.5rem (3.5, 4, 5rem)
- **lg:** 2rem (6, 7, 8rem)

## Components

### AlbumArtwork

Square placeholder using gradient:
```jsx
<div className="aspect-square w-full max-w-sm rounded-2xl bg-gradient-to-br from-panel2 to-edge shadow-2xl" />
```

### TrackInfo

Two-line hierarchy:
- Title: `text-sm font-semibold text-bright truncate`
- Artist: `text-xs text-mute truncate mt-1`

### Button

Ghost style with glow on active:
```jsx
<button className="rounded-full p-2 text-mute hover:bg-edge focus:ring-2 focus:ring-glow">
```

### SeekBar

Tailwind range input:
```jsx
<input type="range" min="0" max={duration} value={currentTime} className="w-full accent-glow" />
```

### MiniPlayer

Fixed bottom bar:
- Height: ~64px + safe-area inset
- Layout: flex items-center, gap-3
- Touch targets: 48px minimum
- Clickable area: full-width container with `cursor-pointer`
- Stop event propagation on control buttons

### BottomNav

Fixed tab bar:
- Icons with stroke width 1.8
- Active tab: `text-glow`
- Inactive tab: `text-mute`
- Labels: `text-[11px] font-medium`

## Layout

Mobile-first:
- `viewport-fit=cover` in index.html
- Safe areas: `safe-top`, `safe-bottom` classes
- No horizontal scroll
- Single-column layout
- Touch targets ≥48px

## Interactions

- Tap mini-player → expand to NowPlayingPage
- MiniPlayer controls: stopPropagation to prevent navigation
- Backward navigation via header button