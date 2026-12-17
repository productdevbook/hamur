/**
 * The registry once more per icon library: every item with its icons from that library, under
 * `icons/<library>/<framework>/`. An item depends on the items of its own folder.
 */
import { frameworks } from '../registry.ts'
import {
  sha256,
  SHADCN_SVELTE,
  shadcnSvelteItem,
  stripHeader,
  type Build,
  type Item,
} from '../scripts/build-registry.ts'
import { HAMUR_VUE, hamurVueItem } from '../scripts/hamur-vue.ts'
import { iconSets, type IconLibrary } from './sets.ts'
import { swapIcons } from './swap.ts'

const libraries = (Object.keys(iconSets) as IconLibrary[]).filter((name) => name !== 'lucide')

function withIcons(item: Item, library: IconLibrary, react: boolean): Item {
  const files = item.files?.map((file) => ({
    ...file,
    content: swapIcons(file.content, library, react),
  }))
  if (!files) return item
  const hashes = Object.fromEntries(
    files
      .map((file) => [file.target, sha256(stripHeader(file.content))])
      .toSorted(([a], [b]) => (a < b ? -1 : 1)),
  )
  const hash = sha256(
    Object.entries(hashes)
      .map(([target, value]) => `${target}\0${value}\n`)
      .join(''),
  )
  return { ...item, files, meta: { hamur: { ...item.meta.hamur, hash, files: hashes } } }
}

/** The files by their path under `r/`, each a JSON string. */
export function iconFiles(build: Build, baseUrl: string): Map<string, string> {
  const out = new Map<string, string>()
  const root = `${baseUrl.replace(/\/+$/, '')}/r/`
  for (const library of libraries) {
    const write = (dir: string, item: { name: string; registryDependencies?: string[] }) => {
      const registryDependencies = item.registryDependencies?.map((url) =>
        url.replace(root, `${root}icons/${library}/`),
      )
      out.set(
        `icons/${library}/${dir}/${item.name}.json`,
        `${JSON.stringify({ ...item, ...(registryDependencies && { registryDependencies }) }, null, 2)}\n`,
      )
    }
    for (const fw of frameworks) {
      for (const item of Object.values(build.items[fw] ?? {})) {
        if (item.type === 'registry:theme') continue
        const next = withIcons(item, library, fw === 'react')
        write(fw, next)
        if (fw === 'svelte') write(SHADCN_SVELTE, shadcnSvelteItem(next, baseUrl))
        if (fw === 'vue') write(HAMUR_VUE, hamurVueItem(next))
      }
    }
  }
  return out
}
