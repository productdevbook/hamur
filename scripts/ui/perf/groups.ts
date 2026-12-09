/**
 * What a runtime run measures (BN-659): `--groups` names parts of it, `--columns` the frameworks.
 *
 *   switches        mount and the toggles of Switches (timing)
 *   menu-keys       the Menu keypress (timing)
 *   popup:<id>      open and close of one popup of `app/popups.ts` (timing)
 *   memory          every memory fixture (Switches and each popup)
 *   memory:<kind>   one memory fixture, `switches` or a popup id
 *
 * No `--groups` measures all of them.
 */
import { POPUP_KINDS } from './app/popups'

export const TIMING_GROUPS = [
  'mount',
  ...POPUP_KINDS,
  'navigate',
  'toggle',
  'toggle20',
  'toggle100',
] as const
export const MEMORY_KINDS = ['switches', ...POPUP_KINDS] as const
export const FRAMEWORKS = [
  'react-upstream',
  'react-next',
  'vue',
  'svelte',
  'angular',
  'solid',
] as const
export type Framework = (typeof FRAMEWORKS)[number]

export interface Plan {
  timing: string[]
  memory: string[]
  frameworks: Framework[]
  /** True when something is left out, so a budget check skips what it has no value for. */
  partial: boolean
}

export function parseGroups(spec: string | undefined, columns?: string): Plan {
  const timing = new Set<string>()
  const memory = new Set<string>()
  if (spec === undefined) {
    TIMING_GROUPS.forEach((g) => timing.add(g))
    MEMORY_KINDS.forEach((k) => memory.add(k))
  } else {
    for (const token of spec.split(',').filter(Boolean)) {
      const [name, id] = token.split(':')
      if (name === 'switches' && id === undefined) {
        for (const g of ['mount', 'toggle', 'toggle20', 'toggle100']) timing.add(g)
      } else if (name === 'menu-keys' && id === undefined) {
        timing.add('navigate')
      } else if (name === 'popup' && (POPUP_KINDS as readonly string[]).includes(id)) {
        timing.add(id)
      } else if (name === 'memory' && id === undefined) {
        MEMORY_KINDS.forEach((k) => memory.add(k))
      } else if (name === 'memory' && (MEMORY_KINDS as readonly string[]).includes(id)) {
        memory.add(id)
      } else {
        throw new Error(
          `Unknown group "${token}". Groups: switches, menu-keys, popup:<id>, memory, memory:<kind>; popup ids: ${POPUP_KINDS.join(', ')}`,
        )
      }
    }
    if (timing.size + memory.size === 0) throw new Error('--groups names no group')
  }
  let frameworks: Framework[] = [...FRAMEWORKS]
  if (columns !== undefined) {
    const named = columns.split(',').filter(Boolean)
    const unknown = named.filter((c) => !(FRAMEWORKS as readonly string[]).includes(c))
    if (unknown.length || named.length === 0) {
      throw new Error(`Unknown column "${unknown.join(',')}". Columns: ${FRAMEWORKS.join(', ')}`)
    }
    // Every timing is a ratio to upstream React, measured in the same run.
    frameworks = FRAMEWORKS.filter(
      (f) => named.includes(f) || (f === 'react-upstream' && timing.size > 0),
    )
  }
  return {
    timing: TIMING_GROUPS.filter((g) => timing.has(g)),
    memory: MEMORY_KINDS.filter((k) => memory.has(k)),
    frameworks,
    partial: spec !== undefined || columns !== undefined,
  }
}
