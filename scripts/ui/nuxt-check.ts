/**
 * Checks `@hamur/ui-nuxt` in Nuxt apps that hold nothing from this workspace but its packed packages:
 *
 *   bun scripts/ui/nuxt-check.ts [--modes ssr,spa,generate] [--only Dialog,Menu] [--no-starter]
 *     [--tarballs <dir>] [--jobs 4] [--keep]
 *
 * 1. Builds `ui-core`, `ui-dom`, `ui-vue`, `ui-nuxt`, `ui-emoji-data` and `ui-phone-data` and packs them (`--tarballs` takes a folder that
 *    holds them packed). The apps install them with npm (`file:`, with `overrides`, as `release/smoke.ts`
 *    does) and Nuxt from the registry, at the version their `package.json` names.
 * 2. The starter, `apps/ui-nuxt-starter`, built with `nuxt build` and served by its Node server: its page
 *    hydrates with no console warning or error, and its client bundle holds the ui-vue entry points of the
 *    components the page uses (and what those import) and no other, read from the build's source maps.
 * 3. The fixture, `scripts/ui/nuxt/fixture`, with a page per Vue example of `apps/ui-examples`, in each
 *    mode of `--modes`: `ssr` (`nuxt build`, its Node server), `spa` (`ssr: false`, the same) and
 *    `generate` (`nuxt generate`, its files served as they are). Every page is loaded in Chromium: it
 *    renders the example, Nuxt gets ready with no console warning or error (Vue's hydration mismatch
 *    details are kept in the build, so a mismatch logs), and where the server rendered the page the
 *    client kept at least half of the server's elements, so the example was hydrated, not rendered again.
 *    A `[Vue warn]` in the build's or the server's output fails the mode.
 * 4. In the fixture, the module's composables give way: `useColorMode` is auto-imported from
 *    `@nuxtjs/color-mode`, from `@vueuse/nuxt` or from the app's own `composables/` when it is there, and
 *    from this module when it is not (`nuxt prepare`, read from `.nuxt/imports.d.ts`).
 */
import { chromium, type Browser, type Page } from '@playwright/test'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { withTypescript6 } from './lib/sources'

const ROOT = resolve(import.meta.dirname, '../..')
const FIXTURE = resolve(ROOT, 'scripts/ui/nuxt/fixture')
const STARTER = resolve(ROOT, 'apps/ui-nuxt-starter')
const EXAMPLES = resolve(ROOT, 'apps/ui-examples/app')
/** The packages the apps install: the module, what it depends on, and the emoji and phone data an example loads. */
const PACKAGES = ['ui-core', 'ui-dom', 'ui-vue', 'ui-nuxt', 'ui-emoji-data', 'ui-phone-data']

const args = process.argv.slice(2)
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`)
  return at === -1 ? fallback : (args[at + 1] ?? fallback)
}
const modes = arg('modes', 'ssr,spa,generate').split(',').filter(Boolean)
const only = arg('only', '').split(',').filter(Boolean)
const jobs = Math.max(1, Number(arg('jobs', '4')) || 4)
const keep = args.includes('--keep')
const work = mkdtempSync(join(tmpdir(), 'hamur-ui-nuxt-'))
const children: ChildProcess[] = []
const servers: { close(): void }[] = []
const failures: string[] = []

const stop = () => {
  for (const child of children) {
    if (child.pid && child.exitCode === null) {
      try {
        process.kill(-child.pid, 'SIGKILL')
      } catch {}
    }
  }
  for (const server of servers) server.close()
}
process.on('exit', stop)
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const)
  process.on(signal, () => {
    stop()
    process.exit(130)
  })

function run(
  command: string,
  commandArgs: string[],
  cwd: string,
  env: Record<string, string> = {},
) {
  const result = spawnSync(command, commandArgs, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    env: { ...process.env, ...env },
  })
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
  if (result.status !== 0) {
    const lines = output.split('\n')
    const at = lines.findIndex((line) => /error|failed/i.test(line))
    const shown = (at === -1 ? lines.slice(-60) : lines.slice(at, at + 60)).join('\n')
    throw new Error(`${command} ${commandArgs.join(' ')} (in ${cwd}) failed:\n${shown}`)
  }
  return output
}

/** A line a server render logs when Vue warns; Vue logs nothing else in production. */
const VUE_WARNING = /\[Vue warn\]|hydration/i

// --- Packages ---------------------------------------------------------------------------------

const tarballsDir = arg('tarballs', '') ? resolve(arg('tarballs', '')) : join(work, 'tarballs')
if (!arg('tarballs', '')) {
  mkdirSync(tarballsDir, { recursive: true })
  for (const dir of PACKAGES) {
    const pkgDir = resolve(ROOT, 'packages', dir)
    run('bun', ['run', 'build'], pkgDir, {
      NODE_ENV: 'production',
      NODE_OPTIONS: withTypescript6(),
    })
    run(
      'npm',
      ['pack', '--silent', '--ignore-scripts', '--pack-destination', tarballsDir],
      join(pkgDir, 'dist'),
    )
  }
}
const tarball = (name: string) => {
  const prefix = `${name.replace('@', '').replace('/', '-')}-`
  const file = readdirSync(tarballsDir).find((f) => f.startsWith(prefix) && f.endsWith('.tgz'))
  if (!file) throw new Error(`no tarball for ${name} in ${tarballsDir}`)
  return `file:${resolve(tarballsDir, file)}`
}
const nameOf = (dir: string) =>
  JSON.parse(readFileSync(resolve(ROOT, 'packages', dir, 'package.json'), 'utf8')).name as string
const overrides = Object.fromEntries(PACKAGES.map((dir) => [nameOf(dir), tarball(nameOf(dir))]))
console.log(`packages: ${readdirSync(tarballsDir).sort().join(', ')}`)

/** Copies `source` to a new app folder, points its `@hamur/*` dependencies at the tarballs and installs it. */
function install(source: string, name: string) {
  const app = join(work, name)
  cpSync(source, app, {
    recursive: true,
    filter: (path) => !/(^|\/)(node_modules|\.nuxt|\.output|\.data)$/.test(path),
  })
  const manifest = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8'))
  for (const dep of Object.keys(manifest.dependencies)) {
    if (dep.startsWith('@hamur/')) manifest.dependencies[dep] = overrides[dep]
  }
  manifest.overrides = overrides
  writeFileSync(join(app, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  run('npm', ['install', '--no-audit', '--no-fund'], app)
  return app
}

const nuxt = (app: string, command: string, env: Record<string, string> = {}) => {
  const output = run('node', [join(app, 'node_modules/nuxt/bin/nuxt.mjs'), command], app, {
    NUXT_TELEMETRY_DISABLED: '1',
    ...env,
  })
  const warned = output.split('\n').filter((line) => VUE_WARNING.test(line))
  if (warned.length) throw new Error(`nuxt ${command} logged: ${warned.slice(0, 3).join(' | ')}`)
  return output
}

// --- Serving ----------------------------------------------------------------------------------

const freePort = () =>
  new Promise<number>((done) => {
    const probe = createServer()
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as AddressInfo
      probe.close(() => done(port))
    })
  })

async function answers(url: string) {
  try {
    return (await fetch(url)).status < 500
  } catch {
    return false
  }
}

/** The app's Node server (`.output/server/index.mjs`); what it logs is kept to be read after the pages. */
async function serveNode(app: string) {
  const port = await freePort()
  const child = spawn('node', [join(app, '.output/server/index.mjs')], {
    cwd: app,
    detached: true,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      NITRO_PORT: String(port),
      NITRO_HOST: '127.0.0.1',
    },
  })
  children.push(child)
  const log: string[] = []
  child.stdout?.on('data', (chunk) => log.push(String(chunk)))
  child.stderr?.on('data', (chunk) => log.push(`stderr: ${chunk}`))
  const url = `http://127.0.0.1:${port}`
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline && child.exitCode === null) {
    if (await answers(url)) {
      return {
        url,
        problems: () =>
          log
            .join('')
            .split('\n')
            .filter((line) => line.startsWith('stderr: ') || VUE_WARNING.test(line))
            .filter((line) => line.replace(/^stderr: /, '').trim()),
        stop: () => {
          try {
            process.kill(-child.pid!, 'SIGKILL')
          } catch {}
        },
      }
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error(`the server of ${app} did not answer on ${url}:\n${log.join('').slice(-2000)}`)
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webm': 'video/webm',
  '.vtt': 'text/vtt',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
}

/** `.output/public` of `nuxt generate` as a static host serves it: `/a/b` is `/a/b/index.html`. */
async function serveStatic(dir: string) {
  const port = await freePort()
  const server = createHttpServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname)
    const candidates = [join(dir, path), join(dir, path, 'index.html'), join(dir, `${path}.html`)]
    const file = candidates.find((f) => f.startsWith(dir) && existsSync(f) && statSync(f).isFile())
    if (!file) {
      response.writeHead(404, { 'content-type': 'text/plain' }).end('not found')
      return
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    response.end(readFileSync(file))
  })
  await new Promise<void>((done) => server.listen(port, '127.0.0.1', done))
  servers.push(server)
  return {
    url: `http://127.0.0.1:${port}`,
    problems: () => [] as string[],
    stop: () => server.close(),
  }
}

// --- Pages ------------------------------------------------------------------------------------

/**
 * Before any script of the page runs (the document is parsed, its module scripts are not run yet),
 * keeps every element the server rendered in `#example` (or the whole app), with its parent.
 */
const markServer = () => {
  const mark = () => {
    if (document.readyState !== 'interactive') return
    const host = document.querySelector('#example') ?? document.querySelector('#__nuxt')
    const nodes = [...(host?.querySelectorAll('*') ?? [])]
    ;(window as any).nuxtCheckServer = {
      nodes: nodes.map((node) => [node, node.parentElement]),
      marked: new WeakSet(nodes),
    }
  }
  document.addEventListener('readystatechange', mark)
  mark()
}

/**
 * A mismatch of one URL written two ways. Nuxt's client build turns an imported asset into an
 * absolute URL (`new URL(file, import.meta.url)`) and its server build into a path from the root,
 * so an example that sets `src` to an imported image hydrates with the same file under both, which
 * Vue's production mismatch details still report.
 */
const sameUrl = (message: string, origin: string) => {
  const m =
    /Hydration attribute mismatch[\s\S]*rendered on server: ([\w-]+)="([^"]*)"[\s\S]*expected on client: \1="([^"]*)"/.exec(
      message,
    )
  return !!m && m[2] !== m[3] && new URL(m[2], origin).href === m[3]
}
/** The pages whose only mismatch is `sameUrl`'s. */
const assetUrlPages = new Set<string>()

/** Loads `url`, waits for Nuxt to be ready, and says what went wrong, or nothing. */
async function checkPage(page: Page, url: string, serverRendered: boolean): Promise<string[]> {
  const errors: string[] = []
  const warnings: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    else if (m.type() === 'warning') warnings.push(m.text())
  })
  const response = await page.goto(url)
  if (!response || response.status() !== 200) return [`${url} answered ${response?.status()}`]
  try {
    await page.waitForFunction(() => 'hydrated' in document.documentElement.dataset, null, {
      timeout: 20_000,
    })
  } catch {
    return [`Nuxt was not ready within 20 s`, ...errors, ...warnings]
  }
  await page.waitForLoadState('networkidle')
  const state = await page.evaluate(() => {
    const server = (window as any).nuxtCheckServer as
      | { nodes: [Element, Element | null][]; marked: WeakSet<Element> }
      | undefined
    const nodes = (server?.nodes ?? []).filter(([node]) => node.localName !== 'script')
    const parents = new Map(server?.nodes)
    const anchor = (node: Element) => {
      let at = parents.get(node) ?? null
      while (at && !at.isConnected) at = parents.get(at) ?? null
      return at
    }
    const replaced = nodes.filter(([node]) => {
      const at = !node.isConnected && anchor(node)
      return !!at && [...at.children].some((child) => !server!.marked.has(child))
    })
    const host = document.querySelector('#example') ?? document.querySelector('#__nuxt')
    return {
      serverNodes: nodes.length,
      replaced: replaced.length,
      rendered: (host?.querySelectorAll('*').length ?? 0) > 0,
    }
  })
  const origin = new URL(url).origin
  const assets = warnings.filter((w) => sameUrl(w, origin))
  const otherWarnings = warnings.filter((w) => !assets.includes(w))
  const onlyAssets = assets.length > 0 && !otherWarnings.some((w) => /hydration/i.test(w))
  const otherErrors = errors.filter(
    (e) => !(onlyAssets && e === 'Hydration completed but contains mismatches.'),
  )
  if (assets.length) assetUrlPages.add(url.slice(origin.length))
  const problems = [...otherErrors, ...otherWarnings]
  if (!state.rendered) problems.push('the page shows no element')
  if (serverRendered && state.serverNodes === 0) problems.push('the server rendered nothing')
  if (serverRendered && state.replaced * 2 > state.serverNodes)
    problems.push(
      `the client rendered the page again: it replaced ${state.replaced} of the ${state.serverNodes} server elements`,
    )
  return problems
}

async function checkPages(
  browser: Browser,
  label: string,
  base: string,
  paths: string[],
  serverRendered: boolean,
) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    colorScheme: 'dark',
  })
  await context.addInitScript(markServer)
  let next = 0
  let passed = 0
  await Promise.all(
    Array.from({ length: Math.min(jobs, paths.length) }, async () => {
      while (next < paths.length) {
        const path = paths[next++]
        const page = await context.newPage()
        let problems: string[]
        try {
          problems = await checkPage(page, `${base}${path}`, serverRendered)
        } catch (error) {
          problems = [(error as Error).message.split('\n')[0]]
        }
        await page.close()
        if (problems.length === 0) {
          passed++
          continue
        }
        failures.push(`${label} ${path}`)
        console.log(`FAIL ${label} ${path}: ${problems[0].slice(0, 300)}`)
        for (const line of problems.slice(1, 4)) console.log(`     ${line.slice(0, 300)}`)
      }
    }),
  )
  await context.close()
  console.log(`${label}: ${passed} of ${paths.length} pages hydrated with no warning`)
  const assetPages = paths.filter((path) => assetUrlPages.has(path))
  if (assetPages.length)
    console.log(
      `${label}: ${assetPages.length} of them set src to an imported asset, which Nuxt writes as a path on the server and as an absolute URL in the browser: ${assetPages.join(', ')}`,
    )
  for (const path of assetPages) assetUrlPages.delete(path)
}

// --- Starter ----------------------------------------------------------------------------------

/** The relative modules `file` imports, resolved. */
const relativeImports = (file: string) =>
  [...readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*["'](\.[^"']+)["']/g)].map((m) =>
    resolve(dirname(file), m[1]),
  )

/** The client chunks' source maps: what each chunk was built from. */
function clientSources(app: string): string[] {
  const sources = new Set<string>()
  const walk = (dir: string) => {
    if (!existsSync(dir)) return
    for (const name of readdirSync(dir)) {
      const file = join(dir, name)
      if (statSync(file).isDirectory()) walk(file)
      else if (name.endsWith('.js.map'))
        for (const source of JSON.parse(readFileSync(file, 'utf8')).sources as string[])
          sources.add(resolve(dirname(file), source))
    }
  }
  walk(join(app, '.nuxt/dist/client'))
  walk(join(app, '.output/public/_nuxt'))
  return [...sources]
}

async function checkStarter(browser: Browser) {
  const app = install(STARTER, 'starter')
  cpSync(join(FIXTURE, 'modules'), join(app, 'modules'), { recursive: true })
  cpSync(join(FIXTURE, 'app/plugins'), join(app, 'app/plugins'), { recursive: true })
  nuxt(app, 'build')

  const vue = join(app, 'node_modules/@hamur/ui-vue')
  const entries = readdirSync(vue).filter((name) => existsSync(join(vue, name, 'index.js')))
  const { components } = (await import(join(app, 'node_modules/@hamur/ui-nuxt/exports.js'))) as {
    components: Record<string, string[]>
  }
  const entryOf = new Map(
    Object.entries(components).flatMap(([entry, names]) => names.map((name) => [name, entry])),
  )
  const templates = readdirSync(join(app, 'app'), { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.vue'))
    .map((name) => readFileSync(join(app, 'app', name), 'utf8'))
    .join('\n')
  const used = new Set(
    [...templates.matchAll(/<([A-Z][A-Za-z0-9]*)/g)]
      .map((m) => entryOf.get(m[1]))
      .filter((entry): entry is string => !!entry),
  )
  // What the used entries import, relative to ui-vue, may come along.
  const reached = new Set<string>()
  const seen = new Set<string>()
  const queue = [...used].map((entry) => join(vue, entry, 'index.js'))
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file) || !existsSync(file)) continue
    seen.add(file)
    const top = file.slice(vue.length + 1).split('/')[0]
    if (entries.includes(top)) reached.add(top)
    queue.push(...relativeImports(file))
  }
  const bundled = new Set(
    clientSources(app)
      .filter((source) => source.startsWith(`${vue}/`))
      .map((source) => source.slice(vue.length + 1).split('/')[0])
      .filter((top) => entries.includes(top)),
  )
  const label = 'starter'
  if (bundled.size === 0) {
    failures.push(`${label} tree-shaking`)
    console.log(`FAIL ${label}: the client source maps name no ui-vue entry point`)
  } else {
    const missing = [...used].filter((entry) => !bundled.has(entry))
    const extra = [...bundled].filter((entry) => !reached.has(entry))
    if (missing.length || extra.length) {
      failures.push(`${label} tree-shaking`)
      console.log(
        `FAIL ${label} tree-shaking: ${missing.length ? `not bundled: ${missing.join(', ')}` : ''}${missing.length && extra.length ? '; ' : ''}${extra.length ? `bundled but not used: ${extra.join(', ')}` : ''}`,
      )
    } else {
      console.log(
        `${label} tree-shaking: the client bundle holds ${bundled.size} of the ${entries.length} ui-vue entry points: ${[...bundled].sort().join(', ')} (the page uses ${[...used].sort().join(', ')})`,
      )
    }
  }

  const server = await serveNode(app)
  await checkPages(browser, label, server.url, ['/'], true)
  const logged = server.problems()
  if (logged.length) {
    failures.push(`${label} server`)
    console.log(`FAIL ${label} server logged: ${logged.slice(0, 3).join(' | ')}`)
  }
  server.stop()
}

// --- Fixture ----------------------------------------------------------------------------------

/** Where Nuxt auto-imports `name` from in the app `nuxt prepare` last wrote. */
const importedFrom = (app: string, name: string) =>
  [
    ...readFileSync(join(app, '.nuxt/imports.d.ts'), 'utf8').matchAll(
      /export \{([^}]*)\} from ["']([^"']+)["']/g,
    ),
  ]
    .filter((m) => m[1].split(',').some((exported) => exported.trim() === name))
    .map((m) => m[2])
    .join(', ')

/** The composables that another module or the app also has: which one `nuxt prepare` keeps. */
function checkImports(app: string) {
  const own = join(app, 'app/composables/own.ts')
  const cases = [
    { label: 'alone', before: '', own: '', from: { useColorMode: '@hamur/ui-nuxt' } },
    {
      label: 'after @nuxtjs/color-mode',
      before: '@nuxtjs/color-mode',
      own: '',
      from: { useColorMode: '@nuxtjs/color-mode' },
    },
    {
      label: 'after @vueuse/nuxt',
      before: '@vueuse/nuxt',
      own: '',
      from: { useColorMode: '@vueuse/core', useMediaQuery: '@hamur/ui-nuxt' },
    },
    {
      label: "with the app's own",
      before: '',
      own: 'export const useColorMode = () => 0\nexport const useMediaQuery = () => 0\n',
      from: { useColorMode: 'composables/own', useMediaQuery: 'composables/own' },
    },
  ]
  for (const entry of cases) {
    const label = `fixture imports ${entry.label}`
    try {
      if (entry.own) {
        mkdirSync(dirname(own), { recursive: true })
        writeFileSync(own, entry.own)
      }
      nuxt(app, 'prepare', { HAMUR_NUXT_BEFORE: entry.before })
      for (const [name, wanted] of Object.entries(entry.from)) {
        const from = importedFrom(app, name)
        if (from.includes(wanted)) {
          console.log(`${label}: ${name} comes from ${wanted}`)
          continue
        }
        failures.push(`${label} ${name}`)
        console.log(`FAIL ${label}: ${name} comes from ${from || 'nowhere'}, not ${wanted}`)
      }
    } catch (error) {
      failures.push(label)
      console.log(`FAIL ${label}: ${(error as Error).message.slice(0, 2000)}`)
    } finally {
      rmSync(own, { force: true })
    }
  }
}

async function checkFixture(browser: Browser) {
  const app = install(FIXTURE, 'fixture')
  const examples = join(app, 'app/examples')
  cpSync(join(EXAMPLES, 'islands/vue'), join(examples, 'islands/vue'), { recursive: true })
  cpSync(join(EXAMPLES, 'assets'), join(examples, 'assets'), { recursive: true })
  cpSync(join(EXAMPLES, 'play.ts'), join(examples, 'play.ts'))
  cpSync(join(EXAMPLES, 'examples.css'), join(examples, 'examples.css'))
  cpSync(join(EXAMPLES, 'styles'), join(examples, 'styles'), { recursive: true })
  // The compare page's dialog takes the page's props, so it has no page alone.
  const names = readdirSync(join(examples, 'islands/vue'))
    .filter(
      (file) => file.endsWith('.vue') && !file.startsWith('_') && file !== 'CompareDialog.vue',
    )
    .map((file) => file.slice(0, -'.vue'.length))
    .filter((name) => !only.length || only.includes(name))
    .sort()
  mkdirSync(join(app, 'app/pages/vue'), { recursive: true })
  for (const name of names) {
    writeFileSync(
      join(app, 'app/pages/vue', `${name}.vue`),
      `<script setup lang="ts">\nimport Example from '#examples/islands/vue/${name}.vue'\n</script>\n\n<template>\n  <div id="example"><Example /></div>\n</template>\n`,
    )
  }
  writeFileSync(
    join(app, 'app/pages/index.vue'),
    `<template>\n  <ul>\n${names.map((name) => `    <li><a href="/vue/${name}">${name}</a></li>`).join('\n')}\n  </ul>\n</template>\n`,
  )
  const paths = names.map((name) => `/vue/${name}`)
  console.log(`fixture: ${names.length} examples`)
  checkImports(app)

  for (const mode of modes) {
    const label = `fixture ${mode}`
    try {
      rmSync(join(app, '.output'), { recursive: true, force: true })
      if (mode === 'generate') nuxt(app, 'generate')
      else nuxt(app, 'build', mode === 'spa' ? { HAMUR_NUXT_SSR: 'false' } : {})
      const server =
        mode === 'generate' ? await serveStatic(join(app, '.output/public')) : await serveNode(app)
      await checkPages(browser, label, server.url, paths, mode !== 'spa')
      const logged = server.problems()
      if (logged.length) {
        failures.push(`${label} server`)
        console.log(`FAIL ${label} server logged: ${logged.slice(0, 3).join(' | ')}`)
      }
      server.stop()
    } catch (error) {
      failures.push(label)
      console.log(`FAIL ${label}: ${(error as Error).message.slice(0, 2000)}`)
    }
  }
}

const browser = await chromium.launch()
try {
  if (!args.includes('--no-starter')) {
    try {
      await checkStarter(browser)
    } catch (error) {
      failures.push('starter')
      console.log(`FAIL starter: ${(error as Error).message.slice(0, 2000)}`)
    }
  }
  if (modes.length) await checkFixture(browser)
} finally {
  await browser.close()
  stop()
  if (keep) console.log(`kept in ${work}`)
  else rmSync(work, { recursive: true, force: true })
}
console.log(failures.length ? `${failures.length} failed` : 'all passed')
process.exit(failures.length ? 1 : 0)
