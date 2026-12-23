import index from '../../../../scripts/ui/reports/docs/index.json'
import { components, type ComponentInfo } from '../../../ui-showcase/src/site'

const dataIds = new Set(index.components.map((row) => row.id))

/** Showcase entries that are not a component of the data: examples on another page. */
export const extraEntries = components.filter((c) => !dataIds.has(c.id))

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
