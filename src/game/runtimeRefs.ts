export interface CarImpactSource {
  x: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
}

/** Shared live car motion ref read by SmashableProps & traffic cars every frame at 0 React overhead */
export const liveCarImpactRef: CarImpactSource = {
  x: 0,
  z: 210,
  vx: 0,
  vz: 0,
  speed: 0,
};

export interface AiRacerProgress {
  id: string;
  checkpointIdx: number;
  distanceToNext: number;
  finished: boolean;
}

/** Shared live AI progress array read by PlayerCar to compute live race rank */
export const aiProgressRef: { racers: AiRacerProgress[] } = {
  racers: [],
};
