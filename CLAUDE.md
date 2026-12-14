# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a minimal React + Vite project (template from `create-vite`). It uses React 19 with Vite 8, ESLint 10, and the Oxc-based React plugin.

## Commands

```bash
# Start dev server
npm run dev

# Build for production
npm run build

# Run ESLint
npm run lint

# Preview production build locally
npm run preview
```

## Architecture

- **Entry point**: `src/main.jsx` → renders `App` component into `#root`
- **Root component**: `src/App.jsx` - contains a simple counter demo with links to Vite/React docs
- **Styling**: `src/index.css` (global) + `src/App.css` (component-scoped)
- **Assets**: `src/assets/` - hero image, React and Vite logos
- **Config**: `vite.config.js` (Vite + React plugin), `eslint.config.js` (flat config with react-hooks + react-refresh)

## Key Files

| File               | Purpose                                                               |
| ------------------ | --------------------------------------------------------------------- |
| `src/main.jsx`     | App bootstrap with StrictMode                                         |
| `src/App.jsx`      | Main UI component (counter + doc links)                               |
| `vite.config.js`   | Vite config with React plugin                                         |
| `eslint.config.js` | Flat ESLint config (browser globals, JSX, react-hooks, react-refresh) |
| `package.json`     | Scripts and dependencies                                              |

## Development Notes

- Uses ES modules (`"type": "module"` in package.json)
- No TypeScript - plain JavaScript/JSX
- React 19 with automatic runtime (no React Compiler enabled)
- ESLint uses flat config format with recommended rules for React hooks and Vite refresh

## Coding Preferences

- Use JavaScript and JSX, not TypeScript.
- Write beginner-friendly, readable code.
- Prefer simple solutions over unnecessary abstractions.
- Use functional React components and hooks.
- Avoid unnecessary dependencies.
- Do not create empty files for future features.
- Do not modify unrelated files.
- Preserve existing functionality.
- Keep components reusable when appropriate.

## Development Rules

- Work on one requested task at a time.
- Inspect relevant files before modifying them.
- Avoid unnecessary testing and verification.
- Do not start another development server if one is already running.
- Do not repeat commands that have already succeeded.
- Do not install dependencies without a reason.
- Stop when the requested task is complete.

## Learning Preferences

The project owner is a beginner in React and modern frontend development.

When introducing unfamiliar concepts:

- Explain what they do.
- Explain why they are needed.
- Use beginner-friendly examples.
- Avoid unnecessary technical complexity.
- Do not assume the project owner understands framework-specific terminology.

## Platform Requirements

- This application is designed exclusively for mobile devices.
- Prioritize Android mobile layouts and interactions.
- Do not create desktop-specific layouts or desktop navigation.
- Use a mobile-first design approach.
- Support different mobile screen sizes and aspect ratios.
- Use touch-friendly buttons and interactive elements.
- Account for mobile safe areas and system navigation.
- Prevent unintended horizontal scrolling.
- Optimize performance for mobile devices.
- Consider Android back button behavior.
- Keep the interface comfortable for one-handed use where practical.

## Offline Requirements

- Core application features must work without internet access.
- Music playback must support locally stored audio files.
- Do not depend on an internet connection for the music library or playlists.
- Separate local functionality from optional online services.

## Icon Design Standards

### SVG Implementation Convention

```jsx
// Outlined icon (for nav, actions)
const PlayIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    className="h-5 w-5"
  >
    <polygon
      points="5 3 5 21 14 12 5 3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// Filled icon (for states, media controls)
const PlayFilled = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
    <polygon points="5 3 5 21 14 12 5 3" />
  </svg>
);

// Music app icons (from src/components/MiniPlayer.jsx)
const PreviousIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    className="h-5 w-5"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M6 5h2v14H6zM20 5v14L9 12z"
    />
  </svg>
);

const PauseIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    className="h-6 w-6"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M7 5h4v14H7zM13 5h4v14h-4z"
    />
  </svg>
);

const PlayIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    className="h-6 w-6"
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 5v14l11-7z" />
  </svg>
);

const NextIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    className="h-5 w-5"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M16 5h2v14h-2zM4 5v14l11-7z"
    />
  </svg>
);
```

### Icon Sizing Scale

| Class     | Size | Use Case                    |
| --------- | ---- | --------------------------- |
| `h-4 w-4` | 16px | Small buttons, inline text  |
| `h-5 w-5` | 20px | Standard buttons, nav items |
| `h-6 w-6` | 24px | Primary actions, active nav |
| `h-7 w-7` | 28px | Prominent controls          |

### Standard Icon Paths (Lucide-style)

| Semantic      | Icon Name      | SVG Path                                                                      |
| ------------- | -------------- | ----------------------------------------------------------------------------- |
| Home          | `home`         | `M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5`                                          |
| Library       | `folder`       | `M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z` |
| Playlists     | `list`         | Multiple tracks shown                                                         |
| Settings      | `settings`     | Gear with teeth                                                               |
| Search        | `search`       | Magnifying glass                                                              |
| Play          | `play`         | `M5 3 5 21 14 12 5 3` (filled triangle)                                       |
| Pause         | `pause`        | `M4 5 10 5 4 19 10 19` (two rectangles)                                       |
| Stop          | `square`       | `M3 3 21 3 21 21 3 21`                                                        |
| Next          | `skip-forward` | `M15 4 15 20 20 12 15 4`                                                      |
| Previous      | `skip-back`    | `M9 4 9 20 4 12 9 4`                                                          |
| Volume/Mute   | `volume`       | Speaker + waves                                                               |
| Add           | `plus`         | `M12 5 12 19 5 12 19 12`                                                      |
| Delete        | `trash-2`      | Garbage can shape                                                             |
| Edit          | `edit`         | Pencil shape                                                                  |
| Check         | `check`        | `M20 6 9 17 4 12`                                                             |
| Bookmark      | `bookmark`     | Paper bookmark shape                                                          |
| Heart/Like    | `heart`        | Heart shape                                                                   |
| Star/Favorite | `star`         | Star polygon                                                                  |

### Music App Media Controls (from MiniPlayer.jsx)

| Control  | SVG Path (d attribute)        | Size Class |
| -------- | ----------------------------- | ---------- |
| Previous | `M6 5h2v14H6zM20 5v14L9 12z`  | h-5 w-5    |
| Pause    | `M7 5h4v14H7zM13 5h4v14h-4z`  | h-6 w-6    |
| Play     | `M8 5v14l11-7z`               | h-6 w-6    |
| Next     | `M16 5h2v14h-2zM4 5v14l11-7z` | h-5 w-5    |

### Accessibility Rules

- **Icon-only buttons require `aria-label`**: `<button aria-label="Play"><PlayIcon /></button>`
- **Decorative icons beside text use `aria-hidden="true"`**: `<TrashIcon aria-hidden="true" />` alongside visible text
- Always use `strokeLinecap="round"` and `strokeLinejoin="round"` for outlined icons

## Design Consistency

- DESIGN.md is the single source of truth for visual design.
- Read DESIGN.md before implementing or modifying UI.
- All pages must follow the same design system.
- Reuse existing components and design tokens.
- Never invent new colors, spacing, typography, or component styles without justification.
- New components must match the existing visual language.
- Do not redesign unrelated sections.
- Review visual consistency after every UI change.
- Preserve existing functionality while making visual changes.
