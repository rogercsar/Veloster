import Peer, { type DataConnection, type MediaConnection } from 'peerjs';

export type P2PStatus = 'idle' | 'creating' | 'waiting' | 'connecting' | 'connected' | 'error';

export interface RemotePlayerSnapshot {
  connected: boolean;
  name: string;
  vehicleId: string;
  x: number;
  z: number;
  heading: number;
  speed: number;
  steer: number;
  checkpointIdx: number;
  distanceToNext: number;
  finished: boolean;
}

/** High-frequency mutable ref read by RemotePlayerCar & PlayerCar at 60 FPS with 0 React re-renders */
export const remotePlayerRef: RemotePlayerSnapshot = {
  connected: false,
  name: 'Rival Online',
  vehicleId: 'gt-endurance-car',
  x: -4.5,
  z: 205,
  heading: 0,
  speed: 0,
  steer: 0,
  checkpointIdx: 0,
  distanceToNext: 999,
  finished: false,
};

export interface P2PUiState {
  status: P2PStatus;
  role: 'host' | 'guest' | null;
  roomCode: string;
  opponentName: string | null;
  opponentVehicleId: string;
  micEnabled: boolean;
  micMuted: boolean;
  voiceActive: boolean;
  opponentFinishTimeMs: number | null;
  error: string | null;
}

type P2PListener = (state: P2PUiState) => void;
type StartRaceHandler = (cityId: string) => void;

type P2PMessage =
  | { type: 'hello'; name: string; vehicleId: string }
  | { type: 'start'; cityId: string }
  | { type: 'finish'; timeMs: number }
  | {
      type: 'state';
      x: number;
      z: number;
      heading: number;
      speed: number;
      steer: number;
      vehicleId: string;
      checkpointIdx: number;
      distanceToNext: number;
      finished: boolean;
    };

const PEER_PREFIX = 'veloster-p2p-';

class P2PMultiplayerManager {
  private peer: Peer | null = null;
  private dataConn: DataConnection | null = null;
  private mediaConn: MediaConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudioEl: HTMLAudioElement | null = null;
  private listeners = new Set<P2PListener>();
  private onRaceStart: StartRaceHandler | null = null;
  private lastSendMs = 0;

  private uiState: P2PUiState = {
    status: 'idle',
    role: null,
    roomCode: '',
    opponentName: null,
    opponentVehicleId: 'gt-endurance-car',
    micEnabled: false,
    micMuted: false,
    voiceActive: false,
    opponentFinishTimeMs: null,
    error: null,
  };

  getState(): P2PUiState {
    return { ...this.uiState };
  }

  subscribe(fn: P2PListener): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  setOnRaceStart(cb: StartRaceHandler | null): void {
    this.onRaceStart = cb;
  }

  private updateState(partial: Partial<P2PUiState>): void {
    this.uiState = { ...this.uiState, ...partial };
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  private async acquireMicrophone(): Promise<MediaStream | null> {
    if (this.localStream) return this.localStream;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.updateState({ micEnabled: false });
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.localStream = stream;
      this.updateState({ micEnabled: true, micMuted: false });
      return stream;
    } catch {
      this.updateState({ micEnabled: false });
      return null;
    }
  }

  private attachRemoteAudio(stream: MediaStream): void {
    if (!this.remoteAudioEl) {
      this.remoteAudioEl = document.createElement('audio');
      this.remoteAudioEl.autoplay = true;
      this.remoteAudioEl.setAttribute('playsinline', 'true');
    }
    this.remoteAudioEl.srcObject = stream;
    void this.remoteAudioEl.play().catch(() => {});
    this.updateState({ voiceActive: true });
  }

  private bindDataConnection(conn: DataConnection, myName: string, myVehicleId: string): void {
    this.dataConn = conn;

    conn.on('open', () => {
      remotePlayerRef.connected = true;
      this.updateState({ status: 'connected', error: null });
      conn.send({ type: 'hello', name: myName, vehicleId: myVehicleId } satisfies P2PMessage);
    });

    conn.on('data', (raw) => {
      const msg = raw as P2PMessage;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'hello') {
        remotePlayerRef.name = msg.name;
        remotePlayerRef.vehicleId = msg.vehicleId;
        this.updateState({
          opponentName: msg.name,
          opponentVehicleId: msg.vehicleId,
        });
      } else if (msg.type === 'start') {
        this.updateState({ opponentFinishTimeMs: null });
        remotePlayerRef.finished = false;
        this.onRaceStart?.(msg.cityId);
      } else if (msg.type === 'finish') {
        remotePlayerRef.finished = true;
        this.updateState({ opponentFinishTimeMs: msg.timeMs });
      } else if (msg.type === 'state') {
        remotePlayerRef.connected = true;
        remotePlayerRef.x = msg.x;
        remotePlayerRef.z = msg.z;
        remotePlayerRef.heading = msg.heading;
        remotePlayerRef.speed = msg.speed;
        remotePlayerRef.steer = msg.steer;
        remotePlayerRef.vehicleId = msg.vehicleId;
        remotePlayerRef.checkpointIdx = msg.checkpointIdx;
        remotePlayerRef.distanceToNext = msg.distanceToNext;
        remotePlayerRef.finished = msg.finished;
      }
    });

    conn.on('close', () => {
      remotePlayerRef.connected = false;
      this.updateState({
        status: 'waiting',
        opponentName: null,
        voiceActive: false,
      });
    });

    conn.on('error', () => {
      this.updateState({ error: 'Conexão P2P interrompida.' });
    });
  }

  async createRoom(playerName: string, vehicleId: string): Promise<void> {
    this.disconnect();
    const code = String(Math.floor(1000 + Math.random() * 9000));
    this.updateState({
      status: 'creating',
      role: 'host',
      roomCode: code,
      opponentName: null,
      error: null,
    });

    const stream = await this.acquireMicrophone();

    const peer = new Peer(`${PEER_PREFIX}${code}`, { debug: 0 });
    this.peer = peer;

    peer.on('open', () => {
      this.updateState({ status: 'waiting', error: null });
    });

    peer.on('connection', (conn) => {
      this.bindDataConnection(conn, playerName, vehicleId);
    });

    peer.on('call', (call) => {
      this.mediaConn = call;
      call.answer(stream ?? undefined);
      call.on('stream', (remoteStream) => {
        this.attachRemoteAudio(remoteStream);
      });
      call.on('close', () => {
        this.updateState({ voiceActive: false });
      });
    });

    peer.on('error', (err) => {
      this.updateState({
        status: 'error',
        error: err?.message || 'Não foi possível criar a sala P2P.',
      });
    });
  }

  async joinRoom(rawCode: string, playerName: string, vehicleId: string): Promise<void> {
    const cleanCode = rawCode.replace(/\D/g, '').slice(0, 6);
    if (!cleanCode) {
      this.updateState({ error: 'Digite o código da sala (ex: 4829).' });
      return;
    }

    this.disconnect();
    this.updateState({
      status: 'connecting',
      role: 'guest',
      roomCode: cleanCode,
      opponentName: null,
      error: null,
    });

    const stream = await this.acquireMicrophone();

    const peer = new Peer({ debug: 0 });
    this.peer = peer;

    peer.on('open', () => {
      const hostPeerId = `${PEER_PREFIX}${cleanCode}`;
      const conn = peer.connect(hostPeerId, { reliable: false });
      this.bindDataConnection(conn, playerName, vehicleId);

      // Start WebRTC microphone voice call to host
      if (stream) {
        const call = peer.call(hostPeerId, stream);
        this.mediaConn = call;
        call.on('stream', (remoteStream) => {
          this.attachRemoteAudio(remoteStream);
        });
        call.on('close', () => {
          this.updateState({ voiceActive: false });
        });
      }
    });

    peer.on('error', (err) => {
      this.updateState({
        status: 'error',
        error: err?.message || 'Sala não encontrada ou falha P2P.',
      });
    });
  }

  broadcastRaceStart(cityId: string): void {
    this.updateState({ opponentFinishTimeMs: null });
    remotePlayerRef.finished = false;
    if (this.dataConn?.open) {
      this.dataConn.send({ type: 'start', cityId } satisfies P2PMessage);
    }
  }

  sendFinish(timeMs: number): void {
    if (this.dataConn?.open) {
      this.dataConn.send({ type: 'finish', timeMs } satisfies P2PMessage);
    }
  }

  sendTelemetry(packet: Omit<Extract<P2PMessage, { type: 'state' }>, 'type'>): void {
    if (!this.dataConn?.open) return;
    const now = performance.now();
    if (now - this.lastSendMs < 45) return; // ~22 Hz smooth WebRTC sync
    this.lastSendMs = now;
    this.dataConn.send({ type: 'state', ...packet } satisfies P2PMessage);
  }

  toggleMuteMic(): void {
    if (!this.localStream) return;
    const nextMuted = !this.uiState.micMuted;
    this.localStream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    this.updateState({ micMuted: nextMuted });
  }

  disconnect(): void {
    try {
      this.dataConn?.close();
      this.mediaConn?.close();
      this.peer?.destroy();
    } catch {
      // ignore teardown errors
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.remoteAudioEl) {
      this.remoteAudioEl.srcObject = null;
    }
    this.dataConn = null;
    this.mediaConn = null;
    this.peer = null;
    remotePlayerRef.connected = false;
    this.updateState({
      status: 'idle',
      role: null,
      roomCode: '',
      opponentName: null,
      micEnabled: false,
      micMuted: false,
      voiceActive: false,
      error: null,
    });
  }
}

export const p2pManager = new P2PMultiplayerManager();
