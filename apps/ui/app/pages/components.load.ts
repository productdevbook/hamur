import type { Load } from 'hamur/app'
import { loadIndex } from '../lib/data'

export const searchKeys = []

export interface ComponentsData {
  parts: Record<string, number>
}

/** Each page's part count, from the generated API. */
export const load = (async (): Promise<ComponentsData> => {
  const index = await loadIndex()
  return { parts: Object.fromEntries(index.map((r) => [r.id, r.parts])) }
}) satisfies Load
