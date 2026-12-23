/**
 * The site's pages: one per component of
 * `scripts/ui/reports/docs/index.json`, A to Z. A component the showcase registers has its live example; one
 * it does not register (the providers) gets a page whose stage shows its usage code; a locked one
 * (`lockedComponents`) stays under "Coming" with no page. A showcase entry that is not a component
 * of the data (Filterable Menu) is an example on the page of the component whose parts it uses,
 * and its address redirects there. No glob here: scripts outside the build (the sitemap, the share cards) read this file too.
 */
import index from '../../../../scripts/ui/reports/docs/index.json'
import {
  components as registered,
  fileOf,
  lockedComponents,
  type ComponentInfo,
} from '../../../ui-showcase/src/site'

export interface DocPage extends ComponentInfo {
  /** The showcase's example file name (`AlertDialog`), or null when the stage shows usage code. */
  file: string | null
}

const rows = index.components as { id: string; component: string }[]
const dataIds = new Set(rows.map((r) => r.id))
const locked = new Set(lockedComponents.map((l) => l.replace(/\s+/g, '')))

/** `CSPProvider` -> `CSP Provider`, `DirectionProvider` -> `Direction Provider`. */
const words = (name: string) => name.replace(/([a-z])([A-Z])|([A-Z])([A-Z][a-z])/g, '$1$3 $2$4')

export const pages: DocPage[] = rows
  .filter((r) => !locked.has(r.component))
  .map((r): DocPage => {
    const info = registered.find((c) => c.id === r.id)
    if (info) return { ...info, file: fileOf(info) }
    // Not in the showcase: a component with nothing to show live (a provider).
    return {
      id: r.id,
      label: words(r.component),
      group: 'Utilities',
      blurb: '',
      more: '',
      parts: [],
      keys: [],
      file: null,
    }
  })
  .sort((a, b) => a.label.localeCompare(b.label, 'en'))

export const pageOf = (id: string) => pages.find((p) => p.id === id) ?? null

/** A page's code in one framework as highlighted HTML; the build writes each as a file (`docsCodePaths`). */
export const codeURL = (id: string, framework: string) => `/docs-code/${id}/${framework}.json`

/** The boards' group order (Home, 2026-11-04; the docs page, 2026-11-05). */
const GROUP_ORDER = [
  'Overlays',
  'Menus',
  'Inputs',
  'Forms',
  'Disclosure',
  'Layout',
  'Feedback',
  'Display',
  'Utilities',
]
/** Where a group goes: the boards' order, then any group they do not name, A to Z. */
const groupRank = (a: string, b: string) => {
  const i = GROUP_ORDER.indexOf(a)
  const j = GROUP_ORDER.indexOf(b)
  return (i < 0 ? GROUP_ORDER.length : i) - (j < 0 ? GROUP_ORDER.length : j) || a.localeCompare(b)
}

/** A group's id on the component list. */
export const groupId = (name: string) => `g-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

/** The pages by their showcase group, in the boards' order; each group A to Z. */
export const groups: { name: string; pages: DocPage[] }[] = [...new Set(pages.map((p) => p.group))]
  .toSorted(groupRank)
  .map((name) => ({ name, pages: pages.filter((p) => p.group === name) }))

/** The locked components, listed under "Coming". */
export const coming = lockedComponents

/** Showcase entries that are not a component of the data: examples on another page. */
export const extraEntries = registered.filter((c) => !dataIds.has(c.id))

/**
 * The page an extra entry belongs on: the component its id starts with (`dialog-nested` is on
 * Dialog, `alert-dialog-open-from-menu` on Alert Dialog; the longest id wins), else the component
 * whose parts include all of its parts (Filterable Menu). Upstream's demos need the id:
 * Dialog and Alert Dialog have the same parts.
 */
export function hostOf(entry: ComponentInfo, all: { id: string; parts: string[] }[]) {
  const byId = all
    .filter((c) => entry.id.startsWith(`${c.id}-`))
    .toSorted((a, b) => b.id.length - a.id.length)[0]
  if (byId) return byId.id
  return all.find((c) => entry.parts.every((p) => c.parts.includes(p)))?.id ?? null
}
