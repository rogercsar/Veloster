import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';

export interface CarImpactSource {
  x: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
}

/** Shared live car motion ref read by SmashableProps every frame at 0 React overhead */
export const liveCarImpactRef: CarImpactSource = {
  x: 0,
  z: 220,
  vx: 0,
  vz: 0,
  speed: 0,
};

type PropKind = 'table' | 'chair' | 'cone';

interface DynamicProp {
  kind: PropKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  radius: number;
  halfHeight: number;
  color: string;
  active: boolean;
}

interface SmashablePropsProps {
  cityId: string;
  runId: number;
}

/**
 * Dynamic café tables, chairs, and traffic cones placed along sidewalks & plazas.
 * When hit by the player's car, they launch into the air, spin, bounce, and roll away!
 */
export function SmashableProps({ cityId, runId }: SmashablePropsProps) {
  const tableMeshRef = useRef<THREE.InstancedMesh>(null);
  const tableLegMeshRef = useRef<THREE.InstancedMesh>(null);
  const chairMeshRef = useRef<THREE.InstancedMesh>(null);
  const coneMeshRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const initialProps = useMemo(() => {
    const tables: DynamicProp[] = [];
    const chairs: DynamicProp[] = [];
    const cones: DynamicProp[] = [];

    let seed = cityId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 1337);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const isMiami = cityId === 'miami-beach-deco-drive';
    const tableColors = isMiami ? ['#f472b6', '#38bdf8', '#f8fafc'] : ['#e2e8f0', '#fb923c', '#cbd5e1'];
    const chairColors = isMiami ? ['#2dd4bf', '#fb7185', '#facc15'] : ['#ff7a18', '#eab308', '#38bdf8'];

    // Place café patio clusters (1 table + 2 chairs) along the sidewalk edges of main avenues
    const addPatio = (px: number, pz: number) => {
      tables.push({
        kind: 'table',
        x: px,
        y: 0.45,
        z: pz,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: rand() * Math.PI * 2,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        radius: 0.9,
        halfHeight: 0.45,
        color: tableColors[Math.floor(rand() * tableColors.length)],
        active: false,
      });

      for (const offset of [
        [-1.1, 0],
        [1.1, 0],
      ]) {
        chairs.push({
          kind: 'chair',
          x: px + offset[0],
          y: 0.38,
          z: pz + offset[1] + (rand() - 0.5) * 0.4,
          vx: 0,
          vy: 0,
          vz: 0,
          rx: 0,
          ry: rand() * Math.PI * 2,
          rz: 0,
          vrx: 0,
          vry: 0,
          vrz: 0,
          radius: 0.55,
          halfHeight: 0.38,
          color: chairColors[Math.floor(rand() * chairColors.length)],
          active: false,
        });
      }
    };

    // Along central N-S avenue sidewalks (x = ±18.5)
    for (let z = 190; z >= -480; z -= 34) {
      if (Math.abs(z) < 24 || Math.abs(z + 260) < 24 || Math.abs(z + 480) < 24) continue;
      addPatio(-19.5, z);
      addPatio(19.5, z + 10);
    }

    // Along East & West boulevards (x = ±280, sidewalk at ±17)
    for (let z = -440; z <= 60; z += 48) {
      if (Math.abs(z) < 24 || Math.abs(z + 260) < 24) continue;
      addPatio(263, z);
      addPatio(-263, z);
    }

    // Along North Boulevard (z = -480, sidewalk at z = -462)
    for (let x = -220; x <= 220; x += 48) {
      if (Math.abs(x) < 24) continue;
      addPatio(x, -462);
    }

    // Street cones near corners & apexes (fun to smash through!)
    const coneSpots: Array<[number, number]> = [
      [-14, 150],
      [-14, 144],
      [-14, 138],
      [14, 40],
      [14, 34],
      [14, 28],
      [20, -140],
      [26, -146],
      [32, -152],
      [262, -290],
      [262, -296],
      [262, -302],
      [-262, -320],
      [-262, -326],
      [-262, -332],
      [80, -464],
      [74, -464],
      [68, -464],
    ];
    for (const [cx, cz] of coneSpots) {
      cones.push({
        kind: 'cone',
        x: cx,
        y: 0.42,
        z: cz,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        radius: 0.45,
        halfHeight: 0.42,
        color: '#ff5500',
        active: false,
      });
    }

    return { tables, chairs, cones };
  }, [cityId, runId]);

  const propsRef = useRef(initialProps);

  useEffect(() => {
    // Deep-clone on city or race restart so all props reset cleanly
    propsRef.current = {
      tables: initialProps.tables.map((p) => ({ ...p })),
      chairs: initialProps.chairs.map((p) => ({ ...p })),
      cones: initialProps.cones.map((p) => ({ ...p })),
    };

    const color = new THREE.Color();
    if (tableMeshRef.current) {
      initialProps.tables.forEach((p, i) => {
        tableMeshRef.current!.setColorAt(i, color.set(p.color));
      });
      if (tableMeshRef.current.instanceColor) {
        tableMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
    if (chairMeshRef.current) {
      initialProps.chairs.forEach((p, i) => {
        chairMeshRef.current!.setColorAt(i, color.set(p.color));
      });
      if (chairMeshRef.current.instanceColor) {
        chairMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [initialProps]);

  useFrame((_, delta) => {
    if (useGameStore.getState().isPaused) return;
    const dt = Math.min(delta, 0.05);
    const car = liveCarImpactRef;
    const carRadius = 1.65;

    const stepList = (list: DynamicProp[]) => {
      for (let i = 0; i < list.length; i++) {
        const p = list[i];

        // Check collision with the moving player car
        const dx = p.x - car.x;
        const dz = p.z - car.z;
        const hitDist = carRadius + p.radius;
        const distSq = dx * dx + dz * dz;

        if (distSq < hitDist * hitDist && p.y < 2.2) {
          const dist = Math.max(0.05, Math.sqrt(distSq));
          const nx = dx / dist;
          const nz = dz / dist;
          const impactSpeed = Math.max(8, Math.abs(car.speed));

          // Launch the prop forward + sideways + upward with wild spin!
          p.active = true;
          p.vx = car.vx * 1.15 + nx * (6 + impactSpeed * 0.45);
          p.vz = car.vz * 1.15 + nz * (6 + impactSpeed * 0.45);
          p.vy = Math.min(18, 4.5 + impactSpeed * 0.28 + (i % 3) * 1.1);

          const spinBoost = 4 + impactSpeed * 0.22;
          p.vrx = (nx > 0 ? 1 : -1) * spinBoost;
          p.vry = ((i % 2 === 0 ? 1 : -1) * spinBoost) * 0.8;
          p.vrz = (nz > 0 ? -1 : 1) * spinBoost;

          // Push clear of car immediately
          p.x = car.x + nx * (hitDist + 0.15);
          p.z = car.z + nz * (hitDist + 0.15);
        }

        if (p.active) {
          // Gravity & 3D ballistic motion
          p.vy -= 26 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;

          // Spin & tumble
          p.rx += p.vrx * dt;
          p.ry += p.vry * dt;
          p.rz += p.vrz * dt;

          // Ground bounce + rolling friction
          if (p.y <= p.halfHeight) {
            p.y = p.halfHeight;
            if (Math.abs(p.vy) > 2.2) {
              p.vy = -p.vy * 0.48;
              p.vx *= 0.82;
              p.vz *= 0.82;
              p.vrx *= 0.78;
              p.vry *= 0.78;
              p.vrz *= 0.78;
            } else {
              p.vy = 0;
              // Rolling drag on asphalt
              const drag = Math.max(0, 1 - 2.4 * dt);
              p.vx *= drag;
              p.vz *= drag;
              p.vrx *= drag;
              p.vry *= drag;
              p.vrz *= drag;
              if (Math.hypot(p.vx, p.vz) < 0.15) {
                p.vx = 0;
                p.vz = 0;
                p.vrx = 0;
                p.vry = 0;
                p.vrz = 0;
                p.active = false;
              }
            }
          }
        }
      }
    };

    const { tables, chairs, cones } = propsRef.current;
    stepList(tables);
    stepList(chairs);
    stepList(cones);

    // Sync InstancedMeshes
    if (tableMeshRef.current && tableLegMeshRef.current) {
      for (let i = 0; i < tables.length; i++) {
        const p = tables[i];
        dummy.position.set(p.x, p.y + 0.35, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tableMeshRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, p.y - 0.05, p.z);
        dummy.updateMatrix();
        tableLegMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      tableMeshRef.current.instanceMatrix.needsUpdate = true;
      tableLegMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (chairMeshRef.current) {
      for (let i = 0; i < chairs.length; i++) {
        const p = chairs[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        chairMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      chairMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (coneMeshRef.current) {
      for (let i = 0; i < cones.length; i++) {
        const p = cones[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coneMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      coneMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Café Table Tops */}
      <instancedMesh
        ref={tableMeshRef}
        args={[undefined, undefined, initialProps.tables.length]}
        castShadow
      >
        <cylinderGeometry args={[0.78, 0.78, 0.1, 12]} />
        <meshStandardMaterial roughness={0.4} metalness={0.2} />
      </instancedMesh>

      {/* Café Table Pedestals */}
      <instancedMesh
        ref={tableLegMeshRef}
        args={[undefined, undefined, initialProps.tables.length]}
      >
        <cylinderGeometry args={[0.1, 0.35, 0.8, 8]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
      </instancedMesh>

      {/* Café Chairs */}
      <instancedMesh
        ref={chairMeshRef}
        args={[undefined, undefined, initialProps.chairs.length]}
        castShadow
      >
        <boxGeometry args={[0.62, 0.78, 0.62]} />
        <meshStandardMaterial roughness={0.5} metalness={0.15} />
      </instancedMesh>

      {/* Traffic Cones */}
      <instancedMesh
        ref={coneMeshRef}
        args={[undefined, undefined, initialProps.cones.length]}
        castShadow
      >
        <coneGeometry args={[0.32, 0.85, 8]} />
        <meshStandardMaterial color="#ff5500" roughness={0.45} />
      </instancedMesh>
    </group>
  );
}
