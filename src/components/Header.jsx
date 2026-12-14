function Header({ title, subtitle, signalDot = true }) {
  return (
    <header className="safe-top bg-night/95 px-5 pt-4 pb-4">
      <div className="flex items-center gap-2">
        {/* Signal LED — tiny lime pulse marks the live header */}
        {signalDot && (
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-glow glow-neon"
          />
        )}
        <h1 className="text-2xl font-bold uppercase tracking-[0.12em] text-bright">
          {title}
        </h1>
      </div>
      {subtitle && (
        <p className="font-tech mt-1.5 text-[11px] text-mute">{subtitle}</p>
      )}
    </header>
  )
}

export default Header
