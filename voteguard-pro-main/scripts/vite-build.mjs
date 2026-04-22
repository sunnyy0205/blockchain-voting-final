import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const mode = process.argv[2] || 'production';
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, '..');
const viteDir = path.join(projectRoot, 'node_modules', 'vite');
const viteNodeDir = path.join(viteDir, 'dist', 'node');
const viteIndexPath = path.join(viteNodeDir, 'index.js');

function hasUsableViteInstall() {
  if (!existsSync(viteIndexPath)) return false;

  const viteIndex = readFileSync(viteIndexPath, 'utf8');
  const match = viteIndex.match(/\.\/chunks\/(dep-[A-Za-z0-9_-]+\.js)/);
  if (!match) return false;

  return existsSync(path.join(viteNodeDir, 'chunks', match[1]));
}

function runInstall(command, args) {
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  return result.status === 0;
}

function repairViteInstall() {
  rmSync(viteDir, { recursive: true, force: true });
  rmSync(path.join(projectRoot, 'node_modules', '.vite'), { recursive: true, force: true });

  const repaired = runInstall('bun', ['install']) || runInstall('npm', ['install', '--no-audit', '--no-fund']);
  if (!repaired || !hasUsableViteInstall()) {
    throw new Error('Failed to repair the local Vite installation.');
  }
}

try {
  if (!hasUsableViteInstall()) {
    repairViteInstall();
  }

  const { build } = await import('vite');
  await build({
    mode,
    configFile: './vite.config.ts',
  });
} catch (error) {
  console.error(error);
  process.exit(1);
}