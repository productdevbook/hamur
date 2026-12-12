import type { Load } from 'hamur/app'
import { components } from '../../../../ui-showcase/src/site'
import { isComparable } from '../../lib/comparable'
import { loadComponent } from '../../lib/data'

export const searchKeys = []

export interface CompareIndexData {
  comparable: string[]
}

/** The components with a Compare page, read at build time. */
export const load = (async (): Promise<CompareIndexData> => {
  const ids: string[] = []
  for (const c of components) if (isComparable(await loadComponent(c.id))) ids.push(c.id)
  return { comparable: ids }
}) satisfies Load
