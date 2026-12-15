/**
 * Builds and packs the UI packages that are published to npm:
 *
 *   bun scripts/ui/release/pack.ts <out dir> [--skip-build] [--tag ui-v0.1.0]
 *
 * 1. Checks that every package has one version (and that it is the tag's, when `--tag` is given).
 * 2. Builds each package (`bun run build`, which ends in `finalize.ts` or, for the MCP server,
 *    `scripts/build.ts`) and checks the manifest of its `dist/`: not private, no `workspace:`
 *    range, no `@hamur/ui-utils` (vendored), every `@hamur/ui-*` dependency at exactly this version.
 * 3. `npm pack`s each `dist/` into `<out dir>`, the files `ui-release.yml` publishes.
 *
 * `@hamur/ui` (the styled layer) and `@hamur/ui-utils` are not published: the first is a shadcn
 * registry the docs site serves, and the second is vendored into the packages that import it.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { withTypescript6 } from '../lib/sources'

const ROOT = resolve(import.meta.dirname, '../../..')

export const PACKAGES = [
  'ui-core',
  'ui-dom',
  'ui-react',
  'ui-vue',
  'ui-nuxt',
  'ui-svelte',
  'ui-angular',
  'ui-solid',
  'ui-web',
  'ui-mcp',
  'ui-emoji-data',
  'ui-phone-data',
]

type Json = Record<string, any>

const read = (file: string): Json => JSON.parse(readFileSync(file, 'utf8'))

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function run(command: string, args: string[], cwd: string): string {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production', NODE_OPTIONS: withTypescript6() },
  })
  if (result.status !== 0) {
    fail(`${command} ${args.join(' ')} (in ${cwd}) failed:\n${result.stdout}\n${result.stderr}`)
  }
  return result.stdout
}

/** What is wrong with a package's publish manifest. */
export function manifestProblems(manifest: Json, source: Json, version: string, dir: string): string[] {
  const problems: string[] = []
  if (manifest.name !== source.name) problems.push(`name is ${manifest.name}`)
  if (manifest.version !== version) problems.push(`version is ${manifest.version}`)
  if (manifest.private) problems.push('private')
  if (manifest.license !== source.license || !String(source.license).startsWith('MIT'))
    problems.push(`license is ${manifest.license}`)
  if (manifest.repository?.url !== 'git+https://github.com/productdevbook/hamur.git')
    problems.push('repository.url')
  if (manifest.repository?.directory !== `packages/${dir}`)
    problems.push('repository.directory')
  if (manifest.homepage !== 'https://hamur.dev') problems.push('homepage')
  if (manifest.publishConfig?.access !== 'public') problems.push('publishConfig.access')
  for (const section of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const [name, range] of Object.entries<string>(manifest[section] ?? {})) {
      if (String(range).startsWith('workspace:')) problems.push(`${section}.${name} is ${range}`)
      if (name === '@hamur/ui-utils') problems.push(`${section} lists @hamur/ui-utils`)
      if (name.startsWith('@hamur/ui-') && section === 'dependencies' && range !== version)
        problems.push(`dependencies.${name} is ${range}, not ${version}`)
    }
  }
  return problems
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const out = args.find((arg) => !arg.startsWith('--') && args[args.indexOf(arg) - 1] !== '--tag')
  if (!out) fail('usage: bun scripts/ui/release/pack.ts <out dir> [--skip-build] [--tag ui-vX.Y.Z]')
  const tagAt = args.indexOf('--tag')
  const tag = tagAt === -1 ? undefined : args[tagAt + 1]

  const sources = PACKAGES.map((dir) => ({ dir, source: read(join(ROOT, 'packages', dir, 'package.json')) }))
  const versions = new Set(sources.map(({ source }) => source.version))
  if (versions.size !== 1) fail(`the packages have different versions: ${[...versions].join(', ')}`)
  const version = [...versions][0] as string
  if (tag !== undefined && tag !== `ui-v${version}`)
    fail(`the tag ${tag} is not ui-v${version}, the version of the packages`)

  const target = resolve(out)
  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })

  let bad = false
  for (const { dir, source } of sources) {
    const pkgDir = join(ROOT, 'packages', dir)
    if (!args.includes('--skip-build')) run('bun', ['run', 'build'], pkgDir)
    const dist = join(pkgDir, 'dist')
    const problems = manifestProblems(read(join(dist, 'package.json')), source, version, dir)
    if (problems.length > 0) {
      console.error(`${source.name}: ${problems.join('; ')}`)
      bad = true
      continue
    }
    run('npm', ['pack', '--silent', '--ignore-scripts', '--pack-destination', target], dist)
  }
  if (bad) process.exit(1)
  for (const file of readdirSync(target).sort()) console.log(file)
}
