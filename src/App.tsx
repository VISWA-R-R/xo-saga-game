import { useCallback, useEffect, useRef, useState } from 'react';
import { CampaignView } from './components/CampaignView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameView } from './components/GameView';
import { Header, HubSection } from './components/Header';
import { HomeMenu, SelectedMode } from './components/HomeMenu';
import { LeaderboardView } from './components/LeaderboardView';
import { LoadingScreen } from './components/LoadingScreen';
import { OnlineLobby } from './components/OnlineLobby';
import { PWAUpdateBanner } from './components/PWAUpdateBanner';
import { WelcomeScreen } from './components/WelcomeScreen';
import { useAuth } from './context/AuthContext';
import { formatUserFacingFirestoreError } from './firebase';
import { BotDifficulty } from './game/bot';
import { CampaignLevel } from './game/campaign';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { OnlineClientSnapshot, OnlineGameClient } from './network/onlineClient';
import { normalizeRoomCode } from './network/protocol';
import { soundEngine } from './utils/sound';

type AppScreen =
  | { kind: 'welcome' }
  | { kind: 'loading'; target: 'hub' | 'online_lobby'; initialRoomCode?: string | null }
  | { kind: 'hub' }
  | { kind: 'campaign' }
  | { kind: 'leaderboard' }
  | { kind: 'local' }
  | { kind: 'bot'; difficulty: BotDifficulty }
  | { kind: 'campaign_stage'; level: CampaignLevel }
  | { kind: 'online_lobby'; initialRoomCode: string | null }
  | { kind: 'online_game' };

const PREFS_KEY = 'xo_saga_prefs_v1';

interface UserPrefs {
  muted: boolean;
  reducedMotion: boolean;
}

function loadPrefs(): UserPrefs {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserPrefs>;
      return {
        muted: Boolean(parsed.muted),
        reducedMotion:
          typeof parsed.reducedMotion === 'boolean'
            ? parsed.reducedMotion
            : Boolean(prefersReduced),
      };
    }
  } catch {
    // Ignore storage issues
  }

  return {
    muted: false,
    reducedMotion: Boolean(prefersReduced),
  };
}

function AppShell() {
  const isOnline = useOnlineStatus();
  const { authReady, sessionMode, loadActiveProfileData, switchAccount } = useAuth();
  const [prefs, setPrefs] = useState<UserPrefs>(() => loadPrefs());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hasActiveMatch, setHasActiveMatch] = useState(false);
  const autoEnteredSignedInRef = useRef(false);

  // Check initial ?room=CODE invite query param
  const [screen, setScreen] = useState<AppScreen>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const room = params.get('room');
      if (room && normalizeRoomCode(room).length > 0) {
        return { kind: 'online_lobby', initialRoomCode: normalizeRoomCode(room) };
      }
    }
    return { kind: 'welcome' };
  });

  const onlineClientRef = useRef<OnlineGameClient | null>(null);
  if (!onlineClientRef.current) {
    onlineClientRef.current = new OnlineGameClient();
  }
  const onlineClient = onlineClientRef.current;

  const [onlineSnapshot, setOnlineSnapshot] = useState<OnlineClientSnapshot>(() =>
    onlineClient.getSnapshot()
  );

  useEffect(() => {
    return onlineClient.subscribe((next) => {
      setOnlineSnapshot(next);
    });
  }, [onlineClient]);

  // Apply dark theme, sound mute, and reduced-motion preferences
  useEffect(() => {
    soundEngine.setMuted(prefs.muted);
    const root = document.documentElement;
    root.classList.add('dark');
    root.classList.toggle('reduce-motion', prefs.reducedMotion);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore
    }
  }, [prefs]);

  const runProfileLoad = useCallback(
    async (
      target: 'hub' | 'online_lobby' = 'hub',
      initialRoomCode: string | null = null
    ) => {
      setLoadError(null);
      setScreen({ kind: 'loading', target, initialRoomCode });

      const minDelayMs = prefs.reducedMotion ? 150 : 620;
      const delayPromise = new Promise<void>((resolve) => {
        window.setTimeout(resolve, minDelayMs);
      });

      try {
        await Promise.all([loadActiveProfileData(), delayPromise]);
        if (target === 'online_lobby') {
          setScreen({ kind: 'online_lobby', initialRoomCode });
        } else {
          setScreen({ kind: 'hub' });
        }
      } catch (err) {
        setLoadError(
          formatUserFacingFirestoreError(
            err,
            'Unable to load player profile. You can retry or continue to the Game Hub.'
          ).message
        );
      }
    },
    [loadActiveProfileData, prefs.reducedMotion]
  );

  // Restore already-signed-in Firebase user session cleanly on initial load
  useEffect(() => {
    if (!authReady || autoEnteredSignedInRef.current) return;
    if (sessionMode === 'signed_in' && screen.kind === 'welcome') {
      autoEnteredSignedInRef.current = true;
      if (!isOnline) {
        setScreen({ kind: 'hub' });
      } else {
        void runProfileLoad('hub');
      }
    }
  }, [authReady, isOnline, runProfileLoad, screen.kind, sessionMode]);

  // Automatically enter online_game once roomState is acquired while in lobby
  useEffect(() => {
    if (onlineSnapshot.roomState && screen.kind === 'online_lobby') {
      setScreen({ kind: 'online_game' });
    }
  }, [onlineSnapshot.roomState, screen.kind]);

  const cleanupOnlineIfNeeded = useCallback(() => {
    if (screen.kind === 'online_game' || screen.kind === 'online_lobby') {
      onlineClient.leaveRoom();
      if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, [onlineClient, screen.kind]);

  const handleAuthComplete = (enteredMode: 'guest' | 'signed_in') => {
    // Offline guest selection requires no loading screen — open Game Hub immediately
    if (!isOnline && enteredMode === 'guest') {
      setLoadError(null);
      setScreen({ kind: 'hub' });
      return;
    }
    void runProfileLoad('hub');
  };

  const handleContinueAnyway = () => {
    setLoadError(null);
    if (screen.kind === 'loading' && screen.target === 'online_lobby') {
      setScreen({
        kind: 'online_lobby',
        initialRoomCode: screen.initialRoomCode ?? null,
      });
    } else {
      setScreen({ kind: 'hub' });
    }
  };

  const handleGoHub = () => {
    cleanupOnlineIfNeeded();
    setScreen({ kind: 'hub' });
  };

  const handleNavigate = (section: HubSection) => {
    cleanupOnlineIfNeeded();
    setScreen({ kind: section });
  };

  const handleSwitchAccount = async () => {
    cleanupOnlineIfNeeded();
    await switchAccount();
    autoEnteredSignedInRef.current = false;
    setLoadError(null);
    setScreen({ kind: 'welcome' });
  };

  const handleSelectMode = (selected: SelectedMode) => {
    if (selected.kind === 'local') {
      setScreen({ kind: 'local' });
    } else if (selected.kind === 'bot') {
      setScreen({ kind: 'bot', difficulty: selected.difficulty });
    } else {
      setScreen({ kind: 'online_lobby', initialRoomCode: null });
    }
  };

  const handleNewOnlineRoom = () => {
    onlineClient.leaveRoom();
    setScreen({ kind: 'online_lobby', initialRoomCode: null });
  };

  // Welcome screen before entering the Hub
  if (screen.kind === 'welcome') {
    return (
      <WelcomeScreen
        isOnline={isOnline}
        onAuthComplete={handleAuthComplete}
      />
    );
  }

  // Brief loading screen (with Retry & Continue fallback if profile fetch fails)
  if (screen.kind === 'loading') {
    return (
      <LoadingScreen
        statusMessage={
          sessionMode === 'signed_in'
            ? 'Loading your XO Saga account and Championship progress...'
            : 'Preparing your Game Hub...'
        }
        errorMessage={loadError}
        onRetry={() =>
          void runProfileLoad(screen.target, screen.initialRoomCode ?? null)
        }
        onContinueAnyway={handleContinueAnyway}
      />
    );
  }

  const activeNav: HubSection | 'playing' =
    screen.kind === 'hub'
      ? 'hub'
      : screen.kind === 'campaign'
        ? 'campaign'
        : screen.kind === 'leaderboard'
          ? 'leaderboard'
          : 'playing';

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0D11] text-[#F4F6FA]">
      <PWAUpdateBanner hasActiveMatch={hasActiveMatch} />
      <Header
        isOnline={isOnline}
        muted={prefs.muted}
        onToggleMute={() => setPrefs((p) => ({ ...p, muted: !p.muted }))}
        reducedMotion={prefs.reducedMotion}
        onToggleReducedMotion={() =>
          setPrefs((p) => ({ ...p, reducedMotion: !p.reducedMotion }))
        }
        activeNav={activeNav}
        hasActiveMatch={hasActiveMatch}
        onNavigate={handleNavigate}
        onSwitchAccount={() => void handleSwitchAccount()}
      />

      <div className="flex-1">
        {screen.kind === 'hub' && (
          <HomeMenu
            isOnline={isOnline}
            onSelectMode={handleSelectMode}
            onOpenCampaign={() => setScreen({ kind: 'campaign' })}
            onOpenLeaderboard={() => setScreen({ kind: 'leaderboard' })}
          />
        )}

        {screen.kind === 'campaign' && (
          <CampaignView
            onBackToHub={handleGoHub}
            onStartLevel={(level) =>
              setScreen({ kind: 'campaign_stage', level })
            }
          />
        )}

        {screen.kind === 'leaderboard' && (
          <LeaderboardView
            isOnline={isOnline}
            onBackToHub={handleGoHub}
            onGoSignIn={() => void handleSwitchAccount()}
          />
        )}

        {screen.kind === 'online_lobby' && (
          <OnlineLobby
            client={onlineClient}
            snapshot={onlineSnapshot}
            isOnline={isOnline}
            initialRoomCode={screen.initialRoomCode}
            onBackToMenu={handleGoHub}
          />
        )}

        {(screen.kind === 'local' ||
          screen.kind === 'bot' ||
          screen.kind === 'campaign_stage' ||
          screen.kind === 'online_game') && (
          <GameView
            key={
              screen.kind === 'bot'
                ? `bot-${screen.difficulty}`
                : screen.kind === 'campaign_stage'
                  ? `campaign-${screen.level.level}`
                  : screen.kind === 'online_game'
                    ? `online-${onlineSnapshot.roomState?.roomCode ?? 'room'}`
                    : 'local'
            }
            mode={
              screen.kind === 'local'
                ? { kind: 'local' }
                : screen.kind === 'bot'
                  ? { kind: 'bot', difficulty: screen.difficulty }
                  : screen.kind === 'campaign_stage'
                    ? { kind: 'campaign', level: screen.level }
                    : { kind: 'online' }
            }
            onlineClient={onlineClient}
            onlineSnapshot={onlineSnapshot}
            isOnline={isOnline}
            onReturnToMenu={handleGoHub}
            onStartNewOnlineRoom={handleNewOnlineRoom}
            onBackToCampaign={() => setScreen({ kind: 'campaign' })}
            onAdvanceCampaignLevel={(nextLevel) =>
              setScreen({ kind: 'campaign_stage', level: nextLevel })
            }
            onActiveMatchChange={setHasActiveMatch}
          />
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
