import {
  BoardState,
  PlayerMark,
  RoundOutcome,
  StarterPreference,
} from '../game/rules';

export interface SessionScores {
  X: number;
  O: number;
  draws: number;
}

export type RoomPhase =
  | 'waiting'
  | 'playing'
  | 'round_end'
  | 'abandoned';

export interface PlayerPresence {
  joined: boolean;
  connected: boolean;
  reconnectDeadline: number | null;
}

export interface RoomPublicState {
  roomCode: string;
  phase: RoomPhase;
  board: BoardState;
  currentTurn: PlayerMark;
  roundNumber: number;
  roundId: string;
  starterPreference: StarterPreference;
  outcome: RoundOutcome;
  scores: SessionScores;
  players: {
    X: PlayerPresence;
    O: PlayerPresence;
  };
  rematchVotes: PlayerMark[];
  restartVotes: PlayerMark[];
  abandonedReason: string | null;
}

export interface RTCSignalPayload {
  kind: 'offer' | 'answer' | 'ice';
  data: unknown;
}

export type ClientToServerMessage =
  | {
      type: 'room:create';
      starterPreference?: StarterPreference;
    }
  | {
      type: 'room:join';
      roomCode: string;
    }
  | {
      type: 'room:reconnect';
      roomCode: string;
      playerToken: string;
    }
  | {
      type: 'room:leave';
      roomCode: string;
    }
  | {
      type: 'game:move';
      roomCode: string;
      roundId: string;
      seq: number;
      cellIndex: number;
    }
  | {
      type: 'game:rematch';
      roomCode: string;
    }
  | {
      type: 'game:restart_round';
      roomCode: string;
    }
  | {
      type: 'game:reset_scores';
      roomCode: string;
    }
  | {
      type: 'rtc:signal';
      roomCode: string;
      signal: RTCSignalPayload;
    };

export type ServerToClientMessage =
  | {
      type: 'room:joined';
      yourMark: PlayerMark;
      playerToken: string;
      state: RoomPublicState;
    }
  | {
      type: 'room:state';
      state: RoomPublicState;
    }
  | {
      type: 'room:error';
      code:
        | 'INVALID_ROOM_CODE'
        | 'ROOM_NOT_FOUND'
        | 'ROOM_FULL'
        | 'ROOM_ABANDONED'
        | 'INVALID_MOVE'
        | 'INVALID_MESSAGE'
        | 'UNAUTHORIZED';
      message: string;
    }
  | {
      type: 'rtc:signal';
      fromMark: PlayerMark;
      signal: RTCSignalPayload;
    };

export type PeerDataMessage =
  | {
      type: 'p2p:move';
      roundId: string;
      seq: number;
      cellIndex: number;
    }
  | {
      type: 'p2p:ping';
      ts: number;
    };

export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidRoomCodeFormat(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}
