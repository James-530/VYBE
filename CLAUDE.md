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
