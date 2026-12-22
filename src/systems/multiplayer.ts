import { CREW_BALANCE } from '../data/balance';

export interface PeerPose {
  id: string;
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  updatedAt: number;
}

export interface MultiplayerSnapshot {
  type: 'host_state';
  points: number;
  slackerId: string | null;
  tasksDone: number;
}

/**
 * Optional online team room adapter using Supabase Realtime Broadcast/Presence
 * over native WebSocket (zero bundle dependency). Strictly disabled unless
 * VITE_MULTIPLAYER=1 and Supabase env vars are configured; falls back gracefully
 * to single-player on any connection error.
 */
export class CrewMultiplayerClient {
  private ws?: WebSocket;
  private ref = 0;
  private lastSendAt = 0;
  private heartbeat?: number;
  public readonly peers = new Map<string, PeerPose>();
  public connected = false;
  public isHost = true;

  isEnabled(): boolean {
    return import.meta.env.VITE_MULTIPLAYER === '1'
      && Boolean(import.meta.env.VITE_SUPABASE_URL)
      && Boolean(import.meta.env.VITE_SUPABASE_ANON_KEY);
  }

  connect(roomCode: string, localId: string, localName: string, onHostState?: (snap: MultiplayerSnapshot) => void): boolean {
    if (!this.isEnabled()) return false;
    try {
      const base = String(import.meta.env.VITE_SUPABASE_URL).replace(/^http/, 'ws').replace(/\/$/, '');
      const key = encodeURIComponent(String(import.meta.env.VITE_SUPABASE_ANON_KEY));
      const ws = new WebSocket(`${base}/realtime/v1/websocket?apikey=${key}&vsn=1.0.0`);
      const topic = `realtime:code-crew-${roomCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12)}`;

      ws.addEventListener('open', () => {
        this.connected = true;
        this.sendRaw(topic, 'phx_join', { config: { broadcast: { self: false }, presence: { key: localId } } });
        this.sendRaw(topic, 'broadcast', { event: 'join', payload: { id: localId, name: localName } });
        this.heartbeat = window.setInterval(() => {
          this.sendRaw('phoenix', 'heartbeat', {});
        }, 25_000);
      });

      ws.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as { event?: string; payload?: { event?: string; payload?: Record<string, unknown> } };
          if (msg.event === 'broadcast' && msg.payload?.event === 'pose' && msg.payload.payload) {
            const d = msg.payload.payload;
            const id = String(d.id ?? '');
            if (!id || id === localId) return;
            const x = Number(d.x ?? 0);
            const y = Number(d.y ?? 0);
            const existing = this.peers.get(id);
            if (existing) {
              existing.targetX = x;
              existing.targetY = y;
              existing.updatedAt = performance.now();
            } else {
              this.peers.set(id, { id, name: String(d.name ?? 'PEER').slice(0, 12), x, y, targetX: x, targetY: y, updatedAt: performance.now() });
            }
          } else if (msg.event === 'broadcast' && msg.payload?.event === 'host_state' && msg.payload.payload && !this.isHost) {
            const d = msg.payload.payload;
            onHostState?.({
              type: 'host_state',
              points: Number(d.points ?? 0),
              slackerId: typeof d.slackerId === 'string' ? d.slackerId : null,
              tasksDone: Number(d.tasksDone ?? 0),
            });
          }
        } catch { /* Ignore malformed packets and keep running. */ }
      });

      ws.addEventListener('error', () => this.disconnect());
      ws.addEventListener('close', () => { this.connected = false; });
      this.ws = ws;
      return true;
    } catch {
      this.disconnect();
      return false;
    }
  }

  /** Broadcast local player pose at ~10 Hz max. */
  sendPose(roomCode: string, id: string, name: string, x: number, y: number): void {
    if (!this.connected || !this.ws) return;
    const now = performance.now();
    if (now - this.lastSendAt < 1000 / CREW_BALANCE.multiplayer.syncHz) return;
    this.lastSendAt = now;
    const topic = `realtime:code-crew-${roomCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12)}`;
    this.sendRaw(topic, 'broadcast', { event: 'pose', payload: { id, name, x: Math.round(x), y: Math.round(y) } });
  }

  sendHostState(roomCode: string, snap: MultiplayerSnapshot): void {
    if (!this.connected || !this.ws || !this.isHost) return;
    const topic = `realtime:code-crew-${roomCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12)}`;
    this.sendRaw(topic, 'broadcast', { event: 'host_state', payload: snap });
  }

  /** Smooth interpolation for remote peers between 10 Hz updates. */
  interpolatePeers(alpha = 0.25): PeerPose[] {
    const out: PeerPose[] = [];
    for (const p of this.peers.values()) {
      p.x += (p.targetX - p.x) * alpha;
      p.y += (p.targetY - p.y) * alpha;
      out.push(p);
    }
    return out;
  }

  disconnect(): void {
    if (this.heartbeat !== undefined) {
      window.clearInterval(this.heartbeat);
      this.heartbeat = undefined;
    }
    try { this.ws?.close(); } catch { /* ignore */ }
    this.ws = undefined;
    this.connected = false;
    this.peers.clear();
  }

  private sendRaw(topic: string, event: string, payload: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ref += 1;
    this.ws.send(JSON.stringify({ topic, event, payload, ref: String(this.ref) }));
  }
}
