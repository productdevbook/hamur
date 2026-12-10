/**
 * The Web entry of the framework switch (decision 192, BN-658): `@hamur/ui-web`, custom elements in
 * plain HTML. It is not one of the showcase's five frameworks (`frameworks` in `site.ts`), so it
 * lives here: it shows on a component's page only when the showcase has a web example for it
 * (`examples/web/<File>.html`), and the example mounts as the markup and the module script it is.
 */
import { webFramework, type DocsFramework, type WebInfo } from './web-info'

export { webFramework, type DocsFramework, type WebInfo }

export const isWeb = (fw: { id: string }): fw is WebInfo => fw.id === 'web'

/** Whether a component's page has a web example (its wave landed). */
export const hasWebExample = (file: string | null | undefined) =>
  !!file && `${WEB}${file}.html` in webSources

const WEB = '../../../ui-showcase/src/examples/web/'
const webSources = import.meta.glob<string>('../../../ui-showcase/src/examples/web/*.html', {
  query: '?raw',
  import: 'default',
})

/** A web example's HTML, its markup and module script. */
export const readWebExample = (file: string) => webSources[`${WEB}${file}.html`]()

const entries = import.meta.glob('../../../../packages/ui-web/src/*/index.ts')
const IMPORT = /^[ \t]*import\s+['"]@hamur\/ui-web\/([\w-]+)['"]\s*;?[ \t]*$/gm
const DYNAMIC = /\bimport\(\s*['"]@hamur\/ui-web\/([\w-]+)['"]\s*\)/g
const NAMED = /^[ \t]*import\s*\{([^}]*)\}\s*from\s*['"]@hamur\/ui-web\/([\w-]+)['"]\s*;?[ \t]*$/gm
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
  ...args: string[]
) => (...args: unknown[]) => Promise<void>

/** `document`, with the lookups of the example's script confined to its own markup. */
function scoped(host: ParentNode) {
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

/**
 * Mounts a web example into `host`: its markup, its `<style>`, then its module script, whose
 * `import '@hamur/ui-web/<component>'` lines load the package's entries (the repository's sources)
 * and whose `import { … } from '@hamur/ui-web/<component>'` lines also bind the entry's exports.
 */
export async function mountWeb(host: HTMLElement, html: string): Promise<() => void> {
  const template = document.createElement('template')
  template.innerHTML = html
  const scripts = [...template.content.querySelectorAll('script')]
  const code = scripts.map((script) => script.textContent ?? '').join('\n')
  for (const script of scripts) script.remove()
  const named = [...code.matchAll(NAMED)]
  const wanted = [...code.matchAll(IMPORT), ...code.matchAll(DYNAMIC), ...named].map((match) =>
    match.at(-1)!,
  )
  const modules = await Promise.all(
    wanted.map((name) => {
      const load = entries[`../../../../packages/ui-web/src/${name}/index.ts`]
      if (!load) throw new Error(`Base UI web: the docs site has no @hamur/ui-web/${name}.`)
      return load() as Promise<Record<string, unknown>>
    }),
  )
  const bindings = new Map<string, unknown>()
  named.forEach(([, specifiers], index) => {
    const module = modules[index + wanted.length - named.length]
    for (const specifier of specifiers
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)) {
      const [imported, local = imported] = specifier.split(/\s+as\s+/)
      bindings.set(local, module[imported])
    }
  })
  host.replaceChildren(template.content)
  const body = code.replace(IMPORT, '').replace(DYNAMIC, 'Promise.resolve()').replace(NAMED, '')
  await new AsyncFunction('document', ...bindings.keys(), body)(scoped(host), ...bindings.values())
  return () => host.replaceChildren()
}
