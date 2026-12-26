/**
 * The page's data, never written by hand (07 · Data): the generated API (`scripts/ui/reports/docs/<id>.json`,
 * `index.json`), the git history (`history.json`), the measurements (`perf.json`,
 * `size-baseline.json`), the test counts (`tests-baseline.json`, `tests-by-component.json`) and the
 * content files. Everything loads on first use and is cached.
 */
import { COMPONENT_HEADINGS, parseFile, type MdFile } from './md'

export type Fw = 'react' | 'vue' | 'svelte' | 'angular' | 'solid'
/** A framework the API data names props in: the five, and Web (`frameworks.web` of each prop). */
export type ApiFw = Fw | 'web'
/** Every framework the measurements know, in the order of `history.json`. */
export const METRIC_FWS: { id: Fw; label: string }[] = [
  { id: 'react', label: 'React' },
  { id: 'vue', label: 'Vue' },
  { id: 'svelte', label: 'Svelte' },
  { id: 'angular', label: 'Angular' },
  { id: 'solid', label: 'Solid' },
]
export const fwLabel = (fw: Fw) => METRIC_FWS.find((f) => f.id === fw)!.label

export interface Channel {
  name: string
  via: string
}
interface PropData {
  name: string
  type: string
  default: string | null
  required: boolean
  description: string
  kind: 'prop' | 'event'
  frameworks: Partial<Record<ApiFw, Channel | null>>
}
interface Attr {
  name: string
  description: string
}
export interface PartData {
  name: string
  export: string
  description: string
  props: PropData[]
  frameworkOnly: Partial<Record<ApiFw, { name: string; reason: string }[]>>
  /** The custom element the part is on Web: `hamur-dialog-backdrop`. */
  element?: string
  angularSelector?: string
  dataAttributes: Attr[]
  cssVariables: Attr[]
}
export interface ComponentData {
  component: string
  parts: PartData[]
  otherExports: Attr[]
}
export interface IndexRow {
  id: string
  component: string
  parts: number
  props: number
  ported: Fw[]
  notPorted: Fw[]
}
export interface Size {
  min: number
  gzip: number
}
interface HistoryPoint {
  id: string
  label: string
  kind: string
  commit: string
  date: string
  tests: Partial<Record<Fw | 'shared', { passed: number; failed: number; skipped: number } | null>>
  failed: number
}
export interface ComponentHistory {
  contributors: { name: string; commits: number }[]
  commits: number
  updated: string
  changes: { date: string; commit: string; scope: string; summary: string }[]
  upstreamAuthors: number
  sizes: Record<Fw, ({ bundle: Size | null; own: Size; shared: Size; total: Size } | null)[]>
}
export interface History {
  frameworks: Fw[]
  points: HistoryPoint[]
  components: Record<string, ComponentHistory>
}
export interface Counts {
  passed: number
  failed: number
  skipped: number
}
type SplitSize = { own: Size; shared: Size; total: Size }
export interface Perf {
  date: string
  sizes: {
    components: Record<string, { label: string; components: Record<string, SplitSize> }>
    runtime: Record<string, Size>
  }
  runtime: {
    chromium: string
    loads: number
    timing: Record<string, Record<string, Record<string, number[]>[]>>
    memory: Record<string, Record<string, Record<string, number>[]>>
  }
}

/** `CLASS_SHARED`: the props every rendering part takes, shown once (07 · Rules). */
export const SHARED_PROPS = ['className', 'style', 'render']

const docFiles = import.meta.glob<unknown>('../../../../scripts/ui/reports/docs/*.json', { import: 'default' })
const contentFiles = import.meta.glob<string>('../../../ui-showcase/src/content/*.md', {
  query: '?raw',
  import: 'default',
})
const cache = new Map<string, Promise<unknown>>()
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, load())
  return cache.get(key) as Promise<T>
}
const docPath = (name: string) => `../../../../scripts/ui/reports/docs/${name}.json`

export const loadIndex = () =>
  once(
    'index',
    async () => ((await docFiles[docPath('index')]()) as { components: IndexRow[] }).components,
  )
export const loadComponent = (id: string) =>
  once(`doc:${id}`, async () => {
    const load = docFiles[docPath(id)] as (() => Promise<unknown>) | undefined
    return load && id !== 'index' && id !== 'history' ? ((await load()) as ComponentData) : null
  })
/** Every component's data, for the search. */
export const loadAllComponents = () =>
  once('all', async () => {
    const index = await loadIndex()
    const all = await Promise.all(index.map((row) => loadComponent(row.id)))
    return index.map((row, i) => ({ row, data: all[i]! }))
  })
export const loadHistory = () =>
  once('history', async () => (await docFiles[docPath('history')]()) as History)
const reportFiles = import.meta.glob<unknown>(
  [
    '../../../../scripts/ui/reports/perf.json',
    '../../../../scripts/ui/reports/size-baseline.json',
    '../../../../scripts/ui/reports/tests-baseline.json',
    '../../../../scripts/ui/reports/tests-by-component.json',
  ],
  { import: 'default' },
)
const report = <T>(name: string) =>
  once(name, async () => (await reportFiles[`../../../../scripts/ui/reports/${name}.json`]()) as T)
export const loadPerf = () => report<Perf>('perf')
const perfMd = import.meta.glob<string>('../../../../scripts/ui/reports/perf.md', {
  query: '?raw',
  import: 'default',
})
/** The measuring machine, from `scripts/ui/reports/perf.md` ("- Machine: Apple M3 Max, …"). */
export const loadPerfMachine = () =>
  once('perfMachine', async () => {
    const text = await perfMd['../../../../scripts/ui/reports/perf.md']()
    return text.match(/^- Machine: ([^,\n]+)/m)?.[1]?.trim() ?? ''
  })
export const loadSizes = () => report<Record<string, Record<string, Size>>>('size-baseline')
export const loadTestsByComponent = () =>
  report<{ components: Record<string, Record<string, Counts>> }>('tests-by-component')

export const loadContent = (id: string) =>
  once(`content:${id}`, async () => {
    const load = contentFiles[`../../../ui-showcase/src/content/${id}.md`]
    return load ? parseFile(`content/${id}.md`, await load(), COMPONENT_HEADINGS) : null
  }) as Promise<MdFile | null>

/* Names per framework, from the data's channel (`via`). */

export const kebab = (name: string) => name.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)

/** How a prop is written in a framework: `default-open`, `@open-change`, `[modal]`, `(openChange)`. */
export function propName(prop: PropData, fw: ApiFw) {
  const channel = prop.frameworks[fw]
  if (!channel) return prop.name
  const { name, via } = channel
  switch (via) {
    case 'emit':
      return `@${kebab(name)}`
    case 'slot':
      return `#${name}`
    case 'output':
      return `(${name})`
    case 'input':
      return `[${name}]`
    case 'prop':
      return fw === 'vue' ? kebab(name) : name
    case 'property':
      return fw === 'web' ? `.${name}` : name
    default:
      return name
  }
}
/** A prop's name in the framework, or null when the framework does not have it. */
export const hasProp = (prop: PropData, fw: ApiFw) => fw === 'react' || !!prop.frameworks[fw]

/** `Dialog.Root`, or `hamurDialogRoot` for Angular; a one-part component is its own name. */
export function partTitle(component: string, part: string, fw: ApiFw, info?: PartData) {
  if (fw === 'web' && info?.element) return `<${info.element}>`
  if (fw === 'angular' && info?.angularSelector) return info.angularSelector
  if (fw === 'angular') return part === component ? `hamur${component}` : `hamur${component}${part}`
  return part === component ? component : `${component}.${part}`
}

/** The element a part renders, from its description: `<div>`, or null for none. */
export function elementOf(part: PartData) {
  return part.description.match(/Renders an? `(<[^`]+>)`/)?.[1] ?? null
}
/** The description without the "Renders …" sentence. */
export const describe = (part: PartData) =>
  part.description
    .replace(/\s*Renders an? `<[^`]+>` element\.?/, '')
    .replace(/\s*Doesn't render its own HTML element\.?/, '')
    .replace(/\n/g, ' ')
    .trim()

/** A default from the data as a value: `"false"` -> false, `'"x"'` -> 'x'. */
export function defaultValue(prop: PropData): boolean | string | undefined {
  const d = prop.default
  if (d == null) return prop.type === 'boolean' ? false : undefined
  if (d === 'true' || d === 'false') return d === 'true'
  return d.replace(/^["']|["']$/g, '')
}

/* Numbers. */

export const nf = (n: number) => n.toLocaleString('en-US')
export const kib = (bytes: number) => (bytes / 1024).toFixed(1)
const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b)
export function quantile(xs: number[], q: number) {
  const s = sorted(xs)
  if (!s.length) return NaN
  const pos = (s.length - 1) * q
  const lo = Math.floor(pos)
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (pos - lo)
}
export const median = (xs: number[]) => quantile(xs, 0.5)
/** The statistics `scripts/ui/perf/report.ts` prints: pooled median and IQR, range of load medians. */
export function stat(loads: Record<string, number[]>[], metric: string) {
  const per = loads.map((l) => l[metric] ?? []).filter((xs) => xs.length)
  if (!per.length) return null
  const pooled = per.flat()
  const meds = per.map(median)
  return {
    median: median(pooled),
    p25: quantile(pooled, 0.25),
    p75: quantile(pooled, 0.75),
    loadMin: Math.min(...meds),
    loadMax: Math.max(...meds),
    n: pooled.length,
  }
}
export type Stat = NonNullable<ReturnType<typeof stat>>

/** The keys a framework has in the measurement files (React is the port, never upstream). */
export const perfSizeKey = (fw: Fw) => (fw === 'react' ? 'next-react' : fw)
export const perfRuntimeKey = (fw: Fw) => (fw === 'react' ? 'react-next' : fw)

/** Test suites by project: which framework a suite of the test reports counts for. */
export function suiteFramework(suite: string): Fw | 'shared' | null {
  const [project, env] = suite.split('/')
  if (env === 'build' || env === 'check') return null
  if (project === 'react-next-upstream' || project === 'react-next') return 'react'
  if (project === 'core' || project === 'dom') return 'shared'
  const fw = project.replace(/^neutral-/, '')
  return METRIC_FWS.some((f) => f.id === fw) ? (fw as Fw) : null
}
