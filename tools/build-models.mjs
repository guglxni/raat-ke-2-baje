// Exports every models/*.sculta file to web/models/*.glb. Pass names to export only those.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const only = process.argv.slice(2);
for (const file of readdirSync('models').filter((f) => f.endsWith('.sculta'))) {
  const name = file.replace('.sculta', '');
  if (only.length && !only.includes(name)) continue;
  execFileSync(
    'npx',
    ['sculta-3d', 'eval', `models/${file}`, '--strict', '--scene', '--out', `web/models/${name}.glb`],
    {
      stdio: ['ignore', 'ignore', 'inherit'],
    },
  );
  console.log(`web/models/${name}.glb`);
}
