import { NOOP } from '@hamur/ui-utils/empty'
import { platform } from '@hamur/ui-utils/platform'
import { stringifyLocale } from '@hamur/ui-utils/stringifyLocale'
import { createChangeEventDetails, REASONS, Store } from '@hamur/ui-core'
import type { ChangeEventDetails } from '@hamur/ui-core'
import type { RefLike } from './types'

/**
 * The framework-agnostic part of the filter that `Menu.FilterProvider` adds to a menu: the store
 * of visible items, the item registry, the matching run, the query kept while the popup closes,
 * and the focus handoff to the input. Ported from `tests/ui-upstream/react/src/filter-dropdown`.
 */

export type FilterDropdownState = {
  visibleItemIds: ReadonlySet<symbol> | null
  registeredItemCount: number
}

export const filterDropdownSelectors = {
  // A null `visibleItemIds` means no query, so fall back to whether anything registered.
  isEmpty: (state: FilterDropdownState) =>
    state.visibleItemIds === null
      ? state.registeredItemCount === 0
      : state.visibleItemIds.size === 0,
  isItemVisible: (state: FilterDropdownState, id: symbol) =>
    state.visibleItemIds === null || state.visibleItemIds.has(id),
}

/** Whether the query filtered out every item of a group (`items` maps an id to "retained"). */
export function isFilterGroupHidden(
  state: FilterDropdownState,
  items: ReadonlyMap<symbol, boolean>,
) {
  // A group with no members hasn't been filtered out, it hasn't registered yet.
  if (state.visibleItemIds === null || items.size === 0) {
    return false
  }
  for (const [id, retained] of items) {
    if (retained || state.visibleItemIds.has(id)) {
      return false
    }
  }
  return true
}

export class FilterDropdownStore extends Store<FilterDropdownState> {
  constructor() {
    super({ visibleItemIds: null, registeredItemCount: 0 })
  }
}

export interface FilterDropdownItemRegistration {
  getText: () => string | undefined
}

export type FilterDropdownFilter = (text: string, query: string) => boolean

export type FilterDropdownChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.clearPress
  | typeof REASONS.popupClose

export type FilterDropdownChangeEventDetails = ChangeEventDetails<FilterDropdownChangeEventReason>

/**
 * Stand-in for an item whose owning dropdown is absent, such as a filterable submenu's trigger
 * inside a plain parent menu. Nothing registers and every item stays visible.
 */
export const DETACHED_FILTER_OWNER = {
  registerItem: (_id: symbol, _registration: FilterDropdownItemRegistration) => NOOP,
  store: new FilterDropdownStore(),
}

// Filter

const filterCache = new Map<string, FilterDropdownFilter>()

/**
 * The default item filter: the item contains the query, ignoring case, accents and punctuation.
 * Port of `getFilter({ locale }).contains` for strings.
 */
export function getContainsFilter(locale?: Intl.LocalesArgument): FilterDropdownFilter {
  const cacheKey = stringifyLocale(locale)
  const cached = filterCache.get(cacheKey)
  if (cached) {
    return cached
  }
  const collator = new Intl.Collator(locale, {
    usage: 'search',
    sensitivity: 'base',
    ignorePunctuation: true,
  })
  const filter: FilterDropdownFilter = (text, query) => {
    if (!query) {
      return true
    }
    for (let i = 0; i <= text.length - query.length; i += 1) {
      if (collator.compare(text.slice(i, i + query.length), query) === 0) {
        return true
      }
    }
    return false
  }
  filterCache.set(cacheKey, filter)
  return filter
}

// Focus owner

let refocusing = false

/**
 * Hands focus back to the input that owns it while the user keeps interacting: the pointer entered
 * its popup, or the list replays a key that landed on it. Focus handlers that run during the call
 * see `isRefocusingOwner()` and treat the move as a continuation rather than the user leaving.
 * A module-level flag suffices because `focus()` dispatches its events synchronously.
 */
export function refocusOwner(owner: HTMLElement) {
  refocusing = true
  try {
    owner.focus({ preventScroll: true })
  } finally {
    refocusing = false
  }
}

export function isRefocusingOwner() {
  return refocusing
}

// Root

export interface FilterDropdownRunInput {
  /** Whether the popup is open. */
  open: boolean
  /** The `query` prop, when the host passes one (a filter popup that is closing). */
  query: string | undefined
  /** The input value. */
  value: string
  filter: FilterDropdownFilter | null | undefined
  locale: Intl.LocalesArgument | undefined
  autoHighlight: boolean | 'always'
  getActiveIndex: () => number | null
  setActiveIndex: (index: number | null) => void
}

/** The trimmed query and the item matcher, `null` when nothing is filtered. */
export function resolveFilterQuery(input: {
  query: string | undefined
  value: string
  filter: FilterDropdownFilter | null | undefined
  locale: Intl.LocalesArgument | undefined
}) {
  const filterQuery = (input.query ?? input.value).trim()
  // An unused inline filter must not re-run auto-highlighting when the consumer re-renders.
  const matchItem =
    filterQuery === '' || input.filter === null
      ? null
      : (input.filter ?? getContainsFilter(input.locale))
  return { filterQuery, matchItem }
}

export function isAutoHighlightEnabled(
  open: boolean,
  autoHighlight: boolean | 'always',
  filterQuery: string,
) {
  return open && (autoHighlight === 'always' || (autoHighlight && filterQuery !== ''))
}

/**
 * Holds the registered items and runs the query against them. The host owns list navigation;
 * the run moves the highlight through `setActiveIndex`.
 */
export class FilterDropdownController {
  private lastFilterQuery: string | null = null

  constructor(
    /** The visible items. An adapter can pass its own reactive store with the same state. */
    readonly store: {
      state: FilterDropdownState
      set<K extends keyof FilterDropdownState>(key: K, value: FilterDropdownState[K]): void
    } = new FilterDropdownStore(),
    /** Every registered item, by id. Read live: items registered in this pass count at once. */
    readonly items: Map<symbol, FilterDropdownItemRegistration> = new Map(),
  ) {}

  /**
   * Registers an item. The count is published as items register, so an empty-state part mounting
   * alongside the items never reads a stale zero.
   */
  registerItem = (id: symbol, registration: FilterDropdownItemRegistration) => {
    this.items.set(id, registration)
    this.store.set('registeredItemCount', this.items.size)
    return () => {
      if (this.items.get(id) === registration) {
        this.items.delete(id)
      }
      this.store.set('registeredItemCount', this.items.size)
    }
  }

  /**
   * Reports a query edit and resets the highlight it invalidates: indexes are positional, so a
   * kept highlight would land on whatever fills its slot. With `autoHighlight`, the run places the
   * highlight instead.
   */
  handleValueChange(
    details: { isCanceled: boolean },
    autoHighlight: boolean | 'always',
    setActiveIndex: (index: number | null) => void,
  ) {
    if (!details.isCanceled && !autoHighlight) {
      setActiveIndex(null)
    }
  }

  /** Called with the previous items when the host's list changes after it first registered. */
  handleItemsChange(
    previousItems: readonly (HTMLElement | null)[],
    items: readonly (HTMLElement | null)[],
    input: Pick<FilterDropdownRunInput, 'getActiveIndex' | 'setActiveIndex'> & {
      autoHighlightEnabled: boolean
    },
  ) {
    const activeIndex = input.getActiveIndex()
    // A positional highlight must not silently move to another item. A change that leaves the
    // highlighted item in place keeps it, such as an item appended after it or one that renders
    // once before the query filters it out. A query change already reset the highlight.
    if (
      activeIndex != null &&
      items[activeIndex] != null &&
      items[activeIndex] === previousItems[activeIndex]
    ) {
      return
    }
    input.setActiveIndex(input.autoHighlightEnabled && items.length > 0 ? 0 : null)
  }

  /**
   * Matches the query against the registered items and publishes the visible ids. Runs whenever
   * the registry or the committed query changes, because a controlled consumer can reject a
   * proposed change.
   */
  run(input: FilterDropdownRunInput) {
    const { open, query, setActiveIndex, getActiveIndex } = input
    if (!open && query === undefined) {
      return
    }

    const { filterQuery, matchItem } = resolveFilterQuery(input)
    const autoHighlightEnabled = isAutoHighlightEnabled(open, input.autoHighlight, filterQuery)
    const { store, items } = this

    const queryChanged = this.lastFilterQuery !== null && this.lastFilterQuery !== filterQuery
    this.lastFilterQuery = filterQuery

    // With no query or external filtering, every registered item is visible. External filtering
    // still follows `autoHighlight`; otherwise the item set invalidates the highlight.
    if (matchItem === null) {
      store.set('visibleItemIds', null)
      // Registry updates, such as an item's text changing, keep the current highlight.
      if (autoHighlightEnabled && items.size > 0) {
        if (queryChanged || getActiveIndex() == null) {
          setActiveIndex(0)
        }
      } else if (filterQuery === '' && queryChanged) {
        setActiveIndex(null)
      }
      return
    }

    const currentIds = store.state.visibleItemIds
    // The popup's content mounts after the root opens. Publishing an empty result before anything
    // registered would hide every item as it arrives and remount the matches.
    if (currentIds === null && items.size === 0) {
      return
    }

    const nextIds = new Set<symbol>()
    let hasNewMatch = currentIds === null
    items.forEach(({ getText }, id) => {
      const text = getText()
      if (text != null && matchItem(text, filterQuery)) {
        nextIds.add(id)
        hasNewMatch ||= !currentIds?.has(id)
      }
    })

    // New matches or a smaller result set invalidate the previous item identities.
    if (hasNewMatch || currentIds?.size !== nextIds.size) {
      if (autoHighlightEnabled && nextIds.size > 0) {
        setActiveIndex(0)
      } else if (currentIds !== null || queryChanged) {
        setActiveIndex(null)
      }
      store.set('visibleItemIds', nextIds)
    } else if (autoHighlightEnabled && queryChanged && nextIds.size > 0) {
      setActiveIndex(0)
    }
  }
}

// Close query

/**
 * Retains the displayed query and filtered items while a filter popup closes, and clears the
 * committed value once it has unmounted. The input lives inside the popup, so the value stays in
 * use until then: clearing it earlier would change whatever the consumer renders from it, such
 * as externally filtered items, while the popup animates out.
 */
export class FilterDropdownCloseQuery {
  private previousOpen: boolean
  private pendingReset = false

  constructor(
    open: boolean,
    private readonly setCloseQuery: (query: string | null) => void,
    private readonly getCloseQuery: () => string | null,
  ) {
    this.previousOpen = open
  }

  /** Runs after each committed change of `open`, `mounted` or `value`. */
  sync(
    open: boolean,
    mounted: boolean,
    value: string,
    onValueChange: (value: string, details: FilterDropdownChangeEventDetails) => void,
  ) {
    const wasOpen = this.previousOpen
    this.previousOpen = open
    if (wasOpen && !open && value !== '') {
      this.pendingReset = true
      this.setCloseQuery(value)
    }
    // A close without an exit animation unmounts in the same change, so it settles at once.
    if ((open || !mounted) && this.getCloseQuery() !== null) {
      // A reopen that interrupts the exit never unmounts, so it settles the pending reset too.
      this.setCloseQuery(null)
      this.settle(value, onValueChange)
    }
  }

  /** Runs when the owner unmounts. */
  dispose(
    value: string,
    onValueChange: (value: string, details: FilterDropdownChangeEventDetails) => void,
  ) {
    if (this.pendingReset) {
      this.settle(value, onValueChange)
    }
  }

  private settle(
    value: string,
    onValueChange: (value: string, details: FilterDropdownChangeEventDetails) => void,
  ) {
    this.pendingReset = false
    if (value !== '') {
      onValueChange(
        '',
        createChangeEventDetails(REASONS.popupClose) as FilterDropdownChangeEventDetails,
      )
    }
  }

  /** The query to filter by: the held one while closing, otherwise the value. */
  static resolve(open: boolean, closeQuery: string | null, value: string) {
    return !open && closeQuery !== null ? closeQuery : value
  }
}

// Input

export interface FilterDropdownInputContext {
  open: boolean
  autoHighlight: boolean | 'always'
  focusOwnerRef: RefLike<HTMLElement | null>
  /** The host's DOM-ordered item list. */
  listRef: RefLike<Array<HTMLElement | null>>
  setInputFocusVisible: (visible: boolean) => void
  setKeyboardModality: (keyboardModality: boolean) => void
  setActiveIndex: (index: number | null) => void
  onValueChange: (value: string, details: FilterDropdownChangeEventDetails) => void
}

/**
 * The input's handlers. IME text isn't committed until the composition ends, so filtering waits
 * for it; `setComposingValue` shows the uncommitted text meanwhile.
 */
export class FilterDropdownInputController {
  /** The input a composition runs in: a removed one ends without `compositionend` in Chromium. */
  private composingInput: Element | null = null

  constructor(
    private readonly getContext: () => FilterDropdownInputContext,
    private readonly setComposingValue: (value: string | null) => void,
  ) {}

  /** Another input took the place of the one a composition ran in. */
  attach(input: Element) {
    if (this.composingInput && this.composingInput !== input) {
      this.composingInput = null
      this.setComposingValue(null)
    }
  }

  private commitValue(nextValue: string, nativeEvent: Event) {
    const context = this.getContext()
    // The input keeps focus until the popup unmounts. The query is held in place while it
    // animates out, so an edit made then would change the committed value behind it.
    if (!context.open) {
      return
    }
    const reason = nextValue === '' ? REASONS.inputClear : REASONS.inputChange
    context.onValueChange(
      nextValue,
      createChangeEventDetails(reason, nativeEvent) as FilterDropdownChangeEventDetails,
    )
  }

  /** The handlers, named as React props; each receives a native or a synthetic event. */
  readonly props = {
    onCompositionStart: (event: any) => {
      // Some Android keyboards treat all typing as one composition.
      if (platform.os.android) {
        return
      }
      this.composingInput = event.currentTarget as Element
      this.setComposingValue((event.currentTarget as HTMLInputElement).value)
    },
    onCompositionEnd: (event: any) => {
      if (!this.composingInput) {
        return
      }
      // Read first: clearing the composition renders the input's value again.
      const value = (event.currentTarget as HTMLInputElement).value
      this.composingInput = null
      this.setComposingValue(null)
      this.commitValue(value, event.nativeEvent ?? event)
    },
    onChange: (event: any) => {
      const target = (event.currentTarget ?? event.target) as HTMLInputElement
      if (this.composingInput) {
        this.setComposingValue(target.value)
        return
      }
      this.commitValue(target.value, event.nativeEvent ?? event)
    },
    onKeyDown: () => {
      this.getContext().setKeyboardModality(true)
    },
    onPointerDown: () => {
      this.getContext().setKeyboardModality(false)
    },
    onMouseEnter: (event: any) => {
      const context = this.getContext()
      context.setKeyboardModality(false)
      // Take focus so typing filters immediately.
      if (context.open) {
        refocusOwner(event.currentTarget as HTMLElement)
      }
    },
    onFocus: (event: any) => {
      const context = this.getContext()
      context.setInputFocusVisible(true)
      // A screen reader that followed `aria-activedescendant` put real focus on the item, so
      // focus returning from an item means the user moved back to the input on purpose and the
      // highlight no longer reflects where they are. The list's own key replay and pointer
      // refocus also pass through here and keep it.
      if (context.autoHighlight === 'always' || isRefocusingOwner()) {
        return
      }
      const from = event.relatedTarget as HTMLElement | null
      if (from !== null && context.listRef.current.includes(from)) {
        context.setActiveIndex(null)
      }
    },
    onBlur: () => {
      this.getContext().setInputFocusVisible(false)
    },
  }
}

/** The input's static attributes. */
export function getFilterDropdownInputAttributes(params: {
  id: string | undefined
  disabled: boolean
  activeItemId: string | undefined
  listId: string | undefined
  value: string
}) {
  return {
    id: params.id,
    type: 'text',
    disabled: params.disabled,
    'aria-activedescendant': params.activeItemId,
    role: 'searchbox',
    inputMode: 'search',
    autoComplete: 'off',
    spellCheck: 'false',
    autoCorrect: 'off',
    autoCapitalize: 'none',
    // The aria-autocomplete 'list' value is only valid with `aria-haspopup` so we depend on the
    // searchbox role to communicate affordance, with an input label as fallback.
    // https://w3c.github.io/aria/#aria-autocomplete
    'aria-autocomplete': undefined,
    'aria-controls': params.listId,
    value: params.value,
  }
}

/** Whether the input shows its focus ring (cleared when keyboard navigation highlights an item). */
export function isFilterInputHighlighted(
  inputFocusVisible: boolean,
  keyboardModality: boolean,
  activeItemId: string | undefined,
) {
  return inputFocusVisible && (!keyboardModality || activeItemId == null)
}

// List

/** The list's handlers: a press on its own content hands focus back to the input. */
export function getFilterDropdownListProps(params: {
  focusOwnerRef: RefLike<HTMLElement | null>
  setKeyboardModality: (keyboardModality: boolean) => void
}) {
  return {
    // Chromium includes scrollable elements in sequential focus navigation by default.
    tabIndex: -1,
    onFocus(event: any) {
      // A press on the list's own content, such as its background, a group, or a group label,
      // focuses the list.
      const owner = params.focusOwnerRef.current
      const nativeEvent = event.nativeEvent ?? event
      const target = nativeEvent.composedPath?.()[0] ?? nativeEvent.target
      if (owner && event.relatedTarget === owner && target === event.currentTarget) {
        refocusOwner(owner)
      }
    },
    onPointerMove() {
      params.setKeyboardModality(false)
    },
    onPointerDown() {
      params.setKeyboardModality(false)
    },
  }
}

// Clear

/** The clear button's handlers. */
export function getFilterDropdownClearProps(params: {
  focusOwnerRef: RefLike<HTMLElement | null>
  onValueChange: (value: string, details: FilterDropdownChangeEventDetails) => void
}) {
  return {
    tabIndex: -1,
    'aria-hidden': true,
    onMouseDown(event: Event) {
      // Avoid stealing focus from the input on pointer interaction.
      event.preventDefault()
    },
    onClick(event: any) {
      params.onValueChange(
        '',
        createChangeEventDetails(
          REASONS.clearPress,
          event.nativeEvent ?? event,
        ) as FilterDropdownChangeEventDetails,
      )
      params.focusOwnerRef.current?.focus({ preventScroll: true })
    },
  }
}

// Empty

export const FILTER_DROPDOWN_EMPTY_PROPS = {
  role: 'status',
  'aria-live': 'polite',
  'aria-atomic': true,
} as const

// Word Joiner is invisible and zero-width, so it forces a text mutation without shifting layout.
const LIVE_REGION_MARKER = '⁠'
// Safari VoiceOver needed roughly 200ms to reliably notice the initial polite live-region change.
export const INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY = 200

/**
 * Appends an invisible marker to the last text node of a live region that just appeared, so
 * screen readers announce its initial text. Returns the cleanup. Port of
 * `useInitialLiveRegionTextMutation`.
 */
export function markInitialLiveRegionText(root: HTMLElement | null) {
  if (root == null || platform.os.ios) {
    return NOOP
  }
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let textNode: Text | null = null
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (node.nodeValue !== '') {
      textNode = node
    }
  }
  if (textNode == null) {
    return NOOP
  }
  const node = textNode
  const originalValue = node.data
  const markedValue = `${originalValue}${LIVE_REGION_MARKER}`
  node.nodeValue = markedValue
  const restore = () => {
    if (node.nodeValue === markedValue) {
      node.nodeValue = originalValue
    }
  }
  const timeout = setTimeout(restore, INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY)
  return () => {
    clearTimeout(timeout)
    restore()
  }
}

// Item

/**
 * An item's registration with the filter. The item renders once before it is registered so its
 * rendered text can be read and cached: a popup can open with a query that already excludes the
 * item, and a hidden item has no text left to match against.
 */
export class FilterDropdownItem {
  readonly id = Symbol('filter-dropdown-item')
  /** The text the item last registered with; a filtered-out item has no DOM node to read. */
  registeredText: string | undefined = undefined
  /** What the children last read as, to tell whether they changed while no text rendered. */
  private childrenText: string | undefined = undefined

  constructor(
    /** The rendered element, read for its text when there is no `label`. */
    readonly ref: RefLike<HTMLElement | null>,
  ) {}

  /** The item's text: the label, the element's text, or the text of its children. */
  resolveText(label: string | undefined, fromChildren: string) {
    if (label != null) {
      return label
    }
    const previousChildrenText = this.childrenText
    this.childrenText = fromChildren
    if (this.ref.current !== null) {
      return this.ref.current.textContent ?? ''
    }
    // A filtered-out item has no DOM node left. Its children are only a stand-in for the text it
    // renders, which can differ, so the cached text wins unless the children changed.
    if (this.registeredText !== undefined && fromChildren === previousChildrenText) {
      return this.registeredText
    }
    return fromChildren
  }

  /** Registers with `registerItem`, returning the unregister function. */
  register(
    registerItem: (id: symbol, registration: FilterDropdownItemRegistration) => () => void,
    label: string | undefined,
    text: string,
  ) {
    if (text) {
      this.registeredText = text
    }
    return registerItem(this.id, {
      getText: () => {
        // A mounted item reports what it renders now, even nothing, since a descendant can change
        // its text without the item re-rendering. A filtered-out item falls back to the cached
        // text.
        if (label == null && this.ref.current) {
          this.registeredText = this.ref.current.textContent ?? ''
        }
        return this.registeredText
      },
    })
  }
}
