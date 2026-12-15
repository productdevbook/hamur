/**
 * An html example as an island. The example is the file a reader writes, `<File>.html`: its markup,
 * then a `<script type="module">` that imports `@hamur/ui-web` entries and sets the markup up. The
 * island renders the markup on the server, with the attributes its elements write when they upgrade
 * (`renderFragment`), and runs the script when it hydrates; `entries` loads every entry the script
 * imports, on the server before the island renders. The wrapper awaits the island it exports.
 *
 * A file the markup names, such as `<video src="../../assets/clip.webm">`, is written as a reader
 * would write it, relative to the `.html` file. The wrapper imports the file, which gives its served
 * URL, and passes it as `assets`, keyed by the path the markup writes; the island renders the URL in
 * its place, on the server and in the browser alike.
 */
import { defineIsland } from '@hamur/adapter-html'

type Entries = Record<string, () => Promise<object>>
type Assets = Record<string, string>

const SCRIPT = /<script type="module">\n([\s\S]*?)<\/script>\s*$/
const IMPORT =
  /^[ \t]*import\s+(?:\{([^}]*)\}\s*from\s*)?['"](@hamur\/ui-web\/[\w-]+|\.\.\/\.\.\/assets\/[\w-]+)['"]\s*;?[ \t]*$/gm
const DYNAMIC = /\bimport\(\s*(['"]@hamur\/(?:ui-web|emoji-data|phone-data)\/[\w-]+['"])\s*\)/g
const LOAD = '__load'

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
  ...args: string[]
) => (...args: unknown[]) => Promise<void>

/** `document`, with the lookups of the example's script finding its own markup first. */
function scoped(host: ParentNode): Document {
  const lookups: Record<string, unknown> = {
    querySelector: (selector: string) =>
      host.querySelector(selector) ?? document.querySelector(selector),
    querySelectorAll: (selector: string) => {
      const inside = host.querySelectorAll(selector)
      return inside.length ? inside : document.querySelectorAll(selector)
    },
    getElementById: (id: string) =>
      host.querySelector(`#${CSS.escape(id)}`) ?? document.getElementById(id),
  }
  return new Proxy(document, {
    get(target, key) {
      if (typeof key === 'string' && key in lookups) return lookups[key]
      const value = Reflect.get(target, key, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

export async function webIsland(source: string, entries: Entries, assets: Assets = {}) {
  const match = SCRIPT.exec(source)
  const markup = Object.entries(assets).reduce(
    (text, [path, url]) => text.replaceAll(`"${path}"`, `"${url}"`),
    (match ? source.slice(0, match.index) : source).trimEnd(),
  )
  const script = match?.[1] ?? ''
  const imports = [...script.matchAll(IMPORT)]
  const body = script.replace(IMPORT, '').replace(DYNAMIC, `${LOAD}($1)`)
  const load = (specifier: string) => {
    const entry = entries[specifier]
    if (!entry)
      throw new Error(`The web example imports ${specifier}, which its island does not load.`)
    return entry()
  }
  let rendered = markup
  if (typeof document === 'undefined') {
    const { renderFragment } = await import('@hamur/ui-web/server')
    for (const [, , specifier] of imports) await load(specifier!)
    for (const [, , specifier] of body.matchAll(/__load\((['"])(.+?)\1\)/g)) await load(specifier!)
    rendered = renderFragment(markup)
  }
  return defineIsland({
    render: () => rendered,
    hydrate(el) {
      void (async () => {
        const bindings = new Map<string, unknown>([[LOAD, load]])
        for (const [, names, specifier] of imports) {
          const module = (await load(specifier!)) as Record<string, unknown>
          for (const name of names
            ?.split(',')
            .map((part) => part.trim())
            .filter(Boolean) ?? []) {
            const [imported, local = imported] = name.split(/\s+as\s+/)
            bindings.set(local!, module[imported!])
          }
        }
        await new AsyncFunction('document', ...bindings.keys(), body)(
          scoped(el),
          ...bindings.values(),
        )
      })()
    },
  })
}
