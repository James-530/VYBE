import logo from '../assets/logo.png'

function Header({ title, subtitle }) {
  return (
    <header className="safe-top bg-night/95 px-5 pt-4 pb-4">
      <div className="flex items-center gap-2">
        {/* App logo replaces the old signal dot at the top of every page */}
        <img
          src={logo}
          alt=""
          aria-hidden="true"
          className="h-8 w-8 flex-none rounded-lg object-cover"
        />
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
