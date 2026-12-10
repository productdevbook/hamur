/**
 * Builds `dist/`: `bin.js` with the SDK and zod bundled in (no runtime dependency, so `npx` from a
 * tarball starts it), the docs data it serves in `dist/data`, and the publishable `package.json`.
 */
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'

const pkgDir = resolve(import.meta.dirname, '..')
const repo = resolve(pkgDir, '../..')
const dist = join(pkgDir, 'dist')

rmSync(dist, { recursive: true, force: true })
const built = spawnSync(
  'bun',
  [
    'build',
    join(pkgDir, 'src/bin.ts'),
    '--target',
    'node',
    '--format',
    'esm',
    '--outfile',
    join(dist, 'bin.js'),
  ],
  { stdio: 'inherit' },
)
if (built.status !== 0) process.exit(1)

const only = (name: string) => name.endsWith('.json') || name.endsWith('.md')
const copy = (from: string, to: string) => {
  mkdirSync(to, { recursive: true })
  for (const name of readdirSync(from, { withFileTypes: true })) {
    if (name.isFile() && only(name.name)) cpSync(join(from, name.name), join(to, name.name))
  }
}
copy(join(repo, 'scripts/ui/reports/docs'), join(dist, 'data/docs'))
copy(join(repo, 'apps/ui-showcase/src/content'), join(dist, 'data/content'))
copy(
  join(repo, 'apps/ui-showcase/src/content/frameworks'),
  join(dist, 'data/content/frameworks'),
)

const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'))
const {
  private: _private,
  scripts: _scripts,
  dependencies: _dependencies,
  devDependencies: _devDependencies,
  ...rest
} = pkg
writeFileSync(
  join(dist, 'package.json'),
  `${JSON.stringify({ ...rest, bin: { 'hamur-mcp': './bin.js' }, files: ['bin.js', 'data'] }, null, 2)}\n`,
)
const bin = join(dist, 'bin.js')
const code = readFileSync(bin, 'utf8')
writeFileSync(bin, `#!/usr/bin/env node\n${code.replace(/^#!.*\n/, '')}`)
