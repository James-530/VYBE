import logo from '../assets/logo.png'

function Header({ title, subtitle, onBack }) {
  return (
    <header className="safe-top bg-night/95 px-5 pb-4">
      <div className="pt-4">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="group flex h-11 w-11 flex-none items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-glow"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-edge bg-panel2 text-bright transition-colors group-hover:bg-edge">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
                </svg>
              </span>
            </button>
          )}
          {/* App logo replaces the old signal dot at the top of every page */}
          <img
            src={logo}
            alt=""
            aria-hidden="true"
            className="h-8 w-8 flex-none rounded-lg object-cover"
          />
          <h1 className="min-w-0 truncate text-2xl font-bold uppercase tracking-[0.12em] text-bright">
            {title}
          </h1>
        </div>
        {subtitle && (
          <p className="font-tech mt-1.5 text-[11px] text-mute">{subtitle}</p>
        )}
      </div>
    </header>
  )
}

export default Header
