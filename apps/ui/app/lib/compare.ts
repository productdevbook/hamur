/**
 * Compare (07 · Docs redesign boards, `Compare.dc.html`; BN-335): five live examples of one
 * component, one per framework, each with a controlled `open`. The page sets the Root's `open`,
 * hears its open-change event, puts its popup on the tile (the Portal's `container`) and marks the
 * Popup, through the examples' play marks (React, Vue, Svelte, Solid; `app/lib/play.ts`) or the
 * template (Angular, compiled again). Below the tiles: the rendered popup, the example in each
 * framework, the measurements (`scripts/ui/reports/`, compared with ourselves only) and the Root's names.
 */
import { examplePath } from '../../../ui-showcase/src/example-files'
import { components, esc, frameworks, type FrameworkInfo } from '../../../ui-showcase/src/site'
import { isComparable } from './comparable'
import {
  hasProp,
  loadComponent,
  loadPerf,
  loadPerfMachine,
  loadSizes,
  loadTestsByComponent,
  propName,
  SHARED_PROPS,
  type Fw,
  type Perf,
} from './data'
import type { MetricsInput } from './metrics'
import { groups, pageOf } from './pages'
import { setPlayFor, type PartProps } from './play'
import { addToAngular, playableParts, shownSource } from './source'

const raws = import.meta.glob<string>('../../../ui-showcase/src/examples/*/*.{tsx,vue,svelte,ts}', {
  query: '?raw',
  import: 'default',
})

export interface CompareFw {
  id: Fw
  label: string
  lang: string
  file: string
  /** The open-change event as the framework writes it: `onOpenChange`, `@open-change`, `(openChange)`. */
  event: string
  /** How the event reaches the page: `prop`, `emit` (Vue) or `output` (Angular). */
  via: string
  /** Its name on the part: `onOpenChange`, `openChange`. */
  channel: string
  /** The `open` prop's name in the framework. */
  open: string
  /** The example takes the page's props (its Root has a play mark, or it is Angular). */
  controlled: boolean
  /** The example file as shown: the play marks dropped, the package scope as `@hamur`. */
  code: string
}
/** One of the Root's props or events, as each framework writes it; null where it has none. */
export interface NameRow {
  name: string
  kind: 'prop' | 'event'
  names: Record<Fw, string | null>
}
export interface Pick {
  id: string
  label: string
  group: string
}
export interface CompareData {
  id: string
  label: string
  group: string
  component: string
  /** The Root has `modal`: Compare sets it to false, so the five can be open at once. */
  modal: boolean
  /** The parts that take a `container` (the Portals). */
  containers: string[]
  fws: CompareFw[]
  /** The components with a Compare page, by the pages' groups. */
  picks: Pick[]
  names: NameRow[]
  /** This component's measurements, as the docs page reads them (`lib/metrics.ts`), any framework. */
  metrics: Omit<MetricsInput, 'fw'>
}

/** The components the picker lists, in the pages' groups and order. */
async function comparableComponents(): Promise<Pick[]> {
  const out: Pick[] = []
  for (const g of groups)
    for (const p of g.pages)
      if (components.some((c) => c.id === p.id) && isComparable(await loadComponent(p.id)))
        out.push({ id: p.id, label: p.label, group: g.name })
  return out
}

const UPSTREAM = new Set(['upstream-react', 'react-upstream'])
/** One component's rows of a measurement file, upstream's columns left out (compare with self). */
function only<T>(record: Record<string, Record<string, T>>, id: string) {
  const out: Record<string, Record<string, T>> = {}
  for (const [key, value] of Object.entries(record ?? {})) {
    if (UPSTREAM.has(key)) continue
    out[key] = id in (value ?? {}) ? { [id]: value[id] } : {}
  }
  return out
}
function perfOf(perf: Perf, id: string): Perf {
  return {
    ...perf,
    sizes: {
      components: Object.fromEntries(
        Object.entries(perf.sizes.components)
          .filter(([k]) => !UPSTREAM.has(k))
          .map(([k, v]) => [
            k,
            { ...v, components: id in v.components ? { [id]: v.components[id] } : {} },
          ]),
      ),
      runtime: Object.fromEntries(
        Object.entries(perf.sizes.runtime).filter(([k]) => !UPSTREAM.has(k)),
      ),
    },
    runtime: {
      ...perf.runtime,
      timing: only(perf.runtime.timing, id),
      memory: only(perf.runtime.memory, id),
    },
  }
}

/** The boards' order of the five (07, Framework tabs): React, Vue, Svelte, Solid, Angular. */
const ORDER: Fw[] = ['react', 'vue', 'svelte', 'solid', 'angular']

/** What one Compare page needs, read at build time. */
export async function loadCompare(id: string): Promise<CompareData | null> {
  const comp = components.find((c) => c.id === id)
  const data = comp ? await loadComponent(id) : null
  if (!comp || !data || !isComparable(data)) return null
  const [perf, perfMachine, sizes, tbc] = await Promise.all([
    loadPerf(),
    loadPerfMachine(),
    loadSizes(),
    loadTestsByComponent(),
  ])
  const root = data.parts.find((p) => p.name === 'Root')!
  const event = root.props.find((p) => p.name === 'onOpenChange')!
  const open = root.props.find((p) => p.name === 'open')!
  const file = comp.label.replace(/ /g, '')
  const order = data.parts.map((p) => p.name)
  const fws: CompareFw[] = []
  const rank = (f: FrameworkInfo) => ORDER.indexOf(f.id as Fw)
  const ordered = frameworks.toSorted((a, b) => rank(a) - rank(b))
  for (const f of ordered) {
    const fw = f.id as Fw
    const load = raws[`../../../ui-showcase/src/${examplePath(f, file).slice(2)}`]
    const raw = load ? await load() : ''
    const channel = event.frameworks[fw] ?? { name: event.name, via: 'prop' }
    fws.push({
      id: fw,
      label: f.label,
      lang: f.lang,
      file: `${file}.${f.ext}`,
      event: propName(event, fw),
      via: channel.via,
      channel: channel.name,
      open: open.frameworks[fw]?.name ?? open.name,
      controlled: playableParts(raw, fw, data.component, order).includes('Root'),
      code: shownSource(raw, fw, data.component, {}).code,
    })
  }
  const names: NameRow[] = root.props
    .filter((p) => !SHARED_PROPS.includes(p.name))
    .map((p) => ({
      name: p.name,
      kind: p.kind,
      names: Object.fromEntries(
        fws.map((f) => [f.id, hasProp(p, f.id) ? propName(p, f.id) : null]),
      ) as Record<Fw, string | null>,
    }))
  return {
    id,
    label: comp.label,
    group: pageOf(id)?.group ?? comp.group,
    component: data.component,
    modal: root.props.some((p) => p.name === 'modal' && p.kind === 'prop'),
    containers: data.parts
      .filter((p) => p.props.some((x) => x.name === 'container'))
      .map((p) => p.name),
    fws,
    picks: await comparableComponents(),
    names,
    metrics: {
      id,
      label: comp.label,
      history: null,
      perf: perfOf(perf, id),
      perfMachine,
      sizes: only(sizes, id),
      testsByComponent: tbc.components[id] ?? null,
    },
  }
}

/* Code. */

/** A file as lines in Shiki's markup, shown until the highlighted one is ready. */
export const plainCode = (code: string) =>
  `<pre class="shiki"><code>${code
    .split('\n')
    .map((l) => `<span class="line">${esc(l)}</span>`)
    .join('\n')}</code></pre>`

/* Events, in each framework's syntax. */

/**
 * What follows the event's name on a tile (the board's spelling): a call for a callback prop,
 * `onOpenChange(true, { reason: 'trigger-press' })`; the value and the reason for an emitted
 * event or an output, `@open-change true · trigger-press`, `(openChange) true · trigger-press`.
 */
export function eventArgs(fw: CompareFw, open: boolean, reason: string) {
  return fw.via === 'emit' || fw.via === 'output'
    ? ` ${open} · ${reason}`
    : `(${open}, { reason: '${reason}' })`
}
/** The `open` prop set to a value, in the framework's template syntax. */
export function openAttr(fw: CompareFw, open: boolean) {
  if (fw.id === 'vue') return `:${fw.open}="${open}"`
  if (fw.id === 'angular') return `[${fw.open}]="${open}"`
  return `${fw.open}={${open}}`
}

/* The rendered popup. */

export interface PopupRead {
  role: string
  'aria-modal': string
  'aria-labelledby': string
  'data-open': string
}
export const POPUP_ATTRS = ['role', 'aria-modal', 'aria-labelledby', 'data-open'] as const

/** The attributes of a framework's popup, read from the page; null when it is not in the page. */
export function readPopup(fw: Fw): PopupRead | null {
  const el = document.querySelector<HTMLElement>(`[data-cmp-popup="${fw}"]`)
  if (!el) return null
  const ids = el.getAttribute('aria-labelledby')
  const label = ids
    ? ids
        .split(/\s+/)
        .map((i) => document.getElementById(i)?.textContent?.trim() ?? `#${i} missing`)
        .join(' ')
    : null
  return {
    role: el.getAttribute('role') ?? 'absent',
    'aria-modal': el.getAttribute('aria-modal') ?? 'absent',
    'aria-labelledby': label == null ? 'absent' : `→ “${label}”`,
    'data-open': el.hasAttribute('data-open') ? 'present' : 'absent',
  }
}

/* Mounting. */

type OpenChange = (open: boolean, details: { reason: string; event?: Event }) => void
export interface Tile {
  setOpen(open: boolean): void
  cleanup(): void
}

/**
 * Mounts one framework's example on its tile. Each framework keeps the Root's props in its own
 * reactive state (a React render, a Vue `shallowReactive`, a Svelte `$state`, a Solid signal, an
 * Angular signal), so `setOpen` drives the example as a parent component would.
 */
export async function mountTile(o: {
  info: CompareData
  fw: CompareFw
  framework: FrameworkInfo
  Example: any
  host: HTMLElement
  container: HTMLElement
  onOpenChange: OpenChange
}): Promise<Tile> {
  const { info, fw, Example, host, container, onOpenChange } = o
  const { mounters } = await import('../../../ui-showcase/src/mount')
  const base = { [fw.open]: false, ...(info.modal ? { modal: false } : {}) }
  const listener =
    fw.via === 'emit' ? `on${fw.channel[0].toUpperCase()}${fw.channel.slice(1)}` : fw.channel
  const rest = (): Record<string, PartProps> => {
    const parts: Record<string, PartProps> = { Popup: { 'data-cmp-popup': fw.id } }
    for (const name of info.containers) parts[name] = { container }
    return parts
  }

  if (fw.id === 'angular') {
    const { Component, signal } = await import('@angular/core')
    // The JIT-compiled example keeps its decorator's metadata, template included.
    // oxlint-disable-next-line eslint/no-underscore-dangle
    const meta = Example.__annotations__?.[0]
    const open = signal(false)
    const withRoot = addToAngular(meta.template, info.component, (part) => {
      if (part !== 'Root') return []
      const attrs = [`[${fw.open}]="__cmpOpen()"`, `(${fw.channel})="__cmpChange($event)"`]
      if (info.modal) attrs.push('[modal]="false"')
      return attrs
    })
    // The Portal and Popup by their own selectors: a component may use another's (Context Menu's
    // template uses `hamurMenuPortal` and `hamurMenuPopup`).
    const template = withRoot.replace(
      /<([\w-]+)(\s[^>]*?)?\shamur\w+(Portal|Popup)(?![\w-])/g,
      (match: string, tag: string, _attrs: string, part: string) =>
        part === 'Portal'
          ? `${match} [container]="__cmpContainer"`
          : tag === 'ng-container' || tag === 'ng-template'
            ? match
            : `${match} data-cmp-popup="angular"`,
    )
    class Compared extends Example {
      __cmpOpen = open
      __cmpContainer = container
      __cmpChange = (e: { open: boolean; details: { reason: string; event?: Event } }) =>
        onOpenChange(e.open, e.details)
    }
    Component({ ...meta, template })(Compared)
    const cleanup = await mounters.angular(host, Compared)
    return { setOpen: (v) => open.set(v), cleanup }
  }

  if (fw.id === 'react') {
    const [React, { createRoot }] = await Promise.all([import('react'), import('react-dom/client')])
    const props: PartProps = { ...base, [listener]: onOpenChange }
    setPlayFor('react', { ...rest(), Root: props })
    const root = createRoot(host)
    const draw = () => root.render(React.createElement(Example))
    draw()
    return {
      setOpen(v) {
        props[fw.open] = v
        draw()
      },
      cleanup: () => root.unmount(),
    }
  }

  if (fw.id === 'vue') {
    const { shallowReactive } = await import('vue')
    const props = shallowReactive<PartProps>({ ...base, [listener]: onOpenChange })
    setPlayFor('vue', { ...rest(), Root: props })
    const cleanup = await mounters.vue(host, Example)
    return { setOpen: (v) => void (props[fw.open] = v), cleanup }
  }

  if (fw.id === 'svelte') {
    const { svelteProps } = await import('./compare-svelte.svelte')
    const props = svelteProps<PartProps>({ ...base, [listener]: onOpenChange })
    setPlayFor('svelte', { ...rest(), Root: props })
    const cleanup = await mounters.svelte(host, Example)
    return { setOpen: (v) => void (props[fw.open] = v), cleanup }
  }

  const { createSignal } = await import('solid-js')
  const [open, setOpen] = createSignal(false)
  const props: PartProps = { ...base, [listener]: onOpenChange }
  Object.defineProperty(props, fw.open, { get: open, enumerable: true })
  setPlayFor('solid', { ...rest(), Root: props })
  const cleanup = await mounters.solid(host, Example)
  return { setOpen: (v) => void setOpen(v), cleanup }
}
