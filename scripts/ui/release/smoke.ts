/**
 * Installs the packed tarballs in a fresh app per framework, builds one component with Vite and,
 * where Node can load it, renders that component on the server:
 *
 *   bun scripts/ui/release/smoke.ts <tarballs dir> [--frameworks react,vue,svelte,angular,solid,web,emoji-data,phone-data] [--keep]
 *
 * The apps hold nothing from this workspace: the tarballs (`file:`, with `overrides` so the
 * `@hamur/ui-core` and `@hamur/ui-dom` the adapters depend on resolve to them, as they will from
 * npm once released) and the framework from the registry. Angular is built only: its components
 * need the AOT compiler to render.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runInNewContext } from 'node:vm'

const ROOT = resolve(import.meta.dirname, '../../..')
const args = process.argv.slice(2)
const flag = (name: string) => args.includes(`--${name}`)
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`)
  return at === -1 ? fallback : (args[at + 1] ?? fallback)
}
const tarballsDir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--frameworks')
if (!tarballsDir) {
  console.error('usage: bun scripts/ui/release/smoke.ts <tarballs dir> [--frameworks a,b] [--keep]')
  process.exit(1)
}

const devDependency = (pkg: string, name: string): string =>
  JSON.parse(readFileSync(join(ROOT, 'packages', pkg, 'package.json'), 'utf8')).devDependencies[name]

function tarball(name: string): string {
  const prefix = `${name.replace('@', '').replace('/', '-')}-`
  const file = readdirSync(tarballsDir!).find((f) => f.startsWith(prefix) && f.endsWith('.tgz'))
  if (!file) throw new Error(`no tarball for ${name} in ${tarballsDir}`)
  return resolve(tarballsDir!, file)
}

function sh(command: string, commandArgs: string[], cwd: string): string {
  const result = spawnSync(command, commandArgs, { cwd, encoding: 'utf8' })
  if (result.status !== 0) {
    throw new Error(
      `${command} ${commandArgs.join(' ')} (in ${cwd}) failed:\n${result.stdout}\n${result.stderr}`,
    )
  }
  return result.stdout
}

/** Give each bundle a fresh registry, so another entry cannot supply a missing definition. */
async function registeredTags(app: string, source: string) {
  const entry = join(app, 'entries/register.ts')
  writeFileSync(entry, source)
  const { outputs } = await Bun.build({ entrypoints: [entry], minify: true, target: 'browser' })
  const registry = new Map<string, unknown>()
  runInNewContext(await outputs[0].text(), {
    customElements: { get: registry.get.bind(registry), define: registry.set.bind(registry) },
  })
  return registry
}

async function checkElements(app: string) {
  const dir = join(app, 'node_modules/@hamur/ui-web')
  const missing: string[] = []
  for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    const path = file.replaceAll('\\', '/')
    if (!path.endsWith('/index.js')) continue
    const name = `@hamur/ui-web/${path.slice(0, -'/index.js'.length)}`
    const full = await registeredTags(app, `import * as parts from '${name}'; globalThis.parts = parts`)
    const bare = await registeredTags(app, `import '${name}'`)
    for (const tag of full.keys()) {
      if (!bare.has(tag)) missing.push(`import '${name}' lost <${tag}>`)
    }
  }
  if (missing.length) throw new Error(missing.join('\n'))
}

interface Framework {
  id: string
  pkg: string
  deps: Record<string, string>
  devDeps: Record<string, string>
  external: string
  plugins: string
  files: Record<string, string>
  /** A Node script that prints the server markup of the component. */
  render?: string
}

const SWITCH_EXPORT = (pkg: string) => `export * from '${pkg}/switch'\n`

const frameworks: Framework[] = [
  {
    id: 'react',
    pkg: '@hamur/ui-react',
    deps: {
      react: devDependency('ui-react', 'react'),
      'react-dom': devDependency('ui-react', 'react-dom'),
    },
    devDeps: {},
    external: '/^react($|\\/)|^react-dom($|\\/)/',
    plugins: '',
    files: {},
    render: `import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import { Switch } from '@hamur/ui-react/switch'
console.log(renderToString(h(Switch.Root, { defaultChecked: true }, h(Switch.Thumb))))
`,
  },
  {
    id: 'vue',
    pkg: '@hamur/ui-vue',
    deps: { vue: devDependency('ui-vue', 'vue') },
    devDeps: {},
    external: '/^vue($|\\/)|^@vue\\//',
    plugins: '',
    files: {},
    render: `import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { Switch } from '@hamur/ui-vue/switch'
const app = createSSRApp({ render: () => h(Switch.Root, { defaultChecked: true }, { default: () => h(Switch.Thumb) }) })
console.log(await renderToString(app))
`,
  },
  {
    id: 'svelte',
    pkg: '@hamur/ui-svelte',
    deps: { svelte: devDependency('ui-svelte', 'svelte') },
    devDeps: {
      '@sveltejs/vite-plugin-svelte': devDependency('ui-svelte', '@sveltejs/vite-plugin-svelte'),
    },
    external: '/^svelte($|\\/)/',
    plugins: `import { svelte } from '@sveltejs/vite-plugin-svelte'\nplugins.push(svelte())\n`,
    files: {
      'Example.svelte': `<script>
  import { Switch } from '@hamur/ui-svelte/switch'
</script>

<Switch.Root defaultChecked><Switch.Thumb /></Switch.Root>
`,
      'render-entry.js': `import { render } from 'svelte/server'
import Example from './Example.svelte'
console.log(render(Example).body)
`,
    },
    render: `import { build } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
await build({
  configFile: false,
  logLevel: 'error',
  plugins: [svelte()],
  ssr: { noExternal: true },
  build: { ssr: 'render-entry.js', outDir: 'ssr-out', emptyOutDir: true, minify: false },
})
await import('./ssr-out/render-entry.js')
`,
  },
  {
    id: 'angular',
    pkg: '@hamur/ui-angular',
    deps: {
      '@angular/core': devDependency('ui-angular', '@angular/core'),
      '@angular/common': devDependency('ui-angular', '@angular/common'),
      '@angular/compiler': devDependency('ui-angular', '@angular/compiler'),
      '@angular/platform-browser': devDependency('ui-angular', '@angular/platform-browser'),
      rxjs: devDependency('ui-angular', 'rxjs'),
      tslib: '^2.3.0',
    },
    devDeps: {
      '@analogjs/vite-plugin-angular': devDependency('ui-angular', '@analogjs/vite-plugin-angular'),
      '@angular/build': devDependency('ui-angular', '@angular/build'),
      '@angular/compiler-cli': devDependency('ui-angular', '@angular/compiler-cli'),
      typescript: '~6.0.3',
    },
    external: '/^@angular\\/|^rxjs($|\\/)|^tslib$/',
    plugins: `import angular from '@analogjs/vite-plugin-angular'\nplugins.push(angular({ jit: false, tsconfig: 'tsconfig.json' }))\n`,
    files: {
      'tsconfig.json': `${JSON.stringify({ compilerOptions: { target: 'es2022', module: 'esnext', moduleResolution: 'bundler', strict: true, skipLibCheck: true, experimentalDecorators: true }, include: ['entries/*.ts'] }, null, 2)}\n`,
    },
  },
  {
    id: 'solid',
    pkg: '@hamur/ui-solid',
    deps: {
      'solid-js': devDependency('ui-solid', 'solid-js'),
      '@solidjs/web': devDependency('ui-solid', '@solidjs/web'),
    },
    devDeps: { '@solidjs/vite-plugin': devDependency('ui-solid', '@solidjs/vite-plugin') },
    external: '/^solid-js($|\\/)|^@solidjs\\//',
    plugins: `import solid from '@solidjs/vite-plugin'\nplugins.push(solid())\n`,
    files: {},
    render: `import { createComponent, renderToString } from '@solidjs/web'
import { Switch } from '@hamur/ui-solid/switch'
console.log(renderToString(() => createComponent(Switch.Root, { defaultChecked: true, get children() { return createComponent(Switch.Thumb, {}) } })))
`,
  },
  {
    id: 'web',
    pkg: '@hamur/ui-web',
    deps: {},
    devDeps: {},
    external: '/^$/',
    plugins: '',
    files: {},
    render: `import { renderAttributes } from '@hamur/ui-web/server'
import { switchPrimitive } from '@hamur/ui-dom/switch'
console.log('<span ' + renderAttributes(switchPrimitive, 'root', { defaultChecked: true }) + '></span>')
`,
  },
]

const selected = arg('frameworks', frameworks.map((f) => f.id).join(',')).split(',')
const work = mkdtempSync(join(tmpdir(), 'hamur-ui-smoke-'))
const core = ['@hamur/ui-core', '@hamur/ui-dom']
const failures: string[] = []

for (const fw of frameworks.filter((f) => selected.includes(f.id))) {
  const app = join(work, fw.id)
  mkdirSync(join(app, 'entries'), { recursive: true })
  const overrides = Object.fromEntries(core.map((name) => [name, `file:${tarball(name)}`]))
  writeFileSync(
    join(app, 'package.json'),
    `${JSON.stringify(
      {
        name: `smoke-${fw.id}`,
        private: true,
        type: 'module',
        dependencies: { [fw.pkg]: `file:${tarball(fw.pkg)}`, ...overrides, ...fw.deps },
        devDependencies: { vite: devDependency('ui-vue', 'vite'), ...fw.devDeps },
        overrides,
      },
      null,
      2,
    )}\n`,
  )
  for (const [name, text] of Object.entries(fw.files)) writeFileSync(join(app, name), text)
  writeFileSync(join(app, 'entries/switch.ts'), SWITCH_EXPORT(fw.pkg))
  writeFileSync(
    join(app, 'vite.config.mjs'),
    `const plugins = []\n${fw.plugins}export default {\n  logLevel: 'warn',\n  plugins,\n  define: { 'process.env.NODE_ENV': '"production"' },\n` +
      `  build: {\n    outDir: 'out',\n    minify: true,\n    lib: { entry: 'entries/switch.ts', formats: ['es'], fileName: 'index' },\n` +
      `    rollupOptions: { external: ${fw.external} },\n  },\n}\n`,
  )
  try {
    sh('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], app)
    if (fw.id === 'web') await checkElements(app)
    sh(join(app, 'node_modules/.bin/vite'), ['build'], app)
    const built = readFileSync(join(app, 'out/index.js'), 'utf8')
    if (built.length === 0) throw new Error('the build is empty')
    let rendered = 'built only'
    if (fw.render) {
      writeFileSync(join(app, 'render.mjs'), fw.render)
      const html = sh('node', ['render.mjs'], app).trim()
      if (!/role="switch"/.test(html) || !/aria-checked="true"/.test(html))
        throw new Error(`unexpected markup: ${html}`)
      rendered = `rendered ${html.length} bytes with role="switch" and aria-checked="true"`
    }
    console.log(`${fw.id}: ok, built ${built.length} bytes, ${rendered}`)
  } catch (error) {
    failures.push(fw.id)
    console.error(`${fw.id}: FAIL ${error instanceof Error ? error.message : error}`)
  }
}

if (!args.includes('--frameworks') || selected.includes('emoji-data')) {
  const app = join(work, 'emoji-data')
  mkdirSync(app, { recursive: true })
  writeFileSync(
    join(app, 'package.json'),
    `${JSON.stringify({ name: 'smoke-emoji-data', private: true, type: 'module', dependencies: { '@hamur/emoji-data': `file:${tarball('@hamur/emoji-data')}` } }, null, 2)}\n`,
  )
  writeFileSync(
    join(app, 'check.mjs'),
    `import en from '@hamur/emoji-data/en'
import tr from '@hamur/emoji-data/tr'
import ptPT from '@hamur/emoji-data/pt-PT'
import probes from '@hamur/emoji-data/probes'
console.log(JSON.stringify([en.locale, en.emojis.length, tr.locale, probes.versions.length > 0, probes.flag.length > 0, ptPT.locale]))
`,
  )
  try {
    sh('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], app)
    const [locale, count, trLocale, hasVersions, hasFlag, ptLocale] = JSON.parse(sh('node', ['check.mjs'], app))
    if (locale !== 'en' || trLocale !== 'tr' || ptLocale !== 'pt-PT' || count < 1800 || !hasVersions || !hasFlag) throw new Error('unexpected data')
    console.log(`emoji-data: ok, ${count} emoji in en`)
  } catch (error) {
    failures.push('emoji-data')
    console.error(`emoji-data: FAIL ${error instanceof Error ? error.message : error}`)
  }
}

if (!args.includes('--frameworks') || selected.includes('phone-data')) {
  const app = join(work, 'phone-data')
  mkdirSync(app, { recursive: true })
  writeFileSync(
    join(app, 'package.json'),
    `${JSON.stringify({ name: 'smoke-phone-data', private: true, type: 'module', dependencies: { '@hamur/phone-data': `file:${tarball('@hamur/phone-data')}` } }, null, 2)}\n`,
  )
  writeFileSync(
    join(app, 'check.mjs'),
    `import all from '@hamur/phone-data'
import codes from '@hamur/phone-data/codes'
import tr from '@hamur/phone-data/TR'
import us from '@hamur/phone-data/US'
console.log(JSON.stringify([Object.keys(all).length, Object.keys(codes).length, tr.TR.callingCode, tr.TR.formats.length > 0, Boolean(us.CA)]))
`,
  )
  try {
    sh('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], app)
    const [all, codes, trCode, trFormats, usHasCanada] = JSON.parse(sh('node', ['check.mjs'], app))
    if (all < 240 || codes !== all || trCode !== '90' || !trFormats || !usHasCanada)
      throw new Error('unexpected data')
    console.log(`phone-data: ok, ${all} regions`)
  } catch (error) {
    failures.push('phone-data')
    console.error(`phone-data: FAIL ${error instanceof Error ? error.message : error}`)
  }
}

if (!flag('keep')) rmSync(work, { recursive: true, force: true })
else console.log(`kept in ${work}`)
if (failures.length > 0) {
  console.error(`failed: ${failures.join(', ')}`)
  process.exit(1)
}
