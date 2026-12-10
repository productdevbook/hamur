/**
 * The `/ui` section's build side (10 · Docs): the gate's `define`s, `/r/*.json` and the Tailwind
 * CSS of the previews.
 *
 * - `vite dev`: `/r/<path>` is answered from the registry built in memory for the request's own
 *   origin (`http://localhost:<port>`), rebuilt when a source under `packages/ui` changes.
 * - A build with `UI_PREVIEW=1`: every file of the registry is emitted under `r/` of
 *   `build/client`, built for the deploy origin (`uiOrigin()`).
 * - Without the gate: neither, and the `define`s drop the section's branches from the app.
 *
 * The previews' CSS (`app/lib/ui-tailwind.css`) is compiled by Tailwind CSS (the root's
 * `@tailwindcss/postcss`) and then fitted into the site: the theme's tokens are renamed `--ui-*`
 * (the site has its own `--muted` and `--accent`), `.dark` becomes the site's
 * `[data-theme='dark']`, and the base layer's `*` and `body` apply to the styled parts
 * (`[data-slot]`) and the preview's surface (`.ui-surface`) only. No other stylesheet is touched.
 */
import tailwind from '@tailwindcss/postcss'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { CSSOptions, Plugin } from 'vite'
import { uiOrigin } from './ui-gate.ts'

const SERVER_MODULE = resolve(import.meta.dirname, 'ui-registry.server.ts')
const UI = resolve(import.meta.dirname, '../../../../packages/ui')
const EXAMPLE = /\/app\/ui-examples\/(react|vue|svelte|angular|solid)\//
/** The Themes page's editor and previews (BN-318), React files that import the layer too. */
const THEMES = /\/app\/ui-themes\//
const ENTRY = /\/app\/lib\/ui-tailwind\.css$/
const DARK = `:root[data-theme='dark']`

/* The few PostCSS shapes used here (`postcss` itself is Vite's, not a dependency of the site). */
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

export function uiSection(enabled: boolean): Plugin {
  return {
    name: 'docs-ui-section',
    // Before Vite's resolver, which would try `#lib/…` as one of the site's package imports.
    enforce: 'pre',
    config: () => ({
      define: {
        __UI_PREVIEW__: JSON.stringify(enabled),
        __UI_ORIGIN__: JSON.stringify(uiOrigin()),
      },
    }),
    configureServer(server) {
      if (!enabled) return
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0]
        if (!path.startsWith('/r/')) return next()
        server
          .ssrLoadModule(SERVER_MODULE)
          .then((mod) => {
            const files: Map<string, string> = mod.registryFiles(`http://${req.headers.host}`)
            const body = files.get(decodeURIComponent(path.slice(3)))
            res.setHeader('Access-Control-Allow-Origin', '*')
            if (body === undefined) {
              res.statusCode = 404
              res.setHeader('Content-Type', 'text/plain; charset=utf-8')
              res.end(`No registry file ${path}\n`)
              return
            }
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(body)
          })
          .catch(next)
      })
    },
    // A preview imports the styled layer as an app does (`@/components/ui/button`, SvelteKit's
    // `#lib/components/ui/button/index.js`), so its code reads as the reader's own; here that
    // resolves to `packages/ui/<framework>/`, the sources, not a copy.
    resolveId(source, importer) {
      const file = importer?.split('?')[0] ?? ''
      const fw = file.match(EXAMPLE)?.[1] ?? (THEMES.test(file) ? 'react' : undefined)
      if (!fw) return null
      const rest = source.match(/^(?:@|#lib)\/components\/ui\/(.+?)(?:\.js)?$/)?.[1]
      if (!rest) return null
      return this.resolve(join(UI, fw, rest), importer, { skipSelf: true })
    },
    // The registry scripts find `packages/ui` from `import.meta.url`. Bundled into the server build
    // that prerenders the pages, it would name the bundle; keep each file's own URL, as Vite does
    // for a config file's imports.
    transform(code, id) {
      const file = id.split('?')[0]
      if (!file.startsWith(`${UI}/scripts/`) || !code.includes('import.meta.url')) return null
      return code.replaceAll('import.meta.url', JSON.stringify(pathToFileURL(file).href))
    },
    async generateBundle() {
      if (!enabled || this.environment.name !== 'client') return
      const { registryFiles } = await import('./ui-registry.server.ts')
      for (const [path, json] of registryFiles(uiOrigin())) {
        this.emitFile({ type: 'asset', fileName: `r/${path}`, source: json })
      }
    },
  }
}

/** Runs `plugin` on the previews' stylesheet only. */
function onEntry(plugin: PostcssPlugin): PostcssPlugin {
  const only = (hook: PostcssPlugin['Once']) =>
    hook &&
    function (this: unknown, root: Root, helpers: Helpers) {
      if (!ENTRY.test(helpers.result.opts.from ?? '')) return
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

/** PostCSS for `css.postcss`: Tailwind CSS and the fitting, on the previews' stylesheet only. */
type PostcssPlugins = NonNullable<Exclude<CSSOptions['postcss'], string | undefined>['plugins']>

export function uiPostcss(): PostcssPlugins {
  const pack = tailwind() as unknown as { plugins: PostcssPlugin[] }
  return [...pack.plugins.map(onEntry), onEntry(fitToSite)] as unknown as PostcssPlugins
}
