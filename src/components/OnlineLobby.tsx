import React, { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, PlusCircle, RefreshCw, WifiOff } from 'lucide-react';
import { StarterPreference } from '../game/rules';
import {
  OnlineClientSnapshot,
  OnlineGameClient,
  loadSavedSession,
} from '../network/onlineClient';
import { isValidRoomCodeFormat, normalizeRoomCode } from '../network/protocol';

interface OnlineLobbyProps {
  client: OnlineGameClient;
  snapshot: OnlineClientSnapshot;
  isOnline: boolean;
  initialRoomCode: string | null;
  onBackToMenu: () => void;
}

export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  client,
  snapshot,
  isOnline,
  initialRoomCode,
  onBackToMenu,
}) => {
  const [starterPreference, setStarterPreference] =
    useState<StarterPreference>('X');
  const [roomInput, setRoomInput] = useState<string>(
    initialRoomCode ? normalizeRoomCode(initialRoomCode) : ''
  );
  const [inputError, setInputError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedSession, setSavedSession] = useState(() => loadSavedSession());

  useEffect(() => {
    if (snapshot.roomState || snapshot.error) {
      setIsSubmitting(false);
    }
  }, [snapshot.roomState, snapshot.error]);

  useEffect(() => {
    if (!isOnline) return;
    if (initialRoomCode && !snapshot.roomState && !snapshot.error) {
      const normalized = normalizeRoomCode(initialRoomCode);
      if (isValidRoomCodeFormat(normalized)) {
        setIsSubmitting(true);
        client.joinRoom(normalized);
      } else {
        setInputError('The invite link contains an invalid room code.');
      }
    }
  }, [client, initialRoomCode, isOnline, snapshot.error, snapshot.roomState]);

  const handleCreateRoom = () => {
    if (!isOnline) return;
    setInputError(null);
    client.clearError();
    setIsSubmitting(true);
    client.createRoom(starterPreference);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) return;

    const cleaned = normalizeRoomCode(roomInput);
    if (!cleaned) {
      setInputError('Please enter a 6-character room code to join.');
      return;
    }
    if (!isValidRoomCodeFormat(cleaned)) {
      setInputError(
        'Room codes must be 6 letters or numbers (for example, K4M9P2).'
      );
      return;
    }

    setInputError(null);
    client.clearError();
    setIsSubmitting(true);
    client.joinRoom(cleaned);
  };

  const handleResumeSaved = () => {
    if (!savedSession || !isOnline) return;
    setInputError(null);
    client.clearError();
    setIsSubmitting(true);
    client.reconnectSavedSession(
      savedSession.roomCode,
      savedSession.playerToken
    );
  };

  return (
    <main className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToMenu}
          className="inline-flex items-center gap-2 rounded-lg border border-[#262E3E] bg-[#131720] px-3.5 py-2 text-sm font-medium text-zinc-200 hover:bg-[#1B2130] transition-colors min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Return to Game Hub</span>
        </button>
      </div>

      <section>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
          Online Multiplayer
        </h1>
        <p className="mt-1.5 text-sm text-zinc-300">
          Create a private room and share the link, or enter a friend&apos;s
          6-character room code. Connects peer-to-peer with automatic server
          relay fallback.
        </p>
      </section>

      {!isOnline && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200"
        >
          <WifiOff className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-white">No Internet Connection</p>
            <p className="mt-0.5 text-xs sm:text-sm">
              Online multiplayer requires a network connection. Return to the
              Game Hub to play Local Two-Player, Bot, or Campaign modes offline.
            </p>
          </div>
        </div>
      )}

      {snapshot.error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <p className="font-semibold text-white">Unable to connect to room</p>
          <p className="mt-0.5">{snapshot.error.message}</p>
        </div>
      )}

      {savedSession && !snapshot.roomState && isOnline && (
        <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#262E3E] bg-[#131720] p-4">
          <div>
            <p className="text-sm font-semibold text-white">
              Previous match found ({savedSession.roomCode})
            </p>
            <p className="text-xs text-zinc-400">
              Try reconnecting if your match is still active.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleResumeSaved}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-100 min-h-[40px]"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reconnect</span>
            </button>
            <button
              type="button"
              onClick={() => setSavedSession(null)}
              className="rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-[#1B2130] min-h-[40px]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Create Room */}
        <section className="flex flex-col justify-between rounded-2xl border border-[#232936] bg-[#131720] p-6">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Create a Room
            </h2>
            <p className="mt-1 text-sm text-zinc-300">
              You play as X Team. Choose who moves first in Round 1.
            </p>

            <div className="mt-4">
              <span className="block text-xs font-semibold text-zinc-300">
                Who starts?
              </span>
              <div
                role="group"
                aria-label="Starting player preference"
                className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl bg-[#0D1017] p-1 border border-[#212736]"
              >
                {(
                  [
                    { value: 'X', label: 'You (X)' },
                    { value: 'O', label: 'Guest (O)' },
                    { value: 'alternate', label: 'Alternate' },
                  ] as const
                ).map((opt) => {
                  const active = starterPreference === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStarterPreference(opt.value)}
                      className={`rounded-lg px-2 py-2 text-xs font-bold transition-colors min-h-[38px] whitespace-nowrap ${
                        active
                          ? 'bg-white text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!isOnline || isSubmitting}
            onClick={handleCreateRoom}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-zinc-950 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition-all min-h-[44px]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Creating room...</span>
              </>
            ) : (
              <>
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>Create New Room</span>
              </>
            )}
          </button>
        </section>

        {/* Join Room */}
        <section className="flex flex-col justify-between rounded-2xl border border-[#232936] bg-[#131720] p-6">
          <form
            onSubmit={handleJoinSubmit}
            noValidate
            className="flex flex-col h-full justify-between"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Join a Room
              </h2>
              <p className="mt-1 text-sm text-zinc-300">
                Enter the 6-character code shared by the host. You will play as
                O Team.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="room-code-input"
                  className="block text-xs font-semibold text-zinc-300"
                >
                  Room Code
                </label>
                <input
                  id="room-code-input"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  maxLength={6}
                  placeholder="e.g. K4M9P2"
                  value={roomInput}
                  onChange={(e) => {
                    setRoomInput(normalizeRoomCode(e.target.value));
                    if (inputError) setInputError(null);
                  }}
                  aria-invalid={Boolean(inputError)}
                  aria-describedby={inputError ? 'room-code-error' : undefined}
                  className="mt-2 w-full rounded-xl border border-[#2F374A] bg-[#0D1017] px-4 py-3 font-mono-nums text-base font-bold tracking-widest uppercase text-white placeholder:text-zinc-500 placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                />
                {inputError && (
                  <p
                    id="room-code-error"
                    role="alert"
                    className="mt-2 text-xs font-medium text-[#FF6B75]"
                  >
                    {inputError}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={!isOnline || isSubmitting}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#2D3548] bg-[#1A202E] px-4 py-3 text-sm font-bold text-white hover:bg-[#222A3C] disabled:opacity-45 disabled:cursor-not-allowed transition-colors min-h-[44px]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Joining room...</span>
                </>
              ) : (
                <span>Join Room</span>
              )}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
};
