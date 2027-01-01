import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Link2,
  Mic,
  MicOff,
  Play,
  Radio,
  Users,
  Wifi,
} from 'lucide-react';
import { getCityById } from '../../game/assetsRegistry';
import { p2pManager, type P2PUiState } from '../../lib/p2pMultiplayer';
import { useGameStore } from '../../store/gameStore';

export function MultiplayerModal() {
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const playerName = useGameStore((s) => s.settings.playerName);
  const pendingInviteRoom = useGameStore((s) => s.pendingInviteRoom);
  const setPendingInviteRoom = useGameStore((s) => s.setPendingInviteRoom);
  const startRace = useGameStore((s) => s.startRace);
  const setScreen = useGameStore((s) => s.setScreen);

  const [p2p, setP2P] = useState<P2PUiState>(() => p2pManager.getState());
  const [joinCode, setJoinCode] = useState(() => pendingInviteRoom ?? '');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const city = getCityById(selectedCityId);

  useEffect(() => {
    if (pendingInviteRoom) {
      setJoinCode(pendingInviteRoom);
      setPendingInviteRoom(null);
    }
  }, [pendingInviteRoom, setPendingInviteRoom]);

  useEffect(() => {
    const unsub = p2pManager.subscribe(setP2P);
    p2pManager.setOnRaceStart((cityId) => {
      startRace('p2p', cityId);
    });
    return () => {
      unsub();
    };
  }, [startRace]);

  const handleCopyCode = () => {
    if (!p2p.roomCode) return;
    void navigator.clipboard?.writeText(p2p.roomCode).catch(() => {});
    setCopied('code');
    window.setTimeout(() => setCopied(null), 1800);
  };

  const handleCopyInviteLink = () => {
    if (!p2p.roomCode) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${p2p.roomCode}`;
    void navigator.clipboard?.writeText(url).catch(() => {});
    setCopied('link');
    window.setTimeout(() => setCopied(null), 2000);
  };

  const handleHostLaunch = () => {
    p2pManager.broadcastRaceStart(selectedCityId);
    startRace('p2p', selectedCityId);
  };

  const handleBack = () => {
    p2pManager.disconnect();
    setScreen('mode-select');
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 bg-veloster-navy/75 backdrop-blur-md">
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 short:p-3.5 w-full max-w-lg max-h-[92vh] overflow-y-auto border-sky-400/30 shadow-2xl space-y-4 short:space-y-2.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              onClick={handleBack}
              className="rounded-xl bg-white/5 hover:bg-white/10 p-2 text-white transition"
            >
              <ArrowLeft className="w-4 h-4 text-sky-400" />
            </button>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-400 flex items-center gap-1">
                <Wifi className="w-3 h-3" />
                WebRTC Direto + Chat de Voz
              </div>
              <h2 className="font-display text-base sm:text-xl font-black text-white">
                CORRIDA ONLINE P2P
              </h2>
            </div>
          </div>

          {p2p.micEnabled && (
            <button
              onClick={() => p2pManager.toggleMuteMic()}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 border transition ${
                p2p.micMuted
                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                  : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
              }`}
            >
              {p2p.micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{p2p.micMuted ? 'Mudo' : 'Mic ON'}</span>
            </button>
          )}
        </div>

        {/* Lobby Idle: Create or Join Room */}
        {p2p.status === 'idle' || p2p.status === 'error' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Create Room */}
            <div className="rounded-2xl bg-veloster-navy/85 border border-white/10 p-4 short:p-3 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-display font-bold text-veloster-amber uppercase">
                  Criar Sala (Host)
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Gera um código de 4 dígitos para seu amigo entrar e ativa o microfone.
                </p>
              </div>
              <button
                onClick={() => void p2pManager.createRoom(playerName, selectedVehicleId)}
                className="w-full rounded-xl bg-gradient-to-r from-veloster-orange to-veloster-amber py-2.5 px-4 font-display text-xs font-black uppercase text-veloster-navy shadow-glow hover:brightness-110 transition"
              >
                Criar Sala
              </button>
            </div>

            {/* Join Room */}
            <div className="rounded-2xl bg-veloster-navy/85 border border-white/10 p-4 short:p-3 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-display font-bold text-sky-400 uppercase">
                  Entrar na Sala
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Código (ex: 4829)"
                  className="mt-2 w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-center font-mono text-base font-bold tracking-[0.25em] text-white focus:outline-none focus:border-sky-400"
                />
              </div>
              <button
                onClick={() => void p2pManager.joinRoom(joinCode, playerName, selectedVehicleId)}
                className="w-full rounded-xl bg-sky-500 hover:bg-sky-400 py-2.5 px-4 font-display text-xs font-black uppercase text-veloster-navy transition"
              >
                Conectar
              </button>
            </div>
          </div>
        ) : (
          /* Active Room Status */
          <div className="rounded-2xl bg-veloster-navy/90 border border-sky-400/30 p-4 short:p-3 space-y-3 text-center">
            <div className="flex items-center justify-center gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-slate-400">
                  Código da Sala
                </div>
                <div className="font-mono text-3xl short:text-2xl font-black tracking-[0.25em] text-veloster-gold">
                  {p2p.roomCode}
                </div>
              </div>
              <button
                onClick={handleCopyCode}
                className="rounded-xl bg-white/10 hover:bg-white/20 p-2 text-white transition"
                title="Copiar código"
              >
                {copied === 'code' ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <button
                onClick={handleCopyInviteLink}
                className="rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 px-2.5 py-2 text-sky-300 text-[11px] font-bold flex items-center gap-1 transition"
                title="Copiar link de convite (?room=)"
              >
                {copied === 'link' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
                <span>{copied === 'link' ? 'Link Copiado!' : 'Link'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-slate-200">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                {p2p.status === 'connected'
                  ? `Conectado com ${p2p.opponentName ?? 'Rival Online'}`
                  : p2p.status === 'connecting'
                    ? 'Conectando ao Host...'
                    : 'Aguardando outro corredor entrar...'}
              </span>

              {p2p.voiceActive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 px-3 py-1 text-emerald-300 font-semibold">
                  <Radio className="w-3 h-3 animate-pulse" />
                  Voz P2P Ativa
                </span>
              )}
            </div>

            {p2p.status === 'connected' && p2p.role === 'host' && (
              <button
                onClick={handleHostLaunch}
                className="w-full rounded-xl bg-gradient-to-r from-veloster-orange via-veloster-amber to-veloster-gold py-3 px-5 font-display text-xs sm:text-sm font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-2 shadow-glow hover:brightness-110 transition"
              >
                <Play className="w-4 h-4 fill-veloster-navy" />
                Iniciar Corrida Online ({city.name})
              </button>
            )}

            {p2p.status === 'connected' && p2p.role === 'guest' && (
              <div className="text-xs text-veloster-amber font-semibold animate-pulse">
                Aguardando o Host iniciar a largada...
              </div>
            )}
          </div>
        )}

        {p2p.error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-300 text-center">
            {p2p.error}
          </div>
        )}
      </div>
    </div>
  );
}
