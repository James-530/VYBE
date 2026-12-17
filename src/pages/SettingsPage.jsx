import { useEffect, useState } from 'react'
import Header from '../components/Header.jsx'
import { SkeletonBase, SkeletonHeader } from '../components/Skeleton.jsx'

const OPTIONS = ['Appearance', 'Storage', 'Playback', 'Privacy']

function SettingsPage({ onNavigate }) {
  const [ready, setReady] = useState(false)

  // Brief skeleton when opening the page
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 300)
    return () => window.clearTimeout(timer)
  }, [])

  if (!ready) {
    return (
      <>
        <SkeletonHeader staggerDelay={0} />
        <div className="space-y-3 px-5">
          {OPTIONS.map((name, i) => (
            <div
              key={name}
              className="flex items-center justify-between rounded-xl bg-panel px-4 py-4"
            >
              <SkeletonBase className="h-5 w-1/3 rounded bg-edge" delay={100 + i * 100} />
              <SkeletonBase className="h-4 w-3 rounded bg-edge" delay={150 + i * 100} />
            </div>
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <Header title="Settings" subtitle="Digital Frequency — App preferences" signalDot />

      <div className="stagger space-y-3 px-5">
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
