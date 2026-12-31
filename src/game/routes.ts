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
 * Curated point-to-point urban routes strictly aligned to the open city boulevard grid:
 * - N-S Avenues: x = -280, x = 0, x = 280
 * - E-W Boulevards: z = 0, z = -260, z = -480
 * Every segment follows real open asphalt streets — never cutting through buildings.
 */
export const CITY_ROUTES: Record<string, CityRoute> = {
  'new-york-neon-crossroads': {
    cityId: 'new-york-neon-crossroads',
    name: 'Midtown Midnight Sprint',
    startPosition: [0, 0, 210],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 0, radius: 22, label: 'Times Crossroads' },
      { x: 0, z: -260, radius: 22, label: 'Midtown North' },
      { x: 280, z: -260, radius: 24, label: 'East Avenue' },
      { x: 280, z: -480, radius: 24, label: 'Harbor Turn' },
      { x: 0, z: -480, radius: 24, label: 'North Boulevard' },
      { x: -280, z: -480, radius: 24, label: 'Westside Corner' },
      { x: -280, z: -260, radius: 24, label: 'Hudson Straight' },
      { x: -280, z: -40, radius: 26, label: 'CHEGADA' },
    ],
  },
  'miami-beach-deco-drive': {
    cityId: 'miami-beach-deco-drive',
    name: 'Ocean Sunset Express',
    startPosition: [0, 0, 210],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 0, radius: 22, label: 'Deco Entry' },
      { x: 280, z: 0, radius: 24, label: 'Ocean Drive' },
      { x: 280, z: -260, radius: 24, label: 'Bayfront Run' },
      { x: 280, z: -480, radius: 24, label: 'North Beach' },
      { x: 0, z: -480, radius: 24, label: 'Palm Boulevard' },
      { x: 0, z: -260, radius: 24, label: 'Midtown Return' },
      { x: -280, z: -260, radius: 26, label: 'CHEGADA' },
    ],
  },
  'chicago-loop': {
    cityId: 'chicago-loop',
    name: 'Elevated Loop Dash',
    startPosition: [0, 0, 210],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 0, radius: 22, label: 'South Loop' },
      { x: 0, z: -480, radius: 24, label: 'El Express Straight' },
      { x: 280, z: -480, radius: 24, label: 'Lakefront Corner' },
      { x: 280, z: -260, radius: 24, label: 'Pier Avenue' },
      { x: 280, z: 0, radius: 24, label: 'Downtown East' },
      { x: -280, z: 0, radius: 24, label: 'River Crossing' },
      { x: -280, z: -260, radius: 26, label: 'CHEGADA' },
    ],
  },
  'los-angeles-palm-boulevard': {
    cityId: 'los-angeles-palm-boulevard',
    name: 'Palm Boulevard Rush',
    startPosition: [0, 0, 210],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 0, radius: 22, label: 'Sunset Gate' },
      { x: -280, z: 0, radius: 24, label: 'West Hollywood' },
      { x: -280, z: -260, radius: 24, label: 'Beverly Strip' },
      { x: -280, z: -480, radius: 24, label: 'Hills Overlook' },
      { x: 0, z: -480, radius: 24, label: 'Veloster Sign' },
      { x: 280, z: -480, radius: 24, label: 'Canyon Run' },
      { x: 280, z: -180, radius: 26, label: 'CHEGADA' },
    ],
  },
  'las-vegas-desert-strip': {
    cityId: 'las-vegas-desert-strip',
    name: 'Vegas Neon Top-Speed',
    startPosition: [0, 0, 210],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 0, radius: 22, label: 'Casino Row' },
      { x: 0, z: -260, radius: 24, label: 'Bellagio Strip' },
      { x: 0, z: -480, radius: 24, label: 'Pyramid Straight' },
      { x: 280, z: -480, radius: 24, label: 'Desert Turn' },
      { x: 280, z: 0, radius: 24, label: 'Mirage Boulevard' },
      { x: -280, z: 0, radius: 24, label: 'Fremont Dash' },
      { x: -280, z: -260, radius: 26, label: 'CHEGADA' },
    ],
  },
  'seattle-waterfront': {
    cityId: 'seattle-waterfront',
    name: 'Waterfront Midnight Run',
    startPosition: [0, 0, 210],
    startHeading: 0,
    waypoints: [
      { x: 0, z: 0, radius: 22, label: 'Harbor Entry' },
      { x: 280, z: 0, radius: 24, label: 'Pier Avenue' },
      { x: 280, z: -260, radius: 24, label: 'Great Wheel' },
      { x: 0, z: -260, radius: 24, label: 'Needle View' },
      { x: -280, z: -260, radius: 24, label: 'Rain Express' },
      { x: -280, z: -480, radius: 24, label: 'Bayshore North' },
      { x: 0, z: -480, radius: 26, label: 'CHEGADA' },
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
