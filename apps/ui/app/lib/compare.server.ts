/** What Compare reads when the site is built: the API, the examples and `scripts/ui/reports/`. */
import { components, fileOf, frameworks } from '../../../ui-showcase/src/site'
import { isComparable } from './comparable'
import {
  ORDER,
  type CompareCode,
  type CompareData,
  type CompareFw,
  type CompareRow,
} from './compare'
import type { MeasuredRow, NameRow, Pick } from './compare'
import {
  elementOf,
  hasProp,
  kib,
  loadComponent,
  loadPerf,
  loadPerfMachine,
  loadSizes,
  loadTestsByComponent,
  nf,
  propName,
  SHARED_PROPS,
  type ApiFw,
  type ComponentData,
  type Fw,
} from './data'
import { readExample, stylesheetOf } from './examples'
import { memoryOf, sizeOf, testsOf, timingMetrics, timingOf, type MetricsInput } from './metrics'
import { named } from './live'
import { loadKeys } from './model'
import { groups } from './pages'
import { runtimeVersion } from './runtimes'
import { playableParts, shownSource } from './source'
import { opensBeside } from './stage'
import { hasWebExample, readWebExample, webFramework } from './web'
import { shapes } from './shapes/compare'

const FIVE = ORDER.map((id) => frameworks.find((f) => f.id === id)!)

const byFramework = <T>(value: (fw: Fw) => T) =>
  Object.fromEntries(ORDER.map((fw) => [fw, value(fw)])) as Record<Fw, T>

/** The components with a Compare page, in the pages' groups and order. */
async function comparableComponents(): Promise<Pick[]> {
  const out: Pick[] = []
  for (const group of groups)
    for (const page of group.pages) {
      if (!page.file || !components.some((c) => c.id === page.id)) continue
      if (!isComparable(await loadComponent(page.id))) continue
      if (await readExample(page.id, 'react', page.file))
        out.push({ id: page.id, label: page.label, group: group.name })
    }
  return out
}

const inputOf = async (id: string, label: string): Promise<MetricsInput> => {
  const [perf, perfMachine, sizes, tests] = await Promise.all([
    loadPerf(),
    loadPerfMachine(),
    loadSizes(),
    loadTestsByComponent(),
  ])
  const testsByComponent = tests.components[id] ?? null
  return { id, label, fw: 'react', history: null, perf, perfMachine, sizes, testsByComponent }
}

export async function loadCompareIndex(): Promise<CompareRow[]> {
  return Promise.all(
    (await comparableComponents()).map(async (pick) => {
      const input = await inputOf(pick.id, pick.label)
      return { ...pick, sizes: byFramework((fw) => sizeOf(input, fw, 'gzip')) }
    }),
  )
}

const ms = (v: number) => `${v < 10 ? v.toFixed(2) : v.toFixed(1)} ms`

function measuredOf(input: MetricsInput): MeasuredRow[] {
  const row = (
    label: string,
    get: (fw: Fw) => number | undefined | null,
    write: (v: number) => string,
  ) => ({
    label,
    values: byFramework((fw) => {
      const value = get(fw)
      return value == null ? null : write(value)
    }),
  })
  return [
    { label: 'Runs on', values: byFramework((fw) => runtimeVersion[fw] ?? null) },
    row(
      'Gzip with core and dom',
      (fw) => sizeOf(input, fw, 'gzip'),
      (v) => `${kib(v)} KiB`,
    ),
    row('Tests passing', (fw) => testsOf(input, fw)?.passed, nf),
    ...timingMetrics(input).map((metric) =>
      row(
        `${metric[0].toUpperCase()}${metric.slice(1)}, median`,
        (fw) => timingOf(input, fw, metric)?.median,
        ms,
      ),
    ),
    row(
      'Memory after one open and close',
      (fw) => memoryOf(input, fw)?.heap,
      (v) => `${v.toFixed(2)} MiB`,
    ),
  ]
}

const OPENING = /open|modal|initialFocus|finalFocus|container|keepMounted/i

/** The Root's options and events, then those of the other parts that open, hold or close the popup. */
function namesOf(data: ComponentData): NameRow[] {
  const parts = data.parts.toSorted((a, b) => Number(b.name === 'Root') - Number(a.name === 'Root'))
  return parts.flatMap((part) =>
    part.props
      .filter(
        (prop) =>
          !SHARED_PROPS.includes(prop.name) && (part.name === 'Root' || OPENING.test(prop.name)),
      )
      .map((prop) => ({
        part: part.name,
        names: Object.fromEntries(
          [...ORDER, 'web' as const].map((fw) => [
            fw,
            hasProp(prop, fw) ? propName(prop, fw) : null,
          ]),
        ) as Record<ApiFw, string | null>,
      })),
  )
}

/** Whether the first control is a button that opens the popup: not a field, a link or a hint's anchor. */
function opensByEnter(data: ComponentData) {
  const trigger = data.parts.find((part) => part.name === 'Trigger')
  const takes = (name: string) => trigger!.props.some((prop) => prop.name === name)
  return (
    !!trigger &&
    elementOf(trigger) === '<button>' &&
    (!takes('delay') || takes('openOnHover')) &&
    !data.parts.some((part) => /^(InputGroup|Segment|Spotlight)$/.test(part.name))
  )
}

/** What one Compare page needs. */
export async function loadCompare(id: string): Promise<CompareData | null> {
  const picks = await comparableComponents()
  const comp = components.find((c) => c.id === id)
  const data = await loadComponent(id)
  if (!comp || !data || !picks.some((pick) => pick.id === id)) return null
  const root = data.parts.find((part) => part.name === 'Root')!
  const event = root.props.find((prop) => prop.name === 'onOpenChange')!
  const open = root.props.find((prop) => prop.name === 'open')!
  const file = fileOf(comp)
  const order = data.parts.map((part) => part.name)
  const fws: CompareFw[] = []
  const codes: CompareCode[] = []
  for (const f of FIVE) {
    const fw = f.id as Fw
    const raw = await readExample(id, fw, file)
    const channel = event.frameworks[fw] ?? { name: event.name, via: 'prop' }
    fws.push({
      id: fw,
      label: f.label,
      event: propName(event, fw),
      via: channel.via,
      channel: channel.name,
      open: open.frameworks[fw]?.name ?? open.name,
      controlled:
        fw === 'angular'
          ? raw.includes("play.value('Root', 'open')")
          : playableParts(raw, fw, data.component, order).includes('Root'),
    })
    codes.push({
      id: fw,
      label: f.label,
      lang: f.lang,
      file: `${file}.${f.ext}`,
      code: named(shownSource(raw, fw, data.component, {}).code),
    })
  }
  if (hasWebExample(file))
    codes.push({
      id: 'web',
      label: webFramework.label,
      lang: webFramework.lang,
      file: `${file}.${webFramework.ext}`,
      code: named(await readWebExample(file)),
    })
  const input = await inputOf(id, comp.label)
  return {
    id,
    label: comp.label,
    example: file,
    shape: shapes[id] ?? [],
    modal: root.props.some((prop) => prop.name === 'modal' && prop.kind === 'prop'),
    enter: opensByEnter(data),
    beside: opensBeside(data),
    containers: data.parts
      .filter((part) => part.props.some((prop) => prop.name === 'container'))
      .map((part) => part.name),
    aligned: data.parts
      .filter((part) => part.props.some((prop) => prop.name === 'alignItemWithTrigger'))
      .map((part) => part.name),
    parts: data.parts.filter(elementOf).map((part) => part.name),
    ...(await loadKeys(id)),
    fws,
    codes,
    picks,
    names: namesOf(data),
    measured: measuredOf(input),
    machine: {
      loads: input.perf.runtime.loads,
      chromium: input.perf.runtime.chromium,
      name: input.perfMachine,
      date: input.perf.date.slice(0, 10),
    },
    styles: await stylesheetOf(id),
  }
}
