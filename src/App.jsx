import { useState } from "react";
import BottomNav from "./components/BottomNav.jsx";
import MiniPlayer from "./components/MiniPlayer.jsx";
import HomePage from "./pages/HomePage.jsx";
import LibraryPage from "./pages/LibraryPage.jsx";
import PlaylistsPage from "./pages/PlaylistsPage.jsx";
import PlaylistDetailPage from "./pages/PlaylistDetailPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import NowPlayingPage from "./pages/NowPlayingPage.jsx";
import { PlayerProvider } from "./lib/PlayerContext.jsx";
import { PlaylistsProvider } from "./lib/usePlaylists.jsx";
import { FavoritesProvider } from "./lib/useFavorites.jsx";

const PAGES = {
  home: HomePage,
  library: LibraryPage,
  playlists: PlaylistsPage,
  settings: SettingsPage,
};

function App() {
  const [activeTab, setActiveTab] = useState("home");
  const [showNowPlaying, setShowNowPlaying] = useState(false);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [nowPlayingSource, setNowPlayingSource] = useState(null);
  const Page = PAGES[activeTab];
  const isDetailView = selectedPlaylistId !== null;

  const goBackToPlaylists = () => setSelectedPlaylistId(null);

  const openNowPlaying = (source) => {
    setNowPlayingSource(source);
    setShowNowPlaying(true);
  };

  const closeNowPlaying = () => setShowNowPlaying(false);

  // Switching tabs also closes the playlist detail view and now playing
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSelectedPlaylistId(null);
    setShowNowPlaying(false);
  };

  return (
    <div className="flex h-dvh flex-col bg-night">
      {/* PlayerProvider sits above the tab switch: playback survives navigation */}
      <PlayerProvider>
        {/* PlaylistsProvider shares loaded state across pages */}
        <PlaylistsProvider>
          {/* FavoritesProvider shares favorite ids across pages */}
          <FavoritesProvider>
            {showNowPlaying ? (
              <NowPlayingPage
                onBack={closeNowPlaying}
                source={nowPlayingSource}
              />
            ) : isDetailView ? (
              <>
                <main className="pb-shell min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
                  <PlaylistDetailPage
                    playlistId={selectedPlaylistId}
                    onBack={goBackToPlaylists}
                  />
                </main>
                <MiniPlayer onMiniPlayerTap={() => setShowNowPlaying(true)} />
                <BottomNav
                  activeTab={activeTab}
                  onTabChange={handleTabChange}
                />
              </>
            ) : (
              <>
                {/* flex-1 min-h-0: page scrolls independently, header/nav stay put */}
                <main className="pb-shell min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
                  <Page
                    onPlaylistTap={(id) => setSelectedPlaylistId(id)}
                    onOpenNowPlaying={openNowPlaying}
                  />
                </main>

                {/* Space for the mini-player sits inside pb-shell padding */}
                <MiniPlayer onMiniPlayerTap={() => setShowNowPlaying(true)} />
                <BottomNav
                  activeTab={activeTab}
                  onTabChange={handleTabChange}
                />
              </>
            )}
          </FavoritesProvider>
        </PlaylistsProvider>
      </PlayerProvider>
    </div>
  );
}

export default App;
