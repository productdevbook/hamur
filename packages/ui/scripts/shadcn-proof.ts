/**
 * Proves that `npx shadcn add` installs this registry into a blank app of each framework (BN-312,
 * BN-314 to BN-316, docs/design/10-ui.md, Compatibility):
 *
 *   bun packages/ui/scripts/shadcn-proof.ts [--fw react,vue,svelte,angular,solid|all]
 *     [--app nuxt,hamur-react,...] [--items dialog,...] [--skip-package-build] [--keep]
 *
 * It builds the registry into a temporary folder with `--base-url` set to a local server on a free
 * port (never the docs dev server's 5210) and packs the workspace's `@hamur/*` packages from
 * their release build (`dist/`, as npm would get them). Per framework it runs the steps of
 * `docs/installation.ts`, the ones `/ui/installation` shows (BN-317): it creates the app with the
 * framework's own tool (`create-vite` for React, Vue and Solid 2; `sv create` for SvelteKit;
 * `ng new` for Angular), with Tailwind CSS v4 and the app's import alias as shadcn's guides set
 * them up, or with `hamur init` for `--app hamur-<fw>`, and writes `components.json` (the CLI's `add` stops at a prompt without one, and `init`
 * would install shadcn's own preset over the theme under test). It runs `shadcn add` (Svelte:
 * `shadcn-svelte add` with the items of `r/shadcn-svelte/`, as the shadcn CLI leaves a `.svelte`
 * file's `@/` imports unresolvable in SvelteKit) for `theme-neutral` and each of `--items` (default `dialog`, which pulls `button` and `utils` by
 * URL), checks the files the CLI wrote against the registry's, then runs the framework's type check
 * (Angular: with the components of `angular-consumers.ts` for the installed items, whose
 * templates use their parts) and production build. With `dialog` among the items it opens the build in Chromium: the trigger
 * opens the dialog (`data-open`), the popup's background is the theme's `--popover` in light and in
 * `.dark`, and Escape closes it with focus back on the trigger, with no page error. Exits 1 on any
 * failure; the temporary folder (under `$TMPDIR`), servers and browser are gone when it exits
 * (`--keep` keeps the folder). Needs the network for npm; not part of `bun run test`.
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer, type Server } from 'node:http'
import { createServer as createSocket } from 'node:net'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser } from '@playwright/test'
import ts from 'typescript'
import type { Framework } from '../registry.ts'
import {
  addCommand,
  appById,
  provenApp,
  proofArgs,
  shown,
  SHADCN,
  SHADCN_SVELTE_PKG,
  TAILWIND,
  type AppId,
  type ProvenApp,
  type Step,
} from '../docs/installation.ts'
import { angularConsumers } from './angular-consumers.ts'
import { HAMUR_VUE, hamurVueFiles, hamurVueItem } from './hamur-vue.ts'
import {
  buildRegistry,
  readHeader,
  readLock,
  reconcileLock,
  ROOT,
  versionFiles,
  type Build,
  type Item,
} from './build-registry.ts'

// The pinned tools live with the steps, which `/ui/installation` shows (BN-317).
export {
  ANGULAR_CLI,
  CREATE_NUXT,
  CREATE_VITE,
  SHADCN,
  SHADCN_SVELTE_PKG,
  SV,
  TAILWIND,
} from '../docs/installation.ts'
const DOCS_DEV_PORT = 5210
const PACKAGES = join(ROOT, '..')
const dirOf = (name: string) => `ui-${name === 'react-next' ? 'react' : name}`
const NPM = ['--no-audit', '--no-fund']

interface Setup {
  /** The adapter's folder in `packages/` and its npm name. */
  adapter: string
  name: string
  /**
   * The app and its steps, from creating it to the line before `shadcn add`, as
   * `docs/installation.ts` gives them to the page too.
   */
  app: ProvenApp
  /** Checks the app once its steps ran. */
  verify?: (app: string) => void
  typecheck: string[]
  build: string[]
  /** The build's static output, served with `index.html` as the fallback page. */
  out: string
  /**
   * An app that renders on the server: the command that starts its built server (it reads `PORT`
   * and `HOST`), used instead of serving `out`. The Chromium step also reads the page's HTML as
   * the server sent it, before any script ran.
   */
  server?: string[]
  /** The app's own files using the installed Dialog, written before the type check. */
  page: Record<string, string>
  /**
   * The app's own files using an installed item, by item, written before the type check (Angular:
   * a template that matches a part makes `ngc` import its classes, NG3004 for one not exported).
   */
  consumers?: Record<string, Record<string, string>>
  /** Every file `shadcn add dialog` must create in the app, and nothing else. */
  created: string[]
  /** The CLI that installs the items, when it is not shadcn's (Svelte: shadcn-svelte's). */
  cli?: Cli
}

interface Cli {
  label: string
  /** What the CLI writes for a file of the item: its placeholders replaced with the aliases. */
  installed: (setup: Setup, content: string) => string
}

/**
 * shadcn-svelte's CLI, for the Svelte items in its schema (`r/shadcn-svelte/`): shadcn's CLI
 * places the Svelte files but leaves a `.svelte` file's `@/` imports as they are, which a SvelteKit
 * app cannot resolve (docs/design/10-ui.md, As built BN-314 proof).
 */
const SHADCN_SVELTE_CLI: Cli = {
  label: SHADCN_SVELTE_PKG,
  installed: (setup, content) =>
    content.replaceAll('$UTILS$', setup.app.aliases.utils).replaceAll('$UI$', setup.app.aliases.ui),
}

const dialogParts = [
  'Dialog',
  'DialogClose',
  'DialogContent',
  'DialogDescription',
  'DialogFooter',
  'DialogHeader',
  'DialogTitle',
  'DialogTrigger',
]

function dialogImports(from: (name: string) => string, names = dialogParts) {
  return `import { Button } from '${from('button')}'
import {
${names.map((name) => `  ${name},`).join('\n')}
} from '${from('dialog')}'`
}

const viteImport = (name: string) => `@/components/ui/${name}`

const vueDialogFiles = [
  'Dialog',
  'DialogClose',
  'DialogContent',
  'DialogDescription',
  'DialogFooter',
  'DialogHeader',
  'DialogOverlay',
  'DialogPortal',
  'DialogTitle',
  'DialogTrigger',
]

const svelteDialogFiles = [
  'dialog',
  'dialog-close',
  'dialog-content',
  'dialog-description',
  'dialog-footer',
  'dialog-header',
  'dialog-overlay',
  'dialog-portal',
  'dialog-title',
  'dialog-trigger',
]

/** By the id of the app in `docs/installation.ts`. */
const SETUPS: Record<string, Setup> = {
  'vite-react': {
    adapter: 'react-next',
    name: '@hamur/ui-react',
    app: appById('vite-react'),
    typecheck: ['npx', 'tsc', '-b'],
    build: ['npx', 'vite', 'build'],
    out: 'dist',
    page: {
      'src/App.tsx': `${dialogImports(viteImport)}

export default function App() {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>Open dialog</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Installed with npx shadcn add.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
`,
    },
    created: ['src/components/ui/button.tsx', 'src/components/ui/dialog.tsx', 'src/lib/utils.ts'],
  },
  'vite-vue': {
    adapter: 'vue',
    name: '@hamur/ui-vue',
    app: appById('vite-vue'),
    typecheck: ['npx', 'vue-tsc', '-b'],
    build: ['npx', 'vite', 'build'],
    out: 'dist',
    page: {
      'src/App.vue': `<script setup lang="ts">
${dialogImports(viteImport)}
</script>

<template>
  <Dialog>
    <DialogTrigger>Open dialog</DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Edit profile</DialogTitle>
        <DialogDescription>Installed with npx shadcn add.</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose>Cancel</DialogClose>
        <Button>Save</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
`,
    },
    created: [
      'src/components/ui/button/Button.vue',
      'src/components/ui/button/index.ts',
      ...vueDialogFiles.map((part) => `src/components/ui/dialog/${part}.vue`),
      'src/components/ui/dialog/index.ts',
      'src/lib/utils.ts',
    ].toSorted(),
  },
  nuxt: {
    adapter: 'vue',
    name: '@hamur/ui-vue',
    app: appById('nuxt'),
    typecheck: ['npx', 'nuxt', 'typecheck'],
    build: ['npx', 'nuxt', 'build'],
    out: '.output/public',
    server: ['node', '.output/server/index.mjs'],
    page: {
      'app/app.vue': `<script setup lang="ts">
${dialogImports(viteImport)}
</script>

<template>
  <Dialog>
    <DialogTrigger>Open dialog</DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Edit profile</DialogTitle>
        <DialogDescription>Installed with npx shadcn add.</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose>Cancel</DialogClose>
        <Button>Save</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
`,
    },
    created: [
      'app/components/ui/button/Button.vue',
      'app/components/ui/button/index.ts',
      ...vueDialogFiles.map((part) => `app/components/ui/dialog/${part}.vue`),
      'app/components/ui/dialog/index.ts',
      'app/lib/utils.ts',
    ].toSorted(),
  },
  sveltekit: {
    adapter: 'svelte',
    name: '@hamur/ui-svelte',
    app: appById('sveltekit'),
    verify: (app) => {
      const imports = readJson(join(app, 'package.json')).imports ?? {}
      if (imports['#lib/*'] !== './src/lib/*') {
        fail(`sv create no longer maps #lib/* to ./src/lib/*: ${JSON.stringify(imports)}`)
      }
    },
    typecheck: ['npm', 'run', 'check', '--', '--threshold', 'error'],
    build: ['npx', 'vite', 'build'],
    out: 'build',
    page: {
      'src/routes/+page.svelte': `<script lang="ts">
  ${dialogImports((name) => `#lib/components/ui/${name}/index.js`).replaceAll('\n', '\n  ')}
</script>

<Dialog>
  <DialogTrigger>Open dialog</DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Edit profile</DialogTitle>
      <DialogDescription>Installed with npx shadcn add.</DialogDescription>
    </DialogHeader>
    <DialogFooter>
      <DialogClose>
        {#snippet render(props)}
          <Button {...props} variant="outline" />
        {/snippet}
        Cancel
      </DialogClose>
      <Button>Save</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
`,
    },
    created: [
      'src/lib/components/ui/button/button.svelte',
      'src/lib/components/ui/button/index.ts',
      ...svelteDialogFiles.map((part) => `src/lib/components/ui/dialog/${part}.svelte`),
      'src/lib/components/ui/dialog/index.ts',
      'src/lib/utils.ts',
    ].toSorted(),
    cli: SHADCN_SVELTE_CLI,
  },
  angular: {
    adapter: 'angular',
    name: '@hamur/ui-angular',
    app: appById('angular'),
    typecheck: ['npx', 'ngc', '-p', 'tsconfig.app.json', '--noEmit'],
    build: ['npx', 'ng', 'build'],
    out: 'dist/app/browser',
    page: {
      'src/app/app.ts': `import { Component } from '@angular/core'
${dialogImports(
  (name) => `@/components/ui/${name}/${name}`,
  [...dialogParts, 'DialogOverlay', 'DialogPortal'],
)}

@Component({
  selector: 'app-root',
  imports: [
    Button,
${[...dialogParts, 'DialogOverlay', 'DialogPortal'].map((name) => `    ${name},`).join('\n')}
  ],
  template: \`
    <ng-container uiDialog>
      <button uiDialogTrigger uiButton variant="outline">Open dialog</button>
      <ng-template uiDialogPortal>
        <div uiDialogOverlay></div>
        <div uiDialogContent>
          <div uiDialogHeader>
            <h2 uiDialogTitle>Edit profile</h2>
            <p uiDialogDescription>Installed with npx shadcn add.</p>
          </div>
          <div uiDialogFooter>
            <button uiDialogClose uiButton variant="outline">Cancel</button>
            <button uiButton>Save</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  \`,
})
export class App {}
`,
    },
    created: [
      'src/components/ui/button/button.ts',
      'src/components/ui/dialog/dialog.ts',
      'src/lib/utils.ts',
    ],
    consumers: angularConsumers,
  },
  'vite-solid': {
    adapter: 'solid',
    name: '@hamur/ui-solid',
    // SolidStart has no Solid 2 release (docs/installation.ts): a Vite app moved to Solid 2.
    app: appById('vite-solid'),
    typecheck: ['npx', 'tsc', '-b'],
    build: ['npx', 'vite', 'build'],
    out: 'dist',
    page: {
      'src/App.tsx': `${dialogImports(viteImport)}

export default function App() {
  return (
    <Dialog>
      <DialogTrigger render={(props) => <Button variant="outline" {...props} />}>
        Open dialog
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Installed with npx shadcn add.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={(props) => <Button variant="outline" {...props} />}>
            Cancel
          </DialogClose>
          <Button>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
`,
    },
    created: ['src/components/ui/button.tsx', 'src/components/ui/dialog.tsx', 'src/lib/utils.ts'],
  },
}

/** A Hamur app of the same framework as `from`, with `from`'s page as its home page. */
function hamurSetup(id: AppId, from: string, page: string): Setup {
  const { consumers: _consumers, verify: _verify, ...setup } = SETUPS[from]
  const [source] = Object.values(setup.page)
  return {
    ...setup,
    app: appById(id),
    typecheck: ['npm', 'run', 'typecheck'],
    build: ['npm', 'run', 'build'],
    server: ['bun', '.output/server/index.mjs'],
    page: {
      [`app/pages/${page}`]: source
        .replace(/'(?:@|#lib)\/components\//g, "'#app/components/")
        .replace('export class App', 'export default class App'),
    },
    created: setup.created
      .map((path) => path.replace(/^src\/(?:lib\/(?=components\/))?/, 'app/'))
      .toSorted(),
  }
}

Object.assign(SETUPS, {
  'hamur-react': hamurSetup('hamur-react', 'vite-react', 'index.tsx'),
  'hamur-vue': hamurSetup('hamur-vue', 'vite-vue', 'index.vue'),
  'hamur-svelte': hamurSetup('hamur-svelte', 'sveltekit', 'index.svelte'),
  'hamur-angular': hamurSetup('hamur-angular', 'angular', 'index.ts'),
  'hamur-solid': hamurSetup('hamur-solid', 'vite-solid', 'index.tsx'),
})

// ---------------------------------------------------------------------------------------------
// Processes and servers

class ProofError extends Error {}

function fail(message: string): never {
  throw new ProofError(message)
}

const childEnv = { ...process.env }
// `bun run` sets these; the CLIs would read them as the user's package manager or config.
for (const key of Object.keys(childEnv)) {
  if (key === 'npm_config_user_agent' || key.startsWith('npm_package_')) delete childEnv[key]
}
// The Angular CLI asks whether to share usage data unless told not to.
childEnv.NG_CLI_ANALYTICS = 'false'

/** Runs a command without blocking the event loop (the registry server answers meanwhile). */
function run(cmd: string, args: string[], cwd: string, timeoutMs = 300_000) {
  return new Promise<string>((done, reject) => {
    const child = spawn(cmd, args, { cwd, env: childEnv, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    child.stdout.on('data', (chunk) => (out += chunk))
    child.stderr.on('data', (chunk) => (out += chunk))
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new ProofError(`${cmd} ${args.join(' ')} timed out (a prompt?):\n${tail(out)}`))
    }, timeoutMs)
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) done(out)
      else reject(new ProofError(`${cmd} ${args.join(' ')} exited ${code}:\n${tail(out)}`))
    })
  })
}

function tail(text: string, lines = 30) {
  return text.trim().split('\n').slice(-lines).join('\n')
}

const TYPES: Record<string, string> = {
  '.json': 'application/json',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

interface Served {
  url: string
  requests: string[]
  close: () => Promise<void>
}

/** A static server on 127.0.0.1 and a free port; `fallback` answers unknown paths (an SPA). */
async function serve(root: string, fallback?: string): Promise<Served> {
  const requests: string[] = []
  const server: Server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    requests.push(path)
    let file = resolve(root, `.${path}`)
    if (!file.startsWith(root + sep) && file !== root) {
      res.writeHead(403).end()
      return
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    if (!existsSync(file) && fallback) file = join(root, fallback)
    if (!existsSync(file)) {
      res.writeHead(404).end('not found')
      return
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(readFileSync(file))
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  if (port === DOCS_DEV_PORT) {
    server.close()
    fail(`got port ${DOCS_DEV_PORT}, the docs dev server's; run again`)
  }
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise<void>((done) => server.close(() => done())),
  }
}

/** The app's own server (a server-rendered build), started on a free port, until `close`. */
async function startServer(command: string[], cwd: string): Promise<Served> {
  const port = await new Promise<number>((done) => {
    const probe = createSocket().listen(0, '127.0.0.1', () => {
      const free = (probe.address() as AddressInfo).port
      probe.close(() => done(free))
    })
  })
  const child = spawn(command[0], command.slice(1), {
    cwd,
    env: { ...childEnv, PORT: String(port), HOST: '127.0.0.1', NITRO_HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let out = ''
  child.stdout.on('data', (chunk) => (out += chunk))
  child.stderr.on('data', (chunk) => (out += chunk))
  let exited = false
  child.on('close', () => (exited = true))
  const url = `http://127.0.0.1:${port}`
  const close = () =>
    new Promise<void>((done) => {
      if (exited) return done()
      child.on('close', () => done())
      child.kill('SIGTERM')
    })
  for (let tries = 0; tries < 100; tries++) {
    if (exited) fail(`${command.join(' ')} exited:\n${tail(out)}`)
    try {
      if ((await fetch(url)).ok) return { url, requests: [], close }
    } catch {
      await new Promise((done) => setTimeout(done, 100))
    }
  }
  await close()
  fail(`${command.join(' ')} never answered on ${url}:\n${tail(out)}`)
}

// ---------------------------------------------------------------------------------------------
// Steps

function log(text: string) {
  console.log(text)
}

/** Lines a step prints under its own line once it passed. */
const notes: string[] = []

function note(text: string) {
  notes.push(text)
}

async function step<T>(label: string, action: () => Promise<T> | T): Promise<T> {
  const started = performance.now()
  notes.length = 0
  const result = await action()
  log(`  ok  ${label} (${((performance.now() - started) / 1000).toFixed(1)} s)`)
  for (const text of notes) log(`      ${text}`)
  return result
}

function sha256(data: string | Buffer) {
  return createHash('sha256').update(data).digest('hex')
}

function listFiles(dir: string, base = dir): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? listFiles(path, base) : [relative(base, path)]
  })
}

function readJson(path: string) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function writeJson(path: string, value: unknown) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
}

/** `@ui/button/index.ts` → `src/components/ui/button/index.ts`, per the setup's aliases. */
function placed(setup: Setup, target: string) {
  const { dirs } = setup.app
  return target.replace(/^@ui\//, `${dirs.ui}/`).replace(/^@lib\//, `${dirs.lib}/`)
}

function withoutDirective(text: string) {
  return text.replace(/^'use client'\n\n?/, '')
}

/**
 * What the CLI may change in a file, given this `components.json` (`rsc: false`): it drops a
 * leading `'use client'` directive and the blank line after it (shadcn's `transform-rsc`), and
 * rewrites the registry's default aliases (`@/lib/utils`, `@/components/ui/…`) to the app's.
 * `keepDirective` is the same file with the directive kept: shadcn 4.23.0's `transform-rsc` tests
 * it with a global regex (`/^["']use client["']$/g`) whose `lastIndex` carries over from one file
 * to the next, so in one `add` every second file with the directive keeps it (BN-320).
 */
function expectedInstalled(setup: Setup, content: string, keepDirective = false) {
  const { aliases } = setup.app
  return (keepDirective ? content : withoutDirective(content))
    .replace(/(['"])@\/lib\/utils\1/g, `$1${aliases.utils}$1`)
    .replace(/(['"])@\/components\/ui\//g, `$1${aliases.ui}/`)
}

/**
 * For `#` aliases (a Hamur app's package.json `imports`) shadcn 4.23.0 writes the file's extension
 * into the import; the registry has none.
 */
function withoutExtensions(setup: Setup, content: string) {
  if (setup.cli || !setup.app.aliases.lib.startsWith('#')) return content
  return content.replace(/(['"])(#[^'"\n]+?)\.tsx?\1/g, '$1$2$1')
}

/** Reads a tsconfig as JSONC (the templates have comments), edits it and writes it back. */
function editJsonc(
  path: string,
  edit: (config: { compilerOptions: Record<string, unknown> }) => void,
) {
  const parsed = ts.parseConfigFileTextToJson(path, readFileSync(path, 'utf8'))
  if (parsed.error) fail(`cannot read ${path}`)
  const config = parsed.config
  config.compilerOptions ??= {}
  edit(config)
  writeJson(path, config)
}

/** `patch` merged into `target`, objects key by key, anything else replaced. */
function merge(target: Record<string, unknown>, patch: Record<string, unknown>) {
  for (const [key, value] of Object.entries(patch)) {
    const current = target[key]
    if (isObject(value) && isObject(current)) merge(current, value)
    else target[key] = structuredClone(value)
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The proof's line for a step of `docs/installation.ts`. */
function stepLabel(instruction: Step, setup: Setup) {
  switch (instruction.kind) {
    case 'run':
      return instruction.commands.map(shown).join(' && ')
    case 'write':
      return `write ${instruction.path}`
    case 'json':
      return `merge ${JSON.stringify(instruction.merge)} into ${instruction.paths.join(', ')}`
    case 'replace':
      return `${instruction.path}: ${instruction.from} -> ${instruction.to}`
    case 'adapter':
      return `npm install with ${setup.name} from this workspace`
  }
}

/** Runs a step of `docs/installation.ts` in `<dir>/app` (a command marked `parent`: in `dir`). */
async function runStep(instruction: Step, setup: Setup, dir: string, ctx: Context) {
  const app = join(dir, 'app')
  switch (instruction.kind) {
    case 'run':
      for (const command of instruction.commands) {
        await run(command.cmd, proofArgs(command), command.parent ? dir : app, command.timeoutMs)
      }
      return
    case 'write':
      mkdirSync(dirname(join(app, instruction.path)), { recursive: true })
      writeFileSync(join(app, instruction.path), instruction.content)
      return
    case 'json':
      for (const path of instruction.paths) {
        editJsonc(join(app, path), (config) => merge(config, instruction.merge))
      }
      return
    case 'replace': {
      const file = join(app, instruction.path)
      const text = readFileSync(file, 'utf8')
      if (!text.includes(instruction.from)) fail(`${instruction.path} has no ${instruction.from}`)
      writeFileSync(file, text.replace(instruction.from, instruction.to))
      return
    }
    case 'adapter': {
      const pkg = readJson(join(app, 'package.json'))
      // A SvelteKit app lists everything under devDependencies; the adapter is a dependency.
      pkg.dependencies ??= {}
      pkg.dependencies[setup.name] = `file:${ctx.packs.get(setup.adapter)}`
      // The adapter's own workspace dependencies, packed from the workspace too.
      pkg.overrides = {
        '@hamur/ui-core': `file:${ctx.packs.get('core')}`,
        '@hamur/ui-dom': `file:${ctx.packs.get('dom')}`,
      }
      writeJson(join(app, 'package.json'), pkg)
      await run('npm', ['install', ...NPM], app, 600_000)
    }
  }
}

interface Context {
  build: Build
  registry: Served
  packs: Map<string, string>
  browser: () => Promise<Browser>
  work: string
  items: string[]
  /** `--theme-css <file>`: a CSS block from `/ui/themes` pasted after the theme item (BN-318). */
  themeCss?: string
}

/** The tokens of a `:root` and a `.dark` block, by name without `--`. */
function themeVars(css: string) {
  const block = (selector: string) => {
    const body = css.match(
      new RegExp(`(?:^|\\n)\\s*${selector.replace('.', '\\.')}\\s*\\{([^}]*)\\}`),
    )?.[1]
    if (body === undefined) fail(`--theme-css has no ${selector} block`)
    return Object.fromEntries(
      [...body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [
        name,
        value.trim(),
      ]),
    )
  }
  return { light: block(':root'), dark: block('.dark') }
}

/** `name` and the items it pulls through `registryDependencies`, dependencies first. */
function closure(items: Record<string, Item>, name: string, seen = new Set<string>()): string[] {
  if (seen.has(name)) return []
  seen.add(name)
  const item = items[name]
  if (!item) fail(`the registry has no item '${name}'`)
  const deps = (item.registryDependencies ?? []).map((url) =>
    url
      .split('/')
      .pop()!
      .replace(/\.json$/, ''),
  )
  return [...deps.flatMap((dep) => closure(items, dep, seen)), name]
}

async function proveApp(id: string, ctx: Context) {
  const setup = SETUPS[id]
  const fw = setup.app.framework
  const items = ctx.build.items[fw]
  if (!items?.['theme-neutral']) fail(`the ${fw} registry has no theme-neutral`)
  for (const name of ctx.items) {
    if (!items[name]) fail(`the ${fw} registry has no ${name}`)
  }
  const dir = join(ctx.work, id)
  mkdirSync(dir, { recursive: true })
  const app = join(dir, 'app')

  for (const each of setup.app.steps) {
    await step(stepLabel(each, setup), () => runStep(each, setup, dir, ctx))
  }
  setup.verify?.(app)

  const cli = setup.cli
  const cliLabel = cli?.label ?? SHADCN
  const cliDir = setup.app.items
  /** What the CLI fetches: the item in its schema (Svelte: shadcn-svelte's). */
  const served = (name: string) => {
    if (cli) return ctx.build.shadcnSvelte[name]
    return cliDir === HAMUR_VUE ? hamurVueItem(items[name]) : items[name]
  }
  let lastOut = ''
  const add = async (name: string) => {
    const command = addCommand(setup.app.cli, `${ctx.registry.url}/r/${cliDir}/${name}.json`)
    const out = await run(command.cmd, proofArgs(command), app)
    lastOut = out
    // eslint-disable-next-line no-control-regex -- the CLIs' colour and cursor codes
    for (const line of out.replace(/\x1b\[[\d;?]*[A-Za-z]/g, '').split('\n')) {
      if (/^\s+- |Created|Updated|Skipped|installed at|Stylesheet/.test(line)) {
        note(`cli: ${line.replace(/^[\s│◇]+/, '').trim()}`)
      }
    }
  }

  await step(`${cliLabel} add ${cliDir}/theme-neutral.json`, async () => {
    const theme = items['theme-neutral']
    await add('theme-neutral')
    const { css: cssPath } = setup.app
    const css = readFileSync(join(app, cssPath), 'utf8')
    for (const [key, value] of Object.entries(theme.cssVars!.light)) {
      if (!css.includes(`--${key}: ${value};`)) fail(`${cssPath} lacks --${key}: ${value}`)
    }
    if (!css.includes('@import "tw-animate-css";')) fail(`${cssPath} lacks tw-animate-css`)
    if (!css.includes('@custom-variant dark')) fail(`${cssPath} lacks the dark variant`)
    for (const line of css.split('\n').filter((text) => text.startsWith('@import'))) {
      note(`${cssPath}: ${line}`)
    }
  })

  if (ctx.themeCss) {
    const themeCss = ctx.themeCss
    await step('paste --theme-css after the theme in the stylesheet', () => {
      const cssPath: string = readJson(join(app, 'components.json')).tailwind.css
      const css = readFileSync(join(app, cssPath), 'utf8')
      writeFileSync(join(app, cssPath), `${css.trimEnd()}\n\n${themeCss.trim()}\n`)
      note(`${cssPath}: --popover ${themeVars(themeCss).light.popover} (light) after the theme`)
    })
  }

  const installed = new Set<string>()
  for (const name of ctx.items) {
    await step(`${cliLabel} add ${cliDir}/${name}.json`, async () => {
      const src = join(app, setup.app.dirs.src)
      const before = new Set(listFiles(src))
      const contents = new Map(
        [...before].map((path) => [path, readFileSync(join(src, path), 'utf8')]),
      )
      ctx.registry.requests.length = 0
      await add(name)
      for (const [path, was] of contents) {
        const now = readFileSync(join(src, path), 'utf8')
        if (now === was) continue
        // shadcn 4.23.0 asks to overwrite a file whose directive it now drops or keeps otherwise.
        if (withoutDirective(now) !== withoutDirective(was)) {
          fail(
            `the CLI rewrote ${path} with more than its 'use client' directive:\n${firstDiff(was, now)}`,
          )
        }
        note(`cli: rewrote ${path}, the 'use client' directive only (transform-rsc's global regex)`)
      }
      const created = listFiles(join(app, setup.app.dirs.src))
        .filter((path) => !before.has(path))
        .map((path) => `${setup.app.dirs.src}/${path}`)
        .toSorted()
      const pulled = closure(items, name).filter((dep) => !installed.has(dep))
      const expected =
        name === 'dialog' && installed.size === 0
          ? setup.created
          : pulled.flatMap((dep) => items[dep].files!.map((file) => placed(setup, file.target)))
      if (created.join('\n') !== expected.toSorted().join('\n')) {
        fail(
          `the CLI created\n  ${created.join('\n  ')}\nexpected\n  ${expected.join('\n  ')}\nCLI output:\n${tail(lastOut)}`,
        )
      }
      for (const dep of pulled) {
        if (!ctx.registry.requests.includes(`/r/${cliDir}/${dep}.json`)) {
          fail(`the CLI never fetched /r/${cliDir}/${dep}.json`)
        }
        installed.add(dep)
      }
    })
  }

  await step('installed files equal the registry items', () => {
    const rewrites = new Set<string>()
    for (const name of installed) {
      const item = items[name]
      const fetched = served(name).files!
      item.files!.forEach((file, index) => {
        if (!/^@(ui|lib)\//.test(file.target)) fail(`${fw}/${name}: target ${file.target}`)
        const path = placed(setup, file.target)
        const content = withoutExtensions(setup, readFileSync(join(app, path), 'utf8'))
        const raw = fetched[index].content
        const dropped = cli ? cli.installed(setup, raw) : expectedInstalled(setup, raw)
        const kept = cli ? dropped : expectedInstalled(setup, raw, true)
        const expected = content === kept ? kept : dropped
        if (content !== expected) {
          fail(`${path} differs from ${cliDir}/${name}.json:\n${firstDiff(expected, content)}`)
        }
        if (raw.includes("'use client'") && !expected.includes("'use client'")) {
          rewrites.add(`cli: dropped 'use client' in ${path} (rsc: false)`)
        } else if (kept !== dropped && expected === kept) {
          rewrites.add(`cli: kept 'use client' in ${path} (transform-rsc's global regex)`)
        } else if (expected !== raw) {
          rewrites.add(`cli: wrote ${setup.app.aliases.lib}/ imports in ${path}`)
        }
        const header = readHeader(content)
        if (header?.name !== name || header.version !== item.meta.hamur.version) {
          fail(`${path} lost its hamur/ui ${name} comment`)
        }
      })
    }
    for (const text of rewrites) note(text)
    const pkg = readJson(join(app, 'package.json'))
    const deps = { ...pkg.devDependencies, ...pkg.dependencies }
    for (const name of ['theme-neutral', ...installed]) {
      const { dependencies = [], devDependencies = [] } = served(name) as {
        dependencies?: string[]
        devDependencies?: string[]
      }
      for (const dep of [...dependencies, ...devDependencies]) {
        const bare = dep.replace(/(.)@.*$/, '$1')
        if (!deps[bare]) fail(`package.json lacks ${bare}, a dependency of ${cliDir}/${name}`)
      }
    }
    if (pkg.dependencies[setup.name] !== `file:${ctx.packs.get(setup.adapter)}`) {
      fail(`the CLI replaced ${setup.name}: ${pkg.dependencies[setup.name]}`)
    }
  })

  await step(`${setup.name} resolves to this workspace's build`, async () => {
    const url = (
      await run(
        'node',
        ['--input-type=module', '-e', `console.log(import.meta.resolve('${setup.name}/dialog'))`],
        app,
      )
    ).trim()
    const resolved = fileURLToPath(url)
    const root = join(app, 'node_modules', setup.name)
    const inPackage = relative(realpathSync(root), realpathSync(resolved))
    const repo = join(PACKAGES, dirOf(setup.adapter), 'dist', inPackage)
    if (!existsSync(repo) || sha256(readFileSync(resolved)) !== sha256(readFileSync(repo))) {
      fail(`${resolved} is not packages/${setup.adapter}/dist/${inPackage}`)
    }
    const listed = JSON.parse(await run('npm', ['ls', setup.name, '--json', '--long'], app))
    const spec: string = listed.dependencies[setup.name].resolved
    note(`npm ls: ${setup.name} ${spec.replace(/^file:.*\/packs\//, 'file:<tmp>/packs/')}`)
    note(
      `${setup.name}/dialog -> node_modules/${setup.name}/${inPackage}, ` +
        `same bytes as packages/${setup.adapter}/dist/${inPackage}`,
    )
  })

  const dialog = installed.has('dialog')
  if (dialog) {
    for (const [path, source] of Object.entries(setup.page)) {
      mkdirSync(dirname(join(app, path)), { recursive: true })
      writeFileSync(join(app, path), source)
    }
  }
  for (const name of installed) {
    for (const [path, source] of Object.entries(setup.consumers?.[name] ?? {})) {
      mkdirSync(dirname(join(app, path)), { recursive: true })
      writeFileSync(join(app, path), source)
      log(`  --  wrote ${path}, which uses ${name}, for the type check`)
    }
  }
  await step(setup.typecheck.join(' ').replace(/^npx /, ''), () =>
    run(setup.typecheck[0], setup.typecheck.slice(1), app),
  )
  await step(setup.build.join(' ').replace(/^npx /, ''), () =>
    run(setup.build[0], setup.build.slice(1), app, 600_000),
  )
  if (!dialog) {
    log('  --  Chromium: skipped, the page uses the Dialog and dialog is not among --items')
    return
  }

  await step('Chromium: open, data-open, --popover light and dark, Escape', async () => {
    const preview = setup.server
      ? await startServer(setup.server, app)
      : await serve(join(app, setup.out), 'index.html')
    const page = await (await ctx.browser()).newPage()
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      const hydration = message.type() === 'warning' && /hydrat/i.test(message.text())
      if (message.type() === 'error' || hydration) errors.push(message.text())
    })
    try {
      if (setup.server) {
        const html = await (await fetch(preview.url)).text()
        if (!html.includes('Open dialog') || !html.includes('data-slot="dialog-trigger"')) {
          fail('the server sent a page without the Dialog trigger')
        }
        note('server-rendered: the HTML the server sent has the Dialog trigger')
      }
      await page.goto(preview.url)
      await page.waitForLoadState('networkidle')
      const trigger = page.getByRole('button', { name: 'Open dialog' })
      await trigger.click()
      const popup = page.locator('[data-slot="dialog-content"]')
      await popup.waitFor({ state: 'visible', timeout: 5000 })
      if ((await popup.getAttribute('data-open')) === null) fail('the popup has no data-open')
      // With --theme-css, the pasted block's tokens win over the theme item's.
      const { light, dark } = ctx.themeCss
        ? themeVars(ctx.themeCss)
        : items['theme-neutral'].cssVars!
      const background = (value: string) =>
        page.evaluate(
          async ([want]) => {
            // `duration-100` gives the popup `transition: all 100ms`: let a theme switch settle.
            await Promise.all(document.getAnimations().map((animation) => animation.finished))
            const probe = document.createElement('div')
            probe.style.backgroundColor = want
            document.body.append(probe)
            const expected = getComputedStyle(probe).backgroundColor
            probe.remove()
            const el = document.querySelector('[data-slot="dialog-content"]')!
            return { expected, actual: getComputedStyle(el).backgroundColor }
          },
          [value],
        )
      const inLight = await background(light.popover)
      if (inLight.actual !== inLight.expected) {
        fail(`popup background ${inLight.actual}, --popover is ${inLight.expected}`)
      }
      await page.evaluate(() => document.documentElement.classList.add('dark'))
      const inDark = await background(dark.popover)
      if (inDark.actual !== inDark.expected || inDark.expected === inLight.expected) {
        fail(`popup background in .dark ${inDark.actual}, --popover is ${inDark.expected}`)
      }
      await page.evaluate(() => document.documentElement.classList.remove('dark'))
      await page.keyboard.press('Escape')
      await popup.waitFor({ state: 'detached', timeout: 5000 })
      if (!(await trigger.evaluate((el) => el === document.activeElement))) {
        fail('focus did not return to the trigger after Escape')
      }
      if (errors.length > 0) fail(`the page logged errors:\n${errors.join('\n')}`)
      note(`popup background: light ${inLight.actual}, dark ${inDark.actual}`)
    } catch (error) {
      // A Playwright timeout (no popup, no trigger) fails this framework, not the whole run.
      if (error instanceof ProofError || !(error instanceof Error)) throw error
      const logged = errors.length > 0 ? `\nthe page logged:\n${errors.join('\n')}` : ''
      // eslint-disable-next-line no-control-regex
      const lines = error.message.replace(/\x1b\[\d+m/g, '').split('\n')
      const waiting = lines.find((line) => line.includes('waiting for'))?.trim()
      fail(`${lines[0]}${waiting ? ` (${waiting})` : ''}${logged}`)
    } finally {
      await page.close()
      await preview.close()
    }
  })
}

function firstDiff(expected: string, actual: string) {
  const a = expected.split('\n')
  const b = actual.split('\n')
  const at = a.findIndex((line, i) => line !== b[i])
  const line = at === -1 ? a.length : at
  return `  line ${line + 1}\n  registry:  ${JSON.stringify(a[line])}\n  installed: ${JSON.stringify(b[line])}`
}

// ---------------------------------------------------------------------------------------------
// CLI

function list(args: string[], flag: string, fallback: string) {
  const at = args.indexOf(flag)
  const value = at === -1 ? fallback : (args[at + 1] ?? '')
  return value.split(',').filter(Boolean)
}

async function main() {
  const args = process.argv.slice(2)
  const value = list(args, '--fw', args.includes('--app') ? '' : 'all')
  const frameworks = Object.keys(SETUPS).map((id) => SETUPS[id].app.framework)
  const fws =
    value.join() === 'all'
      ? Object.keys(SETUPS)
      : value.map((fw) => {
          if (!frameworks.includes(fw as Framework)) {
            fail(`--fw takes ${[...new Set(frameworks)].join(', ')} or all, got '${fw}'`)
          }
          return provenApp(fw as Framework).id
        })
  for (const id of list(args, '--app', '')) {
    if (!SETUPS[id]) fail(`--app takes ${Object.keys(SETUPS).join(', ')}, got '${id}'`)
    if (!fws.includes(id)) fws.push(id)
  }
  const items = list(args, '--items', 'dialog')
  if (items.length === 0 || items.includes('theme-neutral')) {
    fail('--items takes component names; theme-neutral is always added first')
  }
  // `--theme-css <file>` (BN-318): the CSS block `/ui/themes` exports, pasted into the app's
  // stylesheet after `theme-neutral`; the Chromium step then expects its `--popover`.
  const themeAt = args.indexOf('--theme-css')
  const themeCss = themeAt === -1 ? undefined : readFileSync(resolve(args[themeAt + 1]), 'utf8')
  const keep = args.includes('--keep')
  const started = performance.now()
  const work = mkdtempSync(join(tmpdir(), 'shadcn-proof-'))
  const registryRoot = join(work, 'registry')
  let registry: Served | undefined
  let browser: Browser | undefined
  const failures: string[] = []
  log(`shadcn-proof: ${SHADCN}, tailwindcss@${TAILWIND}, items ${items.join(', ')}, in ${work}`)
  try {
    registry = await serve(registryRoot)
    const served = registry
    const build = await step(`registry built for ${served.url} and served from it`, () => {
      const built = buildRegistry({ baseUrl: served.url })
      // The lock is `build-registry --check`'s job; the proof installs what the sources give.
      const { lock, errors } = reconcileLock(built, readLock())
      for (const error of errors) note(`lock (not checked here): ${error}`)
      for (const [path, json] of [
        ...built.output,
        ...versionFiles(lock, served.url),
        ...hamurVueFiles(built.items.vue),
      ]) {
        const file = join(registryRoot, 'r', path)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, json)
      }
      return built
    })

    const adapters = [...new Set(['core', 'dom', ...fws.map((fw) => SETUPS[fw].adapter)])]
    if (!args.includes('--skip-package-build')) {
      for (const name of adapters) {
        await step(`packages/${name}: bun run build`, () =>
          run('bun', ['run', 'build'], join(PACKAGES, dirOf(name)), 1_800_000),
        )
      }
    }
    const packs = new Map<string, string>()
    const packDir = join(work, 'packs')
    mkdirSync(packDir)
    await step(
      `npm pack ${adapters.map((name) => `packages/${name}/dist`).join(', ')}`,
      async () => {
        for (const name of adapters) {
          const dist = join(PACKAGES, dirOf(name), 'dist')
          if (!existsSync(join(dist, 'package.json'))) fail(`packages/${name}/dist is not built`)
          const out = await run(
            'npm',
            ['pack', dist, '--pack-destination', packDir, '--silent'],
            packDir,
          )
          packs.set(name, join(packDir, out.trim().split('\n').at(-1)!))
        }
      },
    )

    const ctx: Context = {
      build,
      registry,
      packs,
      work,
      items,
      themeCss,
      browser: async () => (browser ??= await chromium.launch()),
    }
    for (const fw of fws) {
      log(`${fw}:`)
      const fwStarted = performance.now()
      try {
        await proveApp(fw, ctx)
        log(`  ${fw} passed (${((performance.now() - fwStarted) / 1000).toFixed(0)} s)`)
      } catch (error) {
        if (!(error instanceof ProofError)) throw error
        failures.push(`${fw}: ${error.message}`)
        log(`  FAIL ${error.message}`)
      }
    }
  } finally {
    await browser?.close()
    await registry?.close()
    if (keep) log(`kept ${work}`)
    else rmSync(work, { recursive: true, force: true })
  }
  const seconds = ((performance.now() - started) / 1000).toFixed(0)
  if (failures.length > 0) {
    console.error(
      `shadcn-proof: ${failures.length} of ${fws.length} failed ` +
        `(${failures.map((failure) => failure.split(':')[0]).join(', ')}; ${seconds} s)`,
    )
    process.exit(1)
  }
  log(`shadcn-proof: ${fws.join(', ')} passed (${seconds} s)`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    if (error instanceof ProofError) console.error(`shadcn-proof: ${error.message}`)
    else console.error(error instanceof Error ? (error.stack ?? error.message) : String(error))
    process.exit(1)
  })
}
