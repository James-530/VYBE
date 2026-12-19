const baseButtonClass =
  'flex min-h-10 items-center justify-center gap-1 rounded-lg px-1.5 font-tech text-[10px] uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:cursor-not-allowed'

const toneClasses = {
  primary: 'border border-glow bg-glow text-night hover:bg-glow/90 focus-visible:ring-glow',
  ghost: 'border border-edge bg-panel2/80 text-bright hover:bg-edge/70 focus-visible:ring-glow',
  danger: 'border border-red-500/25 bg-red-500/10 text-red-400 hover:bg-red-500/20 focus-visible:ring-red-400',
}

const CheckboxIcon = ({ selected }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`h-3.5 w-3.5 flex-none ${selected ? 'text-glow' : 'text-mute'}`} aria-hidden="true">
    {selected ? (
      <polyline points="20 6 9 17 4 12" strokeLinecap="round" strokeLinejoin="round" />
    ) : (
      <rect x="3" y="3" width="18" height="18" rx="2" strokeLinecap="round" strokeLinejoin="round" />
    )}
  </svg>
)

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5 flex-none" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
)

const ActionIcon = ({ name }) => {
  if (name === 'play') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5 flex-none" aria-hidden="true">
        <polygon points="6,4 6,20 16,12 6,4" />
      </svg>
    )
  }
  if (name === 'add') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5 flex-none" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
      </svg>
    )
  }
  if (name === 'heart') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5 flex-none" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
    )
  }
  if (name === 'heart-filled') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5 flex-none" aria-hidden="true">
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
    )
  }
  if (name === 'trash') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5 flex-none" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </svg>
    )
  }
  return null
}

function SelectionToolbar({ selectedCount, allSelected, onSelectAll, onCancel, actions = [] }) {
  const nothingSelected = selectedCount === 0

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-edge bg-gradient-to-t from-panel2/95 to-transparent px-3 pb-3 pt-2 backdrop-blur-sm">
      <div className="mx-auto min-w-0 max-w-screen-md" role="region" aria-label="Selection actions">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onSelectAll}
              aria-pressed={allSelected}
              className={`${baseButtonClass} flex-none ${allSelected ? 'border border-glow/40 bg-glow/10 text-glow' : 'border border-edge bg-panel2/80 text-bright hover:text-glow'}`}
            >
              <CheckboxIcon selected={allSelected} />
              <span>Select All</span>
            </button>
            <span className="min-w-0 truncate font-tech text-[11px] uppercase tracking-wider text-pulse" aria-live="polite">
              {selectedCount} selected
            </span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className={`${baseButtonClass} flex-none border border-edge bg-edge/30 text-mute hover:bg-edge/50 hover:text-bright`}
          >
            <CloseIcon />
            <span>Cancel</span>
          </button>
        </div>

        {actions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {actions.map((action) => {
              const disabled = action.disabled || nothingSelected
              const disabledReason = action.disabled
                ? action.disabledReason
                : nothingSelected
                  ? 'Select at least one track'
                  : ''
              return (
                <button
                  key={action.id || action.label}
                  type="button"
                  onClick={action.onClick}
                  disabled={disabled}
                  title={disabled ? disabledReason : undefined}
                  aria-label={disabled && disabledReason ? `${action.label}. ${disabledReason}` : undefined}
                  className={`${baseButtonClass} flex-1 whitespace-nowrap ${toneClasses[action.tone] || toneClasses.ghost}`}
                >
                  {action.icon && <ActionIcon name={action.icon} />}
                  <span>{action.label}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default SelectionToolbar
