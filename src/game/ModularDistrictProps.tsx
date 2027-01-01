import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { collisionWorld, type ObstacleBox } from './collisionWorld';

interface PlacedProp {
  url: string;
  position: [number, number, number];
  rotationY: number;
  scale?: number;
  /** Optional XZ collider half-extents (halfW, halfD) for solid buildings */
  collider?: [number, number];
  /** Decorative street furniture / extra trees skipped on Low/Mobile quality */
  detail?: boolean;
}

const P = (file: string) => `./models/predios/${file}`;

/**
 * Hand-crafted modular 3D districts for each of the 6 cities using real .glb buildings,
 * houses, schools, hospitals, stadiums, fountains, trees, and street furniture!
 */
const CITY_MODULAR_LAYOUTS: Record<string, PlacedProp[]> = {
  'new-york-neon-crossroads': [
    // Midtown Glass Offices, Brick Apartments & Restaurant Row lining Broadway
    { url: P('glass-office-block.glb'), position: [-54, 0, 155], rotationY: Math.PI / 2, collider: [20, 26] },
    { url: P('restaurant-row.glb'), position: [42, 0, 165], rotationY: -Math.PI / 2, collider: [9, 13] },
    { url: P('brick-apartment-building.glb'), position: [48, 0, 105], rotationY: -Math.PI / 2, collider: [14, 20] },
    { url: P('glass-office-block.glb'), position: [-54, 0, 55], rotationY: Math.PI / 2, collider: [20, 26] },
    { url: P('restaurant-row.glb'), position: [42, 0, 48], rotationY: -Math.PI / 2, collider: [9, 13] },
    { url: P('brick-apartment-building.glb'), position: [-48, 0, -90], rotationY: Math.PI / 2, collider: [14, 20] },
    { url: P('glass-office-block.glb'), position: [54, 0, -110], rotationY: -Math.PI / 2, collider: [20, 26] },
    { url: P('apartment-block.glb'), position: [-42, 0, -175], rotationY: Math.PI / 2, collider: [8, 10] },
    // Authentic NYC sidewalk street furniture
    { url: P('corner-newsstand.glb'), position: [-21, 0.12, 130], rotationY: Math.PI / 2, collider: [1.4, 1.4] },
    { url: P('corner-newsstand.glb'), position: [21, 0.12, -35], rotationY: -Math.PI / 2, collider: [1.4, 1.4], detail: true },
    { url: P('bus-stop.glb'), position: [20.5, 0.12, 135], rotationY: -Math.PI / 2, collider: [1.2, 2.0] },
    { url: P('bus-stop.glb'), position: [-20.5, 0.12, -55], rotationY: Math.PI / 2, collider: [1.2, 2.0], detail: true },
    { url: P('glass-phone-booth.glb'), position: [-20, 0.12, 175], rotationY: Math.PI / 2, detail: true },
    { url: P('glass-phone-booth.glb'), position: [20, 0.12, 85], rotationY: -Math.PI / 2, detail: true },
    { url: P('street-mailbox.glb'), position: [-19.5, 0.12, 150], rotationY: Math.PI / 2, detail: true },
    { url: P('street-mailbox.glb'), position: [19.5, 0.12, 25], rotationY: -Math.PI / 2, detail: true },
  ],

  'miami-beach-deco-drive': [
    // Coastal Motels, Pastel Apartments, Plaza Fountain & Gazebo
    { url: P('roadside-motel.glb'), position: [-52, 0, 145], rotationY: Math.PI / 2, collider: [17, 29] },
    { url: P('apartment-block.glb'), position: [42, 0, 160], rotationY: -Math.PI / 2, collider: [8, 10] },
    { url: P('apartment-block.glb'), position: [42, 0, 115], rotationY: -Math.PI / 2, collider: [8, 10] },
    { url: P('roadside-motel.glb'), position: [-52, 0, 50], rotationY: Math.PI / 2, collider: [17, 29] },
    { url: P('apartment-block.glb'), position: [42, 0, -90], rotationY: -Math.PI / 2, collider: [8, 10] },
    { url: P('roadside-motel.glb'), position: [-52, 0, -135], rotationY: Math.PI / 2, collider: [17, 29] },
    // Beachfront Plaza: Fountain + Wooden Gazebo + Benches
    { url: P('tiered-fountain.glb'), position: [38, 0, 60], rotationY: 0, collider: [2, 2] },
    { url: P('octagonal-wooden-gazebo.glb'), position: [48, 0, 42], rotationY: 0, collider: [2.4, 2.4] },
    { url: P('park-bench.glb'), position: [21, 0.12, 140], rotationY: -Math.PI / 2, detail: true },
    { url: P('park-bench.glb'), position: [21, 0.12, 75], rotationY: -Math.PI / 2, detail: true },
    { url: P('park-bench.glb'), position: [-21, 0.12, 95], rotationY: Math.PI / 2, detail: true },
    // Real 3D Coconut Palms lining Ocean Drive
    { url: P('coconut-palm.glb'), position: [-22, 0, 185], rotationY: 0.4 },
    { url: P('coconut-palm.glb'), position: [22, 0, 180], rotationY: 1.8 },
    { url: P('coconut-palm.glb'), position: [-22, 0, 125], rotationY: 2.3, detail: true },
    { url: P('coconut-palm.glb'), position: [22, 0, 120], rotationY: 0.9 },
    { url: P('coconut-palm.glb'), position: [-22, 0, 65], rotationY: 3.1 },
    { url: P('coconut-palm.glb'), position: [22, 0, 35], rotationY: 1.2, detail: true },
    { url: P('coconut-palm.glb'), position: [-22, 0, -65], rotationY: 0.5, detail: true },
    { url: P('coconut-palm.glb'), position: [22, 0, -120], rotationY: 2.7, detail: true },
  ],

  'chicago-loop': [
    // Iconic Football Stadium, Brick Factories, Fire Station & Classic Brick Apartments
    { url: P('football-stadium.glb'), position: [122, 0, -130], rotationY: 0, collider: [88, 70] },
    { url: P('city-fire-station.glb'), position: [-56, 0, 150], rotationY: Math.PI / 2, collider: [25, 30] },
    { url: P('brick-factory.glb'), position: [56, 0, 135], rotationY: -Math.PI / 2, collider: [18, 32] },
    { url: P('brick-apartment-building.glb'), position: [-48, 0, 65], rotationY: Math.PI / 2, collider: [14, 20] },
    { url: P('brick-apartment-building.glb'), position: [48, 0, 60], rotationY: -Math.PI / 2, collider: [14, 20] },
    { url: P('brick-factory.glb'), position: [-56, 0, -125], rotationY: Math.PI / 2, collider: [18, 32] },
    { url: P('brick-wall-shopfront.glb'), position: [-24, 0, 110], rotationY: Math.PI / 2, collider: [1.5, 2.2] },
    { url: P('brick-wall-shopfront.glb'), position: [24, 0, 95], rotationY: -Math.PI / 2, collider: [1.5, 2.2] },
    // Classic Victorian Gas Lamps
    { url: P('victorian-gas-lamp.glb'), position: [-19, 0.12, 175], rotationY: 0 },
    { url: P('victorian-gas-lamp.glb'), position: [19, 0.12, 175], rotationY: 0 },
    { url: P('victorian-gas-lamp.glb'), position: [-19, 0.12, 95], rotationY: 0 },
    { url: P('victorian-gas-lamp.glb'), position: [19, 0.12, 95], rotationY: 0 },
  ],

  'los-angeles-palm-boulevard': [
    // California Residential Neighborhood, Elementary School, Motels & Palm Boulevard
    { url: P('family-house.glb'), position: [-38, 0, 180], rotationY: Math.PI / 2, collider: [7, 8] },
    { url: P('colonial-house.glb'), position: [40, 0, 175], rotationY: -Math.PI / 2, collider: [8, 9] },
    { url: P('family-house.glb'), position: [-38, 0, 145], rotationY: Math.PI / 2, collider: [7, 8] },
    { url: P('roadside-motel.glb'), position: [52, 0, 110], rotationY: -Math.PI / 2, collider: [17, 29] },
    { url: P('elementary-school.glb'), position: [-60, 0, 65], rotationY: Math.PI / 2, collider: [24, 32] },
    { url: P('colonial-house.glb'), position: [40, 0, 48], rotationY: -Math.PI / 2, collider: [8, 9] },
    { url: P('roadside-motel.glb'), position: [-52, 0, -110], rotationY: Math.PI / 2, collider: [17, 29] },
    { url: P('family-house.glb'), position: [38, 0, -90], rotationY: -Math.PI / 2, collider: [7, 8] },
    { url: P('bus-stop.glb'), position: [-20.5, 0.12, 120], rotationY: Math.PI / 2, collider: [1.2, 2.0] },
    // Real 3D California Palms
    { url: P('coconut-palm.glb'), position: [-22, 0, 195], rotationY: 0.2 },
    { url: P('coconut-palm.glb'), position: [22, 0, 195], rotationY: 1.5 },
    { url: P('coconut-palm.glb'), position: [-22, 0, 130], rotationY: 2.1, detail: true },
    { url: P('coconut-palm.glb'), position: [22, 0, 130], rotationY: 0.7 },
    { url: P('coconut-palm.glb'), position: [-22, 0, 50], rotationY: 1.9 },
    { url: P('coconut-palm.glb'), position: [22, 0, 50], rotationY: 3.0, detail: true },
    { url: P('coconut-palm.glb'), position: [-22, 0, -70], rotationY: 0.9, detail: true },
    { url: P('coconut-palm.glb'), position: [22, 0, -130], rotationY: 2.4, detail: true },
  ],

  'las-vegas-desert-strip': [
    // Strip Resorts, Restaurants, Illuminated Fountains, Palms & Desert Power Towers
    { url: P('glass-office-block.glb'), position: [-54, 0, 155], rotationY: Math.PI / 2, collider: [20, 26] },
    { url: P('restaurant-row.glb'), position: [42, 0, 160], rotationY: -Math.PI / 2, collider: [9, 13] },
    { url: P('roadside-motel.glb'), position: [52, 0, 105], rotationY: -Math.PI / 2, collider: [17, 29] },
    { url: P('tiered-fountain.glb'), position: [-32, 0, 95], rotationY: 0, collider: [2, 2] },
    { url: P('tiered-fountain.glb'), position: [-32, 0, 65], rotationY: 0, collider: [2, 2] },
    { url: P('glass-office-block.glb'), position: [-54, 0, -125], rotationY: Math.PI / 2, collider: [20, 26] },
    { url: P('restaurant-row.glb'), position: [42, 0, -145], rotationY: -Math.PI / 2, collider: [9, 13] },
    { url: P('lattice-transmission-tower.glb'), position: [-95, 0, -320], rotationY: 0.4, collider: [6, 6] },
    { url: P('lattice-transmission-tower.glb'), position: [95, 0, -400], rotationY: 1.1, collider: [6, 6] },
    { url: P('coconut-palm.glb'), position: [-22, 0, 185], rotationY: 0.6 },
    { url: P('coconut-palm.glb'), position: [22, 0, 185], rotationY: 2.0 },
    { url: P('coconut-palm.glb'), position: [-22, 0, 125], rotationY: 1.3 },
    { url: P('coconut-palm.glb'), position: [22, 0, 60], rotationY: 2.8 },
  ],

  'seattle-waterfront': [
    // General Hospital, Autumn Park Trees, Colonial Houses, Gazebo & Victorian Lamps
    { url: P('general-hospital.glb'), position: [-72, 0, 130], rotationY: Math.PI / 2, collider: [34, 46] },
    { url: P('colonial-house.glb'), position: [40, 0, 175], rotationY: -Math.PI / 2, collider: [8, 9] },
    { url: P('colonial-house.glb'), position: [40, 0, 135], rotationY: -Math.PI / 2, collider: [8, 9] },
    { url: P('octagonal-wooden-gazebo.glb'), position: [42, 0, 75], rotationY: 0, collider: [2.4, 2.4] },
    { url: P('tiered-fountain.glb'), position: [42, 0, 50], rotationY: 0, collider: [2, 2] },
    { url: P('brick-apartment-building.glb'), position: [-48, 0, -105], rotationY: Math.PI / 2, collider: [14, 20] },
    { url: P('voxel-corner-shop.glb'), position: [34, 0, -80], rotationY: -Math.PI / 2, collider: [3, 3] },
    // Lush Autumn & Oak Park Trees
    { url: P('sweetgum-in-autumn.glb'), position: [-24, 0, 185], rotationY: 0.5 },
    { url: P('oak-tree.glb'), position: [25, 0, 155], rotationY: 1.2 },
    { url: P('sweetgum-in-autumn.glb'), position: [25, 0, 100], rotationY: 2.1 },
    { url: P('oak-tree.glb'), position: [-25, 0, 55], rotationY: 0.8 },
    { url: P('sweetgum-in-autumn.glb'), position: [25, 0, 35], rotationY: 1.7 },
    { url: P('oak-tree.glb'), position: [-25, 0, -55], rotationY: 2.8 },
    { url: P('park-bench.glb'), position: [20.5, 0.12, 80], rotationY: -Math.PI / 2, detail: true },
    { url: P('park-bench.glb'), position: [20.5, 0.12, 55], rotationY: -Math.PI / 2, detail: true },
    { url: P('victorian-gas-lamp.glb'), position: [-19, 0.12, 165], rotationY: 0, detail: true },
    { url: P('victorian-gas-lamp.glb'), position: [19, 0.12, 165], rotationY: 0, detail: true },
  ],
};

/**
 * Renders all placements sharing the same GLB URL using GPU InstancedMesh
 * (exact child local transforms preserved via matrixWorld), drastically reducing
 * draw calls and cloned scene graphs for repeated buildings, palms, trees, and benches.
 */
function InstancedGlbGroup({ url, props }: { url: string; props: PlacedProp[] }) {
  const { scene } = useGLTF(url);
  const meshRefs = useRef<Array<THREE.InstancedMesh | null>>([]);

  const parts = useMemo(() => {
    scene.updateMatrixWorld(true);
    const list: Array<{
      geometry: THREE.BufferGeometry;
      material: THREE.Material;
      localMatrix: THREE.Matrix4;
    }> = [];
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (mesh.geometry && mat) {
          list.push({
            geometry: mesh.geometry,
            material: mat,
            localMatrix: mesh.matrixWorld.clone(),
          });
        }
      }
    });
    return list;
  }, [scene]);

  useEffect(() => {
    const propMatrix = new THREE.Matrix4();
    const finalMatrix = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scaleVec = new THREE.Vector3();

    for (let p = 0; p < parts.length; p++) {
      const inst = meshRefs.current[p];
      if (!inst) continue;
      const localMat = parts[p].localMatrix;

      props.forEach((prop, i) => {
        const s = prop.scale ?? 1;
        pos.set(prop.position[0], prop.position[1], prop.position[2]);
        euler.set(0, prop.rotationY, 0);
        quat.setFromEuler(euler);
        scaleVec.set(s, s, s);
        propMatrix.compose(pos, quat, scaleVec);
        finalMatrix.multiplyMatrices(propMatrix, localMat);
        inst.setMatrixAt(i, finalMatrix);
      });
      inst.instanceMatrix.needsUpdate = true;
    }
  }, [parts, props]);

  return (
    <group>
      {parts.map((part, idx) => (
        <instancedMesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          args={[part.geometry, part.material, props.length]}
          frustumCulled={false}
          receiveShadow
        />
      ))}
    </group>
  );
}

interface ModularDistrictProps {
  cityId: string;
  previewOnly?: boolean;
  highQuality?: boolean;
}

export function ModularDistrictProps({
  cityId,
  previewOnly = false,
  highQuality = true,
}: ModularDistrictProps) {
  const items = useMemo(() => {
    const raw = CITY_MODULAR_LAYOUTS[cityId] ?? CITY_MODULAR_LAYOUTS['new-york-neon-crossroads'];
    return raw.filter((item) => {
      // In Menu/Garage showroom (car at z = 160), skip far-away northern props to save VRAM & load time
      if (previewOnly && item.position[2] < 10) return false;
      // On Low/Mobile quality, skip minor street furniture & extra trees
      if (!highQuality && item.detail) return false;
      return true;
    });
  }, [cityId, previewOnly, highQuality]);

  // Group placements by unique GLB URL so repeated models share a single GPU InstancedMesh!
  const groupedByUrl = useMemo(() => {
    const map = new Map<string, PlacedProp[]>();
    for (const item of items) {
      const list = map.get(item.url);
      if (list) list.push(item);
      else map.set(item.url, [item]);
    }
    return Array.from(map.entries());
  }, [items]);

  useEffect(() => {
    if (previewOnly) return;
    const boxes: ObstacleBox[] = [];
    for (const item of items) {
      if (!item.collider) continue;
      const [hw, hd] = item.collider;
      boxes.push({
        minX: item.position[0] - hw,
        maxX: item.position[0] + hw,
        minZ: item.position[2] - hd,
        maxZ: item.position[2] + hd,
      });
    }
    collisionWorld.setGlbObstacles(boxes);
    return () => {
      collisionWorld.setGlbObstacles([]);
    };
  }, [items, previewOnly]);

  return (
    <group>
      {groupedByUrl.map(([url, groupProps]) => (
        <Suspense key={`${cityId}-${url}`} fallback={null}>
          <InstancedGlbGroup url={url} props={groupProps} />
        </Suspense>
      ))}
    </group>
  );
}
