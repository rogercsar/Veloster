import { ArrowLeft, Settings } from 'lucide-react';
import { useGameStore, type GraphicsQuality } from '../../store/gameStore';

export function SettingsMenu() {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-3 sm:p-6 bg-veloster-navy/65 backdrop-blur-sm">
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-7 short:p-3.5 w-full max-w-sm sm:max-w-md max-h-[92vh] overflow-y-auto border-white/10 shadow-2xl space-y-4 short:space-y-2.5">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setScreen('menu')}
            className="rounded-xl bg-white/5 hover:bg-white/10 p-2 text-white transition"
          >
            <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5 text-veloster-amber" />
          </button>
          <div>
            <h2 className="font-display text-base sm:text-xl short:text-base font-black text-white flex items-center gap-2">
              <Settings className="w-4 h-4 text-veloster-amber" />
              CONFIGURAÇÕES
            </h2>
            <p className="text-[10px] sm:text-xs text-slate-400">Perfil, gráficos, áudio e controles</p>
          </div>
        </div>

        <div className="space-y-3.5 short:space-y-2">
          {/* Player Name */}
          <div>
            <label className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
              Nome no Ranking / P2P
            </label>
            <input
              type="text"
              maxLength={24}
              value={settings.playerName}
              onChange={(e) => updateSettings({ playerName: e.target.value })}
              className="w-full rounded-xl bg-veloster-navy border border-white/15 px-3 py-2 short:py-1.5 text-xs sm:text-sm text-white focus:outline-none focus:border-veloster-amber"
              placeholder="Seu apelido"
            />
          </div>

          {/* Graphics Quality */}
          <div>
            <label className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
              Qualidade Gráfica 3D
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => updateSettings({ graphicsQuality: q })}
                  className={`py-2 short:py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider border transition ${
                    settings.graphicsQuality === q
                      ? 'bg-veloster-amber/20 border-veloster-amber text-white'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {q === 'low' ? 'Leve' : q === 'medium' ? 'Média' : 'Alta'}
                </button>
              ))}
            </div>
          </div>

          {/* Steering Sensitivity */}
          <div>
            <div className="flex justify-between text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
              <span>Sensibilidade da Direção</span>
              <span className="font-mono text-veloster-gold">
                {settings.steeringSensitivity.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.6"
              max="1.5"
              step="0.05"
              value={settings.steeringSensitivity}
              onChange={(e) =>
                updateSettings({ steeringSensitivity: parseFloat(e.target.value) })
              }
              className="w-full accent-veloster-amber"
            />
          </div>

          {/* Toggles Row (Minimap + Sound) */}
          <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-white/10">
            <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
              <span className="text-xs font-semibold text-white">GPS / Mapa</span>
              <button
                onClick={() => updateSettings({ showMinimap: !settings.showMinimap })}
                className={`w-10 h-5 rounded-full transition relative ${
                  settings.showMinimap ? 'bg-veloster-amber' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                    settings.showMinimap ? 'left-5' : 'left-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
              <span className="text-xs font-semibold text-white">Sons / SFX</span>
              <button
                onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`w-10 h-5 rounded-full transition relative ${
                  settings.soundEnabled ? 'bg-veloster-amber' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                    settings.soundEnabled ? 'left-5' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
