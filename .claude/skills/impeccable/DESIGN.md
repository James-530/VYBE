# VYBE Design System — Digital Frequency Redesign

## Mode

**Operate** - Visitor completes playback tasks on mobile device.

## Visual Identity

**"Digital Frequency" aesthetic.** Dark, neon-tech inspired. Electric lime green (#c8fa3d) primary accent, cool cyan (#3ee6ff) secondary accent. Monospace typeface for all technical labels. Waveform/equalizer signals.

## Color Palette (Tailwind tokens)

```
--color-night:   #060810  (page background)
--color-panel:   #151823  (cards, nav bar)
--color-panel2:  #1e2332  (raised surfaces, placeholders)
--color-edge:    #262b3a  (borders)
--color-mute:    #9aa0b5  (unused)
--color-bright:  #f2f4fa  (primary text)
--color-glow:    #c8fa3d  (electric lime - primary active/play)
--color-pulse:   #3ee6ff  (cool cyan - secondary technical labels)
```

## Typography

- **Headings:** sans-serif, `font-bold`, `text-bright`
- **Technical/Metadata:** `font-tech` (JetBrains Mono), `uppercase`, `tracking-wider`, `text-pulse/90` (cyan) or `text-glow` (lime)
- **Primary Labels:** `font-tech`, `uppercase`, `tracking-wider`

## Components

### TrackRow/AlbumCard
- **Surface:** `bg-panel2`, border `border-edge`
- **Primary Text:** `text-bright`, `font-semibold`
- **Secondary/Metadata:** `font-tech`, `uppercase`, `text-pulse/90`, `text-[11px]` or `text-xs`
- **Active State:** `text-glow`, `glow-neon`

### Buttons
- **Primary:** `bg-glow`, `text-night`, `font-tech`, `uppercase`, `tracking-wider`, `glow-neon`
- **Ghost:** `text-pulse/70`, `hover:text-glow`, `hover:bg-edge`

### Header
- **Indicator:** `signalDot` (tiny lime pulse LED)
- **Subtitles:** `font-tech`, `uppercase`, `tracking-wider`

## Layout

- **Mobile-first:** `safe-top`, `safe-bottom`
- **Spacing:** standard Tailwind scale
- **Responsive:** single-column grid, no horizontal scroll
- **Texture:** `.grid-texture` overlays on artwork placeholders

## Scrollbars

- **Styled thumb:** `8px` width, cyan `#3ee6ff` base with cyan glow
- **Hover state:** bright `#f2f4fa` with intensified glow
- **Track:** dark background with rounded corners
- **WebKit & Firefox compatible:** custom styling for Chrome/Safari, `scrollbar-width: none` for Firefox