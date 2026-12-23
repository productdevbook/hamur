import {
  DEFAULT_CITATION_LABELS,
  REASONS,
  createChangeEventDetails,
  formatCitationLabel,
  formatCitationNumbers,
  getCitationEntryId,
  getCitationLabels,
  getCitationLetter,
  getCitationNumber,
  getCitationPage,
  getCitationReferenceId,
  getCitationReferenceIndex,
  getCitationUnknownSourceWarning,
  getCitedSources,
  isModifiedClick,
} from '@hamur/ui-core'
import type {
  CitationLabels,
  CitationNavigateDetails,
  CitationReferenceIndex,
  CitationReferences,
  CitationSource,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, keyed, opt } from '@hamur/ui-core/primitive/index'
import type { Context, Keyed, PartTree, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { buttonAttrs, popoverDocs, popoverPrimitive, popoverState, popoverTags } from './popover'
import type { PopoverRenderer } from './popover'
import { CompositeListController } from './popups/compositeList'
import { withInitialFocus } from './popups/initialFocus'
import type { PopoverPart, PopoverRuntime } from './popups/popoverRuntime'
import { focusWithTabIndex } from './temporary-focus'

type Props = Record<string, any>
type Cleanup = (() => void) | void
type Ids = string | readonly string[]

const citationOptions = /* @__PURE__ */ defineOptions({
  sources: /* @__PURE__ */ opt.value<readonly CitationSource[]>({
    required: true,
    doc: 'The sources. Their order is the numbering: the first is 1. Add new ones at the end, so no\nnumber changes while text streams.',
  }),
  references: /* @__PURE__ */ opt.value<CitationReferences>({
    doc: 'What each Trigger and NoteRef cites, in text order: a source id, or a list of ids for a marker\nwith several. With it the back links and the ids of the markers are in the server HTML;\nwithout it the back links appear after the markers mount. Name a marker that has an `id` of your\nown as `{ sources, id }`.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<CitationLabels>>({
    doc: 'The texts of the parts, with `{number}`, `{numbers}`, `{title}`, `{index}`, `{count}` and\n`{letter}` replaced where they apply.',
  }),
  onNavigate: /* @__PURE__ */ opt.callback<(details: CitationNavigateDetails) => void>({
    doc: 'Called when a NoteRef, the ListLink or a BackLink is followed.\nCall `details.event.preventDefault()` to stop the navigation and the focus move.',
  }),
  open: /* @__PURE__ */ opt.value<boolean | undefined>({ schema: { type: 'boolean' } }),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  actionsRef: /* @__PURE__ */ opt.value<{ current: unknown } | undefined>(),
  triggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  defaultTriggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  /** The base of the ids of the markers and the entries (the renderer's id helper). */
  baseId: /* @__PURE__ */ opt.string({ internal: true }),
  /** What the renderer gives the popup layer (`flushSync`, the floating tree, the direction). */
  renderer: /* @__PURE__ */ opt.value<PopoverRenderer | undefined>(),
})

type CitationOptions = ResolvedOptions<typeof citationOptions>

/** A mounted Trigger or NoteRef. */
interface CitationMarker {
  readonly key: string
  /** The author's id. */
  readonly id: string | undefined
  readonly sources: Ids
  readonly occurrence: number | undefined
}

/** The state a part's text is read from. */
export interface CitationView {
  readonly payload: unknown
  readonly activeTrigger: Keyed<string | null>
  /** The page the pager went to, and the Trigger whose sources it pages. */
  readonly paged: { readonly trigger: string | null; readonly index: number } | null
  /** The markers in document order; `null` until one is mounted. */
  readonly markers: readonly CitationMarker[] | null
  /** The marker each source was last navigated from. */
  readonly used: Readonly<Record<string, string>>
  readonly activeMarker: Keyed<string | null>
  readonly activeEntry: Keyed<string | null>
}

const NO_SOURCES: readonly CitationSource[] = []
const on = (flag: boolean) => (flag ? '' : undefined)
const sourcesOf = (options: Pick<CitationOptions, 'sources'>) => options.sources ?? NO_SOURCES
const sameIds = (a: Ids, b: Ids) => String(a) === String(b) && typeof a === typeof b

const labelsCache = new WeakMap<object, CitationLabels>()
const labelsOf = ({ labels: given }: Pick<CitationOptions, 'labels'>) => {
  if (!given) return DEFAULT_CITATION_LABELS
  let labels = labelsCache.get(given)
  if (!labels) labelsCache.set(given, (labels = getCitationLabels(given)))
  return labels
}

const indexCache = new WeakMap<
  object,
  { baseId: string; sources: object; index: CitationReferenceIndex }
>()
/** The marker ids `references` give, kept while its inputs are the same. */
function indexOf(options: CitationOptions) {
  const { baseId, references } = options
  if (!references || !baseId) return undefined
  const sources = sourcesOf(options)
  const last = indexCache.get(references)
  if (last?.baseId === baseId && last.sources === sources) return last.index
  const index = getCitationReferenceIndex(baseId, sources, references)
  indexCache.set(references, { baseId, sources, index })
  return index
}

/**
 * A marker's id: the author's; the one its place gives (`occurrence`, or a source that
 * `references` cites first in one marker only); else the renderer's.
 */
function markerIdOf(
  options: CitationOptions,
  marker: Pick<CitationMarker, 'id' | 'sources' | 'occurrence'> & { key: string | undefined },
) {
  if (marker.id !== undefined) return marker.id
  const [first] = getCitedSources(sourcesOf(options), marker.sources)
  if (first && options.baseId) {
    const number = getCitationNumber(sourcesOf(options), first.id)!
    const sole = indexOf(options)?.counts.get(number) === 1 ? 1 : undefined
    const occurrence = marker.occurrence ?? sole
    if (occurrence !== undefined) return getCitationReferenceId(options.baseId, number, occurrence)
  }
  return marker.key
}

interface Reference {
  readonly id: string
  /** The mounted marker's key. */
  readonly key: string | undefined
}

/** The markers that cite `source`: what `references` says, else the mounted ones. */
function referencesOf(
  state: CitationView,
  options: CitationOptions,
  source: string | undefined,
): Reference[] {
  if (source === undefined || numberOf(options, source) === undefined) return []
  const mounted = (state.markers ?? [])
    .filter((marker) =>
      typeof marker.sources === 'string'
        ? marker.sources === source
        : marker.sources.includes(source),
    )
    .map((marker) => ({ id: markerIdOf(options, marker)!, key: marker.key }))
  const declared = indexOf(options)?.markers.get(source)
  if (!options.references) return mounted
  return (declared ?? []).map((id, index) => mounted[index] ?? { id, key: undefined })
}

/** The reference a BackLink goes to: the one it names, else the last used, else the first. */
function backReference(
  state: CitationView,
  options: CitationOptions,
  props: { source?: string | undefined; reference?: number | undefined },
) {
  const references = referencesOf(state, options, props.source)
  if (props.reference !== undefined) return references[props.reference - 1]
  const used = props.source === undefined ? undefined : state.used[props.source]
  return references.find((each) => used !== undefined && each.key === used) ?? references[0]
}

const lettered = (
  state: CitationView,
  options: CitationOptions,
  props: { source?: string | undefined; reference?: number | undefined },
) =>
  props.reference !== undefined && referencesOf(state, options, props.source).length > 1
    ? getCitationLetter(props.reference)
    : undefined

/** The sources of the open Trigger, the page shown (from 0), and its source. */
export function getCitationPages(state: Pick<CitationView, 'payload' | 'paged' | 'activeTrigger'>) {
  const sources = (state.payload as readonly CitationSource[] | undefined) ?? NO_SOURCES
  const { paged } = state
  const index =
    paged && state.activeTrigger.is(paged.trigger)
      ? getCitationPage(paged.index, sources.length, 0)
      : 0
  return { sources, index, count: sources.length, source: sources[index] }
}

const numberOf = (options: CitationOptions, id: string | undefined) =>
  id === undefined ? undefined : getCitationNumber(sourcesOf(options), id)

const entryHref = (options: CitationOptions, id: string | undefined) => {
  const number = numberOf(options, id)
  return number !== undefined && options.baseId
    ? `#${getCitationEntryId(options.baseId, number)}`
    : undefined
}

const resolved = (options: CitationOptions, ids: Ids | undefined) =>
  getCitedSources(sourcesOf(options), ids ?? [])

/** The text a marker shows while no source has its id. */
export const CITATION_UNRESOLVED_TEXT = '?'
/** The text of a BackLink that is the only one of its entry. */
export const CITATION_BACK_LINK_TEXT = '↩'

/** The text a part renders when it is given no children. */
export function getCitationText(
  part: 'trigger' | 'noteRef' | 'title' | 'listLink' | 'backLink',
  state: object,
  options: object,
  props: object = {},
): string {
  const view = state as CitationView
  const given = options as CitationOptions
  const own = props as { sources?: Ids; source?: string; reference?: number }
  switch (part) {
    case 'trigger':
    case 'noteRef': {
      const cited = resolved(given, part === 'trigger' ? own.sources : own.source)
      if (cited.length === 0) return CITATION_UNRESOLVED_TEXT
      return formatCitationNumbers(cited.map((source) => numberOf(given, source.id)!))
    }
    case 'title': {
      const number = numberOf(given, getCitationPages(view).source?.id)
      return number === undefined ? '' : formatCitationLabel(labelsOf(given).title, { number })
    }
    case 'listLink':
      return labelsOf(given).listLink
    default:
      return lettered(view, given, own) ?? CITATION_BACK_LINK_TEXT
  }
}

/** The element a Trigger renders: a button, or text while none of its sources is known. */
export const getCitationTriggerTag = (options: object, props: { sources?: Ids | undefined }) =>
  resolved(options as CitationOptions, props.sources).length > 0 ? 'button' : 'span'

const HOVER = { openOnHover: true, delay: 300, closeDelay: 100 }
/** Popover reads a Trigger's props as given and takes its own hover defaults for the ones left out. */
const withHoverDefaults = (props: Props): Props =>
  Object.create(
    props,
    mapValues(
      Object.fromEntries(Object.entries(HOVER).filter(([name]) => props[name] === undefined)),
      (value) => ({ value }),
    ),
  )

type CitationContext = Pick<Context<any, any>, 'options' | 'state' | 'instance' | 'own'> & {
  set(key: string, value: unknown): void
}

function createCitationRuntime(runtime: PopoverRuntime, context: CitationContext) {
  const { store } = runtime
  const { instance } = context
  const options = () => context.options as unknown as CitationOptions
  const state = () => context.state as unknown as CitationView
  const isOpen = () => store.select('open') as boolean
  const set = (key: string, value: unknown) => {
    if (!instance.destroyed) context.set(key, value)
  }
  const markers = new Map<string, HTMLElement>()
  const entries = new Map<string, HTMLElement>()
  // Following a link out of the popup closes it, and the focus goes where the link does.
  let leaving = false
  let wasOpen = isOpen()
  let pagedTrigger = store.select('activeTriggerId')
  store.subscribe(() => {
    const open = isOpen()
    const trigger = store.select('activeTriggerId')
    if ((open && !wasOpen) || trigger !== pagedTrigger) {
      set('paged', null)
    }
    if (open && !wasOpen) leaving = false
    wasOpen = open
    pagedTrigger = trigger
  })

  const elementsRef = { current: [] as (HTMLElement | null)[] }
  const list = new CompositeListController({
    getElementsRef: () => elementsRef,
    onMapChange(map) {
      const next = [...map.values()].sort((a, b) => a.index - b.index).map((each) => each.marker)
      const { triggerId, defaultTriggerId } = options()
      if (
        !state().markers?.length &&
        isOpen() &&
        store.state.openChangeReason === null &&
        (triggerId ?? defaultTriggerId) == null
      ) {
        // The runtime took the marker bound first, which is not the first of the text in Solid's hydration.
        const first = next.find(({ key }) => store.context.triggerElements.getById(key))
        if (first) runtime.placeAtTrigger(first.key)
      }
      set('markers', next)
    },
    requestFlush: () =>
      queueMicrotask(() => {
        if (!instance.destroyed) list.flushIfDirty()
      }),
  })
  list.mount()

  /** Calls `fn` now and when the part's props or the Root's sources change. */
  function follow(part: PopoverPart, fn: () => void) {
    const stopProps = part.watchProps?.(fn)
    const stopSources = instance.watch((tracker) => {
      void (instance.view(tracker).options as unknown as CitationOptions).sources
      fn()
    })
    return () => {
      stopProps?.()
      stopSources()
    }
  }

  function warnUnknown(part: PopoverPart, ids: () => Ids | undefined) {
    if (process.env.NODE_ENV === 'production') return undefined
    let live = true
    const stop = follow(part, () =>
      queueMicrotask(() => {
        if (!live || instance.destroyed) return
        for (const id of [ids() ?? []].flat()) {
          if (numberOf(options(), id) === undefined) warn(getCitationUnknownSourceWarning(id))
        }
      }),
    )
    return () => {
      live = false
      stop()
    }
  }

  function bindMarker(element: HTMLElement, part: PopoverPart, ids: () => Ids | undefined) {
    let bound: CitationMarker | undefined
    const drop = () => {
      if (bound && markers.get(bound.key) === element) markers.delete(bound.key)
    }
    const sync = () => {
      const { key, id, occurrence } = part.props
      const next: CitationMarker = { key, id, occurrence, sources: ids() ?? [] }
      if (
        bound?.key === key &&
        bound?.id === id &&
        bound?.occurrence === occurrence &&
        sameIds(bound!.sources, next.sources)
      ) {
        return
      }
      drop()
      bound = next
      markers.set(key, element)
      list.register(element, {
        metadata: { marker: next },
        index: null,
        label: null,
        textRef: undefined,
      })
    }
    sync()
    const stopProps = part.watchProps?.(sync)
    const stopWarning = warnUnknown(part, ids)
    return () => {
      stopProps?.()
      stopWarning?.()
      drop()
      list.unregister(element)
    }
  }

  function closeWithoutTrigger(key: string) {
    // Deferred, so a renderer that binds the same marker again in this task keeps the popup open.
    queueMicrotask(() => {
      if (
        !instance.destroyed &&
        isOpen() &&
        store.select('activeTriggerId') === key &&
        !store.context.triggerElements.getById(key)
      ) {
        runtime.setOpen(false, createChangeEventDetails(REASONS.missing) as never)
      }
    })
  }

  /** Firefox leaves a caret in a focused target it scrolled to, and the next Tab goes to the wrong link. */
  function dropCaret(this: Window) {
    const selection = this.getSelection()
    if (selection?.isCollapsed) selection.removeAllRanges()
  }
  let stopFollowed: (() => void) | undefined
  // The pair last navigated between is marked until the next navigation or a press outside it.
  let stopPair: (() => void) | undefined
  function clearPair() {
    stopPair?.()
    stopPair = undefined
    set('activeMarker', null)
    set('activeEntry', null)
  }
  function markPair(marker: string | undefined, source: string, element: Element) {
    clearPair()
    set('activeMarker', marker ?? null)
    set('activeEntry', source)
    const doc = ownerDocument(element)
    const press = (event: Event) => {
      const target = getTarget(event) as Element | null
      const pair = [marker === undefined ? undefined : markers.get(marker), entries.get(source)]
      if (!pair.some((each) => each && contains(each, target))) instance.batch(clearPair)
    }
    doc.addEventListener('pointerdown', press, true)
    stopPair = () => doc.removeEventListener('pointerdown', press, true)
  }

  function navigate(
    type: CitationNavigateDetails['type'],
    source: string | undefined,
    marker: string | undefined,
    event: Event,
  ) {
    if (
      source === undefined ||
      numberOf(options(), source) === undefined ||
      event.defaultPrevented ||
      isModifiedClick(event as MouseEvent)
    ) {
      return
    }
    const target =
      type === 'back' ? marker !== undefined && markers.get(marker) : entries.get(source)
    options().onNavigate?.({
      type,
      source,
      reason: REASONS.linkPress,
      event,
      target: target || undefined,
    })
    // Without a target the click is left to the browser, which follows the `href`.
    if (event.defaultPrevented || !target) return
    if (type === 'list') {
      leaving = true
      const details = createChangeEventDetails(REASONS.linkPress, event)
      runtime.setOpen(false, details as never)
      if (details.isCanceled) leaving = false
    }
    if (marker !== undefined) set('used', { ...state().used, [source]: marker })
    markPair(marker, source, target)
    focusWithTabIndex(target)
    target.scrollIntoView?.({ block: 'start', inline: 'nearest' })
    const view = ownerWindow(target)
    stopFollowed?.()
    stopFollowed = () => view.removeEventListener('hashchange', dropCaret)
    view.addEventListener('hashchange', dropCaret, { once: true })
  }

  context.own(() => {
    stopPair?.()
    stopPair = undefined
    stopFollowed?.()
    list.dispose()
  })

  return Object.assign(Object.create(runtime) as PopoverRuntime, {
    navigate,
    /** The pager: `step` pages on, and nothing at a bound. */
    page(step: number) {
      const { index, count } = getCitationPages(state())
      const next = getCitationPage(index, count, step)
      if (next !== index) {
        set('paged', { trigger: store.select('activeTriggerId') ?? null, index: next })
      }
    },
    /** A press on the marker a hover gave the open popup to: it stays, and gets the focus. */
    takeFromHover(key: string | undefined, event: Event, element: Element) {
      if (
        !isOpen() ||
        store.state.openChangeReason !== REASONS.triggerHover ||
        store.select('activeTriggerId') !== key
      ) {
        return false
      }
      runtime.setOpen(true, createChangeEventDetails(REASONS.triggerPress, event, element) as never)
      return true
    },
    bindCitationTrigger(element: HTMLElement, part: PopoverPart): Cleanup {
      let payload: readonly CitationSource[] = NO_SOURCES
      const read = () => {
        const next = resolved(options(), part.props.sources)
        const same =
          next.length === payload.length && next.every((source, index) => source === payload[index])
        if (!same) payload = next
        return payload
      }
      const view: PopoverPart = {
        get props() {
          return Object.create(withHoverDefaults(part.props), { payload: { value: read() } })
        },
        watchProps: (fn) => follow(part, fn),
      }
      let release: (() => void) | undefined
      const unbind = () => {
        if (!release) return
        const { key } = part.props
        release()
        release = undefined
        closeWithoutTrigger(key)
      }
      const stop = follow(part, () => {
        if (read().length === 0) unbind()
        else release ??= runtime.bindTrigger(element, view)
      })
      const stopMarker = bindMarker(element, part, () => part.props.sources)
      return () => {
        stopMarker()
        stop()
        unbind()
      }
    },
    bindNoteRef: (element: HTMLElement, part: PopoverPart): Cleanup =>
      bindMarker(element, part, () => part.props.source),
    bindEntry(element: HTMLElement, part: PopoverPart): Cleanup {
      let bound: string | undefined
      const drop = () => {
        if (bound !== undefined && entries.get(bound) === element) entries.delete(bound)
      }
      const sync = () => {
        drop()
        bound = part.props.source as string
        entries.set(bound, element)
      }
      sync()
      const stopProps = part.watchProps?.(sync)
      const stopWarning = warnUnknown(part, () => part.props.source)
      return () => {
        stopProps?.()
        stopWarning?.()
        drop()
      }
    },
    bindCitationPopup: (element: HTMLElement, part: PopoverPart): Cleanup =>
      runtime.bindPopup(element, {
        get props() {
          const { props } = part
          // A renderer's props may be non-enumerable getters (Solid): a spread would drop them.
          return Object.create(props, {
            initialFocus: { value: withInitialFocus(props.initialFocus, () => element) },
            finalFocus: { value: leaving ? false : props.finalFocus },
            refocusOnTriggerPress: { value: true },
          })
        },
        watchProps: part.watchProps && ((fn) => part.watchProps!(fn)),
      }),
    /** Writes the position once the pager moved: empty on open, so the open announces nothing. */
    watchStatus: (element: Element): Cleanup =>
      instance.watch((tracker) => {
        const view = instance.view(tracker)
        const current = view.state as unknown as CitationView
        const { index, count } = getCitationPages(current)
        const moved = current.paged !== null && current.activeTrigger.is(current.paged.trigger)
        const text = moved
          ? formatCitationLabel(labelsOf(view.options as unknown as CitationOptions).status, {
              index: index + 1,
              count,
            })
          : ''
        if (element.textContent !== text) element.textContent = text
      }),
  })
}

type CitationRuntime = ReturnType<typeof createCitationRuntime>
const runtimeOf = (api: unknown) => api as CitationRuntime
const made = new WeakMap<PopoverRuntime, CitationRuntime>()

type MarkerProps = {
  key: string
  id?: string | undefined
  sources?: Ids | undefined
  source?: string | undefined
  occurrence?: number | undefined
}

const partKey = /* @__PURE__ */ opt.value<unknown>({ internal: true })
const markerProps = {
  key: /* @__PURE__ */ opt.id({ internal: true }),
  id: /* @__PURE__ */ opt.id({ internal: true }),
  occurrence: /* @__PURE__ */ opt.number({
    doc: "Which of the markers with this first number it is, from 1, when `references` cites a source\nmore than once. It gives the marker the id its back link names before the page's script runs.",
  }),
}
const labelling = {
  'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
  'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
}
type Labelling = { 'aria-label'?: string | undefined; 'aria-labelledby'?: string | undefined }

/** The author's name, else the label's; an empty label leaves the part to its text. */
const nameOf = (props: Labelling, label: () => string | undefined) =>
  props['aria-label'] ?? (props['aria-labelledby'] ? undefined : label() || undefined)
const labelledBy = (_: unknown, __: unknown, props: Labelling) => props['aria-labelledby']

const markerId = (_: unknown, options: any, props: any) => {
  const { id, occurrence, key: own } = props as MarkerProps
  return markerIdOf(options, {
    id,
    occurrence,
    key: own,
    sources: props.sources ?? props.source ?? [],
  })
}

type AttrFn = (state: any, options: any, props: any) => string | undefined
/** An attribute of Popover's Trigger, left out while the marker is text. */
function whenResolved(entry: unknown): any {
  const known = (options: CitationOptions, props: MarkerProps) =>
    resolved(options, props.sources).length > 0
  if (typeof entry === 'string') {
    return ((_, options, props) => (known(options, props) ? entry : undefined)) as AttrFn
  }
  if (typeof entry === 'function') {
    return ((state, options, props) =>
      known(options, props) ? (entry as AttrFn)(state, options, props) : undefined) as AttrFn
  }
  const reference = entry as { when(state: any, options: any, props: any): boolean }
  return {
    ...reference,
    when: (state: any, options: any, props: any) =>
      known(options, props) && reference.when(state, options, props),
  }
}

const mapValues = (record: Props, fn: (value: any) => any): Props =>
  Object.fromEntries(Object.entries(record).map(([name, value]) => [name, fn(value)]))

/** Previous and Next: absent with one source, and focusable at their bound. */
function pagerSlot(label: 'previous' | 'next', step: number) {
  const atBound = (state: any) => {
    const { index, count } = getCitationPages(state)
    return getCitationPage(index, count, step) === index
  }
  const { type, role } = buttonAttrs
  return {
    props: {
      nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
      ...labelling,
    },
    attrs: {
      type: type as AttrFn,
      role: role as AttrFn,
      tabindex: '0',
      'aria-label': ((_, options, props) =>
        nameOf(props, () => labelsOf(options)[label])) as AttrFn,
      'aria-labelledby': labelledBy as AttrFn,
      'aria-disabled': ((state) => (atBound(state) ? 'true' : undefined)) as AttrFn,
      'data-disabled': ((state) => on(atBound(state))) as AttrFn,
    },
    present: (state: any) => getCitationPages(state).count > 1,
    instant: true,
    press: (part: { api: unknown }) => runtimeOf(part.api).page(step),
    state: (state: any) => ({ disabled: atBound(state) }),
  }
}

/**
 * Citation as a primitive on Popover's: numbered markers in running text, one popup that shows the
 * sources of the marker that opened it a page at a time, and a source list that links to the text
 * and back. Numbers, names, ids and `href`s are a function of `sources`, `references` and the
 * root's id, so the server renders them; a Trigger opens the popup and a NoteRef is a plain link.
 */
export const citationPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'citation',
  options: citationOptions,
  uses: [{ name: 'popup', capability: { name: 'popup', slots: ['portal'], portal: 'portal' } }],
  state: (options) => ({
    ...popoverState(options as never),
    paged: null as CitationView['paged'],
    markers: null as CitationView['markers'],
    used: {} as CitationView['used'],
    activeMarker: keyed<string | null>(null),
    activeEntry: keyed<string | null>(null),
  }),
  api: (context) => {
    const runtime = popoverPrimitive.definition.api!(context as never) as unknown as PopoverRuntime
    let citation = made.get(runtime)
    if (!citation) {
      citation = createCitationRuntime(runtime, context as unknown as CitationContext)
      made.set(runtime, citation)
    }
    return citation
  },
  slots: (slot) => {
    const base = (
      popoverPrimitive.definition.slots as unknown as (builder: unknown) => Record<string, Props>
    )(slot)
    const { trigger, popup } = base
    const { payload: _payload, handle: _handle, key: _key, ...triggerProps } = trigger.props
    const { 'aria-describedby': _description, 'aria-modal': _modal, ...popupAttrs } = popup.attrs
    const known = (options: any, props: any) => resolved(options, props.sources).length
    return {
      trigger: slot({
        props: {
          ...(triggerProps as Pick<
            typeof popoverPrimitive.slots.trigger.props,
            'disabled' | 'nativeButton'
          >),
          ...markerProps,
          sources: /* @__PURE__ */ opt.value<Ids>({
            required: true,
            doc: 'The id of the source it cites, or a list of ids.',
          }),
          openOnHover: /* @__PURE__ */ opt.boolean({
            default: HOVER.openOnHover,
            doc: 'Whether the popup also opens when a mouse rests on the marker.',
          }),
          delay: /* @__PURE__ */ opt.number({
            default: HOVER.delay,
            doc: 'How long to wait before the popup may be opened on hover. Specified in milliseconds.\n\nRequires the `openOnHover` prop.',
          }),
          closeDelay: /* @__PURE__ */ opt.number({
            default: HOVER.closeDelay,
            doc: 'How long to wait before closing the popup that was opened on hover.\nSpecified in milliseconds.\n\nRequires the `openOnHover` prop.',
          }),
          ...labelling,
        },
        attrs: {
          ...(mapValues(trigger.attrs, whenResolved) as Record<string, AttrFn>),
          id: markerId,
          'aria-label': (_, options, props) =>
            nameOf(props, () => {
              const cited = resolved(options as never, props.sources)
              const [first] = cited
              if (!first) return undefined
              const labels = labelsOf(options as never)
              return cited.length === 1
                ? formatCitationLabel(labels.trigger, {
                    number: numberOf(options as never, first.id)!,
                    title: first.title,
                  })
                : formatCitationLabel(labels.triggerMany, {
                    numbers: getCitationText('trigger', {}, options, props),
                  })
            }),
          'aria-labelledby': labelledBy,
          'data-count': (_, options, props) => String(known(options, props)),
          'data-unresolved': (_, options, props) => on(known(options, props) === 0),
        },
        on: mapValues(trigger.on, (handler) => (event: Event, part: Props) => {
          if (known(part.options, part.props) === 0) return
          handler(event, Object.create(part, { props: { value: withHoverDefaults(part.props) } }))
        }) as {},
        press(part, event) {
          if (known(part.options, part.props) === 0) return
          if (!runtimeOf(part.api).takeFromHover(part.props.key, event, part.el)) {
            trigger.press(part, event)
          }
        },
        bind: (el, part) => runtimeOf(part.api).bindCitationTrigger(el as HTMLElement, part),
        state: (state, options, props) => ({
          ...(trigger.state(state, options, props) as { disabled: boolean; open: boolean }),
          count: known(options, props),
          unresolved: known(options, props) === 0,
        }),
      }),
      noteRef: slot({
        props: {
          ...markerProps,
          source: /* @__PURE__ */ opt.string({
            required: true,
            doc: 'The id of the source or note it refers to.',
          }),
          ...labelling,
        },
        attrs: {
          id: markerId,
          href: (_, options, props) => entryHref(options as never, props.source),
          'aria-label': (_, options, props) =>
            nameOf(props, () => {
              const number = numberOf(options as never, props.source)
              return number === undefined
                ? undefined
                : formatCitationLabel(labelsOf(options as never).note, { number })
            }),
          'aria-labelledby': labelledBy,
          'data-active': (state, _, props) => on(state.activeMarker.is(props.key)),
          'data-unresolved': (_, options, props) =>
            on(numberOf(options as never, props.source) === undefined),
        },
        on: {
          click: (event, part) =>
            runtimeOf(part.api).navigate('note', part.props.source, part.props.key, event),
        },
        bind: (el, part) => runtimeOf(part.api).bindNoteRef(el as HTMLElement, part),
        state: (state, options, props) => ({
          active: state.activeMarker.is(props.key),
          unresolved: numberOf(options as never, props.source) === undefined,
        }),
      }),
      portal: base.portal,
      positioner: base.positioner,
      popup: slot({
        ...popup,
        attrs: popupAttrs as Record<string, AttrFn>,
        bind: (el, part) => runtimeOf(part.api).bindCitationPopup(el as HTMLElement, part),
        state: (state, options, props) => {
          const { index, count } = getCitationPages(state)
          return { ...popup.state(state, options, props), index: count && index + 1, count }
        },
      }),
      arrow: base.arrow,
      viewport: base.viewport,
      close: base.close,
      title: slot({}),
      page: slot({
        props: {
          key: partKey,
          source: /* @__PURE__ */ opt.string({
            required: true,
            doc: 'The id of the source the page shows. It renders while the open marker cites it.',
          }),
        },
        attrs: {
          hidden: (state, _, props) => on(getCitationPages(state).source?.id !== props.source),
          'data-active': (state, _, props) =>
            on(getCitationPages(state).source?.id === props.source),
        },
        present: (state, _, props) =>
          getCitationPages(state).sources.some((source) => source.id === props.source),
        instant: true,
        state: (state, _, props) => ({
          active: getCitationPages(state).source?.id === props.source,
        }),
      }),
      previous: slot(pagerSlot('previous', -1)),
      next: slot(pagerSlot('next', 1)),
      status: slot({
        attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
        bind: (el, part) => runtimeOf(part.api).watchStatus(el),
      }),
      listLink: slot({
        attrs: {
          href: (state, options) => entryHref(options as never, getCitationPages(state).source?.id),
        },
        on: {
          click: (event, part) =>
            runtimeOf(part.api).navigate(
              'list',
              getCitationPages(part.state).source?.id,
              part.state.activeTrigger.value ?? undefined,
              event,
            ),
        },
      }),
      list: slot({}),
      listItem: slot({
        props: {
          key: partKey,
          source: /* @__PURE__ */ opt.string({
            required: true,
            doc: 'The id of the source the entry describes.',
          }),
        },
        attrs: {
          id: (_, options, props) => entryHref(options as never, props.source)?.slice(1),
          value: (_, options, props) => numberOf(options as never, props.source)?.toString(),
          tabindex: '-1',
          'data-active': (state, _, props) => on(state.activeEntry.is(props.source)),
        },
        bind: (el, part) => runtimeOf(part.api).bindEntry(el as HTMLElement, part),
        state: (state, options, props) => ({
          active: state.activeEntry.is(props.source),
          number: numberOf(options as never, props.source),
          references: referencesOf(state, options as never, props.source).length,
        }),
      }),
      backLink: slot({
        props: {
          key: partKey,
          source: /* @__PURE__ */ opt.string({ internal: true }),
          reference: /* @__PURE__ */ opt.number({
            doc: 'Which of the markers that cite the source it goes to, from 1. It renders nothing while there\nis no such marker. Without it the link goes to the marker last used, else to the first.',
          }),
          ...labelling,
        },
        attrs: {
          href: (state, options, props) => {
            const reference = backReference(state, options as never, props)
            return reference && `#${reference.id}`
          },
          'aria-label': (state, options, props) =>
            nameOf(props, () => {
              const labels = labelsOf(options as never)
              const letter = lettered(state, options as never, props)
              return letter === undefined
                ? labels.backLink
                : formatCitationLabel(labels.backLinkNth, { letter })
            }),
          'aria-labelledby': labelledBy,
        },
        present: (state, options, props) =>
          backReference(state, options as never, props) !== undefined,
        instant: true,
        on: {
          click: (event, part) =>
            runtimeOf(part.api).navigate(
              'back',
              part.props.source,
              backReference(part.state, part.options as never, part.props)?.key,
              event,
            ),
        },
      }),
    }
  },
})

/** The element each part renders as; a Trigger is a `span` while `getCitationTriggerTag` says so. */
export const citationTags = {
  trigger: popoverTags.trigger,
  noteRef: 'a',
  portal: popoverTags.portal,
  positioner: popoverTags.positioner,
  popup: popoverTags.popup,
  arrow: popoverTags.arrow,
  viewport: popoverTags.viewport,
  close: popoverTags.close,
  title: popoverTags.title,
  page: 'div',
  previous: 'button',
  next: 'button',
  status: 'div',
  listLink: 'a',
  list: 'ol',
  listItem: 'li',
  backLink: 'a',
} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const citationDocs = /* @__PURE__ */ createCitationDocs()

function createCitationDocs() {
  const popover = popoverDocs.parts as Record<string, Props>
  // The parts Popover also has keep its text, which speaks of a popover.
  const shared = (part: string, description: string): Props => ({
    ...JSON.parse(JSON.stringify(popover[part]).replaceAll('popover', 'popup')),
    export: `Citation${part}`,
    description,
  })
  const { payload: _payload, handle: _handle, ...triggerProps } = popover.Trigger.props
  const { modal: _modal, handle: _root, announce: _note, ...rootProps } = popover.Root.props
  const renamed = (props: Props): Props =>
    JSON.parse(
      JSON.stringify(props)
        .replaceAll('PopoverRoot', 'CitationRoot')
        .replaceAll('popover', 'popup'),
    )
  const nativeButton = popover.Close.props.nativeButton
  const unresolved = 'Present while no source of the Root has the id.'
  return {
    component: 'Citation',
    source: 'packages/ui-dom/src/citation.ts',
    parts: {
      Root: {
        export: 'CitationRoot',
        description:
          "Numbers the sources and groups the markers, the popup and the source list.\nDoesn't render its own HTML element.",
        options: true,
        bare: true,
        attributes: {},
        props: {
          ...renamed(rootProps),
          sources: { type: 'CitationSource[]' },
          references: { type: '(string | string[] | CitationReference)[]' },
          labels: { type: 'Partial<CitationLabels>' },
          onNavigate: { type: '((details: CitationNavigateDetails) => void)' },
          children: {
            type: 'React.ReactNode | PayloadChildRenderFunction<CitationSource[]>',
            default: null,
            required: false,
            description:
              'The text, the popup and the list.\nThis can be a regular React node or a render function that receives the sources of the open marker as `payload`.',
          },
        },
      },
      Trigger: {
        slot: 'trigger',
        export: 'CitationTrigger',
        description:
          'A marker in the text that opens the popup with its sources. Its text is their numbers unless\nit has children.\nRenders a `<button>` element, or a `<span>` while none of its sources is known.',
        attributes: {
          'data-popup-open': 'Present when the popup of this marker is open.',
          'data-pressed': 'Present when the marker is pressed.',
          'data-disabled': 'Present when the marker is disabled.',
          'data-count': 'The number of sources the marker cites.',
          'data-unresolved': unresolved,
        },
        internal: ['data-base-ui-click-trigger'],
        accepted: ['disabled'],
        omit: ['disabled'],
        props: {
          nativeButton: renamed(triggerProps).nativeButton,
          sources: { type: 'string | string[]' },
          id: renamed(triggerProps).id,
        },
      },
      NoteRef: {
        slot: 'noteRef',
        export: 'CitationNoteRef',
        description:
          'A footnote marker: a link to the entry of its source in the list, which works without script.\nIts text is the number unless it has children.\nRenders an `<a>` element.',
        attributes: {
          'data-active': 'Present on the marker last navigated from or to.',
          'data-unresolved': unresolved,
        },
        accepted: ['id'],
      },
      Portal: shared(
        'Portal',
        'A portal element that moves the popup to a different part of the DOM.\nRenders a `<div>` element.',
      ),
      Positioner: shared(
        'Positioner',
        'Positions the popup against the open marker.\nRenders a `<div>` element.',
      ),
      Popup: {
        ...shared(
          'Popup',
          'The dialog that shows the sources of the open marker, named by the Title.\nRenders a `<div>` element.',
        ),
        props: {
          initialFocus: {
            type: popover.Popup.props.initialFocus.type,
            description:
              'Determines the element to focus when the popup is opened by a press or a key.\nBy default, focus moves to the popup itself, so its title is read first.\n\n- `false`: Do not move focus.\n- `true`: Move focus to the popup.\n- `RefObject`: Move focus to the ref element.\n- `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).\n  Return an element to focus, `true` or `null` for the popup, or `false`/`undefined` to do nothing.',
          },
          finalFocus: renamed(popover.Popup.props).finalFocus,
        },
      },
      Arrow: shared(
        'Arrow',
        'An element positioned against the open marker.\nRenders a `<div>` element.',
      ),
      Viewport: shared(
        'Viewport',
        'Animates the content of the popup when another marker takes it over.\nRenders a `<div>` element.',
      ),
      Close: shared('Close', 'A button that closes the popup.\nRenders a `<button>` element.'),
      Title: {
        slot: 'title',
        export: 'CitationTitle',
        description:
          'The heading that names the popup. Its text is the number of the source shown unless it has\nchildren.\nRenders an `<h2>` element.',
        attributes: {},
        accepted: ['id'],
      },
      Page: {
        slot: 'page',
        export: 'CitationPage',
        description:
          'The content of one source, shown when the pager is on it. It renders while the open marker\ncites the source.\nRenders a `<div>` element.',
        attributes: { 'data-active': 'Present on the page shown.' },
      },
      Previous: {
        slot: 'previous',
        export: 'CitationPrevious',
        description:
          'A button that shows the previous source. It renders nothing when the marker has one source.\nRenders a `<button>` element.',
        attributes: { 'data-disabled': 'Present on the first source.' },
        props: { nativeButton },
      },
      Next: {
        slot: 'next',
        export: 'CitationNext',
        description:
          'A button that shows the next source. It renders nothing when the marker has one source.\nRenders a `<button>` element.',
        attributes: { 'data-disabled': 'Present on the last source.' },
        props: { nativeButton },
      },
      Status: {
        slot: 'status',
        export: 'CitationStatus',
        description:
          'A live region that announces the position after each page change. It is empty until the first.\nRenders a `<div>` element.',
        attributes: {},
      },
      ListLink: {
        slot: 'listLink',
        export: 'CitationListLink',
        description:
          'A link from the popup to the entry of the source shown. It closes the popup and moves the\nfocus to the entry.\nRenders an `<a>` element.',
        attributes: {},
      },
      List: {
        slot: 'list',
        export: 'CitationList',
        description: 'The list of the sources.\nRenders an `<ol>` element.',
        attributes: {},
      },
      ListItem: {
        slot: 'listItem',
        export: 'CitationListItem',
        description:
          'The entry of a source, with its number as `value` and the id the markers link to.\nRenders an `<li>` element.',
        attributes: { 'data-active': 'Present on the entry last navigated from or to.' },
      },
      BackLink: {
        slot: 'backLink',
        export: 'CitationBackLink',
        description:
          'A link from an entry back to a marker in the text. It renders nothing while no marker cites\nthe source.\nRenders an `<a>` element.',
        attributes: {},
      },
    },
  }
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const citationSamples = {
  references: [undefined, ['alpha', ['alpha', 'beta'], 'beta']],
}

export const citationTree: PartTree = {
  component: 'Citation',
  root: {
    part: 'Root',
    options: true,
    props: {
      sources: [
        { id: 'alpha', title: 'Alpha' },
        { id: 'beta', title: 'Beta' },
      ],
    },
    children: [
      { part: 'Trigger', props: { sources: 'alpha', occurrence: 1 } },
      { part: 'Trigger', props: { sources: ['alpha', 'beta'], occurrence: 2 } },
      { part: 'NoteRef', props: { source: 'beta' } },
      {
        part: 'Portal',
        when: '!inPlace',
        bind: { keepMounted: 'keepMounted' },
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [
              {
                part: 'Popup',
                children: [
                  { part: 'Arrow' },
                  { part: 'Title' },
                  { part: 'Previous', children: ['<'] },
                  { part: 'Next', children: ['>'] },
                  { part: 'Status' },
                  { part: 'Page', props: { source: 'alpha' }, children: ['Alpha'] },
                  { part: 'Page', props: { source: 'beta' }, children: ['Beta'] },
                  { part: 'ListLink' },
                  { part: 'Close', children: ['Close'] },
                ],
              },
            ],
          },
        ],
      },
      {
        part: 'List',
        children: [
          {
            part: 'ListItem',
            props: { source: 'alpha' },
            children: ['Alpha', { part: 'BackLink' }],
          },
          { part: 'ListItem', props: { source: 'beta' }, children: ['Beta', { part: 'BackLink' }] },
        ],
      },
    ],
  },
}
