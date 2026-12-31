import { useMemo } from 'react';
import { getRouteForCity } from '../../game/routes';
import { useGameStore } from '../../store/gameStore';

interface MinimapProps {
  compact?: boolean;
}

export function Minimap({ compact = false }: MinimapProps) {
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const position = useGameStore((s) => s.telemetry.position);
  const heading = useGameStore((s) => s.telemetry.heading);
  const currentCheckpoint = useGameStore((s) => s.telemetry.currentCheckpoint);
  const showMinimap = useGameStore((s) => s.settings.showMinimap);

  const route = useMemo(() => getRouteForCity(selectedCityId), [selectedCityId]);

  if (!showMinimap) return null;

  const size = compact ? 92 : 144;
  const center = size / 2;
  const scale = compact ? 0.14 : 0.2;

  const toMap = (wx: number, wz: number) => ({
    x: center + (wx - position[0]) * scale,
    y: center + (wz - position[2]) * scale,
  });

  const routePoints = [
    toMap(route.startPosition[0], route.startPosition[2]),
    ...route.waypoints.map((wp) => toMap(wp.x, wp.z)),
  ];

  const polylineStr = routePoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const activeWp = route.waypoints[currentCheckpoint];
  const activePos = activeWp ? toMap(activeWp.x, activeWp.z) : null;
  const finishWp = route.waypoints[route.waypoints.length - 1];
  const finishPos = finishWp ? toMap(finishWp.x, finishWp.z) : null;

  const playerDeg = (-heading * 180) / Math.PI;

  return (
    <div className="glass-panel rounded-xl p-1.5 shadow-xl border-white/10">
      <div
        className="relative rounded-lg overflow-hidden bg-[#060c1a] border border-white/10"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} className="block">
          <defs>
            <radialGradient id="radarFade" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0f1c38" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#040814" stopOpacity="0.95" />
            </radialGradient>
          </defs>
          <rect width={size} height={size} fill="url(#radarFade)" />
          <circle cx={center} cy={center} r={size * 0.24} fill="none" stroke="rgba(255,255,255,0.06)" />
          <circle cx={center} cy={center} r={size * 0.44} fill="none" stroke="rgba(255,255,255,0.06)" />

          {/* Planned GPS Route Line */}
          <polyline
            points={polylineStr}
            fill="none"
            stroke="#ff7a18"
            strokeWidth={compact ? 2 : 2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.85"
          />

          {/* Upcoming Checkpoints */}
          {route.waypoints.map((wp, idx) => {
            if (idx < currentCheckpoint) return null;
            const pt = toMap(wp.x, wp.z);
            const isActive = idx === currentCheckpoint;
            const isFinish = idx === route.waypoints.length - 1;
            return (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 4 : isFinish ? 3.5 : 2.2}
                fill={isFinish ? '#eab308' : isActive ? '#ff7a18' : '#94a3b8'}
                stroke="#060c1a"
                strokeWidth="1"
              />
            );
          })}

          {finishPos && (
            <circle
              cx={finishPos.x}
              cy={finishPos.y}
              r={6}
              fill="none"
              stroke="#eab308"
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
          )}

          {activePos && (
            <circle
              cx={activePos.x}
              cy={activePos.y}
              r={7}
              fill="none"
              stroke="#ff7a18"
              strokeWidth="1.2"
              strokeOpacity="0.7"
            />
          )}

          {/* Player Directional Arrow */}
          <g transform={`translate(${center}, ${center}) rotate(${playerDeg})`}>
            <polygon
              points={compact ? '0,-6 4.5,5 0,3 -4.5,5' : '0,-7 5.5,6 0,3.5 -5.5,6'}
              fill="#ffffff"
              stroke="#ff7a18"
              strokeWidth="1"
            />
          </g>
        </svg>

        <div className="absolute bottom-1 left-1.5 right-1.5 flex items-center justify-between text-[8px] font-mono text-slate-400">
          {!compact && <span>GPS</span>}
          <span className="text-veloster-amber font-bold ml-auto">
            {Math.min(currentCheckpoint + 1, route.waypoints.length)}/{route.waypoints.length}
          </span>
        </div>
      </div>
    </div>
  );
}
