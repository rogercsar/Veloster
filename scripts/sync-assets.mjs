import fs from 'node:fs';
import path from 'node:path';

/**
 * Syncs .glb models from local directories into public/models/
 * Usage:
 *   npm run sync-assets
 *   CITIES_SRC="J:\Emuga\Modelos3D\cidades" VEHICLES_SRC="J:\Emuga\Modelos3D\veiculos\corrida\tunados" npm run sync-assets
 */
const rootDir = process.cwd();
const citiesSrc = process.env.CITIES_SRC || 'J:\\Emuga\\Modelos3D\\cidades';
const vehiclesSrc = process.env.VEHICLES_SRC || 'J:\\Emuga\\Modelos3D\\veiculos\\corrida\\tunados';

const citiesDest = path.join(rootDir, 'public', 'models', 'cidades');
const vehiclesDest = path.join(rootDir, 'public', 'models', 'veiculos');

const DEFAULT_URBAN_CITIES = [
  'new-york-neon-crossroads.glb',
  'miami-beach-deco-drive.glb',
  'chicago-loop.glb',
  'los-angeles-palm-boulevard.glb',
  'las-vegas-desert-strip.glb',
  'seattle-waterfront.glb',
];

function copyGlbs(srcDir, destDir, filterList = null) {
  if (!fs.existsSync(srcDir)) {
    console.warn(`[sync-assets] Origem não encontrada: ${srcDir}`);
    return [];
  }
  fs.mkdirSync(destDir, { recursive: true });
  const files = fs
    .readdirSync(srcDir)
    .filter((f) => f.toLowerCase().endsWith('.glb'))
    .filter((f) => !filterList || filterList.includes(f));

  for (const file of files) {
    fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
  }
  console.log(`[sync-assets] ${files.length} arquivos copiados para ${path.relative(rootDir, destDir)}`);
  return files;
}

const syncAllCities = process.argv.includes('--all-cities');
copyGlbs(vehiclesSrc, vehiclesDest);
copyGlbs(citiesSrc, citiesDest, syncAllCities ? null : DEFAULT_URBAN_CITIES);
