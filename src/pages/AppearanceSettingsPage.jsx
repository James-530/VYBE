import Header from '../components/Header.jsx'
import { SkeletonBase, SkeletonHeader } from '../components/Skeleton.jsx'
import { useEffect, useState } from 'react'

// Theme icon - gear (we only support dark mode, so this is informational)
const ThemeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <circle cx="12" cy="12" r="2.5" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 2a9.5 9.5 0 0 1 0 19 9.5 9.5 0 0 1 0-19" />
  </svg>
)

// Font size icons
const TextXS = () => <span className="font-tech text-lg leading-none">A</span>
const TextM = () => <span className="font-tech text-2xl leading-none">A</span>
const TextL = () => <span className="font-tech text-3xl leading-none">A</span>

// Checkmark icon for selected state
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
    <path d="M20 6L9 17 4 12" />
  </svg>
)

function AppearanceSettingsPage({ onBack }) {
  const [fontSize, setFontSize] = useState(() => {
    return localStorage.getItem('vybe-fontSize') || 'medium'
  })
  const [ready, setReady] = useState(false)

  // Brief skeleton when opening the page
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 300)
    return () => window.clearTimeout(timer)
  }, [])

  // Apply font size to document
  useEffect(() => {
    const root = document.documentElement
    const sizeMap = {
      small: '14px',
      medium: '16px',
      large: '18px',
      xlarge: '20px',
    }
    root.style.fontSize = sizeMap[fontSize] || sizeMap.medium

    // Save to localStorage
    localStorage.setItem('vybe-fontSize', fontSize)
  }, [fontSize])

  if (!ready) {
    return (
      <>
        <SkeletonHeader staggerDelay={0} />
        <div className="space-y-3 px-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-xl bg-panel2 px-4 py-4">
              <SkeletonBase className="h-4 w-1/3 rounded bg-edge" delay={100 + i * 100} />
              <SkeletonBase className="mt-3 h-3 w-2/3 rounded bg-edge" delay={150 + i * 100} />
            </div>
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <Header
        title="Appearance"
        subtitle="Digital Frequency — Visual settings"
        signalDot
      />

      {/* Back button - positioned absolutely for mobile access */}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="fixed top-4 left-4 z-10 rounded-full bg-edge/50 p-2 text-bright shadow-lg"
          aria-label="Back"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
          </svg>
        </button>
      )}

      <div className="stagger space-y-3 px-5">
        {/* Theme Section - Dark mode only (informational) */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <ThemeIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Theme</h3>
          </div>
          <p className="font-tech text-xs text-pulse/90 mb-3">
            dark mode is always active for optimal visual quality
          </p>
          <div className="flex items-center justify-between">
            <span className="text-xs font-tech text-mute">Active</span>
            <span className="inline-flex items-center gap-1 text-xs font-tech text-glow">
              <span className="w-2 h-2 rounded-full bg-glow glow-neon" />
              Dark mode
            </span>
          </div>
        </div>

        {/* Font Size Section */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-4">
            <TextM className="text-glow" aria-hidden="true" />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Font Size</h3>
          </div>

          <div className="space-y-2">
            {['small', 'medium', 'large'].map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setFontSize(size)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-150 ${
                  fontSize === size
                    ? 'bg-glow/20 ring-2 ring-glow'
                    : 'hover:bg-panel3/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  {size === 'small' && <TextXS />}
                  {size === 'medium' && <TextM />}
                  {size === 'large' && <TextL />}
                  <span className="font-tech text-sm text-pulse/70">
                    {size === 'small' && 'Small'}
                    {size === 'medium' && 'Medium'}
                    {size === 'large' && 'Large'}
                  </span>
                </div>
                {fontSize === size && <CheckIcon />}
              </button>
            ))}
          </div>
        </div>

        {/* Current Settings Summary */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <h3 className="font-tech text-sm text-mute uppercase tracking-wider mb-3">Current Settings</h3>
          <div className="flex items-center justify-between text-sm">
            <span className="font-tech text-pulse">Theme</span>
            <span className="font-tech text-bright">Dark mode</span>
          </div>
          <div className="flex items-center justify-between text-sm mt-2">
            <span className="font-tech text-pulse">Font size</span>
            <span className="font-tech text-bright capitalize">{fontSize}</span>
          </div>
        </div>
      </div>
    </>
  )
}

export default AppearanceSettingsPage