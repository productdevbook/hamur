import type { Load } from 'hamur/app'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { frameworks } from '../../../ui-showcase/src/site'
import { loadHistory, type Fw } from '../lib/data'
import { starsOf } from '../lib/stars'

export const searchKeys = []

export interface HomeData {
  stars: number | null
  /** The tests passing per framework at the latest run. */
  tests: Record<string, number | null>
}

export const load = (async (): Promise<HomeData> => {
  const latest = (await loadHistory()).points.at(-1)!
  return {
    stars: await starsOf(GITHUB_URL),
    tests: Object.fromEntries(frameworks.map((f) => [f.id, latest.tests[f.id as Fw]?.passed ?? null])),
  }
}) satisfies Load
