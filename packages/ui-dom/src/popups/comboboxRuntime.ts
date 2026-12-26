import { composingKey } from './event'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { visuallyHiddenInput } from '@hamur/ui-utils/visuallyHidden'
import { platform } from '@hamur/ui-utils/platform'
import {
  claimComboboxSelectedIndex,
  createChangeEventDetails,
  createCollatorItemFilter,
  createExternalWindow,
  filterComboboxItems,
  findItemIndex,
  findSelectionIndex,
  flattenLeafItems,
  getClearedSelection,
  getComboboxFieldStringValue,
  isClearVisible,
  isGroupedItems,
  resolveClearedQueryHighlight,
  resolveFilterQuery,
  resolveHighlightSync,
  resolveInputAfterUnmount,
  resolveTypedQueryHighlight,
  REASONS,
  shouldClearHighlightForRemovedChip,
  shouldCommitItemMouseUp,
  stringifyAsLabel,
  stringifyAsValue,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  FilterItemToString,
  Group,
  ItemCollection,
  ItemEqualityComparer,
} from '@hamur/ui-core'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import {
  ComboboxInputController,
  ComboboxRootController,
  ComboboxTriggerController,
  handleChipKeyDown,
  handleInputPress,
} from '../combobox'
import type { ComboboxPendingQueryHighlight, ComboboxRootStore } from '../combobox'
import { getFilter } from '../filter'
import type { ListboxEngine, ListboxHighlightCause } from '../listbox-engine'
import { createVirtualizerRegistry } from '../virtualizer-host'
import { getBackdropClipPath, shouldTouchOpenLockScroll } from './anchoredScrollLock'
import { createClick, createClickState } from './click'
import { DROPDOWN_COLLISION_AVOIDANCE } from './constants'
import { Dismiss, DISMISS_CAPTURE_KEYS } from './dismiss'
import { isVirtualClick, isVirtualPointerEvent, stopEvent } from './event'
import { comboboxRuntimePreset } from './popupRuntimePresets'
import { createFocusLayer } from './popupFocus'
import { createPopupPositioner } from './popupPositioner'
import { at, connectDismiss, createPopupRuntime, popupEvent, RuntimeStore } from './popupRuntime'
import type { PopupKernel, PopupPart, PopupRenderer } from './popupRuntime'
import { SCROLL_LOCKER } from './scrollLock'
import { createTextControlAnchor } from './textControlAnchor'
import type { TextControlAnchor } from './textControlAnchor'
import { Frame } from './timeout'
import { Typeahead } from './typeahead'
import { createInitialPopupStoreState, createPopupStoreContext, popupStoreSelectors } from './store'
import type { PopupStoreState } from './store'
import type { Tracker } from '@hamur/ui-core/primitive/index'

type Props = Record<string, any>
type SelectionMode = 'single' | 'multiple' | 'none'
type AutoHighlightMode = false | 'always' | 'input-change'

/**
 * The Root's props as `AriaCombobox` reads them, from a Combobox's or an Autocomplete's options:
 * the runtime reads them on every call.
 */
export interface ComboboxAria {
  selectionMode: SelectionMode
  /** The selected value: `null`, or an empty list when multiple, while unset. */
  selectedValue: any
  /** The `value` option: `undefined` while the selection is uncontrolled. */
  controlledSelectedValue: any
  /** The input value the input shows. */
  inputValue: unknown
  /** Whether the root has an input value prop (`inputValue` or `defaultInputValue`). */
  hasInputValue: boolean
  items: readonly any[] | ItemCollection | undefined
  filteredItems: readonly any[] | undefined
  /** `null` turns filtering off; `undefined` is the collator filter. */
  filter: ((item: any, query: string, itemToString?: any) => boolean) | null | undefined
  /** The query the list is filtered by, when it is not the input value (Autocomplete's `both`). */
  filterQuery: string | undefined
  locale: Intl.LocalesArgument | undefined
  limit: number
  autoHighlight: AutoHighlightMode
  keepHighlight: boolean
  highlightItemOnHover: boolean
  loopFocus: boolean
  openOnInputClick: boolean
  inline: boolean
  modal: boolean
  grid: boolean
  virtualized: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
  name: string | undefined
  form: string | undefined
  id: string | undefined
  itemToStringLabel: ((value: any) => string) | undefined
  itemToStringValue: ((value: any) => string) | undefined
  isItemEqualToValue: ItemEqualityComparer
  isItemDisabled: ((value: any, index: number) => boolean) | undefined
  fillInputOnItemPress: boolean
  submitOnItemClick: boolean
  /** `aria-autocomplete` of the input. */
  autoComplete: 'list' | 'both' | 'inline' | 'none'
  popupFocusModal: boolean | undefined
  onItemHighlighted: ((value: any, details: any) => void) | undefined
  /** The input is the caller's (the `inputQuery` option): the runtime never writes its value. */
  detachedInput: boolean
  /** The input's character the popup anchors to while open (the `caretAnchor` option). */
  caretAnchor: number | undefined
  /** How that character is measured in an input that is not a text control. */
  createCaretAnchor?: ((element: HTMLElement, offset: number) => TextControlAnchor) | undefined
  /** Called with a pressed item's value in place of selecting it (the `onItemPress` option). */
  onItemPress?: ((value: unknown, event: Event) => void) | undefined
}

/** A Field as the combobox reads it: its focus, touch and blur validation. */
export interface ComboboxField {
  setTouched(touched: boolean): void
  setFocused(focused: boolean): void
  setFilled(filled: boolean): void
  validationMode: string
  validation: { commit(value: unknown): void }
}

/** What the runtime reads from the instance beside its options. */
export interface ComboboxRuntimeHost {
  /** The aria options; with a tracker, read as the instance's tracked view. */
  aria(tracker?: Tracker): ComboboxAria
  listbox(): ListboxEngine
  field(): ComboboxField | undefined
  /** `onValueChange` (or Autocomplete's none), then the write unless canceled. */
  changeSelectedValue(value: unknown, details: ChangeEventDetails<any>): void
  /** `onInputValueChange` (Autocomplete's `onValueChange`), then the write unless canceled. */
  changeInputValue(value: string, details: ChangeEventDetails<any>): void
  /** After `onItemHighlighted` (Autocomplete's inline completion). */
  itemHighlighted?: ((value: unknown, details: { reason: string }) => void) | undefined
}

export interface ComboboxRuntimeState extends PopupStoreState<unknown> {
  modal: boolean
  openMethod: string | null
  forceMounted: boolean
  inputElement: HTMLInputElement | null
  triggerElement: HTMLElement | null
  inputGroupElement: HTMLElement | null
  listElement: HTMLElement | null
  inputInsidePopup: boolean
  closeQuery: string | null
  queryChangedAfterOpen: boolean
  composingValue: string | null
  labelId: string | undefined
  popupId: string | undefined
  /** Bumped when the registered items change, so the highlight sync reads them again. */
  itemsVersion: number
}

/** The items as the list renders them: filtered, and projected to their selection values. */
export interface ComboboxDerivedItems {
  hasItems: boolean
  filteredItems: readonly any[]
  flatFilteredValues: readonly any[]
  itemToStringLabel: ((value: any) => string) | undefined
  selectedLabel: string
  query: string
}

const EMPTY: any[] = []
const CALLER_INPUT_EVENTS = new Set([
  'focus',
  'blur',
  'compositionstart',
  'compositionend',
  'input',
  'change',
])
const NOOP_FLUSH: PopupRenderer = { flushSync: (fn) => fn() }
const UNBUILT = {
  highlightedIndex: -1,
  highlightedElement: null,
  getOrderedItems: () => [],
  highlight() {},
  leave() {},
  pressItem() {},
} as unknown

/**
 * The items the list shows for the root's props: `AriaCombobox`'s filtering, with a
 * `createItems()` collection projected to its values. Memoized on its inputs.
 */
function createItemsDerivation() {
  let last: { deps: unknown[]; result: ComboboxDerivedItems } | undefined
  return (a: ComboboxAria, open: boolean, closeQuery: string | null, changed: boolean) => {
    const deps = [
      a.items,
      a.filteredItems,
      a.filter,
      a.filterQuery,
      a.locale,
      a.limit,
      a.itemToStringLabel,
      a.isItemEqualToValue,
      a.selectionMode,
      a.selectionMode === 'single' ? a.selectedValue : undefined,
      a.inputValue,
      open,
      closeQuery,
      changed,
    ]
    if (last && deps.every((value, index) => Object.is(value, last!.deps[index]))) {
      return last.result
    }
    const itemsOption = a.items
    const collection = Array.isArray(itemsOption)
      ? null
      : (itemsOption as ItemCollection | undefined)
    if (collection && typeof collection.label !== 'function') {
      throw new Error(
        'Base UI: the `items` prop received an object that is not a collection, ' +
          'so its items cannot be read. Pass an array of items, an array of groups with items, ' +
          'or the result of `createItems()`. ' +
          'See https://base-ui.com/react/components/combobox#createitems',
      )
    }
    const items = (collection ? collection.data : itemsOption) as
      | readonly any[]
      | readonly Group<any>[]
      | undefined
    const itemToValue = collection?.value
    const isEqual = a.isItemEqualToValue
    const externalWindow =
      a.filteredItems && itemToValue
        ? createExternalWindow(a.filteredItems, itemToValue)
        : undefined
    const itemToStringLabel = collection
      ? (value: any) =>
          collection.label(value, isEqual, (unresolved: any) => {
            const external = externalWindow?.findItem(unresolved, isEqual)
            if (external != null) return collection.itemLabel(external)
            return stringifyAsLabel(unresolved, a.itemToStringLabel)
          })
      : a.itemToStringLabel
    const filterItemToString: FilterItemToString | undefined = collection
      ? Object.assign((item: any) => collection.itemLabel(item), {
          selected: (value: any) => stringifyAsLabel(value, itemToStringLabel),
        })
      : a.itemToStringLabel
    const collator = getFilter({ locale: a.locale })
    const filter =
      a.filter === null
        ? () => true
        : (a.filter ?? createCollatorItemFilter(collator, filterItemToString))
    const single = a.selectionMode === 'single'
    const query = !open && closeQuery !== null ? closeQuery : String(a.inputValue ?? '').trim()
    const selectedLabel = single ? stringifyAsLabel(a.selectedValue, itemToStringLabel) : ''
    const { shouldBypassFiltering, filterQuery } = resolveFilterQuery({
      single,
      queryChangedAfterOpen: changed,
      query,
      selectedLabelString: selectedLabel,
      collatorFilter: collator,
      filterQueryProp: a.filterQuery,
    })
    const hasItems = items !== undefined
    const ignoreExternal =
      hasItems &&
      a.filteredItems !== undefined &&
      shouldBypassFiltering &&
      (!collection || collection.hasValue(a.selectedValue, isEqual))
    const flatItems = items ? flattenLeafItems<any>(items) : EMPTY
    const filteredItems =
      a.filteredItems && !ignoreExternal
        ? a.filteredItems
        : filterComboboxItems<any>({
            items,
            flatItems,
            isGrouped: isGroupedItems(items),
            filterQuery,
            limit: a.limit,
            filter,
            filterItemToString,
            empty: EMPTY,
          })
    const flatFilteredValues =
      externalWindow && filteredItems === a.filteredItems
        ? externalWindow.values
        : itemToValue
          ? flattenLeafItems<any>(filteredItems).map((item) => itemToValue(item))
          : flattenLeafItems<any>(filteredItems)
    const result = {
      hasItems,
      filteredItems,
      flatFilteredValues,
      itemToStringLabel,
      selectedLabel,
      query,
    }
    last = { deps, result }
    return result
  }
}

/**
 * Combobox and Autocomplete on the popup layer (01 · Popup layer, BN-490): the store, the open path
 * through `createPopup` with `comboboxPreset`, the input and trigger presses, the dismissal, the
 * focus manager of a popup that holds the input, the anchored placement and the modal scroll lock.
 * The highlight and the selection are the listbox engine's (`listboxRoot` in virtual focus on the
 * input): the runtime reports them and applies a press with `ComboboxRootController`, which also
 * holds the input value paths, the selected label sync and the hidden input's autofill.
 */
const sameList = (previous: unknown, next: readonly unknown[]) =>
  Array.isArray(previous) &&
  previous.length === next.length &&
  previous.every((entry, index) => Object.is(entry, next[index]))
    ? previous
    : next

export function createComboboxRuntime(kernel: PopupKernel, host: ComboboxRuntimeHost) {
  const options = () => kernel.options
  const aria = () => host.aria()
  const renderer = () => (options().renderer as PopupRenderer | undefined) ?? NOOP_FLUSH
  const flushSync = (fn: () => void) => renderer().flushSync(fn)
  /** Runs `fn` after the commit a renderer that renders later makes (`defer`), else in a microtask. */
  const defer = (fn: () => void) => (renderer().defer ?? queueMicrotask)(fn)
  const initiallyOpen = Boolean(options().open ?? options().defaultOpen)
  const woken = initiallyOpen && !(kernel.instance.state as { open?: boolean }).open
  const context = createPopupStoreContext()
  let rootController: ComboboxRootController
  const store = new RuntimeStore<ComboboxRuntimeState>(
    {
      ...createInitialPopupStoreState(),
      open: Boolean(options().defaultOpen),
      openProp: options().open,
      mounted: initiallyOpen,
      transitionStatus: woken ? 'starting' : undefined,
      modal: Boolean(options().modal),
      openMethod: null,
      forceMounted: false,
      inputElement: null,
      triggerElement: null,
      inputGroupElement: null,
      listElement: null,
      inputInsidePopup: true,
      closeQuery: null,
      queryChangedAfterOpen: false,
      composingValue: null,
      labelId: undefined,
      popupId: undefined,
      itemsVersion: 0,
    },
    context,
    popupStoreSelectors as never,
    {
      // The input requests an open on every keystroke and press; only an actual change is one.
      isOpenChangeIgnored: (open, details) => {
        if (open === store.select('open')) return true
        // Without `Empty`, Escape on an empty list reaches the popups above.
        if (
          details.reason === REASONS.escapeKey &&
          derived().hasItems &&
          derived().flatFilteredValues.length === 0 &&
          !local.empty
        ) {
          details.allowPropagation()
        }
        return false
      },
      prepareOpenChange: (open, details) => {
        handleOpenChange(open, details)
        return {}
      },
      prepareUnmount: () => {
        handleUnmount()
        return {}
      },
    },
    flushSync,
  )
  // A press elsewhere and positioning both move `anchorElement`: it returns to the input (the
  // trigger when the input is inside the popup) whenever that, the open state or the positioner
  // changes, in the same write.
  const setState = store.setState.bind(store)
  const anchorOf = (state: ComboboxRuntimeState) =>
    state.inputInsidePopup ? state.triggerElement : state.inputElement
  store.setState = (next) => {
    const previous = store.state
    const anchorElement = anchorOf(next)
    if (
      anchorElement !== anchorOf(previous) ||
      popupStoreSelectors.open(next) !== popupStoreSelectors.open(previous) ||
      next.positionerElement !== previous.positionerElement
    ) {
      setState({ ...next, anchorElement })
      return
    }
    setState(next)
  }
  const local = {
    trigger: null as HTMLElement | null,
    input: null as HTMLInputElement | null,
    chipsContainer: null as HTMLElement | null,
    chips: [] as HTMLElement[],
    clear: null as HTMLElement | null,
    empty: null as HTMLElement | null,
    hiddenInput: null as HTMLInputElement | null,
    backdrop: null as HTMLElement | null,
    startDismiss: null as HTMLElement | null,
    endDismiss: null as HTMLElement | null,
    pointerDownItem: null as Element | null,
    selectionEvent: null as MouseEvent | PointerEvent | KeyboardEvent | null,
    pressedValue: undefined as unknown,
    pendingQueryHighlight: null as ComboboxPendingQueryHighlight | null,
    /** The key that opened the list (`useListNavigation`'s): the first or last item highlights. */
    openKey: null as string | null,
    openRetry: false,
    focusItemOnOpen: 'auto' as boolean | 'auto',
    pointerModality: false,
    selectedIndex: null as number | null,
    silent: 0,
    pressing: false,
    heldIndex: null as number | null,
    forceScroll: false,
    cancelOpen: undefined as (() => void) | undefined,
  }

  const items = createItemsDerivation()
  const open = () => store.select('open') as boolean
  const derived = () =>
    items(aria(), open(), store.state.closeQuery, store.state.queryChangedAfterOpen)
  // The engine is the instance's own api: until this runtime is part of it, there is none to read.
  let built = false
  const fieldOf = () => (built ? host.field() : undefined)
  const listbox = (): ListboxEngine => (built ? host.listbox() : (UNBUILT as ListboxEngine))
  const interactionOpen = () => open() || aria().inline
  const multiple = () => aria().selectionMode === 'multiple'
  const single = () => aria().selectionMode === 'single'
  const stringifyValueLabel = (value: unknown) =>
    stringifyAsLabel(value, derived().itemToStringLabel)
  /** The visible values in list order: the derived items, else the mounted items. */
  const values = (): readonly unknown[] => {
    if (derived().hasItems || aria().filteredItems !== undefined) {
      return derived().flatFilteredValues
    }
    return listbox()
      .getOrderedItems()
      .map((item) => item.getMeta().value)
  }
  const valuesRef = {
    get current() {
      return values() as any[]
    },
  }
  const labelsRef = {
    get current() {
      return listbox()
        .getOrderedItems()
        .map((item) => item.element.textContent?.trim() ?? null)
    },
  }
  const activeIndex = () => {
    const index = listbox().highlightedIndex
    return index === -1 ? null : index
  }
  function setSelectedIndex(index: number | null) {
    local.selectedIndex = index
    kernel.set('selectedIndex', index)
  }

  /** Moves the engine's highlight without reporting it: the caller reports it. */
  function setActive(index: number | null, reason = REASONS.none, event?: Event) {
    local.silent += 1
    try {
      if (index == null) listbox().leave({ reason: reason as never, event })
      else listbox().highlight(index, reason as never, event)
    } finally {
      local.silent -= 1
    }
  }

  // The runtime outlives a StrictMode rebuild of the api, so the registry a renderer's host holds
  // stays the one the list reads.
  const virtualizer = createVirtualizerRegistry()

  let focus: ReturnType<typeof createFocusLayer> | undefined
  const base = createPopupRuntime(kernel, {
    store,
    preset: comboboxRuntimePreset,
    syncOptions: () => ({ modal: aria().modal }),
    instant: () => undefined,
    mirror: () => mirror(),
    // An inline list in a dialog: the dialog's animations are the list's transitions.
    animatedElement: () =>
      store.state.popupElement ??
      (aria().inline
        ? (store.state.positionerElement?.closest<HTMLElement>('[role="dialog"]') ?? null)
        : null),
  })
  const anchored = createPopupPositioner(base)
  const { effects, keep } = base
  focus = createFocusLayer(base)
  const layer = focus

  function mirror() {
    const s = store.state
    const d = derived()
    const index = activeIndex()
    // A detached input keeps the focus and the popup holds nothing to tab to: no outside guards.
    kernel.set('guards', !aria().detachedInput && (focus?.guards() ?? false))
    kernel.set('openMethod', s.openMethod)
    kernel.set('forceMounted', s.forceMounted)
    kernel.set('inputInsidePopup', s.inputInsidePopup)
    kernel.set('inputText', s.composingValue ?? String(aria().inputValue ?? ''))
    kernel.set('inputTag', s.inputElement?.tagName)
    // An equal list keeps its identity: the items that read it do not render again.
    kernel.set('filteredItems', sameList(kernel.instance.state.filteredItems, d.filteredItems))
    kernel.set(
      'flatFilteredValues',
      sameList(kernel.instance.state.flatFilteredValues, d.flatFilteredValues),
    )
    kernel.set('empty', d.filteredItems.length === 0)
    kernel.set('activeIndex', index)
    kernel.set('activeDescendant', activeDescendant(index))
    kernel.set('labelId', s.labelId)
    kernel.set('popupId', s.popupId)
    kernel.set('listId', s.listElement?.id || undefined)
    kernel.set(
      'popupSide',
      s.mounted && s.positionerElement && s.positionerElement !== s.listElement
        ? kernel.instance.state.side
        : null,
    )
    kernel.set('hostActive', virtualizer.isActive())
    const a = aria()
    const chipped = Array.isArray(a.selectedValue) && a.selectedValue.length > 0
    kernel.set(
      'clearVisible',
      isClearVisible(a.selectionMode, a.inputValue, a.selectedValue, chipped),
    )
  }

  /** The id the input names as its active descendant: the highlighted item's. */
  function activeDescendant(index: number | null) {
    if (index == null || !interactionOpen()) return undefined
    // A generated item id follows the item's position (`useListNavigation`'s), which a render
    // has not written to an element that moved yet; an author's id is the element's.
    const id = aria().id
    const own = listbox().highlightedElement?.id
    if (id == null) return own || undefined
    return own && !/^\d+$/.test(own.startsWith(`${id}-`) ? own.slice(id.length + 1) : '')
      ? own
      : `${id}-${index}`
  }

  virtualizer.subscribe(() => {
    kernel.set('hostActive', virtualizer.isActive())
    effects.flush()
  })

  // The selection, highlight and input value paths of `AriaCombobox`, on the engine's highlight.
  const controllerStore: ComboboxRootStore = {
    get state() {
      return {
        selectedValue: aria().selectedValue,
        inputInsidePopup: store.state.inputInsidePopup,
        inputElement: store.state.inputElement,
        activeIndex: activeIndex(),
        listElement: store.state.listElement,
        virtualized: aria().virtualized || virtualizer.isActive(),
      }
    },
    set(key: string, value: any) {
      if (key === 'activeIndex') setActive(value)
      else if (key === 'forceMounted') store.set('forceMounted', value)
    },
    update(changes) {
      if (changes.selectedIndex !== undefined) setSelectedIndex(changes.selectedIndex)
      if (changes.activeIndex !== undefined) setActive(changes.activeIndex)
    },
    setOpen: (next, details) => store.setOpen(next, details),
  } as ComboboxRootStore
  rootController = new ComboboxRootController(() => {
    const a = aria()
    const d = derived()
    const s = store.state
    return {
      selectionMode: a.selectionMode,
      fillInputOnItemPress: a.fillInputOnItemPress,
      isItemEqualToValue: a.isItemEqualToValue,
      selectedValue: a.selectedValue,
      controlledSelectedValue: a.controlledSelectedValue,
      onSelectedValueChange: (value, details) => host.changeSelectedValue(value, details),
      setUncontrolledSelectedValue: () => {},
      stringifyValueLabel,
      popupElement: () => s.popupElement,
      inputElement: () => s.inputElement,
      hiddenInputElement: () => local.hiddenInput,
      selectionEventRef: {
        get current() {
          return local.selectionEvent
        },
        set current(event) {
          local.selectionEvent = event
        },
      },
      pendingQueryHighlight: () => local.pendingQueryHighlight,
      onItemHighlighted: (value, details) => {
        a.onItemHighlighted?.(value, details)
        host.itemHighlighted?.(value, details)
      },
      valuesRef,
      pointerDownItemRef: {
        get current() {
          return local.pointerDownItem
        },
        set current(element) {
          local.pointerDownItem = element
        },
      },
      virtualizerRegistry: virtualizer,
      onInputValueChange: (value, details) =>
        a.detachedInput ? details.cancel() : host.changeInputValue(value, details),
      setUncontrolledInputValue: () => {},
      inputValue: a.inputValue,
      open: open(),
      inline: a.inline,
      inputInsidePopup: s.inputInsidePopup,
      autoHighlightMode: a.autoHighlight,
      hasInputValue: a.hasInputValue,
      closeQuery: s.closeQuery,
      setCloseQuery: (query) => store.set('closeQuery', query),
      queryChangedAfterOpen: s.queryChangedAfterOpen,
      setQueryChangedAfterOpen: (changed) => store.set('queryChangedAfterOpen', changed),
      setPendingQueryHighlight: (request) => {
        local.pendingQueryHighlight = request
      },
      selectedLabel: d.selectedLabel,
      inputMatchesSelectedValue:
        a.selectionMode === 'single' && !s.inputInsidePopup && a.inputValue === d.selectedLabel,
      disabled: a.disabled,
      readOnly: a.readOnly,
      hasItems: d.hasItems,
      itemToStringValue: a.itemToStringValue,
      itemToStringLabel: d.itemToStringLabel,
      labelsRef,
      forceMount,
      serializedValue: serializedValue(),
      scheduleHiddenInputRestore: (restore) => defer(restore),
      scheduleAutofill: (match) => defer(match),
    }
  }, controllerStore)

  function serializedValue() {
    const a = aria()
    if (Array.isArray(a.selectedValue)) return ''
    return String(
      getComboboxFieldStringValue(a.selectionMode, a.inputValue, a.selectedValue, (item) =>
        stringifyAsValue(item, a.itemToStringValue),
      ) ?? '',
    )
  }

  function forceMount() {
    if (!derived().hasItems) store.set('forceMounted', true)
  }

  /** The engine's highlight changed: report it unless the change was the runtime's own. */
  function onHighlightCause(value: unknown, cause: ListboxHighlightCause) {
    const at = listbox().highlightedIndex
    local.heldIndex = at === -1 ? null : at
    // `useListNavigation`'s scroll: a highlight not made by the pointer comes into view.
    if (cause.reason !== 'pointer' && (!local.pointerModality || local.forceScroll)) {
      local.forceScroll = false
      listbox().highlightedElement?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
    base.mirror()
    if (local.silent) return
    const index = listbox().highlightedIndex
    rootController.emitHighlight(index === -1 ? undefined : value, index, cause.reason, cause.event)
  }

  /** `onNavigate`: moves the highlight and reports it with its cause. */
  function navigate(index: number | null, event?: Event) {
    if (store.select('transitionStatus') === 'ending') return
    const reason = event
      ? event.type.startsWith('key')
        ? REASONS.keyboard
        : REASONS.pointer
      : REASONS.none
    rootController.setIndices({ activeIndex: index, type: reason, event })
  }

  function handleOpenChange(nextOpen: boolean, details: any) {
    const a = aria()
    const d = derived()
    const s = store.state
    if (local.pendingQueryHighlight?.hasQuery && details.reason !== REASONS.inputChange) {
      local.pendingQueryHighlight = null
    }
    if (nextOpen && s.closeQuery !== null) {
      rootController.handleInterruptedReopen(details.reason === REASONS.inputChange)
    }
    if (!nextOpen && s.queryChangedAfterOpen) {
      // The query as rendered: a press's fill of the input has not rendered yet (upstream's).
      const query = previousQuery ?? d.query
      if (a.selectionMode === 'single') {
        if (!a.inline) store.set('closeQuery', query)
        if (query === '') store.set('queryChangedAfterOpen', false)
      } else if (a.selectionMode === 'multiple') {
        if (!a.inline) store.set('closeQuery', query)
        if (s.inputInsidePopup) rootController.setIndices({ activeIndex: null })
        if (!s.inputInsidePopup || a.inline) {
          rootController.setInputValue(
            '',
            createChangeEventDetails(REASONS.inputClear, details.event, undefined, {
              isItemPress: details.reason === REASONS.itemPress,
            }),
          )
        }
      }
    }
    if (
      !nextOpen &&
      s.inputInsidePopup &&
      (details.reason === REASONS.focusOut || details.reason === REASONS.outsidePress)
    ) {
      const field = fieldOf()
      field?.setTouched(true)
      field?.setFocused(false)
      if (field?.validationMode === 'onBlur') {
        field.validation.commit(a.selectionMode === 'none' ? a.inputValue : a.selectedValue)
      }
    }
    if (nextOpen) {
      store.set('openMethod', store.state.openMethod)
    }
  }

  function handleUnmount() {
    const a = aria()
    store.update({ queryChangedAfterOpen: false, closeQuery: null })
    if (a.selectionMode === 'none') {
      rootController.setIndices({ activeIndex: null, selectedIndex: null })
    } else {
      rootController.setIndices({ activeIndex: null })
    }
    const actions = resolveInputAfterUnmount({
      multiple: a.selectionMode === 'multiple',
      single: a.selectionMode === 'single',
      inputInsidePopup: store.state.inputInsidePopup,
      domInputValue: store.state.inputElement ? store.state.inputElement.value : null,
      hadInputClear: rootController.hadInputClear,
      selectedLabel: stringifyValueLabel(a.selectedValue),
    })
    for (const action of actions) {
      if (action.clear) {
        rootController.setInputValue(
          action.value,
          createChangeEventDetails(
            action.reason === 'input-clear' ? REASONS.inputClear : REASONS.none,
          ),
        )
      }
    }
    store.set('openMethod', null)
    local.openKey = null
  }

  // Without an input value prop, a single combobox's input starts as the selection's label.
  {
    const a = aria()
    if (a.selectionMode === 'single' && !a.hasInputValue && a.inputValue === '') {
      const label = derived().selectedLabel
      if (label !== '') kernel.set('inputValue', label)
    }
  }
  const initialInputValue = aria().inputValue
  // An inline list open from the start never syncs its selected index while closed.
  {
    const a = aria()
    const d = derived()
    if (a.inline && open() && d.hasItems && a.selectionMode !== 'none') {
      setSelectedIndex(
        findSelectionIndex(d.flatFilteredValues, a.selectedValue, a.isItemEqualToValue, multiple()),
      )
    }
  }

  const inputController = new ComboboxInputController(() => {
    const a = aria()
    return {
      open: open(),
      mounted: store.state.mounted,
      inline: a.inline,
      disabled: inputDisabled(),
      readOnly: a.readOnly,
      direction: renderer().rtl ? 'rtl' : 'ltr',
      selectionMode: a.selectionMode,
      autoHighlightMode: a.autoHighlight,
      selectedValue: a.selectedValue,
      inputValue: a.inputValue,
      chips: local.chipsContainer && contains(local.chipsContainer, local.input) ? chips() : null,
      activeIndex,
      openOnInputClick: () => aria().openOnInputClick,
      inputInsidePopup: () => store.state.inputInsidePopup,
      valuesRef: () => values(),
      setFocused: (focused) => fieldOf()?.setFocused(focused),
      setTouched: (touched) => fieldOf()?.setTouched(touched),
      validateOnBlur: fieldOf()?.validationMode === 'onBlur',
      validate: (value) => fieldOf()?.validation.commit(value),
      setComposingValue: (value) => store.set('composingValue', value),
      setOpen: (next, details) => {
        store.setOpen(next, details)
        if (details.isCanceled && details.reason === REASONS.inputChange) {
          if (local.pendingQueryHighlight?.hasQuery) local.pendingQueryHighlight = null
        }
      },
      setInputValue: (value, details) => rootController.setInputValue(value, details),
      setSelectedValue: (value, details) => rootController.setSelectedValue(value, details),
      setIndices: (indices) => rootController.setIndices(indices),
      getHighlightReason: highlightReason,
      clickHighlightedItem: (_, event) => clickHighlightedItem(event),
      focusChip: (index) => chips()[index]?.focus(),
    }
  })
  let inputDisabledProp = false
  const inputDisabled = () => aria().disabled || inputDisabledProp

  base.addRootEffects(false)

  // The anchor: the input, its group, or the trigger when the input is inside the popup.
  effects.add(
    () => [
      store.state.inputInsidePopup,
      store.state.triggerElement,
      store.state.inputGroupElement,
      store.state.inputElement,
    ],
    () => {
      const s = store.state
      const anchor = s.inputInsidePopup ? s.triggerElement : (s.inputGroupElement ?? s.inputElement)
      store.set('activeTriggerElement', anchor)
    },
  )
  // An open without a trigger (typing in an autocomplete) clears the active trigger: the popup
  // anchors to the input again.
  effects.add(
    () => [store.select('open'), store.state.activeTriggerElement],
    () => {
      const s = store.state
      if (!store.select('open') || s.activeTriggerElement != null) return
      const anchor = s.inputInsidePopup ? s.triggerElement : (s.inputGroupElement ?? s.inputElement)
      if (anchor) store.set('activeTriggerElement', anchor)
    },
  )

  // The popup anchors to a character of the input while open (`caretAnchor`), measured again when
  // the text, the input's scroll or size, or the window's size change.
  effects.add(
    () => [open(), aria().caretAnchor, aria().inputValue, store.state.inputElement],
    () => {
      const offset = aria().caretAnchor
      const input = store.state.inputElement
      if (offset == null) {
        if (store.state.anchorOverride != null) store.set('anchorOverride', null)
        return undefined
      }
      if (!open() || !input) return undefined
      const createAnchor = aria().createCaretAnchor ?? createTextControlAnchor
      const place = () => store.set('anchorOverride', createAnchor(input, offset))
      place()
      const abort = new AbortController()
      input.addEventListener('scroll', place, { signal: abort.signal })
      ownerWindow(input).addEventListener('resize', place, { signal: abort.signal })
      // The first report is the size `place` just measured; acting on it makes an in-place
      // Positioner observe again within the same delivery, a ResizeObserver loop.
      let reported = false
      const observer =
        typeof ResizeObserver === 'undefined'
          ? null
          : new ResizeObserver(() => {
              if (reported) place()
              reported = true
            })
      observer?.observe(input)
      return () => {
        abort.abort()
        observer?.disconnect()
      }
    },
  )

  // The query changed after the popup opened: the filter no longer bypasses a selected label.
  let previousQuery: string | undefined
  effects.add(
    () => [derived().query],
    () => {
      const d = derived()
      const a = aria()
      const initial = previousQuery === undefined
      previousQuery = d.query
      if (initial) return
      if (
        open() &&
        d.query !== '' &&
        d.query !== String(initialInputValue) &&
        !(single() && !store.state.inputInsidePopup && a.inputValue === d.selectedLabel)
      ) {
        store.set('queryChangedAfterOpen', true)
      }
    },
  )

  // A controlled close can bypass `setOpen`; its exit may be interrupted. It runs after the query's
  // effect, as upstream's: a reopen clears the flag the released close query set.
  effects.add(
    () => [open()],
    () => {
      if (!open() && local.pendingQueryHighlight?.hasQuery) local.pendingQueryHighlight = null
      if (open() && store.state.closeQuery !== null) rootController.handleInterruptedReopen(false)
      if (!open()) {
        local.pointerDownItem = null
        local.focusItemOnOpen = 'auto'
      }
      inputController.syncOpen(open())
    },
  )

  // The selection changed: the Field's dirty state, the change validation, the selected label.
  let previousSelected: { value: unknown } | undefined
  effects.add(
    () => [aria().selectedValue],
    () => {
      const a = aria()
      const initial = previousSelected === undefined
      previousSelected = { value: a.selectedValue }
      if (initial || a.selectionMode === 'none') return
      if (a.selectionMode === 'single' && !a.hasInputValue && !store.state.inputInsidePopup) {
        rootController.syncInputToSelectedLabel()
      }
    },
  )
  let previousLabel: string | undefined
  let previousItems: unknown
  effects.add(
    () => [derived().selectedLabel, aria().items],
    () => {
      const initial = previousLabel === undefined
      const changed = previousLabel !== derived().selectedLabel || previousItems !== aria().items
      previousLabel = derived().selectedLabel
      previousItems = aria().items
      if (!initial && changed) rootController.syncInputAfterItemsOrLabelChange()
    },
  )

  // Keeps the selected index in the coordinates of the rendered list.
  effects.add(
    () => [open(), store.state.closeQuery, aria().selectedValue, derived().flatFilteredValues],
    () => {
      const a = aria()
      rootController.syncSelectedIndex({
        open: open(),
        closeQuery: store.state.closeQuery,
        selectionMode: a.selectionMode,
        selectedValue: a.selectedValue,
        multiple: a.selectionMode === 'multiple',
        isItemEqualToValue: a.isItemEqualToValue,
        hasItems: derived().hasItems,
        flatFilteredValues: derived().flatFilteredValues,
      })
    },
  )

  // `AriaCombobox`'s highlight effect: a typed or cleared query's highlight, the first item of
  // `autoHighlight: 'always'`, and the report of the highlighted item once the list changed.
  effects.add(
    () => [
      activeIndex(),
      aria().autoHighlight,
      derived().flatFilteredValues,
      aria().inline,
      open(),
      aria().inputValue,
      store.state.itemsVersion,
    ],
    () => syncHighlight(),
  )

  function syncHighlight() {
    const a = aria()
    if (local.pressing && a.inline) return
    const d = derived()
    const hasDerived = d.hasItems || a.filteredItems !== undefined
    if (!open() && a.inline && inDialog()) {
      local.pendingQueryHighlight = null
      return
    }
    const candidates = hasDerived ? d.flatFilteredValues : values()
    const pending = local.pendingQueryHighlight
    if (pending) {
      const navigable = open() || a.inline || store.state.positionerElement?.hidden === false
      if (pending.hasQuery) {
        const input = store.state.inputElement
        const outcome = resolveTypedQueryHighlight({
          autoHighlightMode: a.autoHighlight,
          inputValue: a.inputValue,
          inline: a.inline,
          inputFocused: Boolean(input) && activeElement(input!.ownerDocument) === input,
          listIsNavigable: navigable,
          firstItemRegistered: candidates[0] !== undefined,
          itemsAreDerived: hasDerived,
        })
        if (outcome === 'discard') local.pendingQueryHighlight = null
        else if (outcome === 'apply') {
          local.pendingQueryHighlight = null
          setActive(0)
        }
      } else if (String(a.inputValue ?? '').trim() === '') {
        local.pendingQueryHighlight = null
        if (navigable) {
          if (a.autoHighlight === 'always' && !pending.selection && a.selectionMode === 'none') {
            setActive(0)
          }
          // The items the cleared query brings back are mounted: the restored one scrolls into view.
          const restore = (waits: number) => {
            const input = store.state.inputElement
            if (
              (!open() && (!aria().inline || inDialog())) ||
              (input && input.value.trim() !== '')
            ) {
              // A renderer writes the cleared value to the input after this runs: wait for it.
              if (
                waits < 3 &&
                input?.value.trim() &&
                String(aria().inputValue ?? '').trim() === ''
              ) {
                queueMicrotask(() => restore(waits + 1))
              }
              return
            }
            const next = resolveClearedQueryHighlight({
              selectedValue: aria().selectedValue,
              selectionMode: aria().selectionMode,
              registry: values(),
              toggledValue: pending.toggledValue,
              comparer: aria().isItemEqualToValue,
              clearedBySelection: Boolean(pending.selection),
              autoHighlightMode: aria().autoHighlight,
            })
            if (next !== undefined) {
              // The restored item comes into view, as the open's does.
              local.forceScroll = true
              setActive(next)
              local.forceScroll = false
              report()
            }
          }
          defer(() => restore(0))
        }
      }
    }
    if (!open() && !a.inline) return
    report()
  }

  function report() {
    const a = aria()
    const d = derived()
    const hasDerived = d.hasItems || a.filteredItems !== undefined
    const candidates = hasDerived ? d.flatFilteredValues : values()
    // The highlight is a position: a list that changed under it highlights the item now there.
    const index = activeIndex()
    if (index != null && index < candidates.length) {
      const highlighted = (kernel.instance.state as { highlighted?: { value: unknown } })
        .highlighted
      if (!Object.is(highlighted?.value, candidates[index])) {
        if (hasDerived) setActive(index)
        kernel.set('highlighted', candidates[index] ?? undefined)
      }
    }
    const action = resolveHighlightSync({
      activeIndex: activeIndex(),
      candidateItems: candidates,
      autoHighlightMode: a.autoHighlight,
      lastHighlight: rootController.lastHighlight,
      comparer: a.isItemEqualToValue,
    })
    if (action.kind === 'highlight-first') {
      setActive(0)
      if (activeIndex() === 0) rootController.emitHighlight(candidates[0], 0, REASONS.none)
    } else if (action.kind === 'report-none') {
      rootController.emitHighlight(undefined, -1, REASONS.none)
      if (action.clearActive) setActive(null)
    } else if (action.kind === 'report-item') {
      rootController.emitHighlight(action.value, action.index, REASONS.none)
    }
  }

  /** An inline list in a dialog: the dialog's close hides it. */
  function inDialog() {
    const positioner = store.state.positionerElement
    return Boolean(aria().inline && positioner?.closest('[role="dialog"]'))
  }

  // The list emptied: the highlight goes, so a first ArrowDown highlights the first item.
  effects.add(
    () => [derived().hasItems, aria().autoHighlight, derived().flatFilteredValues.length],
    () => {
      if (derived().hasItems && aria().autoHighlight && derived().flatFilteredValues.length === 0) {
        rootController.setIndices({ activeIndex: null })
      }
    },
  )

  // The open anchor (`useListNavigation`'s initial sync): the selected item, else the first or
  // last item of an open by an arrow key.
  let wasNavigable = false
  let anchoredIndex: number | null = null
  effects.add(
    () => [interactionOpen() && store.state.positionerElement != null, local.selectedIndex],
    () => {
      const navigable = interactionOpen() && store.state.positionerElement != null
      const opened = navigable && !wasNavigable
      const moved = navigable && !opened && anchoredIndex !== local.selectedIndex
      anchoredIndex = local.selectedIndex
      if (moved && local.selectedIndex != null && focusItemOnOpen()) {
        anchorTo(local.selectedIndex)
      }
      const unmounted = !navigable && wasNavigable && aria().inline
      wasNavigable = navigable
      if (opened) highlightOnOpen(0)
      // An inline list that unmounts (in a closed dialog) drops its highlight.
      if (unmounted) {
        local.heldIndex = null
        inputController.syncOpen(false)
      }
      if (unmounted && activeIndex() != null) rootController.setIndices({ activeIndex: null })
    },
  )

  /** The open anchor's move (`onNavigate` without an event): ignored while closed. */
  function anchorTo(index: number) {
    if (!open() || store.select('transitionStatus') === 'ending') return
    // The open's highlight comes into view whatever opened it (`forceScrollIntoView`).
    local.forceScroll = true
    rootController.setIndices({ activeIndex: index, type: REASONS.none })
    local.forceScroll = false
  }

  function focusItemOnOpen() {
    const a = aria()
    if (store.state.queryChangedAfterOpen || (a.selectionMode === 'none' && !a.autoHighlight)) {
      return false
    }
    return local.focusItemOnOpen
  }

  function highlightOnOpen(runs: number) {
    if (!interactionOpen()) return
    const a = aria()
    const focusOnOpen = focusItemOnOpen()
    const list = values()
    // The selected index synced while closed (`useListNavigation`'s `selectedIndex`).
    const selected = a.selectionMode === 'none' ? null : local.selectedIndex
    // A renderer that binds the positioner before its items: the open's highlight waits for them.
    if (
      listbox().getOrderedItems().length === 0 &&
      (list.length > 0 || (focusOnOpen && selected !== null))
    ) {
      local.openRetry = true
      return
    }
    const key = local.openKey
    if (focusOnOpen && selected !== null) {
      if (selected >= listbox().getOrderedItems().length && runs < 4) {
        defer(() => highlightOnOpen(runs + 1))
        return
      }
      local.openKey = null
      if (activeIndex() !== selected) anchorTo(selected)
      return
    }
    if (activeIndex() != null || !focusOnOpen || (key == null && focusOnOpen !== true)) return
    if (list.length === 0) {
      if (runs < 2) queueMicrotask(() => highlightOnOpen(runs + 1))
      return
    }
    if (listbox().getOrderedItems().length === 0 && runs < 4) {
      defer(() => highlightOnOpen(runs + 1))
      return
    }
    local.openKey = null
    const last = key === 'ArrowUp' || (a.grid && key === 'ArrowLeft')
    const index = last ? lastEnabled(list.length) : firstEnabled(list.length)
    if (index !== -1) anchorTo(index)
  }

  const isDisabledIndex = (index: number) => {
    const a = aria()
    if (a.isItemDisabled?.(values()[index], index)) return true
    const element = listbox().getOrderedItems()[index]?.element
    return Boolean(element && (element.hidden || element.matches(':disabled')))
  }
  const isSkippedOnOpen = (index: number) =>
    isDisabledIndex(index) ||
    Boolean(listbox().getOrderedItems()[index]?.element.hasAttribute('data-disabled'))
  function firstEnabled(count: number) {
    for (let index = 0; index < count; index += 1) if (!isSkippedOnOpen(index)) return index
    return -1
  }
  function lastEnabled(count: number) {
    for (let index = count - 1; index >= 0; index -= 1) if (!isSkippedOnOpen(index)) return index
    return -1
  }

  // The Field's filled state follows the value.
  effects.add(
    () => [aria().selectionMode, aria().inputValue, aria().selectedValue],
    () => {
      const a = aria()
      const value = a.selectionMode === 'none' ? a.inputValue : a.selectedValue
      fieldOf()?.setFilled(
        a.selectionMode === 'none'
          ? value !== '' && value != null
          : Array.isArray(value)
            ? value.length > 0
            : value != null,
      )
    },
  )

  // Dismissal: Escape and a press outside the popup, the input, its group, the chips and Clear.
  const dismiss = new Dismiss(() => ({
    store: store as never,
    tree: base.tree(),
    open: open(),
    enabled: !aria().disabled && !aria().inline,
    escapeKey: true,
    outsidePress: (event: MouseEvent | TouchEvent) => {
      const target = getTarget(event) as Element | null
      const s = store.state
      return (
        !contains(s.triggerElement, target) &&
        !contains(local.clear, target) &&
        !contains(local.chipsContainer, target) &&
        !contains(s.inputGroupElement, target)
      )
    },
    outsidePressEvent: { mouse: 'sloppy', touch: 'intentional' },
    referencePress: () => false,
    bubbles: aria().inline ? true : undefined,
    isVirtualClick,
  }))
  const { referenceProps, floatingProps } = connectDismiss(
    base,
    dismiss,
    () => (open() || store.state.mounted) && !aria().inline,
  )
  const reactTreeProps: Props = {}
  for (const key of DISMISS_CAPTURE_KEYS) {
    reactTreeProps[key] = (event: unknown) => floatingProps[key](event)
  }

  // The input's press opens the list (`useClick`, `mousedown-only`, no toggle).
  const inputClickState = createClickState()
  const inputClick = createClick(
    () => ({
      store: interactionStore,
      enabled: !aria().disabled && aria().openOnInputClick,
      event: 'mousedown-only',
      toggle: false,
      touchOpenDelay: store.state.inputInsidePopup ? 0 : 100,
      reason: REASONS.inputPress,
    }),
    inputClickState,
  )
  const triggerClickState = createClickState()
  const triggerClick = createClick(
    () => ({
      store: interactionStore,
      enabled: !aria().disabled,
      event: 'mousedown',
      stickIfOpen: false,
    }),
    triggerClickState,
  )
  const interactionStore = {
    context: store.context,
    select: (key: 'open' | 'anchorElement') =>
      key === 'open' ? interactionOpen() : store.select('anchorElement'),
    setOpen: (next: boolean, details: any) => store.setOpen(next, details),
  }
  const setOpenMethod = (type: string) => {
    if (!open()) store.set('openMethod', type || null)
  }

  const triggerController = new ComboboxTriggerController(() => ({
    disabled: aria().disabled,
    inputInsidePopup: store.state.inputInsidePopup,
    triggerElement: () => store.state.triggerElement,
    positionerElement: () => store.state.positionerElement,
    listElement: () => store.state.listElement,
    forceMount,
    closeOnCancelledOpen: (event) =>
      store.setOpen(false, createChangeEventDetails(REASONS.cancelOpen, event)),
  }))

  /** Enter or Space with an item highlighted: the item's own click selects it. */
  function clickHighlightedItem(event: KeyboardEvent) {
    const index = activeIndex()
    // A highlight set before its item mounted holds the index only.
    const element =
      listbox().highlightedElement ??
      (index == null
        ? null
        : (listbox()
            .getOrderedItems()
            .find((item) => {
              const meta = item.getMeta()
              return meta.index == null
                ? Object.is(meta.value, values()[index])
                : meta.index === index
            })?.element ?? null))
    if (!element) return
    local.selectionEvent = event
    element.click()
    local.selectionEvent = null
  }

  // A runtime built in a render that never commits changes nothing until a part binds an element.
  base.whenConnected(() => effects.flush())

  function bindInput(element: HTMLInputElement, part: PopupPart) {
    local.input = element
    inputController.attach(element)
    const inside = () => Boolean(part.props.insidePopup) || aria().inline
    const sync = () => {
      inputDisabledProp = Boolean(part.props.disabled)
      const nextInside = inside()
      if (nextInside && !aria().hasInputValue && !store.state.inputElement) {
        rootController.setInputValue('', createChangeEventDetails(REASONS.none))
      }
      store.update({ inputElement: element, inputInsidePopup: nextInside })
    }
    sync()
    const stopProps = part.watchProps?.(sync)
    const dismissible = () => open() && (!inside() || aria().modal) && !aria().detachedInput
    const stopDismiss = effects.add(
      () => [dismissible()],
      () => {
        if (!dismissible()) return undefined
        const button = createDismissButton(element)
        element.before(button)
        local.startDismiss = button
        return () => {
          button.remove()
          if (local.startDismiss === button) local.startDismiss = null
        }
      },
    )
    return () => {
      stopProps?.()
      stopDismiss()
      if (local.input === element) local.input = null
      // An input that unmounts while focused sends no blur.
      if (!inside()) fieldOf()?.setFocused(false)
      if (store.state.inputElement === element) {
        store.update({ inputElement: null })
      }
    }
  }

  /** A visually hidden button that closes the popup, for screen readers (`useDismiss`). */
  function createDismissButton(next: HTMLElement) {
    const button = next.ownerDocument.createElement('span')
    button.setAttribute('role', 'button')
    button.setAttribute('aria-label', 'Dismiss')
    Object.assign(button.style, visuallyHiddenInput)
    button.addEventListener('click', (event) =>
      store.setOpen(false, createChangeEventDetails(REASONS.closePress, event, button)),
    )
    return button
  }

  /** The input's events after the author's; returns whether the engine still sees a keydown. */
  function inputEvent(type: string, event: Event, element: HTMLInputElement) {
    const synthetic = at(event, element)
    // A detached input's focus, composition and text are the caller's.
    if (aria().detachedInput && CALLER_INPUT_EVENTS.has(type)) return true
    switch (type) {
      case 'focus':
        inputController.handleFocus()
        return true
      case 'blur':
        inputController.handleBlur()
        return true
      case 'compositionstart':
        inputController.handleCompositionStart(element)
        return true
      case 'compositionend':
        inputController.handleCompositionEnd(synthetic)
        return true
      case 'change':
        // React's `onChange` also runs on `change` when the value is not the rendered one.
        if (element.value === (store.state.composingValue ?? String(aria().inputValue ?? ''))) {
          return true
        }
        inputController.handleChange(synthetic)
        return true
      case 'input':
        inputController.handleChange(synthetic)
        return true
      case 'pointerdown':
        local.pointerModality = true
        setOpenMethod((event as PointerEvent).pointerType)
        if (isVirtualPointerEvent(event as PointerEvent)) local.focusItemOnOpen = true
        else local.focusItemOnOpen = 'auto'
        referenceProps.onPointerDown(synthetic)
        inputClick.onPointerDown(synthetic)
        return true
      case 'mousedown':
        if (isVirtualClick(event as MouseEvent)) local.focusItemOnOpen = false
        referenceProps.onMouseDown?.(synthetic)
        inputClick.onMouseDown(synthetic)
        return true
      case 'click':
        if (isVirtualClick(event as MouseEvent)) local.focusItemOnOpen = false
        inputClick.onClick(synthetic)
        return true
      case 'keydown':
        return inputKeyDown(event as KeyboardEvent, element)
      default:
        return true
    }
  }

  /**
   * A grid's arrow key: across the cells of a row, or to the same column of the next row (the
   * nearest cell of a shorter one). Rows are the items' `row` elements, in the list's order.
   */
  function gridMove(key: string, loop: boolean): number | null {
    const items = listbox().getOrderedItems()
    if (items.length === 0) return null
    const current = activeIndex()
    if (current == null) {
      if (key !== 'ArrowDown' && key !== 'ArrowUp') return null
      return key === 'ArrowUp' ? lastEnabled(items.length) : firstEnabled(items.length)
    }
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const forward = (key === 'ArrowRight') !== Boolean(renderer().rtl)
      const next = current + (forward ? 1 : -1)
      if (next >= 0 && next < items.length) return next
      return loop ? (next < 0 ? items.length - 1 : 0) : current
    }
    const rows: number[][] = []
    let rowElement: Element | null | undefined
    items.forEach((item, index) => {
      const row = item.element.closest('[role="row"]')
      if (rows.length === 0 || row === null || row !== rowElement) rows.push([index])
      else rows[rows.length - 1].push(index)
      rowElement = row
    })
    const rowIndex = rows.findIndex((row) => row.includes(current))
    const column = rows[rowIndex].indexOf(current)
    let target = rowIndex + (key === 'ArrowDown' ? 1 : -1)
    if (target < 0 || target >= rows.length) {
      if (!loop) return current
      target = target < 0 ? rows.length - 1 : 0
    }
    const row = rows[target]
    return row[Math.min(column, row.length - 1)]
  }

  /** The input's keys: the controller's, then the list navigation (the engine's). */
  function inputKeyDown(event: KeyboardEvent, element: HTMLInputElement) {
    if (composingKey(event)) return false
    const synthetic = at(event, element)
    // As upstream's merged props: the input's own handler runs before the reference's.
    inputController.handleKeyDown(synthetic)
    referenceProps.onKeyDown(synthetic)
    local.pointerModality = false
    if (event.defaultPrevented) return false
    const a = aria()
    if (a.disabled) return false
    const vertical = event.key === 'ArrowDown' || event.key === 'ArrowUp'
    const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
    if (!interactionOpen()) {
      if (!vertical) return false
      if (event.ctrlKey || event.metaKey || event.altKey) return false
      stopEvent(event)
      local.openKey = event.key
      store.setOpen(true, createChangeEventDetails(REASONS.listNavigation, event, element))
      return false
    }
    if (store.select('transitionStatus') === 'ending') return false
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Home' || event.key === 'End') {
      return false
    }
    if ((event.key === 'PageUp' || event.key === 'PageDown') && !virtualizer.isActive()) {
      return false
    }
    // In grid mode the horizontal arrows edit the query until an item is highlighted.
    if (a.grid && horizontal && activeIndex() == null) return false
    if (!a.grid && horizontal) return false
    if (a.grid && (vertical || horizontal)) {
      const index = gridMove(event.key, a.loopFocus)
      if (index != null) {
        stopEvent(event)
        navigate(index, event)
      }
      return false
    }
    return vertical || horizontal || event.key === 'PageUp' || event.key === 'PageDown'
  }

  function bindTrigger(element: HTMLElement, part: PopupPart) {
    local.trigger = element
    store.set('triggerElement', element)
    const stopProps = part.watchProps?.(effects.flush)
    return () => {
      stopProps?.()
      local.cancelOpen?.()
      local.cancelOpen = undefined
      fieldOf()?.setFocused(false)
      if (local.trigger === element) local.trigger = null
      if (store.state.triggerElement === element) store.set('triggerElement', null)
    }
  }

  function triggerEvent(type: string, event: Event, element: HTMLElement, disabled: boolean) {
    const synthetic = at(event, element)
    const isDisabled = aria().disabled || disabled
    switch (type) {
      case 'pointerdown':
      case 'pointerenter':
        triggerController.trackPointerType((event as PointerEvent).pointerType)
        if (type === 'pointerdown') {
          setOpenMethod((event as PointerEvent).pointerType)
          triggerClick.onPointerDown(synthetic)
        }
        return
      case 'focus':
        fieldOf()?.setFocused(true)
        triggerController.handleFocus()
        return
      case 'blur': {
        if (!triggerController.isBlurOutsidePopup((event as FocusEvent).relatedTarget)) return
        const field = fieldOf()
        field?.setTouched(true)
        field?.setFocused(false)
        if (field?.validationMode === 'onBlur') {
          const a = aria()
          field.validation.commit(a.selectionMode === 'none' ? a.inputValue : a.selectedValue)
        }
        return
      }
      case 'mousedown': {
        if (isDisabled) return
        if (!store.state.inputInsidePopup) store.set('anchorElement', element)
        forceMount()
        if (triggerController.pointerType !== 'touch') {
          store.state.inputElement?.focus()
          if (!store.state.inputInsidePopup) event.preventDefault()
        }
        const wasOpen = open()
        triggerClick.onMouseDown(synthetic)
        if (!wasOpen) {
          local.cancelOpen?.()
          local.cancelOpen = triggerController.listenForCancelledOpen(element)
        }
        return
      }
      case 'click':
        if (isDisabled) return
        triggerClick.onClick(synthetic)
        return
      case 'keydown': {
        if (isDisabled) return
        const key = (event as KeyboardEvent).key
        if (key === 'ArrowDown' || key === 'ArrowUp') {
          stopEvent(event)
          store.setOpen(true, createChangeEventDetails(REASONS.listNavigation, event))
          store.state.inputElement?.focus()
          return
        }
        triggerTypeahead(event as KeyboardEvent)
        return
      }
      default:
    }
  }

  /** A closed single combobox selects the item a typed prefix matches, from its trigger. */
  const triggerLabels = () =>
    derived().hasItems ? values().map(stringifyValueLabel) : labelsRef.current
  const typeahead = new Typeahead(
    () => ({
      store: store as never,
      open: open(),
      listRef: {
        get current() {
          return triggerLabels()
        },
      } as never,
      elementsRef: undefined,
      activeIndex: null,
      selectedIndex: findSelectionIndex(
        values(),
        aria().selectedValue,
        aria().isItemEqualToValue,
        false,
      ),
      disabledIndices: undefined,
      onMatch: (index) => {
        const value = values()[index]
        if (value !== undefined) {
          rootController.setSelectedValue(value, createChangeEventDetails(REASONS.none))
        }
      },
      onTyping: undefined,
      resetMs: 750,
    }),
    -1,
  )
  function triggerTypeahead(event: KeyboardEvent) {
    const a = aria()
    if (open() || a.readOnly || a.disabled || a.selectionMode !== 'single') return
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === ' ' && !typeahead.isTyping) return
    forceMount()
    typeahead.onKeyDown(event)
  }

  /** A press on the input group or the chips container focuses the input and opens the list. */
  function pressEvent(
    event: MouseEvent,
    element: HTMLElement,
    ignore?: (target: Element | null) => boolean,
  ) {
    handleInputPress(
      {
        nativeEvent: event,
        currentTarget: element,
        preventDefault: () => event.preventDefault(),
      },
      {
        inputElement: store.state.inputElement,
        openOnInputClick: aria().openOnInputClick,
        disabled: aria().disabled,
        open: (nativeEvent) =>
          store.setOpen(true, createChangeEventDetails(REASONS.inputPress, nativeEvent)),
      },
      ignore,
    )
  }

  function bindInputGroup(element: HTMLElement) {
    store.set('inputGroupElement', element)
    return () => {
      if (store.state.inputGroupElement === element) store.set('inputGroupElement', null)
    }
  }

  function inputGroupEvent(event: MouseEvent, element: HTMLElement) {
    pressEvent(event, element, (target) => contains(local.chipsContainer, target))
  }

  function bindChips(element: HTMLElement) {
    local.chipsContainer = element
    return () => {
      if (local.chipsContainer === element) local.chipsContainer = null
    }
  }

  const chips = () =>
    local.chips
      .filter((chip) => chip.isConnected)
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))

  function bindChip(element: HTMLElement) {
    local.chips.push(element)
    return () => {
      const index = local.chips.indexOf(element)
      if (index !== -1) local.chips.splice(index, 1)
    }
  }

  const chipIndexOf = (element: Element) => {
    const list = chips()
    const chip = list.find((candidate) => contains(candidate, element))
    return chip ? list.indexOf(chip) : -1
  }

  function chipKeyDown(event: KeyboardEvent, element: HTMLElement) {
    const a = aria()
    if (a.disabled || a.readOnly) return
    const index = chipIndexOf(element)
    const selected = Array.isArray(a.selectedValue) ? a.selectedValue : []
    const action = handleChipKeyDown(at(event, element), {
      index,
      chipCount: chips().length,
      selectedCount: selected.length,
      direction: renderer().rtl ? 'rtl' : 'ltr',
    })
    if (action.kind === 'remove') {
      rootController.setIndices({
        activeIndex: null,
        selectedIndex: null,
        type: REASONS.keyboard,
        event,
      })
      rootController.setSelectedValue(
        selected.filter((_: unknown, i: number) => i !== index),
        createChangeEventDetails(REASONS.none, event),
      )
    } else if (action.kind === 'open') {
      // The app's own open state renders now: an input it shows on open takes the focus.
      flushSync(() => store.setOpen(true, createChangeEventDetails(REASONS.listNavigation, event)))
    }
    // A removed chip leaves with the render, which this handler's batch holds: the next chip is
    // found among the others.
    const list =
      action.kind === 'remove' ? chips().filter((chip) => !contains(chip, element)) : chips()
    if (action.nextIndex !== undefined) {
      const target = list[action.nextIndex]
      target?.focus()
      // A renderer that renders the chips again (not keyed) replaces the one that took the focus.
      const index = action.nextIndex
      const settle = (waits: number) => {
        const run = () => {
          const next = target?.isConnected === false ? chips()[index] : undefined
          if (next) next.focus()
          else if (target && waits < 4) settle(waits + 1)
        }
        if (waits < 3) queueMicrotask(run)
        else setTimeout(run, 0)
      }
      if (action.kind === 'remove') settle(0)
    } else if (store.state.inputElement) store.state.inputElement.focus()
    // An input the open state shows mounts after a renderer that renders later.
    else defer(() => store.state.inputElement?.focus())
  }

  function chipRemoveEvent(type: string, event: Event, element: HTMLElement, disabled = false) {
    const a = aria()
    if (type === 'mousedown') {
      event.preventDefault()
      return
    }
    if (disabled || a.disabled || a.readOnly) return
    if (type === 'keydown') {
      const key = (event as KeyboardEvent).key
      if (key !== 'Enter' && key !== ' ') return
    }
    const index = chipIndexOf(element)
    const selected = Array.isArray(a.selectedValue) ? a.selectedValue : []
    const details = createChangeEventDetails(REASONS.chipRemovePress, event)
    const removed = selected[index]
    if (
      shouldClearHighlightForRemovedChip({
        activeIndex: activeIndex(),
        values: values() as any[],
        removedItem: removed,
        comparer: a.isItemEqualToValue,
      })
    ) {
      rootController.setIndices({
        activeIndex: null,
        type: type === 'keydown' ? REASONS.keyboard : REASONS.pointer,
        event,
      })
    }
    rootController.setSelectedValue(
      selected.filter((_: unknown, i: number) => i !== index),
      details,
    )
    store.state.inputElement?.focus()
    if (!details.isPropagationAllowed) {
      if (type === 'keydown') stopEvent(event)
      else event.stopPropagation()
    }
  }

  function bindClear(element: HTMLElement) {
    local.clear = element
    return () => {
      if (local.clear === element) local.clear = null
    }
  }

  function highlightReason(event: Event | undefined) {
    if (event == null) return REASONS.none
    if (event.type.startsWith('key')) return REASONS.keyboard
    if (event.type.startsWith('mouse') || event.type.startsWith('pointer')) return REASONS.pointer
    return REASONS.none
  }

  function clearEvent(type: string, event: Event, disabled: boolean) {
    if (type === 'mousedown') {
      event.preventDefault()
      return
    }
    const a = aria()
    if (disabled || a.disabled || a.readOnly) return
    const reason = highlightReason(event)
    rootController.setInputValue('', createChangeEventDetails(REASONS.clearPress, event))
    if (a.selectionMode !== 'none') {
      rootController.setSelectedValue(
        getClearedSelection(a.selectedValue),
        createChangeEventDetails(REASONS.clearPress, event),
      )
      rootController.setIndices({ activeIndex: null, selectedIndex: null, type: reason, event })
    } else {
      rootController.setIndices({ activeIndex: null, type: reason, event })
    }
    store.state.inputElement?.focus()
  }

  function bindPositioner(element: HTMLElement, part: PopupPart) {
    return anchored.bindPositioner(element, part, {
      defaults: {
        get collisionAvoidance() {
          return DROPDOWN_COLLISION_AVOIDANCE as never
        },
      } as Props,
      lazyFlip: () => true,
      extend(add) {
        const isTouchOpen = () => store.state.openMethod === 'touch'
        const lockable = () => open() && store.state.modal
        let touchLock = false
        const measure = new Frame()
        const measureTouchLock = () => {
          touchLock = shouldTouchOpenLockScroll(lockable(), isTouchOpen(), element)
          effects.flush()
        }
        add(
          () => [lockable(), isTouchOpen()],
          () => {
            measureTouchLock()
            if (element.hidden) measure.request(measureTouchLock)
            return () => measure.cancel()
          },
        )
        const locked = () => lockable() && (!isTouchOpen() || touchLock)
        add(
          () => [locked(), store.state.activeTriggerElement],
          () => (locked() ? SCROLL_LOCKER.acquire(store.state.activeTriggerElement) : undefined),
        )
        add(
          () => [store.state.mounted && store.state.modal, store.state.activeTriggerElement],
          () => {
            if (!(store.state.mounted && store.state.modal)) return undefined
            const backdrop = element.ownerDocument.createElement('div')
            backdrop.setAttribute('role', 'presentation')
            backdrop.setAttribute('data-base-ui-inert', '')
            const clipPath = getBackdropClipPath(store.state.activeTriggerElement)
            backdrop.style.cssText = `position:fixed;inset:0;user-select:none;-webkit-user-select:none;${
              clipPath ? `clip-path:${clipPath};` : ''
            }`
            element.before(backdrop)
            local.backdrop = backdrop
            const stopInert = effects.add(
              () => [open()],
              () => {
                if (open()) backdrop.removeAttribute('inert')
                else backdrop.setAttribute('inert', '')
              },
            )
            return () => {
              stopInert()
              backdrop.remove()
              if (local.backdrop === backdrop) local.backdrop = null
            }
          },
        )
      },
    })
  }

  function bindPopup(element: HTMLElement, part: PopupPart) {
    const release = base.bindPopupElement(element)
    const cleanups: (() => void)[] = []
    const syncId = () => store.set('popupId', element.id || undefined)
    syncId()
    const stopProps = part.watchProps?.(() => {
      syncId()
      effects.flush()
    })
    const focusModal = () =>
      aria().popupFocusModal ?? (!store.state.inputInsidePopup || store.state.modal)
    cleanups.push(
      layer.connectFocusManager(element, part, {
        disabled: () => !store.state.mounted,
        modal: focusModal,
        closeOnFocusOut: () => true,
        initialFocus: () =>
          store.state.inputInsidePopup
            ? (type: string) => (type === 'touch' ? element : store.state.inputElement)
            : false,
        returnFocus: () => (store.state.inputInsidePopup ? true : false),
        ignoreInitialFocus: () => !store.state.inputInsidePopup,
        getInsideElements: () => [local.startDismiss, local.endDismiss],
        marker: () => local.backdrop,
      }),
    )
    // Placed again when the focus guards end up between the popup and its button.
    cleanups.push(
      effects.add(
        () => [
          store.state.mounted && focusModal(),
          local.endDismiss !== null && element.nextElementSibling !== local.endDismiss,
        ],
        () => {
          if (!(store.state.mounted && focusModal())) return undefined
          const button = createDismissButton(element)
          element.after(button)
          local.endDismiss = button
          return () => {
            button.remove()
            if (local.endDismiss === button) local.endDismiss = null
          }
        },
      ),
    )
    return () => {
      stopProps?.()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      if (store.state.popupId === element.id) store.set('popupId', undefined)
      release()
    }
  }

  /** The popup's own events: Escape, the press marks, focus that returns to the input. */
  function popupEventOf(type: string, event: Event, element: HTMLElement) {
    if (type === 'focusin') {
      const target = getTarget(event) as Element | null
      if (
        store.state.openMethod !== 'touch' &&
        (contains(store.state.listElement, target) || target === element)
      ) {
        store.state.inputElement?.focus()
      }
      return
    }
    popupEvent(floatingProps, type, at(event, element))
  }

  function bindList(element: HTMLElement) {
    // A list outside a positioner (inline, or not in the portal) stands for it.
    const standsIn =
      !store.state.positionerElement && (aria().inline || !element.closest('[data-base-ui-portal]'))
    store.update(
      standsIn ? { listElement: element, positionerElement: element } : { listElement: element },
    )
    return () => {
      if (store.state.listElement === element) store.set('listElement', null)
      if (store.state.positionerElement === element) store.set('positionerElement', null)
    }
  }

  function listKeyDown(event: KeyboardEvent) {
    const a = aria()
    if (a.disabled || a.readOnly) return
    if (event.key !== 'Enter' || activeIndex() == null) return
    stopEvent(event)
    clickHighlightedItem(event)
  }

  function bindEmpty(element: HTMLElement) {
    local.empty = element
    return () => {
      if (local.empty === element) local.empty = null
    }
  }

  function bindHiddenInput(element: HTMLInputElement) {
    local.hiddenInput = element
    return () => {
      if (local.hiddenInput === element) local.hiddenInput = null
    }
  }

  /** The item's events before the engine's; returns whether the engine still sees the event. */
  function itemEvent(type: string, event: Event, element: HTMLElement, props: Props) {
    const a = aria()
    const disabled = a.disabled || Boolean(props.disabled)
    switch (type) {
      case 'pointerdown':
        if ((event as PointerEvent).isPrimary) local.pointerDownItem = element
        event.preventDefault()
        return true
      case 'mousedown':
        event.preventDefault()
        return true
      case 'mousemove': {
        const move = event as MouseEvent
        local.pointerModality = true
        if (!a.highlightItemOnHover || !interactionOpen()) return false
        if (store.select('transitionStatus') === 'ending') return false
        if (move.movementX === 0 && move.movementY === 0 && platform.engine.webkit) return false
        if (listbox().highlightedElement === element) return false
        return true
      }
      case 'pointerout': {
        const leave = event as PointerEvent
        if (leave.relatedTarget && contains(element, leave.relatedTarget as Element)) return false
        if (!interactionOpen() || !local.pointerModality || leave.pointerType === 'touch') {
          return false
        }
        if (!a.highlightItemOnHover || a.keepHighlight) return false
        const related = leave.relatedTarget as Element | null
        if (
          listbox()
            .getOrderedItems()
            .some((item) => item.element === related)
        )
          return false
        navigate(null, event)
        return false
      }
      case 'mouseup': {
        const startedOnItem = local.pointerDownItem === element
        local.pointerDownItem = null
        if (
          !shouldCommitItemMouseUp({
            disabled,
            readOnly: a.readOnly,
            button: (event as MouseEvent).button,
            pointerStartedOnItem: startedOnItem,
            highlighted: listbox().highlightedElement === element,
          })
        ) {
          return false
        }
        press(element, props, event)
        return false
      }
      case 'click':
        if (disabled || a.readOnly) return false
        press(element, props, event)
        return false
      default:
        return true
    }
  }

  /** A press on an item: the engine commits it (`commit`), then the form submits if asked. */
  function press(element: HTMLElement, props: Props, event: Event) {
    local.pressedValue = props.value ?? null
    // An inline list's open state is the app's (a dialog's): the highlight waits for its answer.
    local.pressing = true
    // The app's answer (a dialog closing) renders before the highlight syncs.
    defer(() => {
      local.pressing = false
      if (aria().inline) syncHighlight()
    })
    const select = () => listbox().pressItem(element, event)
    if (aria().submitOnItemClick) {
      flushSync(select)
      // The renderer holds its write until the press handler returns; the form reads the DOM now.
      const input = store.state.inputElement
      if (input && input.form) input.value = String(aria().inputValue ?? '')
      rootController.requestSubmit()
    } else {
      select()
    }
  }

  /** The engine's commit of a press: the combobox applies it (`handleSelection`). */
  function commitPress(_: unknown, __: string, event: Event) {
    const onItemPress = (aria().onItemPress ?? options().onItemPress) as
      | ((value: unknown, event: Event) => void)
      | undefined
    if (onItemPress) {
      const pressed = local.selectionEvent ?? event
      local.selectionEvent = null
      onItemPress(local.pressedValue, pressed)
      return
    }
    rootController.handleSelection(event as MouseEvent, local.pressedValue)
  }

  /** Finds an item among the items: itself first, as `isItemEqualToValue` compares it to a value. */
  const sameItem = (item: unknown, other: unknown) =>
    Object.is(item, other) || aria().isItemEqualToValue(item, other)

  /** The engine's item meta: its value, `isItemDisabled`, its position when given. */
  function itemMeta(props: Props) {
    const value = props.value ?? null
    const index = props.index ?? findItemIndex(values() as any[], value, sameItem)
    return {
      value,
      disabled: Boolean(aria().isItemDisabled?.(value, index)),
      index: props.index,
    }
  }

  /** An item whose value changes claims its selected index again, as a new registration. */
  function bindItem(part: PopupPart) {
    let last = part.props.value
    return part.watchProps?.(() => {
      if (Object.is(part.props.value, last)) return
      last = part.props.value
      itemsChanged()
    })
  }

  /** The engine registered or removed an item: the highlight sync reads the list again. */
  let itemsQueued = false
  function itemsChanged() {
    if (itemsQueued) return
    itemsQueued = true
    queueMicrotask(() => {
      itemsQueued = false
      syncItemIds()
      restoreHeldIndex()
      store.set('itemsVersion', store.state.itemsVersion + 1)
      claimSelectedIndex()
      if (local.openRetry) {
        local.openRetry = false
        highlightOnOpen(0)
      }
      effects.flush()
    })
  }

  /**
   * The highlight is a position, as upstream's `activeIndex`: when the highlighted item unmounts,
   * the item now at its index takes it.
   */
  function restoreHeldIndex() {
    if (listbox().highlightedElement?.isConnected) return
    const held = activeIndex() ?? local.heldIndex
    if (held == null || !interactionOpen()) return
    if (derived().hasItems || aria().filteredItems !== undefined) return
    if (held < listbox().getOrderedItems().length) setActive(held)
  }

  /** Items rendered without `items` and without an index take their id from their position. */
  const positionedIds = new WeakSet<Element>()
  function syncItemIds() {
    const a = aria()
    if (derived().hasItems || a.filteredItems !== undefined || a.id == null) return
    listbox()
      .getOrderedItems()
      .forEach((item, index) => {
        const { element } = item
        if (item.getMeta().index != null) return
        if (element.id && !positionedIds.has(element)) return
        positionedIds.add(element)
        element.id = `${a.id}-${index}`
      })
  }

  function claimSelectedIndex() {
    const a = aria()
    if (derived().hasItems || a.selectionMode === 'none') return
    const list = values() as any[]
    for (let index = 0; index < list.length; index += 1) {
      const next = claimComboboxSelectedIndex({
        index,
        itemValue: list[index],
        values: list,
        selectedValue: a.selectedValue,
        selectionMode: a.selectionMode,
        comparer: a.isItemEqualToValue,
        currentIndex: local.selectedIndex,
      })
      local.selectedIndex = next
    }
    setSelectedIndex(local.selectedIndex)
  }

  /** The engine's params that depend on the collection: data while the items are known. */
  function engineCollection() {
    const a = aria()
    const d = derived()
    if (!d.hasItems && a.filteredItems === undefined) return {}
    return {
      items: d.flatFilteredValues,
      virtualized: true,
      itemToStringLabel: stringifyValueLabel,
      isItemDisabled: a.isItemDisabled
        ? (value: unknown) =>
            a.isItemDisabled!(value, findItemIndex(d.flatFilteredValues as any[], value, sameItem))
        : undefined,
      onItemHighlighted: (_: unknown, details: { reason: string; index: number }) => {
        const handle = virtualizer.get()
        if (handle && details.reason !== 'pointer') handle.scrollToIndex(details.index)
      },
    }
  }

  let holding = false
  const rendering = () =>
    holding || Boolean((renderer() as { rendering?: () => boolean }).rendering?.())
  const deferred = { version: 0, pending: false, after: [] as (() => void)[] }
  const api = {
    ...base.api,
    /** Changes with each render that deferred the effects; the root's commit runs them. */
    deferredVersion: () => deferred.version,
    commit() {
      if (!(kernel.instance.state as { connected?: boolean }).connected)
        kernel.set('connected', true)
      effects.release()
      if (!deferred.pending) return
      deferred.pending = false
      effects.flush()
      for (const fn of deferred.after.splice(0)) fn()
    },
    /** Runs `fn` with what it asks of `afterEffects` held for the root's next commit. */
    holdEffects(fn: () => void) {
      holding = true
      try {
        fn()
      } finally {
        holding = false
      }
    },
    /** Runs `fn` after the effects of the change a render writes (upstream's passive effect). */
    afterEffects(fn: () => void) {
      if (!rendering()) {
        fn()
        return
      }
      deferred.version += 1
      deferred.pending = true
      deferred.after.push(fn)
    },
    /** The Virtualizer registry a renderer's host shares with a `Virtualizer` in the list. */
    virtualizer,
    reactTreeProps,
    portalGuards: layer.portalGuards,
    rootController,
    derived,
    activeIndex,
    selectedIndex: () => local.selectedIndex,
    engineCollection,
    itemMeta,
    itemsChanged,
    commitPress,
    onHighlightCause,
    bindInput,
    inputEvent,
    /** Binds an input the caller renders (`inputQuery`); returns its cleanup. */
    bindDetachedInput: (element: HTMLInputElement | HTMLTextAreaElement) =>
      bindInput(element as HTMLInputElement, { props: {} }),
    /**
     * A detached input's keydown, pointerdown, mousedown or click: the runtime's handling of the
     * input's own, then the list navigation for a keydown the runtime leaves to it.
     */
    detachedInputEvent(type: string, event: Event, element: Element) {
      const forward = inputEvent(type, event, element as HTMLInputElement)
      if (type === 'keydown' && forward) listbox().onListKeyDown(event as KeyboardEvent)
    },
    /** Presses the highlighted item for a key the caller handles (MentionInput's Enter). */
    clickHighlightedItem: (event: KeyboardEvent) => clickHighlightedItem(event),
    bindTrigger,
    triggerEvent,
    bindInputGroup,
    inputGroupEvent,
    bindChips,
    chipsEvent: (event: MouseEvent, element: HTMLElement) =>
      pressEvent(event, element, (target) => chipIndexOf(target as Element) !== -1),
    /** A press on a chip, after the chip's own handler (which may prevent it), as on its chips. */
    chipPress: (event: MouseEvent, element: HTMLElement) => {
      const container = local.chipsContainer
      if (!container || !contains(container, element)) return
      const target = getTarget(event) as Element | null
      const control = target?.closest?.('button,input,select,textarea,a[href],[role="button"]')
      if (control && control !== element && contains(element, control)) return
      pressEvent(event, container)
    },
    bindChip,
    chipKeyDown,
    chipRemoveEvent,
    bindClear,
    clearEvent,
    bindPortal: keep(layer.bindPortal),
    bindPositioner: keep(bindPositioner),
    bindPopup: keep(bindPopup),
    popupEvent: popupEventOf,
    bindArrow: keep(anchored.bindArrow),
    bindList,
    listKeyDown,
    bindEmpty,
    bindHiddenInput,
    itemEvent,
    bindItem,
    setLabelId: (id: string | undefined) => store.set('labelId', id),
    /** The Field's control: the input, or the trigger when the input is inside the popup. */
    controlElement: (): HTMLElement | null =>
      store.state.inputInsidePopup ? local.trigger : (store.state.inputElement ?? local.trigger),
    /** Moves focus to the input, or the trigger when the input is inside the popup. */
    focusControl: () => api.controlElement()?.focus(),
    destroy() {
      stopAria()
      base.destroy()
      dismiss.dispose()
      triggerController.dispose()
      rootController.dispose()
      inputClick.dispose()
      triggerClick.dispose()
      typeahead.dispose()
    },
  }
  // The value, the input value and the options the list derives from are the instance's.
  // A change a render writes runs the effects on the root's commit, as upstream's layout effects.
  const stopAria = kernel.instance.watch((tracker) => {
    host.aria(tracker)
    derived()
    activeDescendant(null)
    if (!built) return
    base.mirror()
    if (rendering()) {
      deferred.version += 1
      deferred.pending = true
      return
    }
    effects.flush()
  })
  built = true
  return api
}

export type ComboboxRuntime = ReturnType<typeof createComboboxRuntime>
