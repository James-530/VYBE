import Header from '../components/Header.jsx'

const OPTIONS = ['Appearance', 'Audio quality', 'About VYBE']

function SettingsPage() {
  return (
    <>
      <Header title="Settings" subtitle="Digital Frequency — App preferences" signalDot />

      <div className="space-y-3 px-5">
        {OPTIONS.map((name) => (
          <button
            key={name}
            type="button"
            className="flex w-full items-center justify-between rounded-xl bg-panel px-4 py-4 text-left"
          >
            <span className="font-semibold text-bright">{name}</span>
            <span className="text-pulse/70">›</span>
          </button>
        ))}

        <p className="pt-4 text-center text-xs font-tech text-pulse/90 uppercase tracking-wider">VYBE v0.1.0</p>
      </div>
    </>
  )
}

export default SettingsPage
