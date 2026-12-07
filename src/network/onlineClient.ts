import {
  PlayerMark,
  StarterPreference,
  applyMove,
  countMoves,
  getOpponentMark,
  validateMove,
} from '../game/rules';
import {
  ClientToServerMessage,
  PeerDataMessage,
  RTCSignalPayload,
  RoomPhase,
  RoomPublicState,
  ServerToClientMessage,
} from './protocol';

export type TransportMode = 'connecting' | 'p2p' | 'relay' | 'reconnecting' | 'disconnected';

export interface OnlineClientSnapshot {
  transport: TransportMode;
  yourMark: PlayerMark | null;
  roomState: RoomPublicState | null;
  error: { code: string; message: string } | null;
}

const SESSION_STORAGE_KEY = 'xo_arena_online_session_v1';

interface StoredSession {
  roomCode: string;
  playerToken: string;
}

function saveSession(session: StoredSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function loadSavedSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.roomCode === 'string' && typeof parsed.playerToken === 'string') {
      return { roomCode: parsed.roomCode, playerToken: parsed.playerToken };
    }
  } catch {
    // Ignore
  }
  return null;
}

type Listener = (snapshot: OnlineClientSnapshot) => void;

export class OnlineGameClient {
  private ws: WebSocket | null = null;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private p2pFallbackTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;
  private intentionallyClosed = false;

  private playerToken: string | null = null;
  private pendingAction: ClientToServerMessage | null = null;
  private listeners = new Set<Listener>();

  private snapshot: OnlineClientSnapshot = {
    transport: 'disconnected',
    yourMark: null,
    roomState: null,
    error: null,
  };

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): OnlineClientSnapshot {
    return this.snapshot;
  }

  private emit(patch: Partial<OnlineClientSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  private getWsUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  private ensureSocket(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.intentionallyClosed = false;
    this.emit({
      transport: this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting',
      error: null,
    });

    const ws = new WebSocket(this.getWsUrl());
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      const roomCode = this.snapshot.roomState?.roomCode;
      if (roomCode && this.playerToken && !this.pendingAction) {
        this.sendToServer({
          type: 'room:reconnect',
          roomCode,
          playerToken: this.playerToken,
        });
      } else if (this.pendingAction) {
        const action = this.pendingAction;
        this.pendingAction = null;
        this.sendToServer(action);
      }
      this.updateTransportLabel();
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as ServerToClientMessage;
        this.handleServerMessage(msg);
      } catch {
        // Ignore malformed server payload
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.teardownPeerConnection();

      if (this.intentionallyClosed) {
        this.emit({ transport: 'disconnected' });
        return;
      }

      const hasActiveRoom =
        this.snapshot.roomState &&
        this.snapshot.roomState.phase !== 'abandoned' &&
        this.playerToken;

      if (hasActiveRoom) {
        this.scheduleReconnect();
      } else {
        this.emit({ transport: 'disconnected' });
      }
    };

    ws.onerror = () => {
      // Handled via onclose
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectAttempt += 1;
    const delay = Math.min(8000, 600 * Math.pow(1.6, this.reconnectAttempt - 1));
    this.emit({ transport: 'reconnecting' });
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.intentionallyClosed) {
        this.ensureSocket();
      }
    }, delay);
  }

  private sendToServer(msg: ClientToServerMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      this.pendingAction = msg;
      this.ensureSocket();
    }
  }

  private updateTransportLabel(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.emit({ transport: this.reconnectTimer !== null ? 'reconnecting' : 'disconnected' });
      return;
    }
    if (this.dc && this.dc.readyState === 'open') {
      this.emit({ transport: 'p2p' });
    } else {
      this.emit({ transport: 'relay' });
    }
  }

  private handleServerMessage(msg: ServerToClientMessage): void {
    switch (msg.type) {
      case 'room:joined': {
        this.playerToken = msg.playerToken;
        saveSession({ roomCode: msg.state.roomCode, playerToken: msg.playerToken });
        this.emit({
          yourMark: msg.yourMark,
          roomState: msg.state,
          error: null,
        });
        this.updateTransportLabel();
        this.maybeStartWebRTC(msg.yourMark, msg.state);
        return;
      }

      case 'room:state': {
        const prev = this.snapshot.roomState;
        this.emit({ roomState: msg.state, error: null });
        if (msg.state.phase === 'abandoned') {
          saveSession(null);
          this.teardownPeerConnection();
        } else if (
          this.snapshot.yourMark &&
          msg.state.players.X.connected &&
          msg.state.players.O.connected &&
          (!prev?.players.O.connected || !prev?.players.X.connected)
        ) {
          this.maybeStartWebRTC(this.snapshot.yourMark, msg.state);
        }
        return;
      }

      case 'room:error': {
        if (
          msg.code === 'ROOM_NOT_FOUND' ||
          msg.code === 'ROOM_ABANDONED' ||
          msg.code === 'UNAUTHORIZED'
        ) {
          saveSession(null);
        }
        this.emit({
          error: { code: msg.code, message: msg.message },
        });
        return;
      }

      case 'rtc:signal': {
        void this.handleRTCSignal(msg.signal);
        return;
      }
    }
  }

  private maybeStartWebRTC(yourMark: PlayerMark, state: RoomPublicState): void {
    if (typeof RTCPeerConnection === 'undefined') return;
    if (!state.players.X.connected || !state.players.O.connected) return;
    if (this.pc) return;

    // Host ('X') creates the offer and DataChannel
    if (yourMark === 'X') {
      this.setupPeerConnection(true);
    }
  }

  private setupPeerConnection(isInitiator: boolean): void {
    if (typeof RTCPeerConnection === 'undefined') return;
    this.teardownPeerConnection();

    try {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      this.pc = pc;

      pc.onicecandidate = (event) => {
        if (event.candidate && this.snapshot.roomState) {
          this.sendToServer({
            type: 'rtc:signal',
            roomCode: this.snapshot.roomState.roomCode,
            signal: { kind: 'ice', data: event.candidate.toJSON() },
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          this.teardownPeerConnection();
          this.updateTransportLabel();
        }
      };

      if (isInitiator) {
        const dc = pc.createDataChannel('xo-moves', { ordered: true });
        this.attachDataChannel(dc);
        void pc
          .createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            if (this.snapshot.roomState) {
              this.sendToServer({
                type: 'rtc:signal',
                roomCode: this.snapshot.roomState.roomCode,
                signal: { kind: 'offer', data: offer },
              });
            }
          })
          .catch(() => {
            // Silently fall back to WebSocket relay
            this.teardownPeerConnection();
            this.updateTransportLabel();
          });
      } else {
        pc.ondatachannel = (event) => {
          this.attachDataChannel(event.channel);
        };
      }

      // If WebRTC doesn't connect quickly (e.g. restrictive NAT), remain cleanly on relay
      this.p2pFallbackTimer = window.setTimeout(() => {
        if (!this.dc || this.dc.readyState !== 'open') {
          this.updateTransportLabel();
        }
      }, 3000);
    } catch {
      this.teardownPeerConnection();
      this.updateTransportLabel();
    }
  }

  private attachDataChannel(dc: RTCDataChannel): void {
    this.dc = dc;
    dc.onopen = () => {
      if (this.p2pFallbackTimer !== null) {
        clearTimeout(this.p2pFallbackTimer);
        this.p2pFallbackTimer = null;
      }
      this.updateTransportLabel();
    };
    dc.onclose = () => {
      this.dc = null;
      this.updateTransportLabel();
    };
    dc.onmessage = (event) => {
      this.handlePeerDataMessage(String(event.data));
    };
  }

  private async handleRTCSignal(signal: RTCSignalPayload): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined') return;

    try {
      if (signal.kind === 'offer') {
        if (!this.pc) {
          this.setupPeerConnection(false);
        }
        if (!this.pc) return;
        await this.pc.setRemoteDescription(
          new RTCSessionDescription(signal.data as RTCSessionDescriptionInit)
        );
        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription(answer);
        if (this.snapshot.roomState) {
          this.sendToServer({
            type: 'rtc:signal',
            roomCode: this.snapshot.roomState.roomCode,
            signal: { kind: 'answer', data: answer },
          });
        }
      } else if (signal.kind === 'answer' && this.pc) {
        await this.pc.setRemoteDescription(
          new RTCSessionDescription(signal.data as RTCSessionDescriptionInit)
        );
      } else if (signal.kind === 'ice' && this.pc && signal.data) {
        await this.pc.addIceCandidate(
          new RTCIceCandidate(signal.data as RTCIceCandidateInit)
        );
      }
    } catch {
      // Fall back smoothly to WebSocket relay
      this.teardownPeerConnection();
      this.updateTransportLabel();
    }
  }

  /**
   * Treat incoming P2P DataChannel messages as untrusted input.
   * Validate roundId, sequence number, turn ownership, and board bounds before applying.
   */
  private handlePeerDataMessage(raw: string): void {
    let msg: PeerDataMessage;
    try {
      msg = JSON.parse(raw) as PeerDataMessage;
    } catch {
      return;
    }
    if (!msg || msg.type !== 'p2p:move') return;

    const state = this.snapshot.roomState;
    const yourMark = this.snapshot.yourMark;
    if (!state || !yourMark || state.phase !== 'playing') return;

    const opponentMark = getOpponentMark(yourMark);
    if (msg.roundId !== state.roundId) return;
    if (msg.seq !== countMoves(state.board)) return;

    const validation = validateMove(
      state.board,
      msg.cellIndex,
      state.currentTurn,
      opponentMark
    );
    if (!validation.valid) {
      // Reject untrusted/out-of-turn peer move
      return;
    }

    const applied = applyMove(state.board, msg.cellIndex, state.currentTurn);
    const nextScores = { ...state.scores };
    let nextPhase: RoomPhase = state.phase;
    if (applied.outcome.status === 'won') {
      nextPhase = 'round_end';
      nextScores[applied.outcome.winner] += 1;
    } else if (applied.outcome.status === 'draw') {
      nextPhase = 'round_end';
      nextScores.X += 1;
      nextScores.O += 1;
      nextScores.draws += 1;
    }

    this.emit({
      roomState: {
        ...state,
        board: applied.board,
        currentTurn: applied.nextTurn,
        outcome: applied.outcome,
        phase: nextPhase,
        scores: nextScores,
      },
    });
  }

  private teardownPeerConnection(): void {
    if (this.p2pFallbackTimer !== null) {
      clearTimeout(this.p2pFallbackTimer);
      this.p2pFallbackTimer = null;
    }
    if (this.dc) {
      try {
        this.dc.close();
      } catch {
        // Ignore
      }
      this.dc = null;
    }
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // Ignore
      }
      this.pc = null;
    }
  }

  // Public commands
  createRoom(starterPreference: StarterPreference = 'X'): void {
    this.emit({ error: null });
    this.sendToServer({ type: 'room:create', starterPreference });
  }

  joinRoom(roomCode: string): void {
    this.emit({ error: null });
    this.sendToServer({ type: 'room:join', roomCode });
  }

  reconnectSavedSession(roomCode: string, playerToken: string): void {
    this.playerToken = playerToken;
    this.emit({ error: null });
    this.sendToServer({ type: 'room:reconnect', roomCode, playerToken });
  }

  sendMove(cellIndex: number): boolean {
    const state = this.snapshot.roomState;
    const yourMark = this.snapshot.yourMark;
    if (!state || !yourMark || state.phase !== 'playing') return false;

    const validation = validateMove(state.board, cellIndex, state.currentTurn, yourMark);
    if (!validation.valid) {
      this.emit({ error: { code: 'INVALID_MOVE', message: validation.message } });
      return false;
    }

    const seq = countMoves(state.board);
    const payload: ClientToServerMessage = {
      type: 'game:move',
      roomCode: state.roomCode,
      roundId: state.roundId,
      seq,
      cellIndex,
    };

    // Send over P2P DataChannel if open for instant delivery
    if (this.dc && this.dc.readyState === 'open') {
      try {
        const p2pMsg: PeerDataMessage = {
          type: 'p2p:move',
          roundId: state.roundId,
          seq,
          cellIndex,
        };
        this.dc.send(JSON.stringify(p2pMsg));
      } catch {
        // Ignore and let server relay deliver
      }
    }

    // Always send to authoritative server to stay synced & handle reconnects
    this.sendToServer(payload);
    return true;
  }

  requestRematch(): void {
    const state = this.snapshot.roomState;
    if (!state) return;
    this.sendToServer({ type: 'game:rematch', roomCode: state.roomCode });
  }

  requestRestartRound(): void {
    const state = this.snapshot.roomState;
    if (!state) return;
    this.sendToServer({ type: 'game:restart_round', roomCode: state.roomCode });
  }

  resetScores(): void {
    const state = this.snapshot.roomState;
    if (!state) return;
    this.sendToServer({ type: 'game:reset_scores', roomCode: state.roomCode });
  }

  clearError(): void {
    this.emit({ error: null });
  }

  leaveRoom(): void {
    const roomCode = this.snapshot.roomState?.roomCode;
    saveSession(null);
    this.playerToken = null;
    this.pendingAction = null;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.teardownPeerConnection();
    if (roomCode && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave', roomCode }));
    }
    this.intentionallyClosed = true;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.emit({
      transport: 'disconnected',
      yourMark: null,
      roomState: null,
      error: null,
    });
  }
}
