/**
 * How each app is set up for the registry (BN-317, docs/design/10-ui.md, Docs): the one list of
 * steps that `scripts/shadcn-proof.ts` runs and the docs site's `/ui/installation` shows, so the
 * page cannot drift from what the proof proves.
 *
 * A step is data, not code: a command (`run`), a file written whole (`write`), keys merged into a
 * JSON file (`json`), a line changed in a file (`replace`), or the adapter's install (`adapter`,
 * which the proof does with the workspace's packed build, so it proves the code it ships with). A
 * command's `proof` arguments are the ones the proof adds so that no tool stops at a prompt; the
 * page leaves them out. An app the proof does not create yet has no steps and says why.
 */
import reactPackage from '../../ui-react/package.json' with { type: 'json' }
import solidPackage from '../../ui-solid/package.json' with { type: 'json' }
import type { Framework } from '../registry.ts'

/** Pinned tools: the proof's result is about these versions. */
export const SHADCN = 'shadcn@4.23.0'
/** 9.3.2 was published without its `template-*` folders; 9.3.3 has them. */
export const CREATE_VITE = 'create-vite@9.3.3'
/** SvelteKit's CLI; 1.3.0 creates a SvelteKit 3 app, which imports `#lib`, not `$lib`. */
export const SV = 'sv@1.3.0'
/** Nuxt's starter; `nuxt` itself comes at the range the starter writes. */
export const CREATE_NUXT = 'create-nuxt@4.1.1'
export const ANGULAR_CLI = '@angular/cli@22.2.6'
export const SHADCN_SVELTE_PKG = 'shadcn-svelte@1.8.0'
export const TAILWIND = '4.3.4'
/** `@hamur/tailwind` takes 4.3.5 and up. */
const HAMUR_TAILWIND = '4.3.5'

/**
 * The versions `packages/ui-solid` builds and tests with: the Solid 2 release candidate. Imported,
 * not read from disk, so the docs site's server bundle has them wherever it runs.
 */
export function solidVersions() {
  return {
    solid: solidPackage.peerDependencies['solid-js'],
    web: solidPackage.peerDependencies['@solidjs/web'],
    plugin: solidPackage.devDependencies['@solidjs/vite-plugin'],
  }
}

export interface Command {
  cmd: 'npx' | 'npm'
  args: string[]
  /** Added by the proof only: answers the prompts a person answers. */
  proof?: string[]
  /** Runs in the folder that will hold the app (the command creates it). */
  parent?: true
  timeoutMs?: number
}

export type Step =
  | { kind: 'run'; text: string; commands: Command[] }
  | { kind: 'write'; text: string; path: string; content: string; lang: string }
  | { kind: 'json'; text: string; paths: string[]; merge: Record<string, unknown> }
  | { kind: 'replace'; text: string; path: string; from: string; to: string; lang: string }
  | { kind: 'adapter'; text: string }

/** `components.json`'s aliases; `@ui/` and `@lib/` targets land in `ui` and `lib`. */
export interface Aliases {
  components: string
  utils: string
  ui: string
  lib: string
  hooks: string
}

export type AppId =
  | `hamur-${Framework}`
  | 'vite-react'
  | 'vite-vue'
  | 'vite-solid'
  | 'nuxt'
  | 'sveltekit'
  | 'angular'
  | 'solidstart'

interface Base {
  id: AppId
  /** The tab's name. */
  label: string
  framework: Framework
}

export interface ProvenApp extends Base {
  proven: true
  /** From creating the app to the line before `shadcn add`. */
  steps: Step[]
  /** The stylesheet the theme item writes into. */
  css: string
  aliases: Aliases
  /** The app folders `aliases.ui` and `aliases.lib` point at, and the source folder holding them. */
  dirs: { ui: string; lib: string; src: string }
  /** The CLI that adds the items: shadcn's, or shadcn-svelte's for a Svelte app. */
  cli: 'shadcn' | 'shadcn-svelte'
  /** The folder of the registry its items come from. */
  items: string
}

export interface UnprovenApp extends Base {
  proven: false
  /** Why the proof does not create this app yet. */
  reason: string
  /** The proven app of the same framework to use meanwhile. */
  instead: AppId
}

export type App = ProvenApp | UnprovenApp

const VITE_ALIASES: Aliases = {
  components: '@/components',
  utils: '@/lib/utils',
  ui: '@/components/ui',
  lib: '@/lib',
  hooks: '@/hooks',
}

const SVELTEKIT_ALIASES: Aliases = {
  components: '#lib/components',
  utils: '#lib/utils',
  ui: '#lib/components/ui',
  lib: '#lib',
  hooks: '#lib/hooks',
}

const VITE_DIRS = { ui: 'src/components/ui', lib: 'src/lib', src: 'src' }

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

/** `components.json` as `shadcn init` writes it for the base-vega style, minus the preset. */
function components(css: string, aliases = VITE_ALIASES) {
  return json({
    $schema: 'https://ui.shadcn.com/schema.json',
    style: 'base-vega',
    rsc: false,
    tsx: true,
    tailwind: { config: '', css, baseColor: 'neutral', cssVariables: true, prefix: '' },
    iconLibrary: 'lucide',
    aliases,
    registries: {},
  })
}

/** As `shadcn-svelte init` writes it, minus the preset and the style it would install. */
function svelteComponents(css: string, aliases = SVELTEKIT_ALIASES) {
  return json({
    $schema: 'https://shadcn-svelte.com/schema.json',
    tailwind: { css, baseColor: 'neutral' },
    aliases,
    typescript: true,
    registry: 'https://shadcn-svelte.com/registry',
  })
}

/** The `@/*` path, as shadcn's Vite and Angular guides add it. */
const ALIAS = { compilerOptions: { paths: { '@/*': ['./src/*'] } } }

function viteConfig(plugin: { name: string; from: string }) {
  return `import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import ${plugin.name} from '${plugin.from}'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [${plugin.name}(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
})
`
}

const npmInstall = (args: string[]): Command => ({
  cmd: 'npm',
  args: ['install', ...args],
  proof: ['--no-audit', '--no-fund'],
})

const createVite = (template: string): Step => ({
  kind: 'run',
  text: 'Create the app with Vite:',
  commands: [
    {
      cmd: 'npx',
      args: [CREATE_VITE, 'app', '--template', template],
      proof: ['--no-interactive', '--no-immediate'],
      parent: true,
    },
  ],
})

const ADAPTER: Step = {
  kind: 'adapter',
  text: 'Install the headless package of your framework:',
}

/** Tailwind CSS through its Vite plugin and the `@/` alias, as shadcn's Vite guide sets them up. */
function viteTailwind(css: string, plugin: { name: string; from: string }): Step[] {
  return [
    {
      kind: 'run',
      text: 'Add Tailwind CSS and its Vite plugin:',
      commands: [npmInstall([`tailwindcss@${TAILWIND}`, `@tailwindcss/vite@${TAILWIND}`])],
    },
    {
      kind: 'write',
      text: `Replace the template's ${css} with Tailwind CSS:`,
      path: css,
      content: '@import "tailwindcss";\n',
      lang: 'css',
    },
    {
      kind: 'json',
      text: 'Add the @/ alias to both TypeScript configs:',
      paths: ['tsconfig.json', 'tsconfig.app.json'],
      merge: ALIAS,
    },
    {
      kind: 'write',
      text: 'Load both plugins and resolve the alias in vite.config.ts:',
      path: 'vite.config.ts',
      content: viteConfig(plugin),
      lang: 'typescript',
    },
    {
      kind: 'write',
      text: 'Write components.json, so the CLI adds items without asking:',
      path: 'components.json',
      content: components(css),
      lang: 'typescript',
    },
  ]
}

function solidSteps(): Step[] {
  const { solid, web, plugin } = solidVersions()
  return [
    createVite('solid-ts'),
    {
      kind: 'run',
      text:
        'Move it to Solid 2, which the Solid adapter needs: drop vite-plugin-solid, then add ' +
        'Solid 2, its web runtime and its Vite plugin:',
      commands: [
        {
          cmd: 'npm',
          args: ['uninstall', 'vite-plugin-solid'],
          proof: ['--no-audit', '--no-fund'],
        },
        npmInstall([`solid-js@${solid}`, `@solidjs/web@${web}`]),
        npmInstall(['-D', `@solidjs/vite-plugin@${plugin}`]),
      ],
    },
    {
      kind: 'json',
      text: 'Compile JSX for @solidjs/web:',
      paths: ['tsconfig.app.json'],
      merge: { compilerOptions: { jsxImportSource: '@solidjs/web' } },
    },
    {
      kind: 'replace',
      text: 'Import render from @solidjs/web in src/index.tsx:',
      path: 'src/index.tsx',
      from: "from 'solid-js/web'",
      to: "from '@solidjs/web'",
      lang: 'tsx',
    },
    ADAPTER,
    ...viteTailwind('src/index.css', { name: 'solid', from: '@solidjs/vite-plugin' }),
  ]
}

const SVELTE_CSS = 'src/routes/layout.css'

const SVELTEKIT_STEPS: Step[] = [
  {
    kind: 'run',
    // shadcn-svelte's SvelteKit guide: `sv create` with the Tailwind CSS add-on. The static
    // adapter gives a build the proof serves from files, like the Vite apps' `dist`.
    text: 'Create the app with the Tailwind CSS add-on (the proof picks the static adapter):',
    commands: [
      {
        cmd: 'npx',
        args: [
          SV,
          'create',
          'app',
          '--template',
          'minimal',
          '--types',
          'ts',
          '--add',
          'tailwindcss=plugins:none',
          'sveltekit-adapter=adapter:static',
        ],
        proof: ['--no-install', '--no-dir-check'],
        parent: true,
      },
    ],
  },
  ADAPTER,
  {
    kind: 'run',
    text: 'Install Tailwind CSS at the version the proof uses:',
    commands: [npmInstall(['-D', `tailwindcss@${TAILWIND}`, `@tailwindcss/vite@${TAILWIND}`])],
  },
  {
    kind: 'write',
    // adapter-static needs every page prerendered (its docs: `prerender` in the root layout).
    text: 'The static adapter needs every page prerendered; say so in the root layout:',
    path: 'src/routes/+layout.ts',
    content: 'export const prerender = true\n',
    lang: 'typescript',
  },
  {
    kind: 'write',
    text: "Write components.json for shadcn-svelte, with the #lib aliases SvelteKit 3 apps use (package.json's imports):",
    path: 'components.json',
    content: svelteComponents(SVELTE_CSS),
    lang: 'typescript',
  },
]

const ANGULAR_STEPS: Step[] = [
  {
    kind: 'run',
    text: 'Create the app with Tailwind CSS:',
    commands: [
      {
        cmd: 'npx',
        args: [ANGULAR_CLI, 'new', 'app', '--style', 'tailwind', '--zoneless', '--ssr=false'],
        proof: [
          '--defaults',
          '--skip-git',
          '--skip-install',
          '--ai-config',
          'none',
          '--package-manager',
          'npm',
        ],
        parent: true,
        timeoutMs: 600_000,
      },
    ],
  },
  ADAPTER,
  {
    kind: 'run',
    text: 'Install Tailwind CSS at the version the proof uses:',
    commands: [npmInstall(['-D', `tailwindcss@${TAILWIND}`, `@tailwindcss/postcss@${TAILWIND}`])],
  },
  {
    kind: 'json',
    text: 'Add the @/ path to tsconfig.json:',
    paths: ['tsconfig.json'],
    merge: ALIAS,
  },
  {
    kind: 'write',
    text: 'Write components.json, so the CLI adds items without asking:',
    path: 'components.json',
    content: components('src/styles.css'),
    lang: 'typescript',
  },
]

const NUXT_CSS = 'app/assets/css/main.css'

const NUXT_STEPS: Step[] = [
  {
    kind: 'run',
    text: 'Create the app from the Nuxt starter:',
    commands: [
      {
        cmd: 'npx',
        args: [CREATE_NUXT, 'app', '--template', 'minimal'],
        proof: ['--no-install', '--gitInit', 'false', '--packageManager', 'npm', '--no-modules'],
        parent: true,
      },
    ],
  },
  ADAPTER,
  {
    kind: 'run',
    text: 'Add Tailwind CSS, its Vite plugin and the type checker:',
    commands: [
      npmInstall([
        `tailwindcss@${TAILWIND}`,
        `@tailwindcss/vite@${TAILWIND}`,
        'vue-tsc',
        'typescript',
      ]),
    ],
  },
  {
    kind: 'write',
    text: `Write ${NUXT_CSS} with Tailwind CSS:`,
    path: NUXT_CSS,
    content: '@import "tailwindcss";\n',
    lang: 'css',
  },
  {
    kind: 'write',
    text: "Load the stylesheet and the Tailwind CSS plugin in nuxt.config.ts (Nuxt's @/ alias is its app folder):",
    path: 'nuxt.config.ts',
    content: `import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
})
`,
    lang: 'typescript',
  },
  {
    kind: 'json',
    // The CLI reads the aliases from the root tsconfig.json, which Nuxt leaves with references only.
    text: 'Add the @/ path to tsconfig.json, where the CLI looks for it (Nuxt itself resolves @/ to app/):',
    paths: ['tsconfig.json'],
    merge: { compilerOptions: { paths: { '@/*': ['./app/*'] } } },
  },
  {
    kind: 'write',
    text: 'Write components.json, so the CLI adds items without asking:',
    path: 'components.json',
    content: components(NUXT_CSS),
    lang: 'typescript',
  },
]

const HAMUR_CSS = 'app/styles/app.css'

/** `#app/*` is the `imports` entry `hamur init` writes into package.json. */
const HAMUR_ALIASES: Aliases = {
  components: '#app/components',
  utils: '#app/lib/utils',
  ui: '#app/components/ui',
  lib: '#app/lib',
  hooks: '#app/hooks',
}

const jsxRoot = (fw: Framework) => ({
  path: 'app/app.tsx',
  lang: 'tsx',
  content: `import { Outlet } from '@hamur/adapter-${fw}'
import './styles/app.css'

export default function App() {
  return <Outlet />
}
`,
})

/** The app root, which every page renders in, with the stylesheet. */
const HAMUR_ROOTS: Record<Framework, { path: string; lang: string; content: string }> = {
  react: jsxRoot('react'),
  solid: jsxRoot('solid'),
  vue: {
    path: 'app/app.vue',
    lang: 'vue',
    content: `<script setup lang="ts">
import { Outlet } from '@hamur/adapter-vue'
import './styles/app.css'
</script>

<template>
  <Outlet />
</template>
`,
  },
  svelte: {
    path: 'app/app.svelte',
    lang: 'svelte',
    content: `<script lang="ts">
  import { Outlet } from '@hamur/adapter-svelte'
  import './styles/app.css'
</script>

<Outlet />
`,
  },
  angular: {
    path: 'app/app.ts',
    lang: 'typescript',
    content: `import { Component } from '@angular/core'
import { Outlet } from '@hamur/adapter-angular'
import './styles/app.css'

@Component({
  imports: [Outlet],
  template: '<hamur-outlet />',
})
export default class App {}
`,
  },
}

const HAMUR_TOOLS = ['tailwindcss', '@tailwindcss/node', '@tailwindcss/oxide']

const hamurComponents = (fw: Framework) =>
  fw === 'svelte'
    ? svelteComponents(HAMUR_CSS, HAMUR_ALIASES)
    : components(HAMUR_CSS, HAMUR_ALIASES)

/** What `hamur init --theme` adds to its starter beside the stylesheet: the files and packages of `hamurSteps`. */
export const hamurApp = (fw: Framework) => ({
  css: HAMUR_CSS,
  files: {
    [HAMUR_ROOTS[fw].path]: HAMUR_ROOTS[fw].content,
    'components.json': hamurComponents(fw),
  } as Record<string, string>,
  dependencies: { [`@hamur/ui-${fw}`]: `^${reactPackage.version}` } as Record<string, string>,
  devDependencies: Object.fromEntries(HAMUR_TOOLS.map((name) => [name, `^${HAMUR_TAILWIND}`])),
})

const hamurSteps = (fw: Framework): Step[] => [
  {
    kind: 'run',
    text: 'Create the app with its Tailwind CSS module (it needs Bun):',
    commands: [
      {
        cmd: 'npm',
        args: ['create', 'hamur@latest', 'app', '--', '--framework', fw, '--modules', 'tailwind'],
        parent: true,
      },
    ],
  },
  ADAPTER,
  {
    kind: 'run',
    text: 'Add Tailwind CSS and the two packages its module compiles with:',
    commands: [npmInstall(['-D', ...HAMUR_TOOLS.map((name) => `${name}@${HAMUR_TAILWIND}`)])],
  },
  {
    kind: 'write',
    text: `Write ${HAMUR_CSS} with Tailwind CSS:`,
    path: HAMUR_CSS,
    content: '@import "tailwindcss";\n',
    lang: 'css',
  },
  { kind: 'write', text: 'Import it in the app root, so every page has it:', ...HAMUR_ROOTS[fw] },
  {
    kind: 'write',
    text: "Write components.json, with the app's #app imports as the aliases:",
    path: 'components.json',
    content: hamurComponents(fw),
    lang: 'typescript',
  },
]

const hamurTab = (fw: Framework, name: string): ProvenApp => ({
  id: `hamur-${fw}`,
  label: `Hamur (${name})`,
  framework: fw,
  proven: true,
  steps: hamurSteps(fw),
  css: HAMUR_CSS,
  aliases: HAMUR_ALIASES,
  dirs: { ui: 'app/components/ui', lib: 'app/lib', src: 'app' },
  cli: fw === 'svelte' ? 'shadcn-svelte' : 'shadcn',
  items: fw === 'svelte' ? 'shadcn-svelte' : fw === 'vue' ? 'hamur-vue' : fw,
})

/** Every app of the Installation page, in its tab order. */
export function apps(): App[] {
  return [
    hamurTab('react', 'React'),
    hamurTab('vue', 'Vue'),
    hamurTab('svelte', 'Svelte'),
    hamurTab('angular', 'Angular'),
    hamurTab('solid', 'Solid'),
    {
      id: 'vite-react',
      label: 'Vite (React)',
      framework: 'react',
      proven: true,
      steps: [
        createVite('react-ts'),
        ADAPTER,
        ...viteTailwind('src/index.css', { name: 'react', from: '@vitejs/plugin-react' }),
      ],
      css: 'src/index.css',
      aliases: VITE_ALIASES,
      dirs: VITE_DIRS,
      cli: 'shadcn',
      items: 'react',
    },
    {
      id: 'vite-vue',
      label: 'Vite (Vue)',
      framework: 'vue',
      proven: true,
      steps: [
        createVite('vue-ts'),
        ADAPTER,
        ...viteTailwind('src/style.css', { name: 'vue', from: '@vitejs/plugin-vue' }),
      ],
      css: 'src/style.css',
      aliases: VITE_ALIASES,
      dirs: VITE_DIRS,
      cli: 'shadcn',
      items: 'vue',
    },
    {
      id: 'vite-solid',
      label: 'Vite (Solid)',
      framework: 'solid',
      proven: true,
      steps: solidSteps(),
      css: 'src/index.css',
      aliases: VITE_ALIASES,
      dirs: VITE_DIRS,
      cli: 'shadcn',
      items: 'solid',
    },
    {
      id: 'nuxt',
      label: 'Nuxt',
      framework: 'vue',
      proven: true,
      steps: NUXT_STEPS,
      css: NUXT_CSS,
      aliases: VITE_ALIASES,
      dirs: { ui: 'app/components/ui', lib: 'app/lib', src: 'app' },
      cli: 'shadcn',
      items: 'vue',
    },
    {
      id: 'sveltekit',
      label: 'SvelteKit',
      framework: 'svelte',
      proven: true,
      steps: SVELTEKIT_STEPS,
      css: SVELTE_CSS,
      // SvelteKit 3 removed `$lib`: the app imports `#lib/…`, its package.json `imports` field,
      // which the CLI resolves as it resolves tsconfig paths.
      aliases: SVELTEKIT_ALIASES,
      dirs: { ui: 'src/lib/components/ui', lib: 'src/lib', src: 'src' },
      cli: 'shadcn-svelte',
      items: 'shadcn-svelte',
    },
    {
      id: 'angular',
      label: 'Angular',
      framework: 'angular',
      proven: true,
      steps: ANGULAR_STEPS,
      css: 'src/styles.css',
      aliases: VITE_ALIASES,
      dirs: VITE_DIRS,
      cli: 'shadcn',
      items: 'angular',
    },
    {
      id: 'solidstart',
      label: 'SolidStart',
      framework: 'solid',
      proven: false,
      reason:
        'SolidStart has no Solid 2 release yet: @solidjs/start 2.2.4, its latest, needs ' +
        `solid-js ^1.9.15 and builds with vite-plugin-solid 2, while the Solid adapter needs ` +
        `Solid 2 (solid-js ${solidVersions().solid}). The proof uses a Vite app moved to Solid 2.`,
      instead: 'vite-solid',
    },
  ]
}

/** The app the proof creates for each framework: the one of the framework's own tool. */
export function provenApp(fw: Framework): ProvenApp {
  const app = apps().find(
    (a): a is ProvenApp => a.proven && a.framework === fw && a.id !== `hamur-${fw}`,
  )
  if (!app) throw new Error(`installation.ts has no proven app for ${fw}`)
  return app
}

export function appById(id: AppId): ProvenApp {
  const app = apps().find((a): a is ProvenApp => a.proven && a.id === id)
  if (!app) throw new Error(`installation.ts has no proven app ${id}`)
  return app
}

/** A command as a person types it: without the proof's own arguments. */
export const shown = (command: Command) => [command.cmd, ...command.args].join(' ')

/** The CLI's `add` for an item URL. */
export function addCommand(cli: ProvenApp['cli'], url: string): Command {
  if (cli === 'shadcn-svelte') {
    // `-o` writes the stylesheet without asking, which it asks even with `-y`.
    return { cmd: 'npx', args: [SHADCN_SVELTE_PKG, 'add', url], proof: ['-y', '-o'] }
  }
  return { cmd: 'npx', args: [SHADCN, 'add', url], proof: ['-y', '-o'] }
}

/** The `npx`/`npm` arguments the proof runs for a command. */
export function proofArgs(command: Command) {
  const tail = command.proof ?? []
  return command.cmd === 'npx' ? ['-y', ...command.args, ...tail] : [...command.args, ...tail]
}
