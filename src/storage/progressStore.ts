export interface GuestProfile {
  guestId: string;
  displayName: string;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  completedLevels: number[];
  updatedAt: number;
}

export interface LeaderboardEntryRecord {
  id: string;
  displayName: string;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  completedLevelsCount: number;
  updatedAt: number;
}

const GUEST_PROFILE_KEY = 'xo_saga_guest_profile_v1';
const LOCAL_LEADERBOARD_KEY = 'xo_saga_local_leaderboard_v1';

function createGuestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `guest_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `guest_${Math.random().toString(36).slice(2, 12)}`;
}

export function sanitizeDisplayName(input: string, fallback = 'Guest Player'): string {
  const trimmed = input.trim().replace(/\s+/g, ' ').slice(0, 40);
  return trimmed.length >= 1 ? trimmed : fallback;
}

export function loadGuestProfile(): GuestProfile {
  try {
    const raw = localStorage.getItem(GUEST_PROFILE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<GuestProfile>;
      if (typeof p.guestId === 'string') {
        return {
          guestId: p.guestId,
          displayName: sanitizeDisplayName(p.displayName ?? '', 'Guest Player'),
          points: typeof p.points === 'number' && p.points >= 0 ? p.points : 0,
          wins: typeof p.wins === 'number' && p.wins >= 0 ? p.wins : 0,
          draws: typeof p.draws === 'number' && p.draws >= 0 ? p.draws : 0,
          losses: typeof p.losses === 'number' && p.losses >= 0 ? p.losses : 0,
          completedLevels: Array.isArray(p.completedLevels)
            ? Array.from(
                new Set(
                  p.completedLevels.filter(
                    (n): n is number =>
                      typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 100
                  )
                )
              ).sort((a, b) => a - b)
            : [],
          updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const fresh: GuestProfile = {
    guestId: createGuestId(),
    displayName: 'Guest Player',
    points: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    completedLevels: [],
    updatedAt: Date.now(),
  };
  saveGuestProfile(fresh);
  return fresh;
}

export function saveGuestProfile(profile: GuestProfile): void {
  try {
    localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage write errors
  }
}

export function loadLocalLeaderboard(): LeaderboardEntryRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortLeaderboardEntries(
      parsed.filter(
        (item): item is LeaderboardEntryRecord =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.displayName === 'string' &&
          typeof item.points === 'number'
      )
    );
  } catch {
    return [];
  }
}

export function sortLeaderboardEntries(
  entries: LeaderboardEntryRecord[]
): LeaderboardEntryRecord[] {
  return [...entries].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.completedLevelsCount !== a.completedLevelsCount) {
      return b.completedLevelsCount - a.completedLevelsCount;
    }
    return a.updatedAt - b.updatedAt;
  });
}

export function upsertLocalLeaderboardEntry(
  entry: LeaderboardEntryRecord
): LeaderboardEntryRecord[] {
  const existing = loadLocalLeaderboard();
  const filtered = existing.filter((e) => e.id !== entry.id);
  filtered.push(entry);
  const sorted = sortLeaderboardEntries(filtered).slice(0, 50);
  try {
    localStorage.setItem(LOCAL_LEADERBOARD_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore storage write errors
  }
  return sorted;
}

export function clearLocalLeaderboard(): void {
  try {
    localStorage.removeItem(LOCAL_LEADERBOARD_KEY);
  } catch {
    // Ignore
  }
}
