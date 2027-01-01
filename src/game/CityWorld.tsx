import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Environment, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { CityAsset } from './assetsRegistry';
import { collisionWorld, type ObstacleBox } from './collisionWorld';
import { SmashableProps } from './SmashableProps';
import { LivingCityDetails } from './LivingCityDetails';
import { CityLandmarks } from './CityLandmarks';
import { ModularDistrictProps } from './ModularDistrictProps';

/** Renders all avenue street lamps across the city using the real victorian-gas-lamp.glb (instanced!) */
function InstancedVictorianLamps({ poles }: { poles: Array<{ x: number; z: number }> }) {
  const { scene } = useGLTF('./models/predios/victorian-gas-lamp.glb');
  const meshRefs = useRef<Array<THREE.InstancedMesh | null>>([]);

  const parts = useMemo(() => {
    const list: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material }> = [];
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (mesh.geometry && mat) {
          list.push({ geometry: mesh.geometry, material: mat });
        }
      }
    });
    return list;
  }, [scene]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    for (let p = 0; p < parts.length; p++) {
      const inst = meshRefs.current[p];
      if (!inst) continue;
      poles.forEach((pole, i) => {
        dummy.position.set(pole.x, 0.12, pole.z);
        dummy.rotation.set(0, 0, 0);
        // Scale 1.85 lifts the 3.62m lamp to a ~6.7m urban boulevard street lamp
        dummy.scale.set(1.85, 1.85, 1.85);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
    }
  }, [parts, poles]);

  return (
    <group>
      {parts.map((part, idx) => (
        <instancedMesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          args={[part.geometry, part.material, poles.length]}
        />
      ))}
    </group>
  );
}

/** Generates a tailored glowing skyscraper facade/window texture per city */
const cachedWindowTextures = new Map<string, THREE.CanvasTexture>();
function getBuildingWindowTexture(cityId: string): THREE.CanvasTexture {
  const existing = cachedWindowTextures.get(cityId);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 256, 512);

  let seed = cityId.split('').reduce((a, c) => a + c.charCodeAt(0) * 19, 1091);
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (cityId === 'miami-beach-deco-drive') {
    // Art Deco horizontal pastel & neon ribbon bands
    for (let row = 12; row < 500; row += 28) {
      ctx.fillStyle = row % 56 === 12 ? '#f472b6' : '#2dd4bf';
      ctx.fillRect(8, row, 240, 6);
      ctx.fillStyle = '#fef3c7';
      for (let col = 16; col < 240; col += 32) {
        if (rand() > 0.25) ctx.fillRect(col, row + 10, 20, 12);
      }
    }
  } else if (cityId === 'las-vegas-desert-strip') {
    // Gilded casino vertical light columns + warm gold/magenta suites
    for (let col = 10; col < 246; col += 24) {
      ctx.fillStyle = col % 48 === 10 ? '#facc15' : '#ec4899';
      ctx.fillRect(col, 0, 3, 512);
      for (let row = 10; row < 502; row += 18) {
        if (rand() > 0.3) {
          ctx.fillStyle = rand() > 0.5 ? '#fde047' : '#fb923c';
          ctx.fillRect(col + 6, row, 14, 10);
        }
      }
    }
  } else if (cityId === 'chicago-loop') {
    // Classic warm architectural grid with broad steel mullions
    for (let row = 10; row < 502; row += 22) {
      for (let col = 10; col < 246; col += 26) {
        if (rand() > 0.3) {
          ctx.fillStyle = rand() > 0.6 ? '#fde68a' : '#f59e0b';
          ctx.fillRect(col, row, 18, 12);
        }
      }
    }
  } else if (cityId === 'seattle-waterfront') {
    // Cool Pacific Northwest glass curtain wall (cyan / ice blue)
    for (let row = 6; row < 506; row += 14) {
      for (let col = 6; col < 250; col += 14) {
        if (rand() > 0.32) {
          ctx.fillStyle = rand() > 0.55 ? '#38bdf8' : '#99f6e4';
          ctx.fillRect(col, row, 10, 8);
        }
      }
    }
  } else {
    // New York / LA: dense modern glass skyscraper grid
    for (let row = 8; row < 504; row += 16) {
      for (let col = 8; col < 248; col += 16) {
        const r = rand();
        if (r > 0.35) {
          ctx.fillStyle =
            r > 0.85 ? '#38bdf8' : r > 0.65 ? '#fde68a' : r > 0.5 ? '#fb923c' : '#cbd5e1';
          ctx.fillRect(col, row, 10, 9);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  cachedWindowTextures.set(cityId, tex);
  return tex;
}

interface CityWorldProps {
  city: CityAsset;
  highQuality?: boolean;
  /** When true (Showroom/Menu background), skips registering physics colliders & smashables */
  previewOnly?: boolean;
  runId?: number;
}

interface CityTheme {
  groundColor: string;
  roadColor: string;
  sidewalkColor: string;
  dashColor: string;
  buildingPalette: string[];
  accentNeonColors: string[];
  hasPalms: boolean;
  hasWaterfront: boolean;
  hasElevatedRail: boolean;
  hasVegasPyramid: boolean;
  hasSpaceNeedle: boolean;
  sunOrMoonColor: string;
  heightScale: number;
}

const CITY_THEMES: Record<string, CityTheme> = {
  'new-york-neon-crossroads': {
    groundColor: '#090e1a',
    roadColor: '#141a26',
    sidewalkColor: '#1e293b',
    dashColor: '#f59e0b',
    buildingPalette: ['#0f172a', '#131f38', '#172540', '#0c1426', '#1b2944'],
    accentNeonColors: ['#38bdf8', '#ff7a18', '#f43f5e', '#eab308'],
    hasPalms: false,
    hasWaterfront: false,
    hasElevatedRail: false,
    hasVegasPyramid: false,
    hasSpaceNeedle: false,
    sunOrMoonColor: '#38bdf8',
    heightScale: 1.35,
  },
  'miami-beach-deco-drive': {
    groundColor: '#18142b',
    roadColor: '#1b1d2e',
    sidewalkColor: '#2c2544',
    dashColor: '#facc15',
    buildingPalette: ['#3b2449', '#2b2248', '#46284f', '#24344d', '#3e2b52'],
    accentNeonColors: ['#f472b6', '#2dd4bf', '#fb923c', '#facc15'],
    hasPalms: true,
    hasWaterfront: true,
    hasElevatedRail: false,
    hasVegasPyramid: false,
    hasSpaceNeedle: false,
    sunOrMoonColor: '#ff7a18',
    heightScale: 0.72,
  },
  'chicago-loop': {
    groundColor: '#0a101d',
    roadColor: '#151b26',
    sidewalkColor: '#222b3a',
    dashColor: '#eab308',
    buildingPalette: ['#151e30', '#1c2436', '#141c2b', '#22293b', '#101827'],
    accentNeonColors: ['#fbbf24', '#f97316', '#38bdf8'],
    hasPalms: false,
    hasWaterfront: false,
    hasElevatedRail: true,
    hasVegasPyramid: false,
    hasSpaceNeedle: false,
    sunOrMoonColor: '#93c5fd',
    heightScale: 1.25,
  },
  'los-angeles-palm-boulevard': {
    groundColor: '#1a1526',
    roadColor: '#1b1f2c',
    sidewalkColor: '#2a263a',
    dashColor: '#fbbf24',
    buildingPalette: ['#28203c', '#352647', '#232842', '#3d2a49', '#1e2438'],
    accentNeonColors: ['#fb923c', '#f472b6', '#facc15', '#38bdf8'],
    hasPalms: true,
    hasWaterfront: false,
    hasElevatedRail: false,
    hasVegasPyramid: false,
    hasSpaceNeedle: false,
    sunOrMoonColor: '#fb923c',
    heightScale: 0.78,
  },
  'las-vegas-desert-strip': {
    groundColor: '#171022',
    roadColor: '#171726',
    sidewalkColor: '#261c36',
    dashColor: '#facc15',
    buildingPalette: ['#1d1533', '#271a42', '#17122b', '#2f1e47', '#1a1836'],
    accentNeonColors: ['#eab308', '#ff5500', '#ec4899', '#38bdf8'],
    hasPalms: true,
    hasWaterfront: false,
    hasElevatedRail: false,
    hasVegasPyramid: true,
    hasSpaceNeedle: false,
    sunOrMoonColor: '#eab308',
    heightScale: 1.15,
  },
  'seattle-waterfront': {
    groundColor: '#071320',
    roadColor: '#101b27',
    sidewalkColor: '#1b2a38',
    dashColor: '#38bdf8',
    buildingPalette: ['#0d1d2e', '#12263a', '#162d42', '#0b1826', '#183147'],
    accentNeonColors: ['#38bdf8', '#2dd4bf', '#f59e0b'],
    hasPalms: false,
    hasWaterfront: true,
    hasElevatedRail: false,
    hasVegasPyramid: false,
    hasSpaceNeedle: true,
    sunOrMoonColor: '#38bdf8',
    heightScale: 1.0,
  },
};

/**
 * 100% Custom Procedural Open-City Generator tailored to each city's identity:
 * - Wide arterial avenues (N-S, E-W, Ring Boulevards) with zero invisible walls
 * - Custom skyline blocks, glowing neon rooftop/billboard strips, sidewalks & curbs
 * - City-specific landmarks: Palm trees (Miami/LA/Vegas), Waterfront ocean (Miami/Seattle),
 *   Elevated Railway (Chicago), Neon Pyramid (Las Vegas), Space Needle Tower (Seattle)
 * - Exact solid AABB colliders for all buildings & street lamps
 */
export function CityWorld({
  city,
  highQuality = true,
  previewOnly = false,
  runId = 1,
}: CityWorldProps) {
  const theme = CITY_THEMES[city.id] ?? CITY_THEMES['new-york-neon-crossroads'];
  const isSunset = city.skyPreset === 'sunset';
  const windowTexture = useMemo(() => getBuildingWindowTexture(city.id), [city.id]);

  const buildingRef = useRef<THREE.InstancedMesh>(null);
  const neonCrownRef = useRef<THREE.InstancedMesh>(null);
  const billboardRef = useRef<THREE.InstancedMesh>(null);
  const dashRef = useRef<THREE.InstancedMesh>(null);
  const palmTrunkRef = useRef<THREE.InstancedMesh>(null);
  const palmLeafRef = useRef<THREE.InstancedMesh>(null);

  const layout = useMemo(() => {
    const buildings: Array<{
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      color: string;
      neon: string;
    }> = [];
    const billboards: Array<{
      x: number;
      y: number;
      z: number;
      w: number;
      h: number;
      rotY: number;
      color: string;
    }> = [];
    const poles: Array<{ x: number; z: number }> = [];
    const dashes: Array<{ x: number; z: number; rotY: number }> = [];
    const palms: Array<{ x: number; z: number; h: number }> = [];

    // Deterministic seed per city so each city has a distinct layout
    let seed = city.id.split('').reduce((a, c) => a + c.charCodeAt(0) * 53, 9001);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Main road corridors to keep 100% open & wide for high-speed street racing
    const isNearRoad = (x: number, z: number, pad: number) => {
      if (Math.abs(x) < 22 + pad) return true; // Central N-S Avenue (x = 0)
      if (Math.abs(x - 280) < 20 + pad) return true; // East Boulevard (x = 280)
      if (Math.abs(x + 280) < 20 + pad) return true; // West Boulevard (x = -280)
      if (Math.abs(z) < 22 + pad) return true; // Central E-W Avenue (z = 0)
      if (Math.abs(z + 260) < 20 + pad) return true; // Mid Cross Boulevard (z = -260)
      if (Math.abs(z + 480) < 22 + pad) return true; // North Boulevard (z = -480)
      // Keep diagonal route sweep clear around (140, -180) and (-120, -520)
      if (Math.hypot(x - 140, z + 180) < 38 + pad) return true;
      if (Math.hypot(x + 120, z + 520) < 38 + pad) return true;
      return false;
    };

    // 1. Dense Urban City Blocks (lighter footprint on mobile/low quality)
    const blockStep = highQuality ? 64 : 84;
    const minCoord = highQuality ? -720 : -540;
    const maxCoord = highQuality ? 720 : 540;

    for (let bx = minCoord; bx <= maxCoord; bx += blockStep) {
      for (let bz = -840; bz <= 440; bz += blockStep) {
        // Leave oceanfront open on the East side (x > 325) for waterfront cities
        if (theme.hasWaterfront && bx > 325) continue;

        const cx = bx + (rand() - 0.5) * 10;
        const cz = bz + (rand() - 0.5) * 10;
        const w = 24 + rand() * 22;
        const d = 24 + rand() * 22;

        // Keep showcase central avenue frontage open for real 3D modular GLB buildings, houses, schools, hospitals & parks
        if (Math.abs(cx) < 115 && cz > -210 && cz < 220) continue;
        // Keep Chicago stadium lot open
        if (city.id === 'chicago-loop' && cx > 30 && cx < 220 && cz > -220 && cz < -35) continue;

        if (isNearRoad(cx, cz, Math.max(w, d) * 0.55)) continue;

        const distCore = Math.hypot(cx, cz + 120);
        const coreBoost = distCore < 260 ? 1.45 : distCore < 480 ? 1.1 : 0.85;
        const h = (18 + rand() * 72) * theme.heightScale * coreBoost;
        const color = theme.buildingPalette[Math.floor(rand() * theme.buildingPalette.length)];
        const neon = theme.accentNeonColors[Math.floor(rand() * theme.accentNeonColors.length)];

        buildings.push({ x: cx, z: cz, w, h, d, color, neon });

        // Add glowing neon billboards on buildings facing the main central avenue
        if (Math.abs(cx) < 75 && cz > -540 && cz < 260 && rand() > 0.35) {
          const facingSign = cx > 0 ? -1 : 1;
          billboards.push({
            x: cx + facingSign * (w / 2 + 0.35),
            y: 9 + rand() * Math.min(22, h * 0.45),
            z: cz,
            w: Math.min(d * 0.72, 16),
            h: 4.5 + rand() * 5,
            rotY: cx > 0 ? -Math.PI / 2 : Math.PI / 2,
            color: neon,
          });
        }
      }
    }

    // 2. Street Lamps along all arterial avenues
    const lampStep = highQuality ? 44 : 68;
    for (let pos = -760; pos <= 380; pos += lampStep) {
      if (Math.abs(pos) < 24 || Math.abs(pos + 260) < 24 || Math.abs(pos + 480) < 24) continue;
      poles.push({ x: -17.5, z: pos });
      poles.push({ x: 17.5, z: pos });
      poles.push({ x: 263, z: pos });
      poles.push({ x: 297, z: pos });
      poles.push({ x: -263, z: pos });
      poles.push({ x: -297, z: pos });
    }
    for (let pos = -620; pos <= 620; pos += lampStep) {
      if (Math.abs(pos) < 24 || Math.abs(pos - 280) < 24 || Math.abs(pos + 280) < 24) continue;
      poles.push({ x: pos, z: -17.5 });
      poles.push({ x: pos, z: 17.5 });
      poles.push({ x: pos, z: -463 });
      poles.push({ x: pos, z: -497 });
    }

    // 3. Palm Trees for Miami, LA, and Las Vegas
    if (theme.hasPalms) {
      for (let z = -540; z <= 320; z += 28) {
        if (Math.abs(z) < 26 || Math.abs(z + 260) < 26 || Math.abs(z + 480) < 26) continue;
        palms.push({ x: -21, z, h: 9 + rand() * 4 });
        palms.push({ x: 21, z, h: 9 + rand() * 4 });
        palms.push({ x: 302, z, h: 10 + rand() * 4 });
      }
    }

    // 4. Road Center Dashes
    for (let pos = -860; pos <= 460; pos += 18) {
      dashes.push({ x: 0, z: pos, rotY: 0 });
      dashes.push({ x: 280, z: pos, rotY: 0 });
      dashes.push({ x: -280, z: pos, rotY: 0 });
    }
    for (let pos = -760; pos <= 760; pos += 18) {
      dashes.push({ x: pos, z: 0, rotY: Math.PI / 2 });
      dashes.push({ x: pos, z: -260, rotY: Math.PI / 2 });
      dashes.push({ x: pos, z: -480, rotY: Math.PI / 2 });
    }

    return { buildings, billboards, poles, dashes, palms };
  }, [city.id, theme, highQuality]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (buildingRef.current && neonCrownRef.current) {
      layout.buildings.forEach((b, i) => {
        dummy.position.set(b.x, b.h / 2, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.updateMatrix();
        buildingRef.current!.setMatrixAt(i, dummy.matrix);
        buildingRef.current!.setColorAt(i, color.set(b.color));

        // Glowing neon rooftop trim
        dummy.position.set(b.x, b.h - 1.4, b.z);
        dummy.scale.set(b.w + 0.5, 1.2, b.d + 0.5);
        dummy.updateMatrix();
        neonCrownRef.current!.setMatrixAt(i, dummy.matrix);
        neonCrownRef.current!.setColorAt(i, color.set(b.neon));
      });
      buildingRef.current.instanceMatrix.needsUpdate = true;
      if (buildingRef.current.instanceColor) buildingRef.current.instanceColor.needsUpdate = true;
      neonCrownRef.current.instanceMatrix.needsUpdate = true;
      if (neonCrownRef.current.instanceColor) neonCrownRef.current.instanceColor.needsUpdate = true;
    }

    if (billboardRef.current) {
      layout.billboards.forEach((bb, i) => {
        dummy.position.set(bb.x, bb.y, bb.z);
        dummy.rotation.set(0, bb.rotY, 0);
        dummy.scale.set(bb.w, bb.h, 1);
        dummy.updateMatrix();
        billboardRef.current!.setMatrixAt(i, dummy.matrix);
        billboardRef.current!.setColorAt(i, color.set(bb.color));
      });
      billboardRef.current.instanceMatrix.needsUpdate = true;
      if (billboardRef.current.instanceColor) billboardRef.current.instanceColor.needsUpdate = true;
    }

    if (dashRef.current) {
      layout.dashes.forEach((d, i) => {
        dummy.position.set(d.x, 0.03, d.z);
        dummy.rotation.set(-Math.PI / 2, 0, d.rotY);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        dashRef.current!.setMatrixAt(i, dummy.matrix);
      });
      dashRef.current.instanceMatrix.needsUpdate = true;
    }

    if (palmTrunkRef.current && palmLeafRef.current && layout.palms.length > 0) {
      layout.palms.forEach((p, i) => {
        dummy.position.set(p.x, p.h / 2, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, p.h, 1);
        dummy.updateMatrix();
        palmTrunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, p.h + 0.5, p.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        palmLeafRef.current!.setMatrixAt(i, dummy.matrix);
      });
      palmTrunkRef.current.instanceMatrix.needsUpdate = true;
      palmLeafRef.current.instanceMatrix.needsUpdate = true;
    }

    // Register exact solid colliders for buildings, poles, and palm trunks (only in race mode)
    if (!previewOnly) {
      const boxes: ObstacleBox[] = [];
      for (const b of layout.buildings) {
        boxes.push({
          minX: b.x - b.w / 2,
          maxX: b.x + b.w / 2,
          minZ: b.z - b.d / 2,
          maxZ: b.z + b.d / 2,
        });
      }
      for (const p of layout.poles) {
        boxes.push({
          minX: p.x - 0.35,
          maxX: p.x + 0.35,
          minZ: p.z - 0.35,
          maxZ: p.z + 0.35,
        });
      }
      for (const palm of layout.palms) {
        boxes.push({
          minX: palm.x - 0.45,
          maxX: palm.x + 0.45,
          minZ: palm.z - 0.45,
          maxZ: palm.z + 0.45,
        });
      }
      collisionWorld.setProceduralObstacles(boxes);
      return () => {
        collisionWorld.setProceduralObstacles([]);
      };
    }
  }, [layout, previewOnly]);

  return (
    <group>
      <color attach="background" args={[city.fogColor]} />
      <fogExp2 attach="fog" args={[city.fogColor, isSunset ? 0.0007 : 0.00085]} />

      {/* Photorealistic Local HDRI Skybox & Natural Reflections (256 resolution prevents GPU VRAM spikes) */}
      <Suspense fallback={null}>
        <Environment
          files={city.skyHdr}
          resolution={256}
          background
          backgroundBlurriness={0.02}
          backgroundIntensity={1.35}
          environmentIntensity={isSunset ? 1.55 : 1.3}
        />
      </Suspense>

      {/* Natural Urban Lighting (bright hemisphere + sunlight + soft fill) */}
      <ambientLight intensity={city.ambientIntensity} color={isSunset ? '#fff1e0' : '#dbeafe'} />
      <hemisphereLight
        args={[isSunset ? '#fed7aa' : '#93c5fd', '#334155', isSunset ? 1.45 : 1.25]}
      />
      <directionalLight
        position={[140, 240, 140]}
        intensity={isSunset ? 2.6 : 2.1}
        color={isSunset ? '#ffedd5' : '#f1f5f9'}
        castShadow={highQuality && !previewOnly}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={600}
        shadow-camera-left={-220}
        shadow-camera-right={220}
        shadow-camera-top={220}
        shadow-camera-bottom={-220}
      />
      <directionalLight
        position={[-120, 120, -140]}
        intensity={0.85}
        color={isSunset ? '#f9a8d4' : '#7dd3fc'}
      />

      {/* Base Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, -200]} receiveShadow>
        <planeGeometry args={[3200, 3200]} />
        <meshStandardMaterial color={theme.groundColor} roughness={0.92} />
      </mesh>

      {/* Main Asphalt Arterial Boulevards (flush at y = 0.00) */}
      {[
        { pos: [0, 0, -200] as [number, number, number], size: [32, 2400] as [number, number] },
        { pos: [280, 0, -200] as [number, number, number], size: [28, 2200] as [number, number] },
        { pos: [-280, 0, -200] as [number, number, number], size: [28, 2200] as [number, number] },
        { pos: [0, 0.005, 0] as [number, number, number], size: [2400, 32] as [number, number] },
        { pos: [0, 0.005, -260] as [number, number, number], size: [2200, 28] as [number, number] },
        { pos: [0, 0.005, -480] as [number, number, number], size: [2200, 32] as [number, number] },
      ].map((r, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={r.pos} receiveShadow>
          <planeGeometry args={r.size} />
          <meshStandardMaterial
            color={theme.roadColor}
            roughness={city.id === 'seattle-waterfront' ? 0.35 : 0.78}
            metalness={city.id === 'seattle-waterfront' ? 0.35 : 0.1}
          />
        </mesh>
      ))}

      {/* Sidewalk Curbs lining the central showcase avenue */}
      <mesh position={[-19.5, 0.06, -200]} receiveShadow>
        <boxGeometry args={[7, 0.12, 2000]} />
        <meshStandardMaterial color={theme.sidewalkColor} roughness={0.85} />
      </mesh>
      <mesh position={[19.5, 0.06, -200]} receiveShadow>
        <boxGeometry args={[7, 0.12, 2000]} />
        <meshStandardMaterial color={theme.sidewalkColor} roughness={0.85} />
      </mesh>

      {/* Road Center Dashes */}
      <instancedMesh ref={dashRef} args={[undefined, undefined, layout.dashes.length]}>
        <planeGeometry args={[0.45, 7.5]} />
        <meshBasicMaterial color={theme.dashColor} transparent opacity={0.85} />
      </instancedMesh>

      {/* Instanced Custom City Buildings with Lit Skyscraper Windows */}
      <instancedMesh
        ref={buildingRef}
        args={[undefined, undefined, layout.buildings.length]}
        castShadow={highQuality && !previewOnly}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.55}
          metalness={0.4}
          emissive="#ffffff"
          emissiveMap={windowTexture}
          emissiveIntensity={isSunset ? 0.65 : 0.95}
        />
      </instancedMesh>

      {/* Glowing Neon Rooftop Crowns */}
      <instancedMesh ref={neonCrownRef} args={[undefined, undefined, layout.buildings.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial />
      </instancedMesh>

      {/* Neon Street Billboards */}
      {layout.billboards.length > 0 && (
        <instancedMesh ref={billboardRef} args={[undefined, undefined, layout.billboards.length]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial side={THREE.DoubleSide} />
        </instancedMesh>
      )}

      {/* Real 3D Street Lamps using victorian-gas-lamp.glb (instanced across all avenues) */}
      <Suspense fallback={null}>
        <InstancedVictorianLamps poles={layout.poles} />
      </Suspense>

      {/* Palm Trees (Miami / LA / Las Vegas) */}
      {layout.palms.length > 0 && (
        <>
          <instancedMesh ref={palmTrunkRef} args={[undefined, undefined, layout.palms.length]}>
            <cylinderGeometry args={[0.18, 0.34, 1, 6]} />
            <meshStandardMaterial color="#5c4033" roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={palmLeafRef} args={[undefined, undefined, layout.palms.length]}>
            <coneGeometry args={[3.2, 2.2, 6]} />
            <meshStandardMaterial color="#15803d" roughness={0.7} />
          </instancedMesh>
        </>
      )}

      {/* Waterfront Ocean / Bay (Miami & Seattle) */}
      {theme.hasWaterfront && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[640, -0.02, -200]}>
          <planeGeometry args={[620, 2600]} />
          <meshStandardMaterial
            color={city.id === 'miami-beach-deco-drive' ? '#0ea5e9' : '#0c2a3e'}
            roughness={0.18}
            metalness={0.65}
          />
        </mesh>
      )}

      {/* Custom Signature Landmarks per City */}
      <CityLandmarks cityId={city.id} />

      {/* Real 3D Modular GLB Buildings, Houses, Schools, Stadium, Hospital, Palms & Street Furniture */}
      <ModularDistrictProps cityId={city.id} previewOnly={previewOnly} highQuality={highQuality} />

      {/* Living City Details & Smashables only in active Race (keeps Menu/Garage VRAM ultra-light) */}
      {!previewOnly && <LivingCityDetails cityId={city.id} highQuality={highQuality} />}
      {!previewOnly && <SmashableProps cityId={city.id} runId={runId} />}
    </group>
  );
}
