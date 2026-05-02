import { build as viteBuild } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.join(__dirname, '..');

await viteBuild({
	configFile: path.join(appRoot, 'vite.config.js'),
	root: appRoot,
});

const src = path.join(appRoot, 'build');
// Monorepo root (this repo): apps/maxwin → .. → .. → workspace root
const repoRoot = path.join(appRoot, '..', '..');

function timestamp() {
	const n = new Date();
	const y = n.getFullYear();
	const mo = String(n.getMonth() + 1).padStart(2, '0');
	const d = String(n.getDate()).padStart(2, '0');
	const h = String(n.getHours()).padStart(2, '0');
	const mi = String(n.getMinutes()).padStart(2, '0');
	const s = String(n.getSeconds()).padStart(2, '0');
	return `${y}${mo}${d}_${h}${mi}${s}`;
}

if (!fs.existsSync(src)) {
	console.error(`copy-deploy: missing build output at ${src}`);
	process.exit(1);
}

const dest = path.join(repoRoot, 'deploy', `build_stake_${timestamp()}`);
fs.mkdirSync(dest, { recursive: true });
fs.cpSync(src, dest, { recursive: true });
console.log(`copy-deploy: copied to ${dest}`);
process.exit(0);
