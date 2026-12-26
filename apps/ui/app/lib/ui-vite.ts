/**
 * The `/ui` section's build side (10 · Docs): a module for `hamur.config.ts`, the previews' CSS
 * pass and the data the pages read.
 *
 * - `uiSection(enabled)`, a plugin for `fromVite`: the gate's `define`s, every file of the registry
 *   under `r/` (built for the deploy origin, `uiOrigin()`), and the data of the pages as modules
 *   (`virtual:ui/…`), computed here from `packages/ui` because the deployed worker has no
 *   file system.
 * - `uiPostcss()`: Tailwind CSS and the fitting of its output into the site, for
 *   `css({ postcss: { plugins } })`.
 *
 * The previews' CSS (`app/lib/ui-tailwind.css`) is compiled by Tailwind CSS (the root's
 * `@tailwindcss/postcss`) and then fitted into the site: the theme's tokens are renamed `--ui-*`
 * (the site has its own `--muted` and `--accent`), `.dark` becomes the site's
 * `[data-theme='dark']`, and the base layer's `*` and `body` apply to the styled parts
 * (`[data-slot]`) and the preview's surface (`.ui-surface`) only. No other stylesheet is touched.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwind from '@tailwindcss/postcss'
import type { VitePluginLike } from '@hamur/vite-compat'
import postcss, { type AcceptedPlugin } from 'postcss'
import { uiOrigin } from './ui-gate.ts'
import { uiSearchEntries } from './ui-search.server.ts'
import {
  baseTokens,
  createData,
  installApps,
  itemVersions,
  noticeText,
  proofTools,
  proseOf,
  registryFiles,
  registryLayout,
  shownItem,
  sourcePathsOf,
  themePresets,
  themeTokens,
  uiItems,
} from './ui-registry.server.ts'

const ENTRY = /\/app\/lib\/ui-tailwind\.css$/
const DARK = `:root[data-theme='dark']`

/* The few PostCSS shapes used here. */
interface Decl {
  prop: string
  value: string
}
interface Rule {
  type: 'rule'
  selector: string
  parent?: { type: string; name?: string; params?: string }
  walkDecls(filter: RegExp, each: (decl: Decl) => void): void
}
interface Root {
  append(css: string): void
  each(each: (node: { type: string } & Partial<Rule>) => void): void
  walkDecls(each: (decl: Decl) => void): void
  walkRules(each: (rule: Rule) => void): void
}
type Helpers = { result: { opts: { from?: string } } }
interface PostcssPlugin {
  postcssPlugin: string
  Once?: (root: Root, helpers: Helpers) => unknown
  OnceExit?: (root: Root, helpers: Helpers) => unknown
}

const VIRTUAL = /^virtual:ui\//
const json = (value: unknown) =>
  JSON.stringify(value).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029')

/** The files `add` writes for an item, per framework: its own, then its registry dependencies'. */
function writtenBy(name: string, origin: string) {
  const own = shownItem(name, origin)
  return Object.fromEntries(
    Object.entries(own).map(([fw, item]) => {
      const files = (each: string): string[] => {
        const one = each === name ? item : shownItem(each, origin)[fw as keyof typeof own]
        return [
          ...(one?.files.map((file) => file.target) ?? []),
          ...(one?.registryDependencies.flatMap(files) ?? []),
        ]
      }
      return [fw, [...new Set(files(name))]]
    }),
  )
}

/** The guide pages' data, by page: what each page reads. */
const GUIDES: Record<string, (origin: string) => unknown> = {
  introduction: () => ({ notice: noticeText(), count: uiItems().length }),
  installation: (origin) => ({
    origin,
    apps: installApps(),
    tools: proofTools(),
    utils: shownItem('utils', origin),
  }),
  theming: (origin) => ({
    ...themeTokens(origin),
    base: baseTokens(),
    origin,
    tools: proofTools(),
  }),
  'dark-mode': () => ({ variant: baseTokens().variant }),
  cli: (origin) => ({
    origin,
    tools: proofTools(),
    layout: registryLayout(origin),
    dialog: shownItem('dialog', origin),
    versions: itemVersions('dialog', origin),
    writes: writtenBy('dialog', origin),
  }),
  themes: (origin) => ({ presets: themePresets(origin), origin, tools: proofTools() }),
  create: createData,
}

/** The source of one `virtual:ui/…` module; an empty section has no item, no guide and no search entry. */
function virtualSource(id: string, enabled: boolean): string | null {
  const origin = uiOrigin()
  const items = enabled ? uiItems() : []
  const rest = id.slice('virtual:ui/'.length)
  if (rest === 'index') {
    const components = items.map(
      ({ name }) => `${json(name)}: () => import(${json(`virtual:ui/item/${name}`)})`,
    )
    const guides = Object.keys(GUIDES).map(
      (name) => `${json(name)}: () => import(${json(`virtual:ui/guide/${name}`)})`,
    )
    return [
      `export const items = ${json(items)}`,
      `export const tools = ${json(proofTools())}`,
      `export const themeCount = ${enabled ? themePresets(origin).length : 0}`,
      `export const components = { ${components.join(', ')} }`,
      `export const guides = { ${enabled ? guides.join(', ') : ''} }`,
    ].join('\n')
  }
  if (rest === 'search') return `export const entries = ${json(enabled ? uiSearchEntries() : [])}`
  if (rest.startsWith('item/')) {
    const name = rest.slice('item/'.length)
    return `export default ${json({ prose: proseOf(name), item: shownItem(name, origin), sources: sourcePathsOf(name) })}`
  }
  if (rest.startsWith('guide/')) {
    const data = GUIDES[rest.slice('guide/'.length)]?.(origin)
    return data === undefined ? null : `export default ${json(data)}`
  }
  return null
}

const STYLES = fileURLToPath(new URL('./ui-tailwind.css', import.meta.url))
const COMPILED = fileURLToPath(new URL('../../.hamur/ui-section/ui-tailwind.css', import.meta.url))
let compiled: Promise<string> | undefined

/** `virtual:ui/stylesheet`: a `?url` import runs no PostCSS plugin, so it names the file they wrote. */
const stylesheetSource = () =>
  (compiled ??= readFile(STYLES, 'utf8')
    .then((css) => postcss(uiPostcss() as AcceptedPlugin[]).process(css, { from: STYLES }))
    .then(async ({ css }) => {
      await mkdir(dirname(COMPILED), { recursive: true })
      await writeFile(COMPILED, css)
      return `export { default } from ${json(`${COMPILED}?url`)}`
    }))

export function uiSection(enabled: boolean): VitePluginLike {
  return {
    name: 'docs-ui-section',
    config: () => ({
      define: {
        __UI_PREVIEW__: JSON.stringify(enabled),
        __UI_ORIGIN__: JSON.stringify(uiOrigin()),
      },
    }),
    // Every file of the registry is a public file `r/<path>`, and `hamur dev` serves it from memory.
    async buildStart(this: {
      emitFile(file: { type: 'asset'; fileName: string; source: string | Uint8Array }): string
    }) {
      if (!enabled) return
      for (const file of ['image-cropper-photo.jpg', 'media-player-captions.vtt', 'media-player-test-pattern.webm']) {
        const source = await readFile(new URL('../../../ui-examples/app/assets/' + file, import.meta.url))
        this.emitFile({ type: 'asset', fileName: 'ui/assets/' + file, source })
      }
      for (const [path, body] of registryFiles(uiOrigin())) {
        this.emitFile({ type: 'asset', fileName: `r/${path}`, source: body })
      }
    },
    resolveId: { filter: { id: VIRTUAL }, handler: (source: string) => `\0${source}` },
    load(id: string) {
      if (id === '\0virtual:ui/stylesheet') return stylesheetSource()
      return id.startsWith('\0virtual:ui/') ? virtualSource(id.slice(1), enabled) : null
    },
  }
}

/** Runs `plugin` on the stylesheets `entry` names only. */
function onEntry(entry: RegExp, plugin: PostcssPlugin): PostcssPlugin {
  const only = (hook: PostcssPlugin['Once']) =>
    hook &&
    function (this: unknown, root: Root, helpers: Helpers) {
      if (!entry.test(helpers.result.opts.from ?? '')) return
      return hook.call(this, root, helpers)
    }
  return { ...plugin, Once: only(plugin.Once), OnceExit: only(plugin.OnceExit) }
}

/** The theme's tokens renamed, `.dark` as the site's dark theme, the base layer scoped. */
const fitToSite: PostcssPlugin = {
  postcssPlugin: 'docs-ui-fit',
  OnceExit(root) {
    // The theme's tokens: the custom properties `:root` and `.dark` declare outside any layer.
    const tokens = new Set<string>()
    root.each((node) => {
      if (node.type !== 'rule' || !/^(:root|\.dark)$/.test(node.selector ?? '')) return
      node.walkDecls?.(/^--/, (decl) => void tokens.add(decl.prop))
    })
    const names = [...tokens].map((t) => t.slice(2)).join('|')
    const token = new RegExp(`(?<![\\w-])--(${names})(?![\\w-])`, 'g')
    root.walkDecls((decl) => {
      if (tokens.has(decl.prop)) decl.prop = `--ui-${decl.prop.slice(2)}`
      if (decl.value.includes('--')) decl.value = decl.value.replace(token, '--ui-$1')
    })
    root.walkRules((rule) => {
      if (rule.selector.includes('.dark')) {
        rule.selector = rule.selector.replace(/\.dark(?![\w\\-])/g, DARK)
      }
      const layer = rule.parent?.type === 'atrule' ? rule.parent : null
      if (layer?.name !== 'layer' || layer.params !== 'base') return
      if (rule.selector === '*') rule.selector = ':where([data-slot], [data-slot] *)'
      else if (rule.selector === 'body') rule.selector = '.ui-surface'
    })
    // Chart's `ChartStyle` writes `var(--chart-N)` into a `<style>` at run time, which no PostCSS
    // sees: the preview surface keeps those names as the renamed tokens (the site has no `--chart-*`).
    const charts = [...tokens].filter((t) => /^--chart-\d+$/.test(t))
    if (charts.length > 0) {
      root.append(
        `:where(.ui-surface, [data-slot]) { ${charts.map((t) => `${t}: var(--ui-${t.slice(2)});`).join(' ')} }`,
      )
    }
  },
}

/** The plugins of `css({ postcss })`: Tailwind CSS on the previews' stylesheet, then the fitting. */
export function uiPostcss(): unknown[] {
  const pack = tailwind() as unknown as { plugins: PostcssPlugin[] }
  return [...pack.plugins.map((plugin) => onEntry(ENTRY, plugin)), onEntry(ENTRY, fitToSite)]
}
