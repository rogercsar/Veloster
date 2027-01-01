import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PEDESTRIAN_MODEL_URL, TRAFFIC_VEHICLE_URLS } from './assetsRegistry';
import { extractWheelRig, updateWheelRig } from './wheelRig';
import { collisionWorld } from './collisionWorld';
import { liveCarImpactRef, trafficSignalRef } from './runtimeRefs';
import { playCarHorn } from './soundEffects';
import { useGameStore } from '../store/gameStore';

interface LivingCityDetailsProps {
  cityId: string;
  highQuality?: boolean;
}

interface PedestrianAgent {
  baseX: number;
  baseZ: number;
  axis: 'z' | 'x';
  range: number;
  speed: number;
  phase: number;
  shirtColor: string;
}

interface TrafficCarAgent {
  laneCoord: number; // fixed X (if axis='z') or fixed Z (if axis='x')
  pos: number; // moving coordinate along axis
  axis: 'z' | 'x';
  dir: 1 | -1;
  speed: number;
  minBound: number;
  maxBound: number;
  modelUrl: string;
}

/**
 * Single animated skeletal pedestrian using studio-mannequin.glb's embedded 'Walk' or 'Wave' clip.
 */
function AnimatedMannequin({
  agent,
  sourceScene,
  walkClip,
  waveClip,
  isSpectator,
}: {
  agent: PedestrianAgent;
  sourceScene: THREE.Object3D;
  walkClip: THREE.AnimationClip | null;
  waveClip: THREE.AnimationClip | null;
  isSpectator: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);

  const cloned = useMemo(() => {
    const obj = cloneSkinned(sourceScene);
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material) {
          const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).clone();
          if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            (mat as THREE.MeshStandardMaterial).color.set(agent.shirtColor);
            (mat as THREE.MeshStandardMaterial).roughness = 0.6;
          }
          mesh.material = mat;
        }
      }
    });
    return obj;
  }, [sourceScene, agent.shirtColor]);

  const mixer = useMemo(() => new THREE.AnimationMixer(cloned), [cloned]);

  useEffect(() => {
    const clip = isSpectator && waveClip ? waveClip : walkClip;
    if (clip) {
      const action = mixer.clipAction(clip);
      action.timeScale = isSpectator ? 0.95 : 0.85 + (agent.speed - 1.2) * 0.35;
      action.play();
      // Stagger start phase so pedestrians don't walk in lockstep
      mixer.setTime((agent.phase * 1.3) % Math.max(0.1, clip.duration));
    }
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
    };
  }, [mixer, cloned, walkClip, waveClip, isSpectator, agent.phase, agent.speed]);

  useFrame(({ clock }, delta) => {
    if (useGameStore.getState().isPaused) return;
    const dt = Math.min(delta, 0.05);
    mixer.update(dt);

    if (!groupRef.current) return;
    if (isSpectator) {
      // Spectators wave near the starting line facing the street
      groupRef.current.position.set(agent.baseX, 0.12, agent.baseZ);
      groupRef.current.rotation.y = agent.baseX < 0 ? Math.PI / 2 : -Math.PI / 2;
      return;
    }

    const t = clock.getElapsedTime();
    const angle = t * agent.speed * 0.14 + agent.phase;
    const walkOffset = Math.sin(angle) * agent.range;
    const dirSign = Math.cos(angle) >= 0 ? 1 : -1;

    const px = agent.axis === 'x' ? agent.baseX + walkOffset : agent.baseX;
    const pz = agent.axis === 'z' ? agent.baseZ + walkOffset : agent.baseZ;
    const rotY =
      agent.axis === 'z'
        ? dirSign > 0
          ? 0
          : Math.PI
        : dirSign > 0
          ? Math.PI / 2
          : -Math.PI / 2;

    groupRef.current.position.set(px, 0.12, pz);
    groupRef.current.rotation.y = rotY;
  });

  return (
    <group ref={groupRef}>
      <primitive object={cloned} />
    </group>
  );
}

/**
 * Renders animated skeletal pedestrians along sidewalks using studio-mannequin.glb's real animations.
 */
function MannequinPedestrians({ pedestrians }: { pedestrians: PedestrianAgent[] }) {
  const { scene, animations } = useGLTF(PEDESTRIAN_MODEL_URL);

  const { walkClip, waveClip } = useMemo(() => {
    const walk = animations.find((a) => a.name.toLowerCase().includes('walk')) ?? animations[0] ?? null;
    const wave = animations.find((a) => a.name.toLowerCase().includes('wave')) ?? walk;
    return { walkClip: walk, waveClip: wave };
  }, [animations]);

  // Keep skeletal pedestrian count GPU-friendly (4 on low/mobile, 8 on high)
  const activeList = useMemo(
    () => pedestrians.slice(0, useGameStore.getState().settings.graphicsQuality === 'high' ? 8 : 4),
    [pedestrians]
  );

  return (
    <group>
      {activeList.map((agent, idx) => (
        <AnimatedMannequin
          key={idx}
          agent={agent}
          sourceScene={scene}
          walkClip={walkClip}
          waveClip={waveClip}
          isSpectator={idx < 2}
        />
      ))}
    </group>
  );
}

/** Single real 3D passenger traffic car that brakes & honks when the player cuts in front! */
function TrafficVehicleInstance({ agent, id }: { agent: TrafficCarAgent; id: string }) {
  const { scene } = useGLTF(agent.modelUrl);
  const groupRef = useRef<THREE.Group>(null);
  const posRef = useRef(agent.pos);
  const currentSpeedRef = useRef(agent.speed);
  const wasBlockedRef = useRef(false);

  useEffect(() => {
    posRef.current = agent.pos;
    currentSpeedRef.current = agent.speed;
    return () => {
      collisionWorld.removeVehicle(id);
    };
  }, [agent.pos, agent.speed, id]);

  const { cloned, wheelRig } = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return { cloned: copy, wheelRig: extractWheelRig(copy) };
  }, [scene]);

  const rotY =
    agent.axis === 'z'
      ? agent.dir === 1
        ? 0
        : Math.PI
      : agent.dir === 1
        ? Math.PI / 2
        : -Math.PI / 2;

  const fwdX = Math.sin(rotY);
  const fwdZ = Math.cos(rotY);
  const pitchOffset = 0.88 + ((id.charCodeAt(id.length - 1) % 5) * 0.06);

  useFrame((_, delta) => {
    const storeState = useGameStore.getState();
    if (storeState.isPaused || !groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const isRacing = storeState.screen === 'racing';

    const cx = agent.axis === 'x' ? posRef.current : agent.laneCoord;
    const cz = agent.axis === 'z' ? posRef.current : agent.laneCoord;

    // Detect if the player car is ahead in this traffic car's path (only during active racing)
    const toPlayerX = liveCarImpactRef.x - cx;
    const toPlayerZ = liveCarImpactRef.z - cz;
    const forwardDist = toPlayerX * fwdX + toPlayerZ * fwdZ;
    const lateralDist = Math.abs(-toPlayerX * fwdZ + toPlayerZ * fwdX);
    const playerInFront = isRacing && forwardDist > 1.5 && forwardDist < 28 && lateralDist < 4.4;

    // Check red traffic light right ahead of major intersections (z = 0, -260, -480 or x = 0, ±280)
    const isRedForMe =
      (agent.axis === 'z' && !trafficSignalRef.nsGreen) ||
      (agent.axis === 'x' && !trafficSignalRef.ewGreen);
    let stoppedAtRedLight = false;
    if (isRedForMe) {
      const stops = agent.axis === 'z' ? [0, -260, -480] : [-280, 0, 280];
      for (const stopCoord of stops) {
        const distToStop = (stopCoord - posRef.current) * agent.dir;
        if (distToStop > 18 && distToStop < 29) {
          stoppedAtRedLight = true;
          break;
        }
      }
    }

    if (playerInFront) {
      // Slam the brakes & honk the horn!
      currentSpeedRef.current = Math.max(0, currentSpeedRef.current - 42 * dt);
      if (!wasBlockedRef.current) {
        wasBlockedRef.current = true;
        playCarHorn(pitchOffset);
      }
    } else if (stoppedAtRedLight) {
      wasBlockedRef.current = false;
      currentSpeedRef.current = Math.max(0, currentSpeedRef.current - 28 * dt);
    } else {
      wasBlockedRef.current = false;
      // Smoothly accelerate back to cruising speed
      currentSpeedRef.current = Math.min(agent.speed, currentSpeedRef.current + 12 * dt);
    }

    posRef.current += agent.dir * currentSpeedRef.current * dt;
    if (posRef.current > agent.maxBound) posRef.current = agent.minBound;
    if (posRef.current < agent.minBound) posRef.current = agent.maxBound;

    const nextX = agent.axis === 'x' ? posRef.current : agent.laneCoord;
    const nextZ = agent.axis === 'z' ? posRef.current : agent.laneCoord;
    groupRef.current.position.set(nextX, 0, nextZ);

    // Register solid live vehicle collider so the player collides with traffic instead of phasing through
    if (isRacing) {
      collisionWorld.upsertVehicle(id, nextX, nextZ, 1.7);
    }
    updateWheelRig(wheelRig, currentSpeedRef.current, dt, 0);
  });

  const initX = agent.axis === 'x' ? agent.pos : agent.laneCoord;
  const initZ = agent.axis === 'z' ? agent.pos : agent.laneCoord;

  return (
    <group ref={groupRef} position={[initX, 0, initZ]} rotation={[0, rotY, 0]}>
      <primitive object={cloned} />
      {/* Subtle grounded contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[2.1, 4.5]} />
        <meshBasicMaterial color="#02040a" transparent opacity={0.5} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Adds living urban atmosphere to every city:
 * - Animated strolling pedestrians using studio-mannequin.glb along sidewalks
 * - Real 3D passenger traffic cars (taxi, kei wagon, hatchback, pickup) cruising avenues
 * - Intersection traffic light gantries (semáforos) & painted crosswalks
 * - Warm ground light pools beneath street lamps
 */
export function LivingCityDetails({ cityId, highQuality = true }: LivingCityDetailsProps) {
  const crosswalkRef = useRef<THREE.InstancedMesh>(null);
  const lightPoolRef = useRef<THREE.InstancedMesh>(null);
  const redBulbRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const yellowBulbRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const greenBulbRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Functional 12-second urban traffic light cycle (N-S green 5s -> yellow 1s -> E-W green 5s -> yellow 1s)
  useFrame(({ clock }) => {
    if (useGameStore.getState().isPaused) return;
    const phase = clock.getElapsedTime() % 12;
    const nsGreen = phase < 5;
    const yellow = (phase >= 5 && phase < 6) || phase >= 11;
    const ewGreen = phase >= 6 && phase < 11;

    trafficSignalRef.nsGreen = nsGreen;
    trafficSignalRef.ewGreen = ewGreen;
    trafficSignalRef.yellow = yellow;

    redBulbRefs.current.forEach((m) => m && m.color.set(!nsGreen && !yellow ? '#ef4444' : '#3b0a0a'));
    yellowBulbRefs.current.forEach((m) => m && m.color.set(yellow ? '#facc15' : '#422006'));
    greenBulbRefs.current.forEach((m) => m && m.color.set(nsGreen ? '#22c55e' : '#052e16'));
  });

  const data = useMemo(() => {
    let seed = cityId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 41, 777);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const shirtPalette = [
      '#38bdf8',
      '#f472b6',
      '#fb923c',
      '#facc15',
      '#34d399',
      '#e2e8f0',
      '#c084fc',
      '#f87171',
    ];

    // 1. Walking Pedestrians along sidewalks (first 2 cheer near the start line!)
    const pedestrians: PedestrianAgent[] = [
      {
        baseX: -18.8,
        baseZ: 205,
        axis: 'z',
        range: 0,
        speed: 1.2,
        phase: 0.4,
        shirtColor: '#ff7a18',
      },
      {
        baseX: 18.8,
        baseZ: 198,
        axis: 'z',
        range: 0,
        speed: 1.2,
        phase: 1.8,
        shirtColor: '#38bdf8',
      },
    ];
    const pedCount = highQuality ? 8 : 4;
    for (let i = 2; i < pedCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      pedestrians.push({
        baseX: side * (18.6 + rand() * 1.8),
        baseZ: -260 + ((i - 2) / Math.max(1, pedCount - 2)) * 440,
        axis: 'z',
        range: 16 + rand() * 20,
        speed: 1.25 + rand() * 0.7,
        phase: rand() * Math.PI * 2,
        shirtColor: shirtPalette[Math.floor(rand() * shirtPalette.length)],
      });
    }

    // 2. Real 3D Passenger Traffic Cars cruising outer lanes (VRAM-friendly count)
    const traffic: TrafficCarAgent[] = [];
    const trafficCount = highQuality ? 8 : 4;
    const pickModel = (idx: number) => {
      // Extra yellow taxis in New York!
      if (cityId === 'new-york-neon-crossroads' && idx % 3 === 0) {
        return TRAFFIC_VEHICLE_URLS[0];
      }
      return TRAFFIC_VEHICLE_URLS[idx % TRAFFIC_VEHICLE_URLS.length];
    };

    for (let i = 0; i < trafficCount; i++) {
      const kind = i % 4;
      const modelUrl = pickModel(i);
      if (kind === 0) {
        traffic.push({
          laneCoord: 10.5,
          pos: -560 + (i / trafficCount) * 800,
          axis: 'z',
          dir: -1,
          speed: 18 + rand() * 9,
          minBound: -680,
          maxBound: 300,
          modelUrl,
        });
      } else if (kind === 1) {
        traffic.push({
          laneCoord: -10.5,
          pos: -540 + (i / trafficCount) * 800,
          axis: 'z',
          dir: 1,
          speed: 16 + rand() * 8,
          minBound: -680,
          maxBound: 300,
          modelUrl,
        });
      } else if (kind === 2) {
        const dir = i % 2 === 0 ? 1 : -1;
        traffic.push({
          laneCoord: dir === 1 ? 9.5 : -9.5,
          pos: -460 + rand() * 920,
          axis: 'x',
          dir,
          speed: 17 + rand() * 8,
          minBound: -540,
          maxBound: 540,
          modelUrl,
        });
      } else {
        const dir = i % 2 === 0 ? 1 : -1;
        traffic.push({
          laneCoord: dir === 1 ? -471 : -489,
          pos: -460 + rand() * 920,
          axis: 'x',
          dir,
          speed: 19 + rand() * 9,
          minBound: -540,
          maxBound: 540,
          modelUrl,
        });
      }
    }

    // 3. Crosswalk white stripes at major intersections
    const crosswalks: Array<{ x: number; z: number; rotY: number }> = [];
    const intersections: Array<[number, number]> = [
      [0, 0],
      [0, -260],
      [0, -480],
      [280, 0],
      [280, -260],
      [-280, 0],
      [-280, -260],
    ];
    for (const [ix, iz] of intersections) {
      for (let s = -11; s <= 11; s += 3.2) {
        crosswalks.push({ x: ix + s, z: iz + 17, rotY: 0 });
        crosswalks.push({ x: ix + s, z: iz - 17, rotY: 0 });
        crosswalks.push({ x: ix + 17, z: iz + s, rotY: Math.PI / 2 });
        crosswalks.push({ x: ix - 17, z: iz + s, rotY: Math.PI / 2 });
      }
    }

    // 4. Warm Light Pools on the asphalt beneath street lamps along central avenue
    const lightPools: Array<{ x: number; z: number }> = [];
    for (let z = -520; z <= 260; z += 44) {
      if (Math.abs(z) < 24 || Math.abs(z + 260) < 24 || Math.abs(z + 480) < 24) continue;
      lightPools.push({ x: -13.5, z });
      lightPools.push({ x: 13.5, z });
    }

    return { pedestrians, traffic, crosswalks, intersections, lightPools };
  }, [cityId, highQuality]);

  useEffect(() => {
    if (crosswalkRef.current) {
      data.crosswalks.forEach((cw, i) => {
        dummy.position.set(cw.x, 0.035, cw.z);
        dummy.rotation.set(-Math.PI / 2, 0, cw.rotY);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        crosswalkRef.current!.setMatrixAt(i, dummy.matrix);
      });
      crosswalkRef.current.instanceMatrix.needsUpdate = true;
    }

    if (lightPoolRef.current) {
      data.lightPools.forEach((lp, i) => {
        dummy.position.set(lp.x, 0.025, lp.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lightPoolRef.current!.setMatrixAt(i, dummy.matrix);
      });
      lightPoolRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [data, dummy]);

  return (
    <group>
      {/* Painted Intersection Crosswalks */}
      <instancedMesh ref={crosswalkRef} args={[undefined, undefined, data.crosswalks.length]}>
        <planeGeometry args={[1.3, 4.2]} />
        <meshBasicMaterial color="#e2e8f0" transparent opacity={0.62} />
      </instancedMesh>

      {/* Warm Street Lamp Ground Glow Pools */}
      <instancedMesh ref={lightPoolRef} args={[undefined, undefined, data.lightPools.length]}>
        <circleGeometry args={[7.5, 16]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.11} depthWrite={false} />
      </instancedMesh>

      {/* Traffic Light Gantries (Semáforos) at Major Intersections */}
      {data.intersections.slice(0, 5).map(([ix, iz], idx) => (
        <group key={`tl-${idx}`} position={[ix + 17.5, 0, iz - 17.5]}>
          {/* Vertical post */}
          <mesh position={[0, 4.5, 0]}>
            <cylinderGeometry args={[0.16, 0.22, 9, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
          </mesh>
          {/* Cantilever arm over road */}
          <mesh position={[-5, 8.6, 0]}>
            <boxGeometry args={[10, 0.22, 0.22]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
          </mesh>
          {/* Signal Box + Green / Amber / Red Lamps */}
          <mesh position={[-6.5, 8.1, 0]}>
            <boxGeometry args={[0.7, 1.9, 0.5]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[-6.5, 8.65, 0.28]}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshBasicMaterial
              ref={(el) => {
                redBulbRefs.current[idx] = el;
              }}
              color="#3b0a0a"
            />
          </mesh>
          <mesh position={[-6.5, 8.1, 0.28]}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshBasicMaterial
              ref={(el) => {
                yellowBulbRefs.current[idx] = el;
              }}
              color="#422006"
            />
          </mesh>
          <mesh position={[-6.5, 7.55, 0.28]}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshBasicMaterial
              ref={(el) => {
                greenBulbRefs.current[idx] = el;
              }}
              color="#22c55e"
            />
          </mesh>
        </group>
      ))}

      {/* Strolling Pedestrians using studio-mannequin.glb */}
      <Suspense fallback={null}>
        <MannequinPedestrians pedestrians={data.pedestrians} />
      </Suspense>

      {/* Real 3D Passenger Traffic Vehicles */}
      <Suspense fallback={null}>
        {data.traffic.map((agent, idx) => (
          <TrafficVehicleInstance
            key={`${cityId}-t-${idx}`}
            id={`${cityId}-t-${idx}`}
            agent={agent}
          />
        ))}
      </Suspense>
    </group>
  );
}
