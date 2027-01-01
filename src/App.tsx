import { useCallback, useEffect, useState } from 'react';
import { preloadDefaultAssets } from './game/assetsRegistry';
import { GameCanvas } from './game/GameCanvas';
import { RaceHud } from './components/hud/RaceHud';
import { RaceCountdown } from './components/hud/RaceCountdown';
import { MainMenu } from './components/menus/MainMenu';
import { GarageMenu } from './components/menus/GarageMenu';
import { LeaderboardMenu } from './components/menus/LeaderboardMenu';
import { SettingsMenu } from './components/menus/SettingsMenu';
import { PostRaceModal } from './components/menus/PostRaceModal';
import { PauseModal } from './components/menus/PauseModal';
import { LoadingScreen } from './components/menus/LoadingScreen';
import { ModeSelectModal } from './components/menus/ModeSelectModal';
import { MultiplayerModal } from './components/menus/MultiplayerModal';
import { playUiClick, stopStartupIntroSound } from './game/soundEffects';
import { radioPlayer } from './game/radioStations';
import { useGameStore } from './store/gameStore';

export function App() {
  const screen = useGameStore((s) => s.screen);
  const setScreen = useGameStore((s) => s.setScreen);
  const setPendingInviteRoom = useGameStore((s) => s.setPendingInviteRoom);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  useEffect(() => {
    preloadDefaultAssets();

    // Detect shareable P2P room invite link (?room=4829)
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setPendingInviteRoom(roomParam.replace(/\D/g, '').slice(0, 6));
      setScreen('multiplayer');
    }

    // Global crisp racing UI click SFX on every button press
    const onGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button')) {
        playUiClick();
      }
    };
    document.addEventListener('click', onGlobalClick, true);
    return () => document.removeEventListener('click', onGlobalClick, true);
  }, [setPendingInviteRoom, setScreen]);

  const handleLoadingComplete = useCallback(() => {
    setIsInitialLoading(false);
    stopStartupIntroSound();
    if (useGameStore.getState().settings.soundEnabled) {
      radioPlayer.playStation(0, true);
    }
  }, []);

  return (
    <main className="fixed inset-0 w-full h-full overflow-hidden bg-veloster-navy">
      {/* Single Persistent 3D WebGL Canvas (zero context recreation between Menu & Race) */}
      <div className="absolute inset-0 z-0">
        <GameCanvas />
      </div>

      {/* Subtle Vignette for Urban Racing Contrast */}
      <div className="pointer-events-none fixed inset-0 z-10 bg-gradient-to-t from-veloster-navy/65 via-transparent to-veloster-navy/35" />

      {/* Initial Splash / Loading Screen */}
      {isInitialLoading && <LoadingScreen onComplete={handleLoadingComplete} />}

      {/* UI / HUD Layer */}
      {!isInitialLoading && screen === 'menu' && <MainMenu />}
      {!isInitialLoading && screen === 'mode-select' && <ModeSelectModal />}
      {!isInitialLoading && screen === 'multiplayer' && <MultiplayerModal />}
      {screen === 'garage' && <GarageMenu />}
      {screen === 'leaderboard' && <LeaderboardMenu />}
      {screen === 'settings' && <SettingsMenu />}
      {screen === 'racing' && (
        <>
          <RaceHud />
          <RaceCountdown />
          <PauseModal />
        </>
      )}
      {screen === 'finished' && (
        <>
          <RaceHud />
          <PostRaceModal />
        </>
      )}
    </main>
  );
}

export default App;
