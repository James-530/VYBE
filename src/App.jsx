import { useState } from "react";
import BottomNav from "./components/BottomNav.jsx";
import MiniPlayer from "./components/MiniPlayer.jsx";
import ScrollToTop from "./components/ScrollToTop.jsx";
import Toast from "./components/Toast.jsx";
import HomePage from "./pages/HomePage.jsx";
import LibraryPage from "./pages/LibraryPage.jsx";
import PlaylistsPage from "./pages/PlaylistsPage.jsx";
import PlaylistDetailPage from "./pages/PlaylistDetailPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import AppearanceSettingsPage from "./pages/AppearanceSettingsPage.jsx";
import StorageSettingsPage from "./pages/StorageSettingsPage.jsx";
import PlaybackSettingsPage from "./pages/PlaybackSettingsPage.jsx";
import PrivacySettingsPage from "./pages/PrivacySettingsPage.jsx";
import NowPlayingPage from "./pages/NowPlayingPage.jsx";
import { PlayerProvider } from "./lib/PlayerContext.jsx";
import { PlaylistsProvider } from "./lib/usePlaylists.jsx";
import { FavoritesProvider } from "./lib/useFavorites.jsx";
import { SelectionProvider, useSelection } from "./lib/useSelection.jsx";

const PAGES = {
  home: HomePage,
  library: LibraryPage,
  playlists: PlaylistsPage,
  settings: SettingsPage,
  appearance: AppearanceSettingsPage,
  storage: StorageSettingsPage,
  playback: PlaybackSettingsPage,
  privacy: PrivacySettingsPage,
};

function App() {
  return (
    <div className="flex h-dvh flex-col bg-night">
      {/* PlayerProvider sits above the tab switch: playback survives navigation */}
      <PlayerProvider>
        {/* PlaylistsProvider shares loaded state across pages */}
        <PlaylistsProvider>
          {/* FavoritesProvider shares favorite ids across pages */}
          <FavoritesProvider>
            {/* SelectionProvider manages multi-select state across pages */}
            <SelectionProvider>
              <AppShell />
            </SelectionProvider>
          </FavoritesProvider>
        </PlaylistsProvider>
      </PlayerProvider>
    </div>
  );
}

// AppShell sits inside the providers so it can call useSelection.
// App itself must not, because the providers render below it.
function AppShell() {
  const [activeTab, setActiveTab] = useState("home");
  const [showNowPlaying, setShowNowPlaying] = useState(false);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [nowPlayingSource, setNowPlayingSource] = useState(null);
  const [settingsSection, setSettingsSection] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const { exitSelectionMode } = useSelection();

  const showToast = (message) => setToastMessage(message);

  const Page = PAGES[activeTab === "settings" && settingsSection ? settingsSection : activeTab];
  const isDetailView = selectedPlaylistId !== null;
  const isSettingsDetail = activeTab === "settings" && settingsSection;

  // Leaving playlist detail also leaves selection mode
  const goBackToPlaylists = () => {
    setSelectedPlaylistId(null);
    exitSelectionMode();
  };

  const openNowPlaying = (source) => {
    setNowPlayingSource(source);
    setShowNowPlaying(true);
  };

  const closeNowPlaying = () => setShowNowPlaying(false);

  const navigateToSettingsSection = (section) => {
    setSettingsSection(section);
  };

  const goBackFromSettings = () => {
    setSettingsSection(null);
  };

  // Page transition: keying each page on its identity remounts it on change,
  // which restarts the CSS page-in animation. No extra state needed.
  const lastTab = activeTab + (isSettingsDetail ? `-${settingsSection}` : '') + (isDetailView ? `-${selectedPlaylistId}` : '');

  // Switching tabs also closes the playlist detail view and now playing
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSelectedPlaylistId(null);
    setSettingsSection(null);
    setShowNowPlaying(false);
    exitSelectionMode();
  };

  return (
    <>
      {showNowPlaying ? (
        <div key={`nowplaying-${showNowPlaying}`} className="page-enter flex min-h-0 flex-1 flex-col">
          <NowPlayingPage onBack={closeNowPlaying} source={nowPlayingSource} showToast={showToast} />
        </div>
      ) : isDetailView ? (
        <>
          <main className="pb-shell min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
            <div key={lastTab} className="page-enter">
              <PlaylistDetailPage
                playlistId={selectedPlaylistId}
                onBack={goBackToPlaylists}
                showToast={showToast}
              />
            </div>
          </main>
          <MiniPlayer onMiniPlayerTap={() => setShowNowPlaying(true)} />
          <BottomNav
            activeTab={activeTab}
            onTabChange={handleTabChange}
          />
        </>
      ) : isSettingsDetail ? (
        <>
          <main className="pb-shell min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
            <div key={lastTab} className="page-enter">
              {Page === AppearanceSettingsPage && (
                <AppearanceSettingsPage onBack={goBackFromSettings} showToast={showToast} />
              )}
              {Page === StorageSettingsPage && (
                <StorageSettingsPage onBack={goBackFromSettings} showToast={showToast} />
              )}
              {Page === PlaybackSettingsPage && (
                <PlaybackSettingsPage onBack={goBackFromSettings} showToast={showToast} />
              )}
              {Page === PrivacySettingsPage && (
                <PrivacySettingsPage onBack={goBackFromSettings} showToast={showToast} />
              )}
            </div>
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
            <div key={lastTab} className="page-enter h-full">
              <Page
                onPlaylistTap={(id) => setSelectedPlaylistId(id)}
                onOpenNowPlaying={openNowPlaying}
                onNavigate={navigateToSettingsSection}
                showToast={showToast}
              />
            </div>
          </main>

          {/* Space for the mini-player sits inside pb-shell padding */}
          <MiniPlayer onMiniPlayerTap={() => setShowNowPlaying(true)} />
          <BottomNav
            activeTab={activeTab}
            onTabChange={handleTabChange}
          />
        </>
      )}
      {/* Button hidden on NowPlaying (no scrolling there) */}
      {!showNowPlaying && <ScrollToTop />}
      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </>
  );
}

export default App;
