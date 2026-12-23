import {
  REASONS,
  SEARCH_HIGHLIGHT_ANNOUNCE_DELAY,
  SEARCH_HIGHLIGHT_DEFAULTS,
  SEARCH_HIGHLIGHT_IGNORE_ATTRIBUTE,
  createGenericEventDetails,
  findTextMatches,
  getSearchHighlightAnnouncement,
  getSearchHighlightCountText,
  getSearchHighlightLabels,
  getSearchHighlightNearest,
  getSearchHighlightOrdinal,
  getSearchHighlightResultsText,
  getSearchHighlightStep,
  getTextMatchContext,
  isSearchHighlightQuery,
} from '@hamur/ui-core'
import type {
  SearchFieldChangeEventDetails,
  SearchFieldSearchEventDetails,
  SearchHighlightCountChangeDetails,
  SearchHighlightIndexChangeReason,
  SearchHighlightLabels,
  SearchHighlightSource,
  SearchHighlightState,
  SearchHighlightStepState,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, PartTree, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import type { BoundRoot } from './bound-root'
import { createTextHighlight } from './highlight-registry'
import type { TextHighlight } from './highlight-registry'
import { LiveStatus } from './live-status'
import { Frame, Timeout } from './popups/timeout'
import { getFolds, revealNode } from './reveal'
import { getOrCreate } from './root-input'
import { getScrollerView, getScrollers, isRangeInView, scrollRangeIntoView } from './scroll-range'
import { searchFieldPrimitive } from './search-field'
import { createTextRange, getTextOffset, walkText } from './text-walk'
import type { WalkedText } from './text-walk'

export interface SearchHighlightActions {
  /** Goes to the next match. */
  next(): void
  /** Goes to the previous match. */
  previous(): void
  /** Goes to a match, from 0. */
  goTo(index: number): void
  /** Searches the Content again, after a change it cannot see: a class, a style. */
  refresh(): void
}

type ActionsRef =
  | ((actions: SearchHighlightActions | null) => void)
  | { current: SearchHighlightActions | null }
  | null
  | undefined

const searchHighlightOptions = /* @__PURE__ */ defineOptions({
  query: /* @__PURE__ */ opt.string({
    controlled: true,
    default: SEARCH_HIGHLIGHT_DEFAULTS.query,
    reasons: [REASONS.none, REASONS.clearPress, REASONS.escapeKey, REASONS.formReset],
    doc: 'The searched text. To render an uncontrolled component, use `defaultQuery` instead.',
  }),
  index: /* @__PURE__ */ opt.number({
    controlled: true,
    default: SEARCH_HIGHLIGHT_DEFAULTS.index,
    reasons: [
      REASONS.imperativeAction,
      REASONS.keyboard,
      REASONS.previousPress,
      REASONS.nextPress,
      REASONS.query,
      REASONS.content,
    ],
    details: /* @__PURE__ */ opt.details<{ range?: Range | undefined }>(),
    doc: 'The current match, from 0; `-1` without one. To render an uncontrolled component, use\n`defaultIndex` instead.',
  }),
  onCountChange: /* @__PURE__ */ opt.callback<
    (count: number, eventDetails: SearchHighlightCountChangeDetails) => void
  >({ doc: 'Event handler called when the number of matches changes.' }),
  caseSensitive: /* @__PURE__ */ opt.boolean({
    default: SEARCH_HIGHLIGHT_DEFAULTS.caseSensitive,
    doc: 'Whether upper and lower case differ.',
  }),
  accentSensitive: /* @__PURE__ */ opt.boolean({
    default: SEARCH_HIGHLIGHT_DEFAULTS.accentSensitive,
    doc: 'Whether a letter with an accent differs from the one without it.',
  }),
  wholeWord: /* @__PURE__ */ opt.boolean({
    default: SEARCH_HIGHLIGHT_DEFAULTS.wholeWord,
    doc: 'Whether only whole words match.',
  }),
  locale: /* @__PURE__ */ opt.string({
    doc: "The language of the content, for its lower case and its words: the document's by default.",
  }),
  minLength: /* @__PURE__ */ opt.number({
    default: SEARCH_HIGHLIGHT_DEFAULTS.minLength,
    doc: 'The number of characters from which the query is searched.',
  }),
  maxMatches: /* @__PURE__ */ opt.number({
    default: SEARCH_HIGHLIGHT_DEFAULTS.maxMatches,
    doc: 'The most matches marked and counted. With more, the count reads "1000+".',
  }),
  loop: /* @__PURE__ */ opt.boolean({
    default: SEARCH_HIGHLIGHT_DEFAULTS.loop,
    doc: 'Whether the first match follows the last one.',
  }),
  scrollInsetBlock: /* @__PURE__ */ opt.number({
    default: SEARCH_HIGHLIGHT_DEFAULTS.scrollInsetBlock,
    doc: 'The space kept clear above and below a match that is scrolled to, for sticky bars, in px.',
  }),
  source: /* @__PURE__ */ opt.value<SearchHighlightSource>({
    doc: 'The data of a windowed list in the Content, so the rows that are not rendered are searched too.\nEach row has its index in `data-index`. Keep the object the same while the data is.',
  }),
  onReveal: /* @__PURE__ */ opt.callback<(element: Element) => void>({
    doc: 'Event handler called on a step with the element that holds the match, before it is scrolled to:\nopen what folds it. Elements with `hidden="until-found"` and `<details>` are open already.',
  }),
  highlightName: /* @__PURE__ */ opt.string({
    default: SEARCH_HIGHLIGHT_DEFAULTS.highlightName,
    doc: 'The name of the highlight, for `::highlight()`. The current match has `-current` after it.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<SearchHighlightLabels>>({
    doc: "The buttons' names, the Count's text and the announcements, in English by default. An empty text\nannounces nothing.",
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({
    doc: 'A ref to imperative actions: `next()`, `previous()`, `goTo(index)` and `refresh()`.',
  }),
})

export type SearchHighlightOptions = ResolvedOptions<typeof searchHighlightOptions> & {
  readonly defaultQuery?: string | undefined
}

export interface SearchHighlightView {
  readonly query: string
  readonly index: number
  readonly count: number
  readonly limited: boolean
  /** Whether the Content has been searched: not on the server. */
  readonly searched: boolean
}

export interface SearchHighlightApi {
  readonly actions: SearchHighlightActions
  /** The bound handlers of the Search part's Root. */
  changeQuery(query: string, details: SearchFieldChangeEventDetails): void
  search(query: string, details: SearchFieldSearchEventDetails): void
  /** A press on Previous (`-1`) or Next (`1`). */
  press(direction: 1 | -1, event: Event, trigger: Element): void
  attachRoot(watchProps?: (fn: () => void) => () => void): () => void
  attachContent(element: Element): () => void
  attachStatus(element: HTMLElement): () => void
}

/** A match of the Content's text, or of a row's while there is a `source`. */
interface Match {
  readonly start: number
  readonly end: number
  readonly row: number
  /** Which match of its row it is. */
  readonly ordinal: number
}

/** A change of the current match that was asked for: by a step, by typing, by changed content. */
interface Request {
  readonly index: number
  readonly kind: 'step' | 'query' | 'content'
}

type StepReason = Exclude<SearchHighlightIndexChangeReason, 'query' | 'content'>

/** The frames a row is waited for after `scrollToIndex`. */
const ROW_FRAMES = 60

const OBSERVED: MutationObserverInit = {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: ['hidden', 'inert', 'open', 'data-index', SEARCH_HIGHLIGHT_IGNORE_ATTRIBUTE],
}

const WALK = { ignoreAttribute: SEARCH_HIGHLIGHT_IGNORE_ATTRIBUTE }

const setRef = (ref: ActionsRef, value: SearchHighlightActions | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

function createSearchHighlightRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
  change(key: string, value: unknown, init: object): boolean
}): SearchHighlightApi & { stop(): void } {
  const { instance } = context
  const state = context.state as SearchHighlightView
  const options = context.options as SearchHighlightOptions
  const status = new LiveStatus()
  const pause = new Timeout()
  const settle = new Timeout()
  const frame = new Frame()
  const mutation = new Frame()

  let attached = false
  let content: Element | null = null
  let observer: MutationObserver | undefined
  let marks: { name: string; all: TextHighlight; current: TextHighlight } | undefined

  let matches: readonly Match[] = []
  /** The Content's text, or the rendered rows' by index. */
  let walked: WalkedText | null = null
  let rows = new Map<number, { element: Element; walked: WalkedText; ranges: Range[] }>()
  let ranges: (Range | undefined)[] = []

  /** What the last search read, to search again only when it changed. */
  let inputs: unknown[] = []
  /** Where the current match was: its node and offset, and a range the browser moves with the DOM. */
  let place: { node: Text; offset: number; range: Range } | undefined
  let placeInRow: { row: number; ordinal: number } | undefined
  /** The index as it was last read: another one that was not asked for is the app's own. */
  let seen = state.index
  let request: Request | undefined
  /** The match whose fold did not open: the next step goes past it. */
  let refused: number | undefined
  let run = 0
  /** Whether the Content changed since it was searched. */
  let dirty = false

  const isSearching = () => isSearchHighlightQuery(state.query, options.minLength)

  const readInputs = () => [
    state.query,
    options.caseSensitive,
    options.accentSensitive,
    options.wholeWord,
    options.locale,
    options.minLength,
    options.maxMatches,
    options.source,
  ]

  const matchOptions = (limit: number) => ({
    caseSensitive: options.caseSensitive,
    accentSensitive: options.accentSensitive,
    wholeWord: options.wholeWord,
    locale:
      options.locale ?? ((content && ownerDocument(content).documentElement.lang) || undefined),
    limit,
  })

  // -------------------------------------------------------------------------------------------
  // The matches and their ranges

  const readRows = () => {
    rows = new Map()
    const { source } = options
    if (!content || !source || !isSearching()) return
    for (const element of content.querySelectorAll('[data-index]')) {
      const outer = element.parentElement?.closest('[data-index]')
      if (outer && contains(content, outer)) continue
      const index = Number(element.getAttribute('data-index'))
      if (!Number.isInteger(index) || index < 0 || index >= source.count || rows.has(index))
        continue
      const text = walkText(element, WALK)
      const found = findTextMatches(text.text, state.query, matchOptions(options.maxMatches))
      rows.set(index, {
        element,
        walked: text,
        ranges: found.flatMap(([start, end]) => createTextRange(text, start, end) ?? []),
      })
    }
  }

  const rangeOf = (index: number): Range | undefined => {
    if (!options.source) return ranges[index]
    const match = matches[index]
    const row = match && rows.get(match.row)
    return row?.ranges[getSearchHighlightOrdinal(match.ordinal, row.ranges.length)]
  }

  const readMatches = () => {
    const { source, maxMatches } = options
    walked = null
    ranges = []
    if (!content || !isSearching()) return { found: [] as Match[], limited: false }
    const found: Match[] = []
    // One more than the cap tells whether it was hit.
    const limit = maxMatches + 1
    if (source) {
      for (let row = 0; row < source.count && found.length < limit; row += 1) {
        const each = findTextMatches(
          source.getText(row),
          state.query,
          matchOptions(limit - found.length),
        )
        each.forEach(([start, end], ordinal) => found.push({ start, end, row, ordinal }))
      }
    } else {
      walked = walkText(content, WALK)
      const each = findTextMatches(walked.text, state.query, matchOptions(limit))
      each.forEach(([start, end], ordinal) => found.push({ start, end, row: 0, ordinal }))
    }
    const limited = found.length > maxMatches
    if (limited) found.length = maxMatches
    if (walked) {
      const text = walked
      ranges = found.map(({ start, end }) => createTextRange(text, start, end) ?? undefined)
    }
    return { found, limited }
  }

  const paint = () => {
    const name = options.highlightName
    if (marks && marks.name !== name) dropMarks()
    if (!content || !attached) return
    if (!marks) {
      const win = ownerWindow(content)
      marks = {
        name,
        all: createTextHighlight(win, name),
        current: createTextHighlight(win, `${name}-current`, 1),
      }
    }
    const current = rangeOf(state.index)
    marks.all.set(
      options.source
        ? Array.from(rows.values()).flatMap((row) => row.ranges)
        : ranges.filter((range) => range !== undefined),
    )
    marks.current.set(current ? [current] : [])
    const node = current?.startContainer
    place =
      current && node?.nodeType === 3
        ? { node: node as Text, offset: current.startOffset, range: current }
        : undefined
    const match = matches[state.index]
    placeInRow = match && { row: match.row, ordinal: match.ordinal }
  }

  const dropMarks = () => {
    marks?.all.dispose()
    marks?.current.dispose()
    marks = undefined
  }

  // -------------------------------------------------------------------------------------------
  // The current match

  /** The first match at or after the top of what the reader sees of the Content. */
  const findVisible = () => {
    if (matches.length === 0 || !content) return -1
    const top = Math.max(
      ...getScrollers(content).map(
        (scroller) => getScrollerView(scroller, options.scrollInsetBlock).top,
      ),
    )
    const isBelow = (element: Element | Range) => {
      if (typeof element.getBoundingClientRect !== 'function') return true
      const rect = element.getBoundingClientRect()
      return rect.bottom > top || rect.top >= top
    }
    if (options.source) {
      const inView = Array.from(rows.entries())
        .filter(([, { element }]) => isBelow(element))
        .map(([row]) => row)
      const first = inView.length > 0 ? Math.min(...inView) : 0
      return Math.max(
        matches.findIndex((match) => match.row >= first),
        0,
      )
    }
    const root = content
    const index = ranges.findIndex((range) => {
      if (!range) return false
      const fold = getFolds(range.startContainer, root).at(-1)
      return isBelow(fold ?? range)
    })
    return Math.max(index, 0)
  }

  /** The current match among the new ones: itself, else the nearest one after it. */
  const findKept = () => {
    if (matches.length === 0) return -1
    if (options.source) {
      const last = placeInRow
      if (!last) return findVisible()
      return getSearchHighlightNearest(
        matches,
        ({ row, ordinal }) => row > last.row || (row === last.row && ordinal >= last.ordinal),
      )
    }
    if (!place || !walked || !content?.contains(place.range.startContainer)) return findVisible()
    const { node, offset, range } = place
    const at = walked.nodes.includes(node)
      ? walked.starts[walked.nodes.indexOf(node)] + offset
      : getTextOffset(walked, range.startContainer, range.startOffset)
    return getSearchHighlightNearest(matches, (match) => match.start >= at)
  }

  /** Asks for another current match. Returns whether it was not canceled. */
  const changeIndex = (
    index: number,
    reason: SearchHighlightIndexChangeReason,
    event?: Event,
    trigger?: Element,
  ) =>
    index === state.index ||
    context.change('index', index, { reason, event, trigger, details: { range: rangeOf(index) } })

  const write = (key: 'count' | 'limited' | 'searched', value: unknown) => context.set(key, value)

  const searchContent = (reason: 'query' | 'content') => {
    const first = !state.searched
    inputs = readInputs()
    dirty = false
    const { found, limited } = readMatches()
    matches = found
    readRows()
    const changed = found.length !== state.count
    const keepsIndex = first && state.index >= 0 && state.index < found.length
    const next = keepsIndex ? state.index : reason === 'query' ? findVisible() : findKept()
    instance.batch(() => {
      write('count', found.length)
      write('limited', limited)
      write('searched', true)
      if (changed) {
        options.onCountChange?.(
          found.length,
          createGenericEventDetails(reason, undefined, {
            limited,
          }) as SearchHighlightCountChangeDetails,
        )
      }
      // A match the reader did not ask for is marked, not scrolled to.
      const kind = first ? 'content' : reason
      if (kind === 'query') refused = undefined
      if (kind === 'query' || next !== state.index) request = { index: next, kind }
      changeIndex(next, reason)
    })
    paint()
    show()
  }

  // -------------------------------------------------------------------------------------------
  // Showing it

  const stopShowing = () => {
    run += 1
    frame.cancel()
    settle.clear()
  }

  const scrollTo = (range: Range) =>
    scrollRangeIntoView(range, { insetBlock: options.scrollInsetBlock })

  /**
   * Scrolls to the match once more when what was opened has grown to its size, unless the reader
   * scrolled since.
   */
  const scrollAfter = (range: Range, folds: readonly Element[]) => {
    scrollTo(range)
    const animations = folds
      .flatMap((fold) => fold.getAnimations?.({ subtree: true }) ?? [])
      .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
    if (animations.length === 0) return
    const current = run
    const read = () => getScrollers(range.startContainer).map((each) => each.scrollTop)
    const places = read()
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (current !== run) return
      const now = rangeOf(state.index)
      if (now && read().every((top, each) => top === places[each])) scrollTo(now)
    })
  }

  /** Runs `fn` once a refused fold has its attribute back: its owner decides in a task, then a frame. */
  const afterReveal = (fn: () => void) => settle.start(0, () => frame.request(fn))

  const revealMatch = (range: Range) => {
    if (!content) return
    const root = content
    const node = range.startContainer
    const folds = revealNode(node, root)
    const { onReveal } = options
    const holder = node.nodeType === 1 ? (node as Element) : node.parentElement
    if (holder) onReveal?.(holder)
    if (folds.length === 0 && !onReveal) {
      refused = undefined
      scrollTo(range)
      return
    }
    afterReveal(() => {
      // The app may have rendered the match again.
      if (options.source) readRows()
      else if (!range.startContainer.isConnected || range.collapsed) searchContent('content')
      const now = rangeOf(state.index)
      if (!now || !content) return
      if (getFolds(now.startContainer, content).length > 0) {
        refused = state.index
        return
      }
      refused = undefined
      scrollAfter(now, folds)
    })
  }

  const withRow = (index: number, fn: (range: Range) => void) => {
    const match = matches[index]
    const { source } = options
    if (!match || !source) return
    const wait = (left: number) => {
      readRows()
      const range = rangeOf(index)
      if (range) {
        paint()
        fn(range)
      } else if (left > 0) frame.request(() => wait(left - 1))
    }
    source.scrollToIndex(match.row)
    frame.request(() => wait(ROW_FRAMES))
  }

  const isInView = (range: Range) => isRangeInView(range, { insetBlock: options.scrollInsetBlock })

  const showMatch = (index: number, kind: 'step' | 'query') => {
    stopShowing()
    const range = rangeOf(index)
    if (kind === 'query') {
      if (range) {
        if (content && getFolds(range.startContainer, content).length === 0) scrollTo(range)
      } else withRow(index, scrollTo)
      return
    }
    if (range && (!options.source || isInView(range))) revealMatch(range)
    else withRow(index, revealMatch)
  }

  /** Shows the current match once it is the one that was asked for, or one the app chose. */
  const show = () => {
    const { index } = state
    const asked = request?.index === index ? request : undefined
    if (!asked && index === seen) return
    request = undefined
    seen = index
    paint()
    if (asked?.kind === 'content') return
    if (asked?.kind === 'step') announceStep(index)
    if (matches[index]) showMatch(index, asked?.kind ?? 'step')
    else stopShowing()
  }

  // -------------------------------------------------------------------------------------------
  // Steps and announcements

  const announceStep = (index: number) => {
    pause.clear()
    const match = matches[index]
    if (!match) return
    const text = options.source ? options.source.getText(match.row) : (walked?.text ?? '')
    status.announce(
      getSearchHighlightAnnouncement(
        options.labels,
        { index, count: state.count, limited: state.limited },
        getTextMatchContext(text, [match.start, match.end]),
      ),
    )
  }

  const announceResults = () =>
    pause.start(SEARCH_HIGHLIGHT_ANNOUNCE_DELAY, () =>
      status.announce(getSearchHighlightResultsText(options.labels, state)),
    )

  /** Reads the Content again; the data of a `source` is the same. */
  const update = () => {
    dirty = false
    mutation.cancel()
    if (options.source) {
      readRows()
      paint()
    } else searchContent('content')
  }

  /** Searches again before a step when the DOM changed in this frame. */
  const catchUp = () => {
    if (observer && (observer.takeRecords().length > 0 || dirty)) update()
    sync()
  }

  const goTo = (index: number, reason: StepReason, event?: Event, trigger?: Element) => {
    if (!Number.isInteger(index) || index < 0 || index >= matches.length) return
    instance.batch(() => {
      request = { index, kind: 'step' }
      if (!changeIndex(index, reason, event, trigger)) {
        request = undefined
        return
      }
      show()
    })
  }

  const isFolded = (index: number) => {
    const range = rangeOf(index)
    return Boolean(range && content && getFolds(range.startContainer, content).length > 0)
  }

  const step = (direction: 1 | -1, reason: StepReason, event?: Event, trigger?: Element) => {
    catchUp()
    const { index } = state
    // Typing leaves the match in its fold: the first step on opens it instead of passing it.
    const next =
      direction === 1 && refused !== index && isFolded(index)
        ? index
        : getSearchHighlightStep(index, matches.length, direction, options.loop)
    goTo(next, reason, event, trigger)
  }

  // -------------------------------------------------------------------------------------------
  // The parts

  /** After each commit of the Root: what the search reads may have changed, and the index. */
  const sync = () => {
    if (!attached || !content) return
    const next = readInputs()
    const queryChanged = next[0] !== inputs[0]
    if (next.some((value, index) => !Object.is(value, inputs[index]))) {
      const onlySource = next.every(
        (value, index) => index === next.length - 1 || Object.is(value, inputs[index]),
      )
      searchContent(onlySource ? 'content' : 'query')
      if (queryChanged) {
        if (isSearching()) announceResults()
        else {
          pause.clear()
          status.clear()
        }
      }
      return
    }
    if (marks && marks.name !== options.highlightName) paint()
    show()
  }

  const start = () => {
    if (!attached || !content || observer) return
    const { MutationObserver: Observer } = ownerWindow(content) as unknown as typeof globalThis
    observer = new Observer(() => {
      dirty = true
      mutation.request(update)
    })
    observer.observe(content, OBSERVED)
    searchContent(state.searched ? 'content' : 'query')
  }

  const halt = () => {
    observer?.disconnect()
    observer = undefined
    mutation.cancel()
    stopShowing()
    dropMarks()
  }

  const actions: SearchHighlightActions = {
    next: () => step(1, REASONS.imperativeAction),
    previous: () => step(-1, REASONS.imperativeAction),
    goTo(index) {
      catchUp()
      goTo(index, REASONS.imperativeAction)
    },
    refresh() {
      if (attached && content) searchContent('content')
    },
  }

  return {
    actions,
    stop() {
      halt()
      pause.clear()
    },
    changeQuery(query, details) {
      context.change('query', query, { reason: details.reason, shared: details })
    },
    search(_, details) {
      const event = details.event as KeyboardEvent
      step(event.shiftKey ? -1 : 1, REASONS.keyboard, event)
    },
    press: (direction, event, trigger) =>
      step(direction, direction === 1 ? REASONS.nextPress : REASONS.previousPress, event, trigger),
    attachRoot(watchProps) {
      attached = true
      start()
      const stopProps = watchProps?.(sync)
      let ref = options.actionsRef
      setRef(ref, actions)
      const stopRef = instance.watch((tracker) => {
        const next = (instance.view(tracker).options as SearchHighlightOptions).actionsRef
        if (next === ref) return
        setRef(ref, null)
        ref = next
        setRef(ref, actions)
      })
      return () => {
        stopProps?.()
        stopRef()
        setRef(ref, null)
        halt()
        pause.clear()
        attached = false
      }
    },
    attachContent(element) {
      content = element
      start()
      return () => {
        if (content !== element) return
        halt()
        content = null
      }
    },
    attachStatus(element) {
      status.setStatusElement(element)
      return () => status.setStatusElement(null)
    },
  }
}

type SearchHighlightRuntime = ReturnType<typeof createSearchHighlightRuntime>

// A renderer that keeps a destroyed instance (StrictMode) builds the api again: the matches stay.
const runtimes = new WeakMap<AnyInstance, SearchHighlightRuntime>()

const on = (flag: unknown) => (flag ? '' : undefined)

const isSearched = (state: SearchHighlightView, options: SearchHighlightOptions) =>
  isSearchHighlightQuery(state.query, options.minLength)

const partState = (
  state: SearchHighlightView,
  options: SearchHighlightOptions,
): SearchHighlightState => ({
  query: state.query,
  index: state.index,
  count: state.count,
  limited: state.limited,
  searching: isSearched(state, options),
})

/** Whether there is no match in `direction`. */
const isStepDisabled = (
  state: SearchHighlightView,
  options: SearchHighlightOptions,
  direction: 1 | -1,
) => getSearchHighlightStep(state.index, state.count, direction, options.loop) === -1

/** The Count's text when the app gives none: empty without a query, and before the search. */
export function searchHighlightCountText(state: unknown, options: unknown) {
  const view = state as SearchHighlightView
  const flags = options as SearchHighlightOptions
  return view.searched && isSearched(view, flags)
    ? getSearchHighlightCountText(flags.labels, view)
    : ''
}

/**
 * The options of the Search Field Root that Search renders: its value is the query, and Enter
 * steps. A renderer spreads them over the part's props (`getBoundOptions`, `bindRoot`).
 */
export const searchHighlightSearch: BoundRoot<typeof searchFieldPrimitive> = (view, api) => {
  const { changeQuery, search } = api as unknown as SearchHighlightApi
  return {
    value: (view.state as unknown as SearchHighlightView).query,
    defaultValue: (view.options as SearchHighlightOptions).defaultQuery ?? '',
    onValueChange: changeQuery,
    onSearch: search,
  }
}

const searchAttrs = {
  'data-searching': (state: SearchHighlightView, options: SearchHighlightOptions) =>
    on(isSearched(state, options)),
  'data-no-results': (state: SearchHighlightView, options: SearchHighlightOptions) =>
    on(state.searched && state.count === 0 && isSearched(state, options)),
}

interface StepProps {
  nativeButton?: boolean | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
}

const stepButton = (slot: 'previous' | 'next', direction: 1 | -1) =>
  pressable({
    slot,
    disabled: (state: SearchHighlightView, options: SearchHighlightOptions) =>
      isStepDisabled(state, options, direction),
    native: (_: unknown, props: StepProps) => props.nativeButton ?? true,
    focusableWhenDisabled: () => true,
  })

const stepProps = () => ({
  nativeButton: opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
  }),
  'aria-label': opt.string({ internal: true }),
  'aria-labelledby': opt.string({ internal: true }),
})

const stepAttrs = (slot: 'previous' | 'next', direction: 1 | -1) => ({
  'aria-label': (_: SearchHighlightView, options: SearchHighlightOptions, props: StepProps) =>
    props['aria-label'] ??
    (props['aria-labelledby'] === undefined
      ? getSearchHighlightLabels(options.labels)[slot]
      : undefined),
  'aria-labelledby': (_: SearchHighlightView, __: SearchHighlightOptions, props: StepProps) =>
    props['aria-labelledby'],
  'aria-disabled': (state: SearchHighlightView, options: SearchHighlightOptions) =>
    isStepDisabled(state, options, direction) ? 'true' : undefined,
  'data-disabled': (state: SearchHighlightView, options: SearchHighlightOptions) =>
    on(isStepDisabled(state, options, direction)),
})

const stepState =
  (direction: 1 | -1) =>
  (state: SearchHighlightView, options: SearchHighlightOptions): SearchHighlightStepState => ({
    ...partState(state, options),
    disabled: isStepDisabled(state, options, direction),
  })

/**
 * SearchHighlight as a primitive: finds a query in the Content, or in the data of a windowed list
 * (`source`), marks the matches with the CSS Custom Highlight API and steps through them. The
 * Content's DOM is never changed but for the folds a step opens. The Search part is another
 * component's Root (`searchHighlightSearch`), so it has no slot here. Nothing is searched before
 * the Root and the Content are bound.
 */
export const searchHighlightPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'search-highlight',
  options: searchHighlightOptions,
  uses: [/* @__PURE__ */ stepButton('previous', -1), /* @__PURE__ */ stepButton('next', 1)],
  state: () => ({ count: 0, limited: false, searched: false }),
  api: (context): SearchHighlightApi => {
    const runtime = getOrCreate(runtimes, context.instance, () =>
      createSearchHighlightRuntime(context as never),
    )
    context.own(runtime.stop)
    return runtime
  },
  slots: (slot) => ({
    root: slot({
      attrs: searchAttrs,
      bind: (_, part) => part.api.attachRoot(part.watchProps && ((fn) => part.watchProps!(fn))),
      state: (state, options) => {
        // Read here, so the Root commits a change of them and the Content is searched again.
        void [
          options.caseSensitive,
          options.accentSensitive,
          options.wholeWord,
          options.locale,
          options.maxMatches,
          options.source,
          options.highlightName,
        ]
        return partState(state, options)
      },
    }),
    content: slot({
      attrs: searchAttrs,
      bind: (el, part) => part.api.attachContent(el),
      state: partState,
    }),
    count: slot({
      attrs: { 'aria-hidden': 'true', ...searchAttrs },
      state: partState,
    }),
    previous: slot({
      props: /* @__PURE__ */ stepProps(),
      attrs: /* @__PURE__ */ stepAttrs('previous', -1),
      press: ({ el, api }, event) => api.press(-1, event, el),
      state: /* @__PURE__ */ stepState(-1),
    }),
    next: slot({
      props: /* @__PURE__ */ stepProps(),
      attrs: /* @__PURE__ */ stepAttrs('next', 1),
      press: ({ el, api }, event) => api.press(1, event, el),
      state: /* @__PURE__ */ stepState(1),
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>),
      },
      bind: (el, part) => part.api.attachStatus(el as HTMLElement),
    }),
  }),
})

/**
 * The element each part renders as; the `status` is rendered by the Root, as its last child, and
 * Search is Search Field's Root.
 */
export const searchHighlightTags = {
  root: 'div',
  content: 'div',
  count: 'div',
  previous: 'button',
  next: 'button',
  status: 'div',
} as const

const SEARCH_ATTRIBUTES = {
  'data-searching': 'Present while the query is long enough to be searched.',
  'data-no-results': 'Present while the query is searched and nothing matches.',
}

const STEP_ATTRIBUTES = { 'data-disabled': 'Present while there is no match to go to.' }

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const searchHighlightDocs = {
  component: 'SearchHighlight',
  source: 'packages/ui-dom/src/search-highlight.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'SearchHighlightRoot',
      description:
        'Finds a text in the Content, marks its matches and moves between them.\nRenders a `<div>` element, with the status region as its last child.',
      options: true,
      props: {
        onCountChange: {
          type: '((count: number, eventDetails: SearchHighlightCountChangeDetails) => void)',
        },
        source: { type: 'SearchHighlightSource' },
        labels: { type: 'Partial<SearchHighlightLabels>' },
        actionsRef: { type: 'React.RefObject<SearchHighlightRootActions | null>' },
      },
      attributes: SEARCH_ATTRIBUTES,
    },
    Search: {
      slot: 'root',
      primitive: searchFieldPrimitive,
      export: 'SearchHighlightSearch',
      description:
        'A Search Field whose value is the query: put its Input, Icon and Clear inside. Enter goes to\nthe next match and Shift+Enter to the previous one.\nRenders a `<div>` element.',
      options: true,
      omit: ['value', 'defaultValue', 'onValueChange', 'onSearch'],
      attributes: {
        'data-filled': 'Present while the query is not empty.',
        'data-disabled': 'Present while the search field is disabled.',
        'data-loading': 'Present while the application is loading results.',
        'data-readonly': 'Present while the search field is read-only.',
      },
    },
    Content: {
      slot: 'content',
      export: 'SearchHighlightContent',
      description:
        'The region that is searched. Its elements are not changed; an element with\n`data-search-highlight-ignore` is left out.\nRenders a `<div>` element.',
      attributes: SEARCH_ATTRIBUTES,
    },
    Count: {
      slot: 'count',
      export: 'SearchHighlightCount',
      description:
        'The position of the current match and the number of matches, hidden from assistive technology,\nwhich gets them from the status region.\nRenders a `<div>` element.',
      attributes: SEARCH_ATTRIBUTES,
    },
    Previous: {
      slot: 'previous',
      export: 'SearchHighlightPrevious',
      description: 'Goes to the previous match.\nRenders a `<button>` element.',
      attributes: STEP_ATTRIBUTES,
    },
    Next: {
      slot: 'next',
      export: 'SearchHighlightNext',
      description: 'Goes to the next match.\nRenders a `<button>` element.',
      attributes: STEP_ATTRIBUTES,
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const searchHighlightSamples = {
  query: ['', 'Saved'],
  defaultQuery: [undefined, 'Saved'],
  index: [-1, 0],
  defaultIndex: [undefined, 0],
}

export const searchHighlightTree: PartTree = {
  component: 'SearchHighlight',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'Search',
        children: [{ part: 'SearchField.Input', props: { 'aria-label': 'Find' } }],
      },
      { part: 'Count' },
      { part: 'Previous', children: ['Previous'] },
      { part: 'Next', children: ['Next'] },
      { part: 'Content', children: ['Saved addresses'] },
    ],
  },
}
