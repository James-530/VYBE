function Header({ title, subtitle }) {
  return (
    <header className="safe-top bg-night/95 px-5 pt-3 pb-4">
      <h1 className="text-2xl font-bold tracking-tight text-bright">
        {title}
      </h1>
      {subtitle && <p className="mt-1 text-sm text-mute">{subtitle}</p>}
    </header>
  )
}

export default Header
