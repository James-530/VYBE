import { useCallback, useEffect, useRef, useState } from "react";
import { usePlayer } from "../lib/PlayerContext.jsx";

const ScrollUpIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    className="h-5 w-5"
    aria-hidden="true"
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M18 15l-6-6-6 6" />
  </svg>
);

export default function ScrollToTop() {
  const [show, setShow] = useState(false);
  const { queue, currentIndex } = usePlayer();
  const rafRef = useRef(null);

  // Computed fresh on every render so the button repositions when the
  // MiniPlayer opens/closes and the keyframes replay.
  const hasMiniPlayer = queue[currentIndex] && currentIndex >= 0 && queue[currentIndex].id;

  // Stops any running scroll animation so a user drag or unmount wins.
  // The touchstart listener uses { once: true }, so it removes itself when
  // it fires; a leftover one after a manual cancel is a harmless no-op.
  const cancelScroll = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  // Pages scroll inside <main> (overflow-y-auto), not the window, so the
  // button watches the main scroll container instead of window.scrollY.
  // Scroll events don't bubble, but they reach listeners registered in the
  // capture phase — so one document-level capture listener survives page
  // switches even though each branch renders its own <main> node.
  useEffect(() => {
    const onScroll = (event) => {
      const el = event.target;
      // A zero-size main (mid page-swap, or a non-scrolling one like
      // NowPlaying) has no trustworthy scroll position — ignore it so the
      // button can't flicker during fast back-navigation.
      if (el.tagName !== "MAIN" || el.clientWidth === 0 || el.clientHeight === 0) return;
      setShow(el.scrollTop > 200);
    };
    document.addEventListener("scroll", onScroll, true);
    return () => {
      cancelScroll();
      document.removeEventListener("scroll", onScroll, true);
    };
  }, [cancelScroll]);

  const scrollToTop = () => {
    cancelScroll();
    const main = document.querySelector("main");
    if (!main) return;
    const start = main.scrollTop;
    // Duration scales with distance (250–500ms) so short hops feel snappy
    // and long ones still land gently. Ease-out: fast start, soft stop —
    // how physical scrolling decays.
    const duration = Math.min(500, 250 + (start / 1000) * 50);
    const startTime = performance.now();

    // requestAnimationFrame scroll. WebView smooth behavior varies, so the
    // animation is done manually for consistency.
    const step = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      main.scrollTop = start * (1 - ease);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };
    main.addEventListener("touchstart", cancelScroll, { once: true, passive: true });
    rafRef.current = requestAnimationFrame(step);
  };

  // MiniPlayer (bottom-16, ~72px tall) pushes the button up; without it the
  // button sits above BottomNav (bottom-0, 64px). The move is keyed on
  // hasMiniPlayer so the keyframe animation replays on the push (APK WebView
  // drops CSS transitions — keyframes+remount is the app's working pattern).
  const bottomOffset = hasMiniPlayer ? "bottom-36" : "bottom-20";

  if (!show) return null;

  return (
    <button
      key={hasMiniPlayer ? "with-player" : "no-player"}
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll to top"
      className={[
        "fixed right-4 z-50",
        bottomOffset,
        "flex h-10 w-10 items-center justify-center rounded-full",
        "bg-panel/90 backdrop-blur-sm border border-edge",
        "text-bright",
        "glow-neon",
        "push-up-enter",
        "active:scale-95",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow",
      ].join(" ")}
    >
      <ScrollUpIcon />
    </button>
  );
}
