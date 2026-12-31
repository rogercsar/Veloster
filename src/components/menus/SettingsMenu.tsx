import { ArrowLeft, Settings } from 'lucide-react';
import { useGameStore, type GraphicsQuality } from '../../store/gameStore';

export function SettingsMenu() {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-6 bg-veloster-navy/65 backdrop-blur-sm">
      <div className="glass-panel rounded-3xl p-6 md:p-8 w-full max-w-lg border-white/10 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setScreen('menu')}
            className="rounded-xl bg-white/5 hover:bg-white/10 p-2.5 text-white transition"
          >
            <ArrowLeft className="w-5 h-5 text-veloster-amber" />
          </button>
          <div>
            <h2 className="font-display text-2xl font-black text-white flex items-center gap-2">
              <Settings className="w-5 h-5 text-veloster-amber" />
              CONFIGURAÇÕES
            </h2>
            <p className="text-xs text-slate-400">Perfil do piloto, gráficos e controles</p>
          </div>
        </div>

        <div className="space-y-5">
          {/* Player Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Nome no Ranking
            </label>
            <input
              type="text"
              maxLength={24}
              value={settings.playerName}
              onChange={(e) => updateSettings({ playerName: e.target.value })}
              className="w-full rounded-xl bg-veloster-navy border border-white/15 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-veloster-amber"
              placeholder="Seu apelido"
            />
          </div>

          {/* Graphics Quality */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Qualidade Gráfica 3D
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => updateSettings({ graphicsQuality: q })}
                  className={`py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition ${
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
            <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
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

          {/* Minimap Toggle */}
          <div className="flex items-center justify-between py-2 border-t border-white/10">
            <div>
              <div className="text-sm font-semibold text-white">Exibir GPS / Minimapa</div>
              <div className="text-xs text-slate-400">Mostra o trajeto e direcionais no HUD</div>
            </div>
            <button
              onClick={() => updateSettings({ showMinimap: !settings.showMinimap })}
              className={`w-12 h-6 rounded-full transition relative ${
                settings.showMinimap ? 'bg-veloster-amber' : 'bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                  settings.showMinimap ? 'left-6' : 'left-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
