import type { Load } from 'hamur/app'
import { loadTestsByComponent, suiteFramework } from '../lib/data'
import { pages } from '../lib/pages'

export const searchKeys = []

export interface ApplyData {
  components: number
  dialogReact: number | null
}

/** Only what the page shows: the page count and Dialog's tests passing in React. */
export const load = (async (): Promise<ApplyData> => {
  const tests = await loadTestsByComponent()
  let dialogReact: number | null = null
  for (const [suite, counts] of Object.entries(tests.components.dialog ?? {})) {
    if (suiteFramework(suite) !== 'react') continue
    dialogReact = (dialogReact ?? 0) + counts.passed
  }
  return { components: pages.length, dialogReact }
}) satisfies Load
