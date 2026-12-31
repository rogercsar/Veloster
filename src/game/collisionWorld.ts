import * as THREE from 'three';

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface DynamicVehicleCollider {
  x: number;
  z: number;
  radius: number;
}

/**
 * Lightweight, zero-allocation runtime collision registry for open-city racing.
 * Populated from buildings, poles, and live moving vehicles (traffic + AI rivals).
 */
class CollisionWorld {
  private glbObstacles: ObstacleBox[] = [];
  private proceduralObstacles: ObstacleBox[] = [];
  private dynamicVehicles = new Map<string, DynamicVehicleCollider>();

  setGlbObstacles(boxes: ObstacleBox[]): void {
    this.glbObstacles = boxes;
  }

  setProceduralObstacles(boxes: ObstacleBox[]): void {
    this.proceduralObstacles = boxes;
  }

  upsertVehicle(id: string, x: number, z: number, radius = 1.6): void {
    const existing = this.dynamicVehicles.get(id);
    if (existing) {
      existing.x = x;
      existing.z = z;
      existing.radius = radius;
    } else {
      this.dynamicVehicles.set(id, { x, z, radius });
    }
  }

  removeVehicle(id: string): void {
    this.dynamicVehicles.delete(id);
  }

  clear(): void {
    this.glbObstacles = [];
    this.proceduralObstacles = [];
    this.dynamicVehicles.clear();
  }

  /**
   * Resolves Circle-vs-AABB collisions in the XZ plane.
   * Returns whether any collision occurred plus the penetration normal & push-out.
   */
  resolveCircle(
    x: number,
    z: number,
    radius: number
  ): { x: number; z: number; hit: boolean; normalX: number; normalZ: number } {
    let px = x;
    let pz = z;
    let hit = false;
    let normalX = 0;
    let normalZ = 0;

    const lists = [this.glbObstacles, this.proceduralObstacles];

    // Two solver passes handle corners cleanly without snagging
    for (let pass = 0; pass < 2; pass++) {
      for (const list of lists) {
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          // Fast broadphase AABB reject
          if (
            px + radius < b.minX ||
            px - radius > b.maxX ||
            pz + radius < b.minZ ||
            pz - radius > b.maxZ
          ) {
            continue;
          }

          const closestX = Math.max(b.minX, Math.min(px, b.maxX));
          const closestZ = Math.max(b.minZ, Math.min(pz, b.maxZ));
          const dx = px - closestX;
          const dz = pz - closestZ;
          const distSq = dx * dx + dz * dz;

          if (distSq < radius * radius) {
            hit = true;
            if (distSq > 1e-6) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const nz = dz / dist;
              const push = radius - dist;
              px += nx * push;
              pz += nz * push;
              normalX = nx;
              normalZ = nz;
            } else {
              // Center is inside box: push out along shallowest axis
              const dl = Math.abs(px - b.minX);
              const dr = Math.abs(b.maxX - px);
              const dt = Math.abs(pz - b.minZ);
              const db = Math.abs(b.maxZ - pz);
              const m = Math.min(dl, dr, dt, db);
              if (m === dl) {
                px = b.minX - radius;
                normalX = -1;
                normalZ = 0;
              } else if (m === dr) {
                px = b.maxX + radius;
                normalX = 1;
                normalZ = 0;
              } else if (m === dt) {
                pz = b.minZ - radius;
                normalX = 0;
                normalZ = -1;
              } else {
                pz = b.maxZ + radius;
                normalX = 0;
                normalZ = 1;
              }
            }
          }
        }
      }

      // Circle-vs-Circle collision against live moving traffic & AI rival vehicles
      for (const veh of this.dynamicVehicles.values()) {
        const dx = px - veh.x;
        const dz = pz - veh.z;
        const minDist = radius + veh.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          hit = true;
          const dist = Math.max(0.01, Math.sqrt(distSq));
          const nx = dx / dist;
          const nz = dz / dist;
          const push = minDist - dist;
          px += nx * push;
          pz += nz * push;
          normalX = nx;
          normalZ = nz;
        }
      }
    }

    return { x: px, z: pz, hit, normalX, normalZ };
  }
}

export const collisionWorld = new CollisionWorld();

const NON_COLLIDABLE_PATTERN =
  /street|road|base|plaza|ground|asphalt|sidewalk|lot|lake|river|water|beach|park|hill|freeway|sky|terrain|bridge|railway|elevated|pier_0|pier_1|pier_2|pier_3|pier_4/i;

/**
 * Extracts solid obstacle AABBs from a loaded GLB city scene in world space.
 * Automatically filters out flat road surfaces and high overhead structures so streets stay open.
 */
export function extractCityObstacles(root: THREE.Object3D): ObstacleBox[] {
  root.updateMatrixWorld(true);
  const boxes: ObstacleBox[] = [];
  const tempBox = new THREE.Box3();

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const name = `${mesh.name} ${mesh.parent?.name ?? ''}`;
    if (NON_COLLIDABLE_PATTERN.test(name)) return;

    tempBox.setFromObject(mesh);
    if (tempBox.isEmpty()) return;

    const sizeX = tempBox.max.x - tempBox.min.x;
    const sizeZ = tempBox.max.z - tempBox.min.z;

    // Skip flat ground/curb decals (< 0.35m high) and overhead-only structures (> 2.6m above road)
    if (tempBox.max.y < 0.35 || tempBox.min.y > 2.6) return;

    // Skip giant merged base/terrain shells that span almost the entire map
    if (sizeX > 155 && sizeZ > 155) return;

    // Skip microscopic debris (< 0.25m)
    if (sizeX < 0.25 && sizeZ < 0.25) return;

    boxes.push({
      minX: tempBox.min.x,
      maxX: tempBox.max.x,
      minZ: tempBox.min.z,
      maxZ: tempBox.max.z,
    });
  });

  return boxes;
}
