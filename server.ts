import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import {
  BoardState,
  PlayerMark,
  RoundOutcome,
  StarterPreference,
  applyMove,
  countMoves,
  createEmptyBoard,
  resolveStarter,
  validateMove,
} from './src/game/rules';
import {
  ClientToServerMessage,
  PlayerPresence,
  RoomPhase,
  RoomPublicState,
  ServerToClientMessage,
  SessionScores,
  isValidRoomCodeFormat,
  normalizeRoomCode,
} from './src/network/protocol';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const RECONNECT_GRACE_MS = 30_000;
const ROOM_IDLE_TTL_MS = 1000 * 60 * 60; // 1 hour max idle

interface PlayerSlot {
  token: string;
  ws: WebSocket | null;
  connected: boolean;
  reconnectTimer: NodeJS.Timeout | null;
  reconnectDeadline: number | null;
}

interface RoomRecord {
  code: string;
  phase: RoomPhase;
  board: BoardState;
  currentTurn: PlayerMark;
  roundNumber: number;
  roundId: string;
  starterPreference: StarterPreference;
  outcome: RoundOutcome;
  scores: SessionScores;
  players: {
    X: PlayerSlot | null;
    O: PlayerSlot | null;
  };
  rematchVotes: Set<PlayerMark>;
  restartVotes: Set<PlayerMark>;
  abandonedReason: string | null;
  lastActivityAt: number;
}

interface SocketContext {
  roomCode: string | null;
  mark: PlayerMark | null;
}

const rooms = new Map<string, RoomRecord>();
const socketContexts = new WeakMap<WebSocket, SocketContext>();

function generateRoomCode(): string {
  // Omit visually ambiguous chars (0, O, 1, I, L)
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function generateToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

function generateRoundId(): string {
  return crypto.randomBytes(8).toString('hex');
}

function toPresence(slot: PlayerSlot | null): PlayerPresence {
  if (!slot) {
    return { joined: false, connected: false, reconnectDeadline: null };
  }
  return {
    joined: true,
    connected: slot.connected,
    reconnectDeadline: slot.reconnectDeadline,
  };
}

function toPublicState(room: RoomRecord): RoomPublicState {
  return {
    roomCode: room.code,
    phase: room.phase,
    board: room.board,
    currentTurn: room.currentTurn,
    roundNumber: room.roundNumber,
    roundId: room.roundId,
    starterPreference: room.starterPreference,
    outcome: room.outcome,
    scores: { ...room.scores },
    players: {
      X: toPresence(room.players.X),
      O: toPresence(room.players.O),
    },
    rematchVotes: Array.from(room.rematchVotes),
    restartVotes: Array.from(room.restartVotes),
    abandonedReason: room.abandonedReason,
  };
}

function send(ws: WebSocket | null, message: ServerToClientMessage): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(message));
}

function broadcastState(room: RoomRecord): void {
  const payload: ServerToClientMessage = {
    type: 'room:state',
    state: toPublicState(room),
  };
  send(room.players.X?.ws ?? null, payload);
  send(room.players.O?.ws ?? null, payload);
}

function clearSlotTimer(slot: PlayerSlot | null): void {
  if (slot?.reconnectTimer) {
    clearTimeout(slot.reconnectTimer);
    slot.reconnectTimer = null;
  }
  if (slot) {
    slot.reconnectDeadline = null;
  }
}

function cleanupRoom(code: string): void {
  const room = rooms.get(code);
  if (!room) return;
  clearSlotTimer(room.players.X);
  clearSlotTimer(room.players.O);
  rooms.delete(code);
}

function startNewRound(room: RoomRecord, incrementRound: boolean): void {
  if (incrementRound) {
    room.roundNumber += 1;
  }
  room.board = createEmptyBoard();
  room.currentTurn = resolveStarter(room.starterPreference, room.roundNumber);
  room.roundId = generateRoundId();
  room.outcome = { status: 'playing' };
  room.phase = 'playing';
  room.rematchVotes.clear();
  room.restartVotes.clear();
  room.lastActivityAt = Date.now();
}

function detachSocketFromRoom(ws: WebSocket, intentionalLeave: boolean): void {
  const ctx = socketContexts.get(ws);
  if (!ctx || !ctx.roomCode || !ctx.mark) return;

  const room = rooms.get(ctx.roomCode);
  const mark = ctx.mark;
  socketContexts.set(ws, { roomCode: null, mark: null });

  if (!room) return;
  const slot = room.players[mark];
  if (!slot || slot.ws !== ws) return;

  slot.ws = null;
  slot.connected = false;
  room.lastActivityAt = Date.now();

  if (intentionalLeave) {
    clearSlotTimer(slot);
    if (room.phase !== 'abandoned') {
      room.phase = 'abandoned';
      room.abandonedReason = `Player ${mark} left the room.`;
      broadcastState(room);
    }
    return;
  }

  // Unexpected disconnect: start grace timer
  clearSlotTimer(slot);
  slot.reconnectDeadline = Date.now() + RECONNECT_GRACE_MS;
  slot.reconnectTimer = setTimeout(() => {
    const currentRoom = rooms.get(room.code);
    if (!currentRoom) return;
    const currentSlot = currentRoom.players[mark];
    if (!currentSlot || currentSlot.connected) return;

    currentSlot.reconnectDeadline = null;
    currentSlot.reconnectTimer = null;

    if (currentRoom.phase === 'waiting') {
      cleanupRoom(currentRoom.code);
      return;
    }

    if (currentRoom.phase !== 'abandoned') {
      currentRoom.phase = 'abandoned';
      currentRoom.abandonedReason = `Player ${mark} disconnected and did not reconnect in time.`;
      broadcastState(currentRoom);
    }
  }, RECONNECT_GRACE_MS);

  broadcastState(room);
}

function handleMessage(ws: WebSocket, raw: string): void {
  let msg: ClientToServerMessage;
  try {
    msg = JSON.parse(raw) as ClientToServerMessage;
  } catch {
    send(ws, {
      type: 'room:error',
      code: 'INVALID_MESSAGE',
      message: 'Malformed message payload.',
    });
    return;
  }

  if (!msg || typeof msg.type !== 'string') {
    send(ws, {
      type: 'room:error',
      code: 'INVALID_MESSAGE',
      message: 'Missing message type.',
    });
    return;
  }

  switch (msg.type) {
    case 'room:create': {
      detachSocketFromRoom(ws, true);
      const pref: StarterPreference =
        msg.starterPreference === 'O' || msg.starterPreference === 'alternate'
          ? msg.starterPreference
          : 'X';
      const code = generateRoomCode();
      const token = generateToken();
      const room: RoomRecord = {
        code,
        phase: 'waiting',
        board: createEmptyBoard(),
        currentTurn: resolveStarter(pref, 1),
        roundNumber: 1,
        roundId: generateRoundId(),
        starterPreference: pref,
        outcome: { status: 'playing' },
        scores: { X: 0, O: 0, draws: 0 },
        players: {
          X: {
            token,
            ws,
            connected: true,
            reconnectTimer: null,
            reconnectDeadline: null,
          },
          O: null,
        },
        rematchVotes: new Set(),
        restartVotes: new Set(),
        abandonedReason: null,
        lastActivityAt: Date.now(),
      };
      rooms.set(code, room);
      socketContexts.set(ws, { roomCode: code, mark: 'X' });
      send(ws, {
        type: 'room:joined',
        yourMark: 'X',
        playerToken: token,
        state: toPublicState(room),
      });
      return;
    }

    case 'room:join': {
      const code = normalizeRoomCode(typeof msg.roomCode === 'string' ? msg.roomCode : '');
      if (!isValidRoomCodeFormat(code)) {
        send(ws, {
          type: 'room:error',
          code: 'INVALID_ROOM_CODE',
          message: 'Room code must be 6 letters or numbers.',
        });
        return;
      }

      const room = rooms.get(code);
      if (!room) {
        send(ws, {
          type: 'room:error',
          code: 'ROOM_NOT_FOUND',
          message: `Room "${code}" was not found or has expired.`,
        });
        return;
      }

      if (room.phase === 'abandoned') {
        send(ws, {
          type: 'room:error',
          code: 'ROOM_ABANDONED',
          message: room.abandonedReason || 'This match has been abandoned.',
        });
        return;
      }

      if (room.players.O !== null) {
        send(ws, {
          type: 'room:error',
          code: 'ROOM_FULL',
          message: `Room "${code}" already has two players.`,
        });
        return;
      }

      detachSocketFromRoom(ws, true);
      const token = generateToken();
      room.players.O = {
        token,
        ws,
        connected: true,
        reconnectTimer: null,
        reconnectDeadline: null,
      };
      room.phase = 'playing';
      room.lastActivityAt = Date.now();
      socketContexts.set(ws, { roomCode: code, mark: 'O' });

      send(ws, {
        type: 'room:joined',
        yourMark: 'O',
        playerToken: token,
        state: toPublicState(room),
      });
      send(room.players.X?.ws ?? null, {
        type: 'room:state',
        state: toPublicState(room),
      });
      return;
    }

    case 'room:reconnect': {
      const code = normalizeRoomCode(typeof msg.roomCode === 'string' ? msg.roomCode : '');
      const token = typeof msg.playerToken === 'string' ? msg.playerToken : '';
      if (!isValidRoomCodeFormat(code) || !token) {
        send(ws, {
          type: 'room:error',
          code: 'UNAUTHORIZED',
          message: 'Missing room code or session token.',
        });
        return;
      }

      const room = rooms.get(code);
      if (!room) {
        send(ws, {
          type: 'room:error',
          code: 'ROOM_NOT_FOUND',
          message: `Room "${code}" no longer exists.`,
        });
        return;
      }

      if (room.phase === 'abandoned') {
        send(ws, {
          type: 'room:error',
          code: 'ROOM_ABANDONED',
          message: room.abandonedReason || 'This match was abandoned.',
        });
        return;
      }

      let matchedMark: PlayerMark | null = null;
      if (room.players.X?.token === token) matchedMark = 'X';
      else if (room.players.O?.token === token) matchedMark = 'O';

      if (!matchedMark) {
        send(ws, {
          type: 'room:error',
          code: 'UNAUTHORIZED',
          message: 'Session token does not match a player in this room.',
        });
        return;
      }

      const slot = room.players[matchedMark]!;
      if (slot.ws && slot.ws !== ws && slot.ws.readyState === WebSocket.OPEN) {
        // Supersede older socket cleanly
        socketContexts.set(slot.ws, { roomCode: null, mark: null });
        slot.ws.close(4000, 'Session resumed elsewhere');
      }

      clearSlotTimer(slot);
      slot.ws = ws;
      slot.connected = true;
      room.lastActivityAt = Date.now();
      socketContexts.set(ws, { roomCode: code, mark: matchedMark });

      send(ws, {
        type: 'room:joined',
        yourMark: matchedMark,
        playerToken: slot.token,
        state: toPublicState(room),
      });
      broadcastState(room);
      return;
    }

    case 'room:leave': {
      detachSocketFromRoom(ws, true);
      return;
    }

    case 'game:move': {
      const ctx = socketContexts.get(ws);
      if (!ctx?.roomCode || !ctx.mark) {
        send(ws, {
          type: 'room:error',
          code: 'UNAUTHORIZED',
          message: 'You are not in an active room.',
        });
        return;
      }

      const room = rooms.get(ctx.roomCode);
      if (!room || room.code !== normalizeRoomCode(msg.roomCode || '')) {
        send(ws, {
          type: 'room:error',
          code: 'ROOM_NOT_FOUND',
          message: 'Room not found.',
        });
        return;
      }

      if (room.phase !== 'playing') {
        send(ws, {
          type: 'room:error',
          code: 'INVALID_MOVE',
          message: 'The round is not currently active.',
        });
        return;
      }

      if (msg.roundId !== room.roundId) {
        // Stale round ID — re-sync client silently
        send(ws, { type: 'room:state', state: toPublicState(room) });
        return;
      }

      const currentSeq = countMoves(room.board);
      if (msg.seq !== currentSeq) {
        // Idempotent or out-of-sync move: send authoritative state
        send(ws, { type: 'room:state', state: toPublicState(room) });
        return;
      }

      const validation = validateMove(
        room.board,
        msg.cellIndex,
        room.currentTurn,
        ctx.mark
      );
      if (!validation.valid) {
        send(ws, {
          type: 'room:error',
          code: 'INVALID_MOVE',
          message: validation.message,
        });
        send(ws, { type: 'room:state', state: toPublicState(room) });
        return;
      }

      const applied = applyMove(room.board, msg.cellIndex, room.currentTurn);
      room.board = applied.board;
      room.currentTurn = applied.nextTurn;
      room.outcome = applied.outcome;
      room.restartVotes.clear();
      room.lastActivityAt = Date.now();

      if (applied.outcome.status === 'won') {
        room.phase = 'round_end';
        room.scores[applied.outcome.winner] += 1;
      } else if (applied.outcome.status === 'draw') {
        room.phase = 'round_end';
        room.scores.X += 1;
        room.scores.O += 1;
        room.scores.draws += 1;
      }

      broadcastState(room);
      return;
    }

    case 'game:rematch': {
      const ctx = socketContexts.get(ws);
      if (!ctx?.roomCode || !ctx.mark) return;
      const room = rooms.get(ctx.roomCode);
      if (!room || room.phase !== 'round_end') return;
      if (!room.players.X || !room.players.O) return;

      room.rematchVotes.add(ctx.mark);
      room.lastActivityAt = Date.now();

      if (room.rematchVotes.has('X') && room.rematchVotes.has('O')) {
        startNewRound(room, true);
      }
      broadcastState(room);
      return;
    }

    case 'game:restart_round': {
      const ctx = socketContexts.get(ws);
      if (!ctx?.roomCode || !ctx.mark) return;
      const room = rooms.get(ctx.roomCode);
      if (!room || (room.phase !== 'playing' && room.phase !== 'round_end')) return;

      if (room.phase === 'round_end') {
        room.rematchVotes.add(ctx.mark);
        if (room.rematchVotes.has('X') && room.rematchVotes.has('O')) {
          startNewRound(room, true);
        }
        broadcastState(room);
        return;
      }

      // If no moves have been made yet, don't reset unnecessarily; otherwise require both players to agree
      room.restartVotes.add(ctx.mark);
      room.lastActivityAt = Date.now();
      if (room.restartVotes.has('X') && room.restartVotes.has('O')) {
        startNewRound(room, false);
      }
      broadcastState(room);
      return;
    }

    case 'game:reset_scores': {
      const ctx = socketContexts.get(ws);
      if (!ctx?.roomCode || !ctx.mark) return;
      const room = rooms.get(ctx.roomCode);
      if (!room || room.phase === 'abandoned') return;

      room.scores = { X: 0, O: 0, draws: 0 };
      room.lastActivityAt = Date.now();
      broadcastState(room);
      return;
    }

    case 'rtc:signal': {
      const ctx = socketContexts.get(ws);
      if (!ctx?.roomCode || !ctx.mark) return;
      const room = rooms.get(ctx.roomCode);
      if (!room || room.phase === 'abandoned') return;
      const targetMark: PlayerMark = ctx.mark === 'X' ? 'O' : 'X';
      const targetSlot = room.players[targetMark];
      if (!targetSlot?.ws || targetSlot.ws.readyState !== WebSocket.OPEN) return;

      send(targetSlot.ws, {
        type: 'rtc:signal',
        fromMark: ctx.mark,
        signal: msg.signal,
      });
      return;
    }
  }
}

interface VersionPayload {
  version: string;
  buildId: string;
  builtAt: string;
}

function resolveVersionPayload(): VersionPayload {
  const pkgPath = path.resolve(__dirname, 'package.json');
  let pkgVersion = '1.2.0';
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
      version?: string;
    };
    if (pkg.version) pkgVersion = pkg.version;
  } catch {
    // Fallback to default
  }

  if (process.env.NODE_ENV === 'production') {
    const distVersionPath = path.resolve(__dirname, 'dist', 'version.json');
    try {
      const parsed = JSON.parse(
        fs.readFileSync(distVersionPath, 'utf8')
      ) as Partial<VersionPayload>;
      if (parsed.buildId) {
        return {
          version: parsed.version || pkgVersion,
          buildId: parsed.buildId,
          builtAt: parsed.builtAt || new Date().toISOString(),
        };
      }
    } catch {
      // Fallback if dist/version.json is missing
    }
  }

  return {
    version: pkgVersion,
    buildId: process.env.XO_SAGA_BUILD_ID || 'dev',
    builtAt: process.env.XO_SAGA_BUILT_AT || new Date().toISOString(),
  };
}

async function bootstrap(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    if (!process.env.XO_SAGA_BUILT_AT) {
      process.env.XO_SAGA_BUILT_AT = new Date().toISOString();
    }
    if (!process.env.XO_SAGA_BUILD_ID) {
      process.env.XO_SAGA_BUILD_ID = `dev-${crypto.randomBytes(4).toString('hex')}`;
    }
  }

  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  const sendVersionJson = (_req: express.Request, res: express.Response) => {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, proxy-revalidate'
    );
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json(resolveVersionPayload());
  };

  app.get('/api/version', sendVersionJson);
  app.get('/version.json', sendVersionJson);

  app.get('/api/rooms/:code', (req, res) => {
    const code = normalizeRoomCode(req.params.code || '');
    if (!isValidRoomCodeFormat(code)) {
      res.status(400).json({ ok: false, message: 'Invalid room code format.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ ok: false, message: 'Room not found.' });
      return;
    }
    res.json({
      ok: true,
      phase: room.phase,
      joinable: room.phase === 'waiting' && room.players.O === null,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 16 * 1024,
  });

  server.on('upgrade', (req, socket, head) => {
    try {
      const pathname = new URL(req.url || '/', 'http://localhost').pathname;
      if (pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    socketContexts.set(ws, { roomCode: null, mark: null });

    ws.on('message', (data) => {
      handleMessage(ws, data.toString());
    });

    ws.on('close', () => {
      detachSocketFromRoom(ws, false);
    });

    ws.on('error', () => {
      detachSocketFromRoom(ws, false);
    });
  });

  // Periodic stale room cleanup
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      if (now - room.lastActivityAt > ROOM_IDLE_TTL_MS) {
        cleanupRoom(code);
      }
    }
  }, 60_000).unref();

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'sw.js' ||
            base.startsWith('workbox-') ||
            base === 'registerSW.js' ||
            base === 'manifest.webmanifest' ||
            base === 'version.json' ||
            base === 'index.html'
          ) {
            res.setHeader(
              'Cache-Control',
              'no-store, no-cache, must-revalidate, proxy-revalidate'
            );
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, proxy-revalidate'
      );
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
        ws: {
          server,
          path: '/__vite_hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`XO Saga server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
