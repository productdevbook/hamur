/** The runs of `bench/history.ts` as the benchmarks page shows them. Only the loads import it. */
import type { Result, Run } from '../../../../bench/history'
import history from '../../../../scripts/ui/reports/benchmarks.json'
import type { Copy } from './copy'
import { langOf, type Lang } from './lang'
import { APPS, LONGER, METRICS, TRENDS, type App, type Metric, type Trend } from './metrics'

const CHARTED = 30
const LISTED = 10

export interface Bar {
  name: string
  hamur: boolean
  shown: string
  /** Of the longest bar, 0 to 1. */
  part: number
}

export interface Line {
  framework: string
  runtime: 'bun' | 'node'
  name: string
  values: (number | null)[]
  shown: string
}

export interface AppRuns {
  bars: Record<Metric, Bar[]>
  trends: Record<Trend, { lines: Line[]; max: number; ticks: string[] }>
  dates: string[]
  past: { key: string; date: string; shown: string; commit: string; cells: string[]; ran: string }[]
  table: { name: string; cells: string[] }[]
}

const runs = history.runs as Run[]
const isHamur = (result: Result) => result.framework === 'Hamur'

const VALUE: Record<Metric, (result: Result) => number> = {
  build: (r) => r.buildS,
  cold: (r) => r.coldStartMs,
  install: (r) => r.installMb + (r.sourceMb ?? 0),
  home: (r) => r.homeRps,
  posts: (r) => r.postsRps,
  js: (r) => r.clientJsKb,
}
const FORMAT: Record<Metric, Intl.NumberFormatOptions> = {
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

  /** Hamur's two rows are one where they say the same. */
  const merged = (results: Result[], metric: Metric) => {
    const hamur = results.filter(isHamur)
    const same = new Set(hamur.map((r) => say(metric, VALUE[metric](r)))).size === 1
    return results
      .filter((r) => !same || !isHamur(r) || r === hamur[0])
      .map((result) => ({ result, name: same && isHamur(result) ? 'Hamur' : nameOf(result) }))
  }

  const bars = (results: Result[], metric: Metric): Bar[] => {
    const value = VALUE[metric]
    const max = Math.max(...results.map(value))
    const order = LONGER.includes(metric) ? -1 : 1
    return merged(results, metric)
      .toSorted((a, b) => order * (value(a.result) - value(b.result)))
      .map(({ result, name }) => ({
        name,
        hamur: isHamur(result),
        shown: say(metric, value(result)),
        part: value(result) / max,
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
          return then ? VALUE[metric](then) : null
        }),
        shown: say(metric, VALUE[metric](result)),
      }
    })
    const max = Math.max(...lines.flatMap(({ values }) => values.map((value) => value ?? 0)))
    return { lines, max, ticks: [0, max / 2, max].map((value) => say(metric, value)) }
  }

  const appRuns = (app: App): AppRuns => {
    const charted = runs.slice(0, CHARTED).toReversed()
    const cells = (result: Result) => METRICS.map((metric) => say(metric, VALUE[metric](result)))
    return {
      bars: Object.fromEntries(METRICS.map((m) => [m, bars(newest[app], m)])) as AppRuns['bars'],
      trends: Object.fromEntries(TRENDS.map((m) => [m, trend(app, m, charted)])) as AppRuns['trends'],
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
    versions: new Intl.ListFormat(tag).format(others.map((r) => `${r.framework} ${r.version}`)),
  }
}
