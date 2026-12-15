import Header from '../components/Header.jsx'

const OPTIONS = ['Appearance', 'Storage', 'Playback', 'Privacy']

function SettingsPage({ onNavigate }) {
  return (
    <>
      <Header title="Settings" subtitle="Digital Frequency — App preferences" signalDot />

      <div className="space-y-3 px-5">
        {OPTIONS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onNavigate?.(name.toLowerCase())}
            className="flex w-full items-center justify-between rounded-xl bg-panel px-4 py-4 text-left hover:bg-panel2/50 transition-colors duration-150"
          >
            <span className="font-semibold text-bright">{name}</span>
            <span className="text-pulse/70">›</span>
          </button>
        ))}
      </div>
    </>
  )
}

export default SettingsPage
