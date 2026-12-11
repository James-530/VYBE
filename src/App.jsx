import { useState } from 'react'
import BottomNav from './components/BottomNav.jsx'
import MiniPlayer from './components/MiniPlayer.jsx'
import HomePage from './pages/HomePage.jsx'
import LibraryPage from './pages/LibraryPage.jsx'
import PlaylistsPage from './pages/PlaylistsPage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'
import { PlayerProvider } from './lib/PlayerContext.jsx'

const PAGES = {
  home: HomePage,
  library: LibraryPage,
  playlists: PlaylistsPage,
  settings: SettingsPage,
}

function App() {
  const [activeTab, setActiveTab] = useState('home')
  const Page = PAGES[activeTab]

  return (
    <div className="flex h-full flex-col bg-night">
      {/* PlayerProvider sits above the tab switch: playback survives navigation */}
      <PlayerProvider>
        {/* flex-1 min-h-0: page scrolls independently, header/nav stay put */}
        <main className="pb-shell min-h-0 flex-1 overflow-y-auto">
          <Page />
        </main>

        {/* Space for the mini-player sits inside pb-shell padding */}
        <MiniPlayer />
        <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
      </PlayerProvider>
    </div>
  )
}

export default App
