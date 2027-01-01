import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Optional CLI helper to Draco + WebP compress all .glb models in public/models/
 * using @gltf-transform/cli (reduces model payload by ~60-80% for faster 4G/Netlify loads).
 *
 * Usage:
 *   npm run optimize-models
 */
const dirs = [
  'public/models/veiculos',
  'public/models/passeio',
  'public/models/personagens',
  'public/models/predios',
];

for (const relDir of dirs) {
  const fullDir = path.join(process.cwd(), relDir);
  if (!fs.existsSync(fullDir)) continue;
  const files = fs.readdirSync(fullDir).filter((f) => f.endsWith('.glb'));
  for (const f of files) {
    const filePath = path.join(fullDir, f);
    console.log(`[optimize-models] Optimizing ${relDir}/${f}...`);
    execSync(
      `npx --yes @gltf-transform/cli optimize "${filePath}" "${filePath}" --compress draco --texture-compress webp --texture-size 1024`,
      { stdio: 'inherit' }
    );
  }
}
