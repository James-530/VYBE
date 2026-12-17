import { useEffect, useState } from 'react'

function Toast({ message, onClose }) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false)
      if (onClose) onClose()
    }, 2000)

    return () => clearTimeout(timer)
  }, [onClose])

  if (!visible) return null

  return (
    <div className="menu-enter fixed bottom-40 left-1/2 -translate-x-1/2 z-50 rounded-lg bg-glow px-3 py-1.5 text-center text-night text-xs font-tech uppercase tracking-wider shadow-xl whitespace-nowrap">
      {message}
    </div>
  )
}

export default Toast