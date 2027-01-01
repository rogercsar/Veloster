export interface CarImpactSource {
  x: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
}

/** Shared live car motion ref read by SmashableProps, Traffic & AI rubber-banding every frame */
export const liveCarImpactRef: CarImpactSource = {
  x: 0,
  z: 210,
  vx: 0,
  vz: 0,
  speed: 0,
};

/** Live player checkpoint progress for smooth AI rubber-banding */
export const livePlayerProgressRef = {
  checkpointIdx: 0,
  distanceToNext: 200,
};

/** Global traffic light phase (0 = N-S green / E-W red, 1 = yellow, 2 = N-S red / E-W green) */
export const trafficSignalRef = {
  nsGreen: true,
  ewGreen: false,
  yellow: false,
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
