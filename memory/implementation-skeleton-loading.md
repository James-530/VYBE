---
name: implementation-skeleton-loading
description: Implement skeleton loading feature for all app page transitions with 300ms staggered animation.
metadata:
  type: project
---

# Context
The user wants a consistent skeleton loading experience for all app page transitions, replacing current disparate loading indicators. The feature should be 300ms long with staggered content animation.

# Approach
1. Create a reusable `Skeleton` component (or set of skeleton primitives) in `src/components/Skeleton.jsx` that follows the existing design system (e.g., colors, border radius, fonts).
2. The `Skeleton` component will provide placeholders for:
   - Header
   - Album/track card
   - List row
   - Button/Action block
3. The animation will be handled by CSS classes (Tailwind) with a 300ms duration, staggered using standard CSS animation-delay utilities.
4. Implement a `Skeleton` wrapper or specific skeleton views for key pages: `HomePage`, `LibraryPage`, `PlaylistDetailPage`, `ArtistListPage`, `AlbumListPage`, `PlaylistsPage`.
5. Update `App.jsx` to use a global `loading` or transition state, but since current page navigation is synchronous tab switching, we can add a simple loading overlay or replace page content directly with `Skeleton` when `loaded` is false in the page component.
6. Verify transitions work smoothly without layout shifts (CLS).

# Critical Files
- `src/components/Skeleton.jsx` (New)
- `src/index.css` (Update for animation)
- `src/App.jsx` (Navigation trigger)
- `src/pages/HomePage.jsx` (Example migration)
- `src/pages/LibraryPage.jsx` (Example migration)

# Verification
1. Navigate between tabs in `App.jsx` using the `BottomNav`.
2. Observe 300ms skeleton transition on each tab switch.
3. Verify skeleton components render before real content (i.e., when `loaded` is false).
4. Check mobile responsiveness.
5. Verify no unintended layout shifts.
