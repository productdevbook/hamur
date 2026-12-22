/** The runs of `bench/history.ts` as the benchmarks page shows them. Only the server imports it. */
import type { Result, Run } from '../../../../bench/history'
import history from '../../../../scripts/ui/reports/benchmarks.json'
import type { Copy } from './copy'
import { langOf, type Lang } from './lang'
import { APPS, CHARTS, LONGER, METRICS, NAVS, P99, TRENDS, type App, type Chart, type Metric, type Nav, type Trend } from './metrics'

const CHARTED = 30
const LISTED = 10

export interface Bar {
  name: string
  hamur: boolean
  shown: string
  /** Of the longest bar, 0 to 1. */
  part: number
  /** The p99 beside the name, for the two rates. */
  p99?: string
}

export interface Line {
  framework: string
  runtime: 'bun' | 'node'
  name: string
  values: (number | null)[]
  shown: string
}

export interface AppRuns {
  /** A figure the newest run lacks has no bars. */
  bars: Record<Nav | Chart, Bar[]>
  /** A figure the newest run lacks has no line. */
  trends: Partial<Record<Trend, { lines: Line[]; max: number; ticks: string[] }>>
  dates: string[]
  past: { key: string; date: string; shown: string; commit: string; cells: string[]; ran: string }[]
  table: { name: string; cells: string[] }[]
}

const runs = history.runs as Run[]
const isHamur = (result: Result) => result.framework === 'Hamur'

const VALUE: Record<Metric, (result: Result) => number | undefined> = {
  navFirst: (r) => r.navFirstMs,
  navHover: (r) => r.navHoverMs,
  navSecond: (r) => r.navSecondMs,
  build: (r) => r.buildS,
  cold: (r) => r.coldStartMs,
  install: (r) => r.installMb + (r.sourceMb ?? 0),
  home: (r) => r.homeRps,
  homeP99: (r) => r.homeP99Ms,
  posts: (r) => r.postsRps,
  postsP99: (r) => r.postsP99Ms,
  js: (r) => r.clientJsKb,
}
const MILLISECONDS: Intl.NumberFormatOptions = {
  style: 'unit',
  unit: 'millisecond',
  unitDisplay: 'narrow',
  maximumFractionDigits: 0,
}
const FORMAT: Record<Metric, Intl.NumberFormatOptions> = {
  navFirst: MILLISECONDS,
  navHover: MILLISECONDS,
  navSecond: MILLISECONDS,
  homeP99: { ...MILLISECONDS, maximumFractionDigits: 1 },
  postsP99: { ...MILLISECONDS, maximumFractionDigits: 1 },
  build: { style: 'unit', unit: 'second', unitDisplay: 'narrow', minimumFractionDigits: 2, maximumFractionDigits: 2 },
  cold: { style: 'unit', unit: 'millisecond', unitDisplay: 'narrow', maximumFractionDigits: 0 },
  install: { style: 'unit', unit: 'megabyte', unitDisplay: 'short', maximumFractionDigits: 0 },
  home: { maximumFractionDigits: 0 },
  posts: { maximumFractionDigits: 0 },
  js: { style: 'unit', unit: 'kilobyte', unitDisplay: 'short', maximumFractionDigits: 0 },
}

export function readRuns(lang: Lang, t: Copy['benchmarks'], date: (iso: string, month: 'short' | 'long') => string) {
  const tag = lang === 'en' ? 'en-GB' : langOf(lang).tag
  const say = (metric: Metric, value: number) => new Intl.NumberFormat(tag, FORMAT[metric]).format(value)
  const nameOf = ({ framework, runtime }: Pick<Result, 'framework' | 'runtime'>) =>
    framework === 'Hamur' ? t.on.replace('{runtime}', runtime === 'bun' ? 'Bun' : 'Node') : framework
  const newest = runs[0]

  const NONE = '—'
  const cell = (result: Result, metric: Metric) => {
    const value = VALUE[metric](result)
    return value === undefined ? NONE : say(metric, value)
  }
  const has = (results: Result[], metric: Metric) => results.filter((r) => VALUE[metric](r) !== undefined)

  /** Hamur's two rows are one where they say the same. */
  const merged = (all: Result[], metric: Metric) => {
    const results = has(all, metric)
    const p99 = metric === 'home' || metric === 'posts' ? P99[metric] : undefined
    const shown = (r: Result) => (p99 ? `${cell(r, metric)} ${cell(r, p99)}` : cell(r, metric))
    const hamur = results.filter(isHamur)
    const same = new Set(hamur.map(shown)).size === 1
    return results
      .filter((r) => !same || !isHamur(r) || r === hamur[0])
      .map((result) => ({ result, name: same && isHamur(result) ? 'Hamur' : nameOf(result) }))
  }

  const bars = (results: Result[], metric: Nav | Chart): Bar[] => {
    const value = (result: Result) => VALUE[metric](result)!
    const max = Math.max(...has(results, metric).map(value))
    const order = LONGER.includes(metric) ? -1 : 1
    const p99 = metric === 'home' || metric === 'posts' ? P99[metric] : undefined
    return merged(results, metric)
      .toSorted((a, b) => order * (value(a.result) - value(b.result)))
      .map(({ result, name }) => ({
        name,
        hamur: isHamur(result),
        shown: say(metric, value(result)),
        part: value(result) / max,
        ...(p99 && VALUE[p99](result) !== undefined && { p99: cell(result, p99) }),
      }))
  }

  const trend = (app: App, metric: Trend, charted: Run[]) => {
    const lines = merged(newest[app], metric).map(({ result, name }): Line => {
      const { framework, runtime } = result
      return {
        framework,
        runtime,
        name,
        values: charted.map((run) => {
          const then = run[app].find((r) => r.framework === framework && r.runtime === runtime)
          return (then && VALUE[metric](then)) ?? null
        }),
        shown: cell(result, metric),
      }
    })
    const max = Math.max(...lines.flatMap(({ values }) => values.map((value) => value ?? 0)))
    return { lines, max, ticks: [0, max / 2, max].map((value) => say(metric, value)) }
  }

  const appRuns = (app: App): AppRuns => {
    const charted = runs.slice(0, CHARTED).toReversed()
    const cells = (result: Result) => METRICS.map((metric) => cell(result, metric))
    return {
      bars: Object.fromEntries([...NAVS, ...CHARTS].map((m) => [m, bars(newest[app], m)])) as AppRuns['bars'],
      trends: Object.fromEntries(
        TRENDS.filter((m) => has(newest[app], m).length > 0).map((m) => [m, trend(app, m, charted)]),
      ) as AppRuns['trends'],
      dates: charted.map((run) => date(run.date, 'short')),
      past: runs.slice(0, LISTED).map((run) => ({
        key: `${run.date}-${run.commit}`,
        date: run.date,
        shown: date(run.date, 'long'),
        commit: run.commit,
        cells: cells(run[app].find((r) => isHamur(r) && r.runtime === 'bun')!),
        ran: `Bun ${run.bun}, Node ${run.node.split('.')[0]}`,
      })),
      table: newest[app].toSorted((a, b) => Number(isHamur(b)) - Number(isHamur(a))).map((r) => ({ name: nameOf(r), cells: cells(r) })),
    }
  }

  const others = [...newest.react, ...newest.vue].filter((r) => !isHamur(r))
  return {
    newest,
    apps: { react: appRuns('react'), vue: appRuns('vue') },
    sources: Object.fromEntries(
      APPS.map((app) => [app, say('install', newest[app].find(isHamur)!.sourceMb ?? 0)]),
    ) as Record<App, string>,
    navigation: has(newest.react, 'navFirst').length > 0,
    versions: new Intl.ListFormat(tag).format(others.map((r) => `${r.framework} ${r.version}`)),
  }
}
