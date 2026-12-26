/**
 * The `/ui` section's data, at build time or on the dev server (10 · Docs): the registry built in
 * memory by `packages/ui/scripts/build-registry.ts` for the site's own origin, and the prose of
 * `packages/ui/docs/<name>.md`. Nothing is copied by hand: the files a page shows are the items'
 * `files[].content`, the same bytes `/r/<fw>/<name>.json` serves. The lock is read, never written.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { iconFiles } from '../../../../packages/ui/icons/registry.ts'
import {
  buildRegistry,
  parseCss,
  readLock,
  versionFiles,
  type Build,
  type CssObject,
} from '../../../../packages/ui/scripts/build-registry.ts'
import { hamurVueFiles } from '../../../../packages/ui/scripts/hamur-vue.ts'
import {
  frameworks,
  registry,
  type Framework,
  type RegistryEntry,
} from '../../../../packages/ui/registry.ts'
import {
  apps,
  SHADCN,
  SHADCN_SVELTE_PKG,
  type App,
} from '../../../../packages/ui/docs/installation.ts'
import { FIRST_PARTY_MODULES } from '../../../../packages/hamur/src/cli/modules.ts'
import { BASES, type CreateData } from './ui-create.ts'
import type { ProofTools, ShownItem, ThemePreset, UiItem, UiProse } from './ui-code.ts'

const UI = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../packages/ui')
/** What an item's emitted content is made of: a change here rebuilds the registry. */
const SOURCES = ['styles', 'tokens', 'icons', ...frameworks]

function newest(dir: string): number {
  let latest = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    latest = Math.max(latest, entry.isDirectory() ? newest(path) : statSync(path).mtimeMs)
  }
  return latest
}

/** The newest modification under the sources, so the dev server serves what is on disk. */
function signature() {
  return [
    ...SOURCES.map((dir) => newest(join(UI, dir))),
    statSync(join(UI, 'registry-lock.json')).mtimeMs,
  ].join(':')
}

/**
 * The entries of `registry.ts` the site can build: each entry's `ready` cut to the frameworks
 * whose files are all on disk, and to those whose registry dependencies are built there too. While
 * an item is being integrated (`registry.ts` lists it before its files land), it stays off the site
 * instead of failing every page and the build; it appears once its files exist.
 */
export function buildableEntries(): RegistryEntry[] {
  const entries = registry.map((entry) => ({
    ...entry,
    ready: entry.ready.filter((fw) =>
      (entry.files[fw] ?? []).every((file) => existsSync(join(UI, file.path))),
    ),
  }))
  for (let changed = true; changed;) {
    changed = false
    for (const entry of entries) {
      const ready = entry.ready.filter((fw) =>
        entry.registryDependencies.every((dep) =>
          entries.find((e) => e.name === dep)?.ready.includes(fw),
        ),
      )
      if (ready.length !== entry.ready.length) {
        entry.ready = ready
        changed = true
      }
    }
  }
  return entries
}

const cache = new Map<string, { key: string; build: Build; files: Map<string, string> }>()

function built(baseUrl: string) {
  const key = signature()
  const hit = cache.get(baseUrl)
  if (hit?.key === key) return hit
  const build = buildRegistry({ baseUrl, entries: buildableEntries() })
  const files = new Map([
    ...build.output,
    ...versionFiles(readLock(), baseUrl),
    ...iconFiles(build, baseUrl),
    ...hamurVueFiles(build.items.vue),
  ])
  const next = { key, build, files }
  cache.set(baseUrl, next)
  return next
}

/** Every file of `/r/`, by its path under it (`react/button.json`), as JSON text. */
export const registryFiles = (baseUrl: string) => built(baseUrl).files

/**
 * The `registry:ui` items of `registry.ts` the site builds, in its order (the lib and theme items
 * have no page).
 */
export const uiItems = (): UiItem[] =>
  buildableEntries()
    .filter((entry) => entry.type === 'registry:ui' && entry.ready.length > 0)
    .map(({ name, title, ready, version }) => ({ name, title, ready: [...ready], version }))

/**
 * Where an item's source is in the repository, per framework: its file under `packages/ui/<fw>/`,
 * or the folder when the item has several (Vue's `accordion/`).
 */
export function sourcePathsOf(name: string) {
  const entry = registry.find((e) => e.name === name)
  const out: Partial<Record<Framework, { path: string; dir: boolean }>> = {}
  for (const fw of frameworks) {
    const files = entry?.files[fw] ?? []
    if (!files.length) continue
    const dir = files.length > 1
    out[fw] = { path: `packages/ui/${dir ? dirname(files[0].path) : files[0].path}`, dir }
  }
  return out
}

const HEADINGS = ['Usage', 'Examples', 'Notes', 'API']

/**
 * `# Title`, a paragraph (the one sentence), then `## Usage`, `## Examples` (a table of
 * `| Example | Shows |`) and an optional `## Notes`. A heading the page does not know is an error.
 */
export function proseOf(name: string): UiProse | null {
  const file = join(UI, 'docs', `${name}.md`)
  if (!existsSync(file)) return null
  const sections = new Map<string, string[]>()
  const lead: string[] = []
  let current: string[] | null = null
  let title = false
  let fence = false
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (line.startsWith('```')) fence = !fence
    if (!fence && line.startsWith('# ')) {
      title = true
      continue
    }
    if (!fence && line.startsWith('## ')) {
      const heading = line.slice(3).trim()
      if (!HEADINGS.includes(heading)) {
        throw new Error(`packages/ui/docs/${name}.md: unknown heading "## ${heading}"`)
      }
      current = []
      sections.set(heading, current)
      continue
    }
    if (current) current.push(line)
    else if (title) lead.push(line)
  }
  const text = (heading: string) => (sections.get(heading) ?? []).join('\n').trim()
  const rows = text('Examples')
    .split('\n')
    .filter((line) => line.trim().startsWith('|'))
    .slice(2)
    .map((line) =>
      line
        .trim()
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((cell) => cell.trim()),
    )
  return {
    lead: lead.join(' ').replace(/\s+/g, ' ').trim(),
    usage: text('Usage'),
    api: text('API'),
    examples: rows.map(([title, how], i) => ({
      id: i === 0 ? name : `${name}-${slug(title)}`,
      title,
      how: how ?? '',
    })),
    notes: text('Notes'),
  }
}

const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const nameOf = (url: string) =>
  url
    .split('/')
    .pop()!
    .replace(/\.json$/, '')

/** An item in every framework it is ready in, as `/r/<fw>/<name>.json` serves it. */
export function shownItem(name: string, baseUrl: string) {
  const { build } = built(baseUrl)
  const out: Partial<Record<Framework, ShownItem>> = {}
  for (const fw of frameworks) {
    const item = build.items[fw]?.[name]
    if (!item) continue
    const installed = new Set<string>()
    function collect(id: string) {
      if (installed.has(id)) return
      installed.add(id)
      for (const dep of build.items[fw]?.[id]?.registryDependencies ?? []) collect(nameOf(dep))
    }
    collect(name)
    const svelte = fw === 'svelte'
    out[fw] = {
      installed: [...installed],
      dependencies: item.dependencies ?? [],
      registryDependencies: (item.registryDependencies ?? []).map(nameOf),
      files: (item.files ?? []).map((file) => ({ target: file.target, content: file.content })),
      // A SvelteKit app installs the shadcn-svelte item (10 · Compatibility).
      url: `${baseUrl}/r/${svelte ? 'shadcn-svelte' : fw}/${name}.json`,
    }
  }
  return out
}

/** The theme item's CSS (`theme-neutral`), for Theming: the token values per mode. */
export function themeTokens(baseUrl: string) {
  const item = built(baseUrl).build.items.react?.['theme-neutral']
  const vars = item?.cssVars ?? {}
  return { light: vars.light ?? {}, dark: vars.dark ?? {}, theme: vars.theme ?? {} }
}

/** Every `registry:theme` item, in `registry.ts`'s order, as `/r/react/theme-<name>.json` has it. */
export function themePresets(baseUrl: string): ThemePreset[] {
  const items = built(baseUrl).build.items.react ?? {}
  return registry
    .filter((entry) => entry.type === 'registry:theme' && items[entry.name])
    .map((entry) => {
      const vars = items[entry.name].cssVars ?? {}
      return {
        name: entry.name.replace(/^theme-/, ''),
        title: entry.title.replace(/^Theme: /, ''),
        light: vars.light ?? {},
        dark: vars.dark ?? {},
      }
    })
}

/** What `/ui/create` builds a theme from: every base color's tokens and the theme item's CSS. */
export function createData(baseUrl: string): CreateData {
  const item = built(baseUrl).build.items.react!['theme-neutral']
  const tokens = (css: CssObject, selector: string) =>
    Object.fromEntries(
      Object.entries(css[selector] as Record<string, string>).map(([key, v]) => [key.slice(2), v]),
    )
  return {
    origin: baseUrl,
    tools: proofTools(),
    starts: Object.fromEntries(
      apps().flatMap((app) => {
        const [first] = app.proven ? app.steps : []
        return first?.kind === 'run' ? [[app.id, first.commands[0].args]] : []
      }),
    ),
    modules: Object.fromEntries(FIRST_PARTY_MODULES.map((item) => [item.name, item.libraries])),
    components: uiItems()
      .filter(({ ready }) => ready.includes('react'))
      .map(({ name, title }) => ({ name, title }))
      .toSorted((a, b) => a.title.localeCompare(b.title, 'en')),
    bases: BASES.map((name) => {
      const preset = join(UI, 'tokens/themes', `${name}.css`)
      const file = existsSync(preset) ? preset : join(UI, 'tokens/create', `${name}.css`)
      const css = parseCss(readFileSync(file, 'utf8'))
      const title = name[0].toUpperCase() + name.slice(1)
      return { name, title, light: tokens(css, ':root'), dark: tokens(css, '.dark') }
    }),
    item: {
      theme: item.cssVars?.theme ?? {},
      css: item.css ?? {},
      dependencies: item.dependencies ?? [],
    },
  }
}

/** `packages/ui/NOTICE`, shown on the Introduction. */
export const noticeText = () => readFileSync(join(UI, 'NOTICE'), 'utf8')

/**
 * The tools and versions `packages/ui/scripts/shadcn-proof.ts` pins, from the file it reads its
 * steps from (`packages/ui/docs/installation.ts`), so the pages show what the proofs run.
 */
export function proofTools(): ProofTools {
  return { shadcn: SHADCN, shadcnSvelte: SHADCN_SVELTE_PKG }
}

/** Every app of `/ui/installation`, with the steps the proof runs for it (plain data). */
export const installApps = (): App[] => apps()

/**
 * What `packages/ui/tokens/base.css` maps (Theming, Dark mode): each `--color-<x>: var(--<y>)`
 * of its `@theme inline` block, the radius scale (`--radius-<size>`) and the `dark` variant.
 */
export function baseTokens() {
  const css = readFileSync(join(UI, 'tokens/base.css'), 'utf8')
  const block = css.slice(css.indexOf('@theme inline'))
  const colors = [...block.matchAll(/^\s*--color-([\w-]+):\s*var\(--([\w-]+)\);/gm)].map(
    ([, utility, token]) => ({ utility, token }),
  )
  const radii = [...block.matchAll(/^\s*--radius-([\w-]+):\s*([^;]+);/gm)].map(
    ([, size, value]) => ({
      size,
      value: value.trim(),
    }),
  )
  const variant = css.match(/^@custom-variant dark [^;]+;/m)?.[0]
  if (colors.length === 0 || !variant) {
    throw new Error('packages/ui/tokens/base.css: no --color-* mapping or no dark variant found')
  }
  return { colors, radii, variant }
}

/** A `/r/` path as a pattern: `react/dialog@1.0.0.json` → `<fw>/<name>@<version>.json`. */
function patternOf(path: string) {
  const [dir, file] = path.split('/')
  const folder = (frameworks as readonly string[]).includes(dir) ? '<fw>' : dir
  const name =
    file === 'registry.json'
      ? file
      : file.endsWith('.versions.json')
        ? '<name>.versions.json'
        : file.includes('@')
          ? '<name>@<version>.json'
          : '<name>.json'
  return `${folder}/${name}`
}

/**
 * The registry's address layout (CLI): every pattern of `/r/` this build serves, with how many
 * files have it and the dialog's (or the first file's) path as the example, read from the build.
 */
export function registryLayout(baseUrl: string) {
  const out = new Map<string, { pattern: string; count: number; example: string }>()
  for (const path of registryFiles(baseUrl).keys()) {
    const pattern = patternOf(path)
    const row = out.get(pattern) ?? { pattern, count: 0, example: path }
    row.count += 1
    if (/(^|\/)dialog[.@]/.test(path) && !/(^|\/)dialog[.@]/.test(row.example)) row.example = path
    out.set(pattern, row)
  }
  return [...out.values()]
}

/** An item's version and the text of its `<name>.versions.json`, per framework (CLI). */
export function itemVersions(name: string, baseUrl: string) {
  const { build, files } = built(baseUrl)
  const out: Partial<Record<Framework, { version: string; versions: string | null }>> = {}
  for (const fw of frameworks) {
    const item = build.items[fw]?.[name]
    if (!item) continue
    out[fw] = {
      version: item.meta.hamur.version,
      versions: files.get(`${fw}/${name}.versions.json`) ?? null,
    }
  }
  return out
}
