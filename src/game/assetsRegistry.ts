import { useGLTF } from '@react-three/drei';

export interface VehicleStats {
  topSpeedKmh: number;
  acceleration: number; // 0 - 100 rating
  handling: number; // 0 - 100 rating
  nitroPower: number; // 0 - 100 rating
}

export interface VehicleAsset {
  id: string;
  name: string;
  category: string;
  file: string;
  /** Relative path compatible with Vite, Netlify SPA, and Tauri desktop builds */
  url: string;
  scale: number;
  /** Rotation [x, y, z] in radians to align the model forward along -Z */
  rotation: [number, number, number];
  /** Vertical offset so tires rest flush on y = 0 */
  yOffset: number;
  accentColor: string;
  unlockedByDefault: boolean;
  stats: VehicleStats;
  dimensions: [number, number, number];
}

export interface CityAsset {
  id: string;
  name: string;
  subtitle: string;
  file: string;
  url: string;
  scale: number;
  rotation: [number, number, number];
  position: [number, number, number];
  skyPreset: 'night' | 'sunset';
  /** Relative path to local HDRI skybox in public/skys/ */
  skyHdr: string;
  fogColor: string;
  ambientIntensity: number;
  dimensions: [number, number, number];
}

export const VEHICLES_REGISTRY: VehicleAsset[] = [
  {
    id: 'american-v8-supercar',
    name: 'American V8 Supercar',
    category: 'Hyper V8',
    file: 'american-v8-supercar.glb',
    url: './models/veiculos/american-v8-supercar.glb',
    scale: 1.0,
    rotation: [0, Math.PI, 0],
    yOffset: 0,
    accentColor: '#f59e0b',
    unlockedByDefault: true,
    stats: { topSpeedKmh: 330, acceleration: 96, handling: 91, nitroPower: 97 },
    dimensions: [2.11, 1.728, 4.87],
  },
  {
    id: 'gt-endurance-car',
    name: 'GT Endurance',
    category: 'Super GT',
    file: 'gt-endurance-car.glb',
    url: './models/veiculos/gt-endurance-car.glb',
    scale: 1.0,
    rotation: [0, Math.PI, 0],
    yOffset: 0,
    accentColor: '#ff7a18',
    unlockedByDefault: true,
    stats: { topSpeedKmh: 315, acceleration: 92, handling: 90, nitroPower: 94 },
    dimensions: [2.075, 1.719, 4.817],
  },
  {
    id: 'touring-race-car',
    name: 'Touring Apex RS',
    category: 'Street Tuned',
    file: 'touring-race-car.glb',
    url: './models/veiculos/touring-race-car.glb',
    scale: 1.0,
    rotation: [0, Math.PI, 0],
    yOffset: 0,
    accentColor: '#eab308',
    unlockedByDefault: true,
    stats: { topSpeedKmh: 295, acceleration: 88, handling: 95, nitroPower: 86 },
    dimensions: [2.1, 1.827, 4.298],
  },
  {
    id: 'classic-rally-car',
    name: 'Classic Rally Turbo',
    category: 'Rally Spec',
    file: 'classic-rally-car.glb',
    url: './models/veiculos/classic-rally-car.glb',
    scale: 1.0,
    rotation: [0, Math.PI, 0],
    yOffset: 0,
    accentColor: '#38bdf8',
    unlockedByDefault: true,
    stats: { topSpeedKmh: 280, acceleration: 90, handling: 96, nitroPower: 82 },
    dimensions: [2.026, 1.806, 4.261],
  },
  {
    id: 'touring-race-sedan',
    name: 'Touring Sedan V8',
    category: 'Sport Sedan',
    file: 'touring-race-sedan.glb',
    url: './models/veiculos/touring-race-sedan.glb',
    scale: 1.0,
    rotation: [0, Math.PI, 0],
    yOffset: 0,
    accentColor: '#f97316',
    unlockedByDefault: true,
    stats: { topSpeedKmh: 290, acceleration: 85, handling: 87, nitroPower: 88 },
    dimensions: [2.165, 1.843, 5.028],
  },
  {
    id: 'race-pace-car',
    name: 'Interceptor Pace',
    category: 'Pursuit Spec',
    file: 'race-pace-car.glb',
    url: './models/veiculos/race-pace-car.glb',
    scale: 1.0,
    rotation: [0, Math.PI, 0],
    yOffset: 0,
    accentColor: '#facc15',
    unlockedByDefault: true,
    stats: { topSpeedKmh: 305, acceleration: 91, handling: 86, nitroPower: 92 },
    dimensions: [2.105, 1.872, 4.811],
  },
  {
    id: 'oval-stock-car',
    name: 'Oval Stock V8',
    category: 'Muscle Pro',
    file: 'oval-stock-car.glb',
    url: './models/veiculos/oval-stock-car.glb',
    scale: 1.0,
    rotation: [0, Math.PI, 0],
    yOffset: 0,
    accentColor: '#ef4444',
    unlockedByDefault: true,
    stats: { topSpeedKmh: 310, acceleration: 87, handling: 80, nitroPower: 95 },
    dimensions: [2.11, 1.718, 4.884],
  },
  {
    id: 'stock-pickup-racer',
    name: 'Street Pickup Racer',
    category: 'Heavy Drift',
    file: 'stock-pickup-racer.glb',
    url: './models/veiculos/stock-pickup-racer.glb',
    scale: 1.0,
    rotation: [0, Math.PI, 0],
    yOffset: 0,
    accentColor: '#fb923c',
    unlockedByDefault: true,
    stats: { topSpeedKmh: 275, acceleration: 82, handling: 78, nitroPower: 90 },
    dimensions: [2.186, 2.339, 5.611],
  },
  {
    id: 'vintage-stock-car',
    name: 'Vintage Stock 70',
    category: 'Classic Muscle',
    file: 'vintage-stock-car.glb',
    url: './models/veiculos/vintage-stock-car.glb',
    scale: 1.0,
    rotation: [0, Math.PI, 0],
    yOffset: 0,
    accentColor: '#f59e0b',
    unlockedByDefault: true,
    stats: { topSpeedKmh: 288, acceleration: 84, handling: 81, nitroPower: 89 },
    dimensions: [2.036, 1.718, 4.968],
  },
  {
    id: 'vintage-touring-coupe',
    name: 'Vintage Coupe GT',
    category: 'Retro Coupe',
    file: 'vintage-touring-coupe.glb',
    url: './models/veiculos/vintage-touring-coupe.glb',
    scale: 1.0,
    rotation: [0, Math.PI, 0],
    yOffset: 0,
    accentColor: '#d97706',
    unlockedByDefault: true,
    stats: { topSpeedKmh: 285, acceleration: 83, handling: 85, nitroPower: 85 },
    dimensions: [2.036, 1.718, 4.968],
  },
];

export const CITIES_REGISTRY: CityAsset[] = [
  {
    id: 'new-york-neon-crossroads',
    name: 'New York Neon',
    subtitle: 'Midtown Crossroads — Corrida Noturna',
    file: 'new-york-neon-crossroads.glb',
    url: './models/cidades/new-york-neon-crossroads.glb',
    scale: 1.0,
    rotation: [0, 0, 0],
    position: [0, -1.8, 0],
    skyPreset: 'night',
    skyHdr: './skys/full-moon-night.hdr',
    fogColor: '#071024',
    ambientIntensity: 0.55,
    dimensions: [200.7, 128.3, 220.7],
  },
  {
    id: 'miami-beach-deco-drive',
    name: 'Miami Deco Drive',
    subtitle: 'Ocean Boulevard — Pôr do Sol',
    file: 'miami-beach-deco-drive.glb',
    url: './models/cidades/miami-beach-deco-drive.glb',
    scale: 1.0,
    rotation: [0, 0, 0],
    position: [0, -3.2, 0],
    skyPreset: 'sunset',
    skyHdr: './skys/pink-dawn.hdr',
    fogColor: '#1b1630',
    ambientIntensity: 0.72,
    dimensions: [320.039, 51.06, 240.004],
  },
  {
    id: 'chicago-loop',
    name: 'Chicago Loop',
    subtitle: 'Downtown Express — Alta Velocidade',
    file: 'chicago-loop.glb',
    url: './models/cidades/chicago-loop.glb',
    scale: 1.0,
    rotation: [0, 0, 0],
    position: [0, -8.2, 0],
    skyPreset: 'night',
    skyHdr: './skys/blue-hour.hdr',
    fogColor: '#091326',
    ambientIntensity: 0.58,
    dimensions: [240.004, 155.75, 270.6],
  },
  {
    id: 'los-angeles-palm-boulevard',
    name: 'LA Palm Boulevard',
    subtitle: 'Sunset Strip — Avenidas Largas',
    file: 'los-angeles-palm-boulevard.glb',
    url: './models/cidades/los-angeles-palm-boulevard.glb',
    scale: 1.0,
    rotation: [0, 0, 0],
    position: [0, -3.2, 0],
    skyPreset: 'sunset',
    skyHdr: './skys/golden-sunset.hdr',
    fogColor: '#1f172a',
    ambientIntensity: 0.75,
    dimensions: [360.35, 63.75, 300.004],
  },
  {
    id: 'las-vegas-desert-strip',
    name: 'Las Vegas Strip',
    subtitle: 'Neon Desert Run — Retas Extremas',
    file: 'las-vegas-desert-strip.glb',
    url: './models/cidades/las-vegas-desert-strip.glb',
    scale: 1.0,
    rotation: [0, 0, 0],
    position: [0, -3.2, 0],
    skyPreset: 'night',
    skyHdr: './skys/milky-way-night.hdr',
    fogColor: '#110d24',
    ambientIntensity: 0.62,
    dimensions: [360.004, 156.45, 300.004],
  },
  {
    id: 'seattle-waterfront',
    name: 'Seattle Waterfront',
    subtitle: 'Bayshore Run — Asfalto Molhado',
    file: 'seattle-waterfront.glb',
    url: './models/cidades/seattle-waterfront.glb',
    scale: 1.0,
    rotation: [0, 0, 0],
    position: [0, -5.2, 0],
    skyPreset: 'night',
    skyHdr: './skys/grey-overcast.hdr',
    fogColor: '#081726',
    ambientIntensity: 0.6,
    dimensions: [320.9, 95.75, 280.452],
  },
];

export function getVehicleById(id: string): VehicleAsset {
  return VEHICLES_REGISTRY.find((v) => v.id === id) ?? VEHICLES_REGISTRY[0];
}

export function getCityById(id: string): CityAsset {
  return CITIES_REGISTRY.find((c) => c.id === id) ?? CITIES_REGISTRY[0];
}

export const PEDESTRIAN_MODEL_URL = './models/personagens/studio-mannequin.glb';

export const TRAFFIC_VEHICLE_URLS: string[] = [
  './models/passeio/classic-taxi.glb',
  './models/passeio/kei-tall-wagon.glb',
  './models/passeio/seventies-hatchback.glb',
  './models/passeio/seventies-pickup-truck.glb',
];

/** Preload default vehicle and pedestrian model for snappy startup */
export function preloadDefaultAssets(): void {
  useGLTF.preload(VEHICLES_REGISTRY[0].url);
  useGLTF.preload(PEDESTRIAN_MODEL_URL);
  TRAFFIC_VEHICLE_URLS.forEach((url) => useGLTF.preload(url));
}
