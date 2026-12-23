/**
 * The pages and the showcase entries they come from. `docs-vite.ts` gives a build the computed lists in
 * this module's place, so no page loads the component list and the reports' index; scripts outside the
 * build read it as it is.
 */
import index from '../../../../scripts/ui/reports/docs/index.json'
import {
  components as registered,
  fileOf,
  lockedComponents,
  type ComponentInfo,
} from '../../../ui-showcase/src/site'

export interface DocPage extends Pick<ComponentInfo, 'id' | 'label' | 'group' | 'blurb'> {
  /** The keys it answers, as the showcase writes them (`↑ ↓`, `Shift+Tab`). */
  keys: string[]
  /** The showcase's example file name (`AlertDialog`), or null when the stage shows usage code. */
  file: string | null
}

const rows = index.components as { id: string; component: string }[]
const locked = new Set(lockedComponents.map((l) => l.replace(/\s+/g, '')))

/** `CSPProvider` -> `CSP Provider`, `DirectionProvider` -> `Direction Provider`. */
const words = (name: string) => name.replace(/([a-z])([A-Z])|([A-Z])([A-Z][a-z])/g, '$1$3 $2$4')

export const pages: DocPage[] = rows
  .filter((r) => !locked.has(r.component))
  .map((r): DocPage => {
    const info = registered.find((c) => c.id === r.id)
    if (info) {
      const { id, label, group, blurb } = info
      return { id, label, group, blurb, keys: info.keys.map(([keys]) => keys), file: fileOf(info) }
    }
    // Not in the showcase: a component with nothing to show live (a provider).
    return { id: r.id, label: words(r.component), group: 'Utilities', blurb: '', keys: [], file: null }
  })
  .sort((a, b) => a.label.localeCompare(b.label, 'en'))

/** The locked components, listed under "Coming". */
export const coming = lockedComponents
