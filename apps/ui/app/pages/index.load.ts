import type { Load } from 'hamur/app'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { frameworks } from '../../../ui-showcase/src/site'
import { loadHistory, type Fw } from '../lib/data'
import { DEMOS } from '../lib/demos'
import { registryOf } from '../lib/examples'
import { starsOf } from '../lib/stars'

export const searchKeys = []

export interface HomeData {
  stars: number | null
  /** The tests passing per framework at the latest run. */
  tests: Record<string, number | null>
  /** The stylesheets of the preview's examples. */
  styles: string[]
}

export const load = (async (): Promise<HomeData> => {
  const latest = (await loadHistory()).points.at(-1)!
  return {
    stars: await starsOf(GITHUB_URL),
    tests: Object.fromEntries(frameworks.map((f) => [f.id, latest.tests[f.id as Fw]?.passed ?? null])),
    styles: (await Promise.all(DEMOS.map(async ({ page }) => (await registryOf(page))?.styles))).filter(
      (href): href is string => !!href,
    ),
  }
}) satisfies Load
