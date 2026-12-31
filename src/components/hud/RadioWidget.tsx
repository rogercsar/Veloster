import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Radio, Volume2, VolumeX } from 'lucide-react';
import { RADIO_STATIONS, radioPlayer } from '../../game/radioStations';

interface RadioWidgetProps {
  compact?: boolean;
}

export function RadioWidget({ compact = false }: RadioWidgetProps) {
  const [state, setState] = useState(() => radioPlayer.getState());

  useEffect(() => {
    return radioPlayer.subscribe(setState);
  }, []);

  const station = RADIO_STATIONS[state.stationIndex];

  return (
    <div
      data-radio-widget
      className={`pointer-events-auto glass-panel rounded-xl flex items-center gap-1.5 sm:gap-2 border-white/10 ${
        compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
      }`}
    >
      <button
        onClick={() => radioPlayer.toggle()}
        title={state.isPlaying ? 'Pausar Rádio' : 'Ligar Rádio Online'}
        className={`p-1 rounded-lg transition ${
          state.isPlaying
            ? 'bg-veloster-amber/25 text-veloster-amber'
            : 'bg-white/5 text-slate-300 hover:text-white'
        }`}
      >
        {state.isPlaying ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
      </button>

      <button
        onClick={() => radioPlayer.prev()}
        aria-label="Estação anterior"
        className="p-0.5 text-slate-400 hover:text-white transition"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>

      <div className="min-w-[84px] sm:min-w-[116px] text-center leading-tight">
        <div className="flex items-center justify-center gap-1 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-400">
          <Radio
            className={`w-2.5 h-2.5 ${state.isPlaying ? 'animate-pulse' : ''}`}
            style={{ color: station.accent }}
          />
          <span className="truncate">
            {state.isLoading
              ? 'Sintonizando...'
              : state.error
                ? state.error
                : state.isPlaying
                  ? station.genre
                  : 'Rádio OFF'}
          </span>
        </div>
        <div className="text-[10px] sm:text-xs font-display font-bold text-white truncate">
          {station.name}
        </div>
      </div>

      <button
        onClick={() => radioPlayer.next()}
        aria-label="Próxima estação"
        className="p-0.5 text-slate-400 hover:text-white transition"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
