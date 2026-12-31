export interface RouteWaypoint {
  x: number;
  z: number;
  radius: number;
  label?: string;
}

export interface CityRoute {
  cityId: string;
  name: string;
  startPosition: [number, number, number];
  /** Initial yaw in radians (0 = facing -Z) */
  startHeading: number;
  waypoints: RouteWaypoint[];
}

/**
 * Curated point-to-point routes (no laps, no invisible walls).
 * Routes weave through the central GLB city avenues and seamlessly flow
 * into the surrounding procedural boulevard grid.
 */
export const CITY_ROUTES: Record<string, CityRoute> = {
  'new-york-neon-crossroads': {
    cityId: 'new-york-neon-crossroads',
    name: 'Midtown Midnight Sprint',
    startPosition: [0, 0, 220],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 95, radius: 22, label: 'Times Entry' },
      { x: 0, z: -60, radius: 22, label: 'Neon Crossroads' },
      { x: 140, z: -180, radius: 24, label: 'East Avenue' },
      { x: 280, z: -320, radius: 24, label: 'Harbor Overpass' },
      { x: 140, z: -480, radius: 24, label: 'North Boulevard' },
      { x: -120, z: -520, radius: 24, label: 'Skyline Straight' },
      { x: -280, z: -360, radius: 24, label: 'Westside Sweep' },
      { x: -280, z: -120, radius: 26, label: 'CHEGADA' },
    ],
  },
  'miami-beach-deco-drive': {
    cityId: 'miami-beach-deco-drive',
    name: 'Ocean Sunset Express',
    startPosition: [0, 0, 240],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 100, radius: 22, label: 'Deco Entry' },
      { x: 180, z: 0, radius: 24, label: 'Palm Curve' },
      { x: 280, z: -180, radius: 24, label: 'Bayfront Straight' },
      { x: 160, z: -360, radius: 24, label: 'Sunset Strip' },
      { x: -100, z: -420, radius: 24, label: 'Marina Run' },
      { x: -280, z: -260, radius: 24, label: 'South Beach Turn' },
      { x: -240, z: -40, radius: 26, label: 'CHEGADA' },
    ],
  },
  'chicago-loop': {
    cityId: 'chicago-loop',
    name: 'Elevated Loop Dash',
    startPosition: [0, 0, 250],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 110, radius: 22, label: 'South Loop' },
      { x: 0, z: -120, radius: 22, label: 'Downtown Core' },
      { x: 200, z: -220, radius: 24, label: 'Lakefront Drive' },
      { x: 320, z: -400, radius: 24, label: 'Pier Sprint' },
      { x: 80, z: -540, radius: 24, label: 'North Bridge' },
      { x: -220, z: -460, radius: 24, label: 'River Bend' },
      { x: -260, z: -200, radius: 26, label: 'CHEGADA' },
    ],
  },
  'los-angeles-palm-boulevard': {
    cityId: 'los-angeles-palm-boulevard',
    name: 'Palm Boulevard Rush',
    startPosition: [0, 0, 260],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 110, radius: 22, label: 'Boulevard Gate' },
      { x: 220, z: 20, radius: 24, label: 'Hollywood Turn' },
      { x: 340, z: -180, radius: 24, label: 'Sunset Canyon' },
      { x: 180, z: -380, radius: 24, label: 'Beverly Straight' },
      { x: -120, z: -460, radius: 24, label: 'Coastline Run' },
      { x: -320, z: -280, radius: 24, label: 'Santa Monica' },
      { x: -240, z: -40, radius: 26, label: 'CHEGADA' },
    ],
  },
  'las-vegas-desert-strip': {
    cityId: 'las-vegas-desert-strip',
    name: 'Vegas Neon Top-Speed',
    startPosition: [0, 0, 280],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 120, radius: 22, label: 'South Strip' },
      { x: 0, z: -140, radius: 24, label: 'Casino Row' },
      { x: 220, z: -260, radius: 24, label: 'Desert Highway' },
      { x: 340, z: -460, radius: 24, label: 'Mirage Bend' },
      { x: 60, z: -600, radius: 24, label: 'Fremont Run' },
      { x: -240, z: -480, radius: 24, label: 'Neon Return' },
      { x: -240, z: -200, radius: 26, label: 'CHEGADA' },
    ],
  },
  'seattle-waterfront': {
    cityId: 'seattle-waterfront',
    name: 'Waterfront Midnight Run',
    startPosition: [0, 0, 250],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 110, radius: 22, label: 'Harbor Start' },
      { x: 180, z: -20, radius: 24, label: 'Pier Avenue' },
      { x: 280, z: -220, radius: 24, label: 'Bayshore Sweep' },
      { x: 120, z: -420, radius: 24, label: 'Needle View' },
      { x: -140, z: -480, radius: 24, label: 'Rain Express' },
      { x: -300, z: -280, radius: 24, label: 'Dockside Turn' },
      { x: -220, z: -60, radius: 26, label: 'CHEGADA' },
    ],
  },
};

export function getRouteForCity(cityId: string): CityRoute {
  return CITY_ROUTES[cityId] ?? CITY_ROUTES['new-york-neon-crossroads'];
}

/** Distance from point (px, pz) to line segment AB in XZ plane */
export function distanceToSegmentXZ(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const apx = px - ax;
  const apz = pz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-4) return Math.hypot(apx, apz);
  const t = Math.max(0, Math.min(1, (apx * abx + apz * abz) / lenSq));
  const cx = ax + t * abx;
  const cz = az + t * abz;
  return Math.hypot(px - cx, pz - cz);
}

/** Remaining route distance in meters from player's current position to the final finish waypoint */
export function computeRemainingRouteDistance(
  px: number,
  pz: number,
  waypoints: RouteWaypoint[],
  currentIdx: number
): number {
  if (currentIdx >= waypoints.length) return 0;
  let total = Math.hypot(waypoints[currentIdx].x - px, waypoints[currentIdx].z - pz);
  for (let i = currentIdx; i < waypoints.length - 1; i++) {
    total += Math.hypot(
      waypoints[i + 1].x - waypoints[i].x,
      waypoints[i + 1].z - waypoints[i].z
    );
  }
  return total;
}
