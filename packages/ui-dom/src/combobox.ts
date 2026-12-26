import { composingKey } from './popups/event'
import {
  INITIAL_LAST_HIGHLIGHT,
  REASONS,
  createChangeEventDetails,
  createControllableState,
  createGenericEventDetails,
  findRenderedLabelMatchIndex,
  findSelectionIndex,
  findSerializedMatchIndex,
  getBackspaceRemovalIndex,
  getChipKeyAction,
  getEscapeClear,
  getInitialInputValue,
  getInputChipFocusIndex,
  isTypedInput,
  nextLastHighlight,
  selectedValueIncludes,
  shouldFillInputOnSelection,
  toggleSelectedItem,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  ChipKeyAction,
  ControllableState,
  ItemEqualityComparer,
  LastHighlight,
  ReactiveHost,
} from '@hamur/ui-core'
import { getOverflowAncestors } from '@floating-ui/dom'
import { EMPTY_ARRAY } from '@hamur/ui-utils/empty'
import { isElement, isHTMLElement } from '@floating-ui/utils/dom'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { isInteractiveElement } from './popups/element'
import { stopEvent } from './popups/event'
import { isMouseWithinBounds } from './popups/pointerBounds'
import { Timeout } from './popups/timeout'
import { isScrollableY } from './scrollable'
import type { VirtualizerRegistry } from './virtualizer-host'

/**
 * Resets the scroll position of a filtered list to the top. A virtualized list owns its scroller, so
 * only a regular list is reset, directly: a stale composite registry could otherwise select a
 * reordered item and scrolling could escape the popup.
 */
export function resetListScroll(list: HTMLElement, popup: HTMLElement | null) {
  for (const ancestor of getOverflowAncestors(list.firstElementChild ?? list)) {
    if (
      !isHTMLElement(ancestor) ||
      (popup ? !contains(popup, ancestor) : ancestor.getAttribute('role') === 'dialog')
    ) {
      break
    }

    if (isScrollableY(ancestor)) {
      ancestor.scrollTop = 0
      break
    }
  }
}

/** What a press on the input group, the chips container or the input does to the combobox. */
export interface InputPressHost {
  /** The input element to focus. */
  inputElement: HTMLInputElement | null
  openOnInputClick: boolean
  disabled: boolean
  open: (event: MouseEvent) => void
}

/**
 * A press on the input, its group or the chips container: focuses the input and opens the popup,
 * unless it landed on an interactive element of its own (a chip remove button, say).
 */
export function handleInputPress(
  event: {
    nativeEvent: MouseEvent
    currentTarget: EventTarget | null
    baseUIHandlerPrevented?: boolean | undefined
    preventDefault: () => void
  },
  host: InputPressHost,
  shouldIgnoreTarget?: ((target: Element | null) => boolean) | undefined,
) {
  if (event.baseUIHandlerPrevented) {
    return
  }

  const target = getTarget(event.nativeEvent)
  const targetElement = isElement(target) ? target : null
  if (
    targetElement !== event.currentTarget &&
    (shouldIgnoreTarget?.(targetElement) || isInteractiveElement(targetElement))
  ) {
    return
  }

  event.preventDefault()

  if (host.disabled) {
    return
  }

  host.inputElement?.focus()

  if (host.openOnInputClick) {
    host.open(event.nativeEvent)
  }
}

export interface ComboboxKeyEvent {
  type: string
  key: string
  which?: number
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  metaKey: boolean
  nativeEvent: KeyboardEvent
  currentTarget: HTMLInputElement
  preventDefault: () => void
  stopPropagation: () => void
}

export interface ComboboxChangeEvent {
  nativeEvent: Event
  currentTarget: HTMLInputElement
}

/**
 * The input's view of the combobox. Read on every call, so a value reflects the render the event
 * handler belongs to.
 */
export interface ComboboxInputParams {
  open: boolean
  mounted: boolean
  inline: boolean
  disabled: boolean
  readOnly: boolean
  direction: 'ltr' | 'rtl'
  selectionMode: 'single' | 'multiple' | 'none'
  autoHighlightMode: false | 'always' | 'input-change'
  selectedValue: any
  inputValue: unknown
  /** The rendered chips, when the input sits in a `Combobox.Chips`. */
  chips: ReadonlyArray<HTMLElement | null> | null
  // Store reads that must be live.
  activeIndex: () => number | null
  openOnInputClick: () => boolean
  inputInsidePopup: () => boolean
  valuesRef: () => ArrayLike<unknown>
  // Commands.
  setFocused: (focused: boolean) => void
  setTouched: (touched: boolean) => void
  validate: (value: unknown) => void
  validateOnBlur: boolean
  setComposingValue: (value: string | null) => void
  setOpen: (open: boolean, eventDetails: any) => void
  setInputValue: (value: string, eventDetails: any) => void
  setSelectedValue: (value: any, eventDetails: any) => void
  setIndices: (indices: {
    activeIndex?: number | null
    selectedIndex?: number | null
    type?: any
    event?: Event
  }) => void
  getHighlightReason: (event: Event | undefined) => any
  clickHighlightedItem: (activeIndex: number, event: KeyboardEvent) => void
  focusChip: (index: number) => void
}

/**
 * The events of the combobox input: the IME composition, the typed query (open, clear and
 * highlight), the keys that edit the selection, the chip hand-over and the highlight an inline
 * list keeps across a blur.
 */
export class ComboboxInputController {
  /** The input a composition runs in: a removed one ends without `compositionend` in Chromium. */
  private composingInput: Element | null = null

  private lastActiveIndex: number | null = null

  constructor(private getParams: () => ComboboxInputParams) {}

  /** Another input took the place of the one a composition ran in. */
  attach(input: Element) {
    if (this.composingInput && this.composingInput !== input) {
      this.composingInput = null
      this.getParams().setComposingValue(null)
    }
  }

  /** Restores the saved highlight on refocus only within the same open cycle. */
  syncOpen(open: boolean) {
    if (!open) {
      this.lastActiveIndex = null
    }
  }

  private clearHighlight(event: Event) {
    const params = this.getParams()
    params.setIndices({
      activeIndex: null,
      selectedIndex: null,
      type: params.getHighlightReason(event),
      event,
    })
  }

  handleFocus() {
    const params = this.getParams()
    params.setFocused(true)

    if (!params.inline) {
      return
    }

    const nextActiveIndex = this.lastActiveIndex
    this.lastActiveIndex = null

    if (
      nextActiveIndex == null ||
      // `valuesRef` can be sparse, so guard against restoring a removed slot.
      !Object.hasOwn(params.valuesRef(), nextActiveIndex)
    ) {
      return
    }

    params.setIndices({ activeIndex: nextActiveIndex })
  }

  handleBlur() {
    const params = this.getParams()
    params.setTouched(true)
    params.setFocused(false)

    const activeIndex = params.activeIndex()
    if (params.inline && activeIndex !== null && params.autoHighlightMode !== 'always') {
      this.lastActiveIndex = activeIndex
      params.setIndices({ activeIndex: null })
    }

    if (params.validateOnBlur) {
      params.validate(params.selectionMode === 'none' ? params.inputValue : params.selectedValue)
    }
  }

  handleCompositionStart(input: HTMLInputElement) {
    if (platform.os.android) {
      return
    }
    this.composingInput = input
    this.getParams().setComposingValue(input.value)
  }

  handleCompositionEnd(event: ComboboxChangeEvent) {
    const params = this.getParams()
    this.composingInput = null
    const next = event.currentTarget.value
    params.setComposingValue(null)
    params.setInputValue(next, createChangeEventDetails(REASONS.inputChange, event.nativeEvent))
  }

  handleChange(event: ComboboxChangeEvent) {
    const params = this.getParams()
    const { nativeEvent } = event
    const autoHighlightEnabled = Boolean(params.autoHighlightMode)
    // Autofill may not provide `inputType` (Chrome) or may report `insertReplacementText`
    // (Firefox).
    const inputType = (nativeEvent as InputEvent).inputType
    const autofillLikeInput = !inputType || inputType === 'insertReplacementText'
    // During composition the input is always considered typed into.
    const shouldOpenOnInput = this.composingInput !== null || !autofillLikeInput

    const maybeOpenOnInput = (trimmed: string) => {
      if (params.readOnly || params.disabled || !trimmed || !shouldOpenOnInput) {
        return
      }

      params.setOpen(true, createChangeEventDetails(REASONS.inputChange, nativeEvent))
      // When autoHighlight is enabled, keep the highlight (will be set to 0 in root).
      if (!autoHighlightEnabled) {
        this.clearHighlight(nativeEvent)
      }
    }

    // During IME composition, avoid propagating controlled updates to prevent filtering the
    // options prematurely so `Empty` won't show incorrectly. This can't be relied on for Android
    // because of how it handles composition events with some keyboards (e.g. Samsung keyboard
    // with predictive text on treats all text as always-composing).
    // https://github.com/mui/base-ui/issues/2942
    if (this.composingInput) {
      const nextVal = event.currentTarget.value
      params.setComposingValue(nextVal)

      if (nextVal === '' && !params.openOnInputClick() && !params.inputInsidePopup()) {
        params.setOpen(false, createChangeEventDetails(REASONS.inputClear, nativeEvent))
      }

      const trimmed = nextVal.trim()
      const shouldMaintainHighlight = autoHighlightEnabled && trimmed !== ''

      maybeOpenOnInput(trimmed)

      if (params.open && params.activeIndex() !== null && !shouldMaintainHighlight) {
        this.clearHighlight(nativeEvent)
      }

      return
    }

    const inputChangeDetails = createChangeEventDetails(REASONS.inputChange, nativeEvent)
    params.setInputValue(event.currentTarget.value, inputChangeDetails)

    if (inputChangeDetails.isCanceled) {
      return
    }

    const empty = event.currentTarget.value === ''
    const clearDetails = createChangeEventDetails(REASONS.inputClear, nativeEvent)

    if (empty && !params.inputInsidePopup()) {
      if (params.selectionMode === 'single') {
        params.setSelectedValue(null, clearDetails)
      }

      if (!params.openOnInputClick()) {
        params.setOpen(false, clearDetails)
      }
    }

    maybeOpenOnInput(event.currentTarget.value.trim())

    // When the user types, ensure the list resets its highlight so that virtual focus returns to
    // the input (aria-activedescendant is cleared).
    if (params.open && params.activeIndex() !== null && !autoHighlightEnabled) {
      this.clearHighlight(nativeEvent)
    }
  }

  handleKeyDown(event: ComboboxKeyEvent) {
    if (composingKey(event)) return
    const params = this.getParams()
    if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) {
      return
    }

    const { open, inline, selectionMode, selectedValue } = params

    if (params.disabled || params.readOnly) {
      // Browsing can highlight an item, and Enter there must not submit the form.
      if (params.readOnly && event.key === 'Enter' && open && params.activeIndex() !== null) {
        stopEvent(event)
      }
      return
    }

    const input = event.currentTarget
    const scrollAmount = input.scrollWidth - input.clientWidth
    const isRTL = params.direction === 'rtl'

    if (event.key === 'Home') {
      stopEvent(event)
      const cursor = platform.engine.gecko && isRTL ? input.value.length : 0
      input.setSelectionRange(cursor, cursor)
      input.scrollLeft = 0
      return
    }

    if (event.key === 'End') {
      stopEvent(event)
      const cursor = platform.engine.gecko && isRTL ? 0 : input.value.length
      input.setSelectionRange(cursor, cursor)
      input.scrollLeft = isRTL ? -scrollAmount : scrollAmount
      return
    }

    if (!params.mounted && event.key === 'Escape') {
      const { isClear, value } = getEscapeClear(selectionMode, selectedValue)

      const details = createChangeEventDetails(REASONS.escapeKey, event.nativeEvent)
      params.setInputValue('', details)
      params.setSelectedValue(value, details)

      if (!isClear && !inline && !details.isPropagationAllowed) {
        event.stopPropagation()
      }

      return
    }

    // Handle deletion when the input is empty.
    if (
      params.chips &&
      event.key === 'Backspace' &&
      input.value === '' &&
      Array.isArray(selectedValue) &&
      selectedValue.length > 0
    ) {
      const removalIndex = getBackspaceRemovalIndex(params.chips.length, selectedValue.length)

      const newValue = selectedValue.filter((_: any, index: number) => index !== removalIndex)
      // If the removed item was also the active (highlighted) item, clear highlight
      this.clearHighlight(event.nativeEvent)
      params.setSelectedValue(newValue, createChangeEventDetails(REASONS.none, event.nativeEvent))
      return
    }

    if (params.chips) {
      const chipFocus = getInputChipFocusIndex({
        key: event.key,
        direction: params.direction,
        selectionStart: input.selectionStart,
        selectedCount: selectedValue.length,
        renderedChipsCount: params.chips.length,
      })

      if (chipFocus.handled) {
        event.preventDefault()
        if (chipFocus.nextIndex !== undefined) {
          params.focusChip(chipFocus.nextIndex)
        }
      }
    }

    // Space types into a non-empty input, and otherwise selects the highlighted item.
    if (event.key === ' ' && open && input.value === '') {
      stopEvent(event)
      const activeIndex = params.activeIndex()
      if (activeIndex !== null) {
        params.clickHighlightedItem(activeIndex, event.nativeEvent)
      }
      return
    }

    if (event.key === 'Enter' && open) {
      const activeIndex = params.activeIndex()
      const { nativeEvent } = event

      if (activeIndex === null) {
        if (inline) {
          return
        }

        // Allow form submission when no item is highlighted.
        params.setOpen(false, createChangeEventDetails(REASONS.none, nativeEvent))
        return
      }

      stopEvent(event)
      params.clickHighlightedItem(activeIndex, nativeEvent)
    }
  }
}

export interface ComboboxChipKeyEvent {
  type: string
  nativeEvent: KeyboardEvent
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  preventDefault: () => void
  stopPropagation: () => void
}

/**
 * The action a key press on a chip asks for, with the default of the key already prevented.
 * Removing and opening are for the caller to run: they change the selection and the popup, and
 * the focus that follows has to wait for the render.
 */
export function handleChipKeyDown(
  event: ComboboxChipKeyEvent,
  params: {
    index: number
    chipCount: number
    selectedCount: number
    direction: 'ltr' | 'rtl'
  },
): ChipKeyAction {
  const action = getChipKeyAction({
    key: event.key,
    index: params.index,
    chipCount: params.chipCount,
    selectedCount: params.selectedCount,
    direction: params.direction,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    altKey: event.altKey,
  })

  if (action.kind === 'focus' && action.preventDefault) {
    event.preventDefault()
  } else if (action.kind === 'remove' || action.kind === 'open') {
    stopEvent(event)
  } else if (event.key === 'Enter' || event.key === ' ') {
    stopEvent(event)
  }

  return action
}

export interface ComboboxTriggerParams {
  disabled: boolean
  inputInsidePopup: boolean
  triggerElement: () => HTMLElement | null
  positionerElement: () => HTMLElement | null
  listElement: () => HTMLElement | null
  forceMount: () => void
  closeOnCancelledOpen: (event: MouseEvent) => void
}

/**
 * The trigger's gestures: the force mount of the items on focus and the cancelled open (a press
 * that opened the popup and was released outside of it, for an input inside the popup).
 */
export class ComboboxTriggerController {
  private focusTimeout = new Timeout()

  /** The pointer type of the last pointer event on the trigger. */
  pointerType: string = ''

  constructor(private getParams: () => ComboboxTriggerParams) {}

  dispose() {
    this.focusTimeout.clear()
  }

  trackPointerType(pointerType: string) {
    this.pointerType = pointerType
  }

  handleFocus() {
    if (this.getParams().disabled) {
      return
    }

    this.focusTimeout.start(0, () => this.getParams().forceMount())
  }

  /** Whether focus left the trigger for something outside the popup. */
  isBlurOutsidePopup(relatedTarget: EventTarget | null) {
    return !contains(this.getParams().positionerElement(), relatedTarget as Element | null)
  }

  /** Listens for the release of the press that opened the popup. */
  listenForCancelledOpen(trigger: Element): (() => void) | undefined {
    if (!this.getParams().inputInsidePopup) {
      return undefined
    }

    const doc = ownerDocument(trigger)
    const handleMouseUp = (mouseEvent: MouseEvent) => {
      const params = this.getParams()
      const currentTriggerElement = params.triggerElement()
      if (!currentTriggerElement) {
        return
      }

      const mouseUpTarget = getTarget(mouseEvent) as Element | null

      if (
        contains(currentTriggerElement, mouseUpTarget) ||
        contains(params.positionerElement(), mouseUpTarget) ||
        contains(params.listElement(), mouseUpTarget)
      ) {
        return
      }

      if (isMouseWithinBounds(mouseEvent, currentTriggerElement)) {
        return
      }

      params.closeOnCancelledOpen(mouseEvent)
    }

    doc.addEventListener('mouseup', handleMouseUp, { once: true })
    return () => doc.removeEventListener('mouseup', handleMouseUp)
  }
}

/** The Root's props its controlled pairs read. */
export interface ComboboxValueProps {
  /** `undefined` is `'none'`. */
  readonly selectionMode?: 'single' | 'multiple' | 'none' | undefined
  readonly selectedValue?: any
  readonly defaultSelectedValue?: any
  readonly inputValue?: any
  readonly defaultInputValue?: any
}

export interface ComboboxValueState {
  selectedValue: ControllableState<any>
  inputValue: ControllableState<any>
  /** The input's value when the Root was created: the default of `inputValue`. */
  readonly initialInputValue: any
}

/**
 * The Root's two controlled pairs, as upstream's `AriaCombobox` makes them with `useControlled`:
 * the selected value (an empty array by default in multiple mode, `null` otherwise) and the input
 * value, whose default in single mode without an input value prop is the selected value's label.
 */
export function createComboboxValueState(
  host: ReactiveHost,
  getProps: () => ComboboxValueProps,
  stringifyValueLabel: (value: any) => string,
): ComboboxValueState {
  const selectedValue = createControllableState<any>(host, {
    controlled: () => getProps().selectedValue,
    default: () => {
      const props = getProps()
      return props.selectionMode === 'multiple'
        ? (props.defaultSelectedValue ?? EMPTY_ARRAY)
        : (props.defaultSelectedValue ?? null)
    },
    name: 'Combobox',
    state: 'selectedValue',
  })
  let initial: { value: any } | undefined
  // Read once, the first time the input value is used.
  const readInitialInputValue = () => {
    initial ??= {
      value: host.untrack(() => {
        const props = getProps()
        const single = props.selectionMode === 'single'
        return getInitialInputValue({
          hasInputValue: props.inputValue !== undefined || props.defaultInputValue !== undefined,
          defaultInputValue: props.defaultInputValue,
          single,
          selectedLabel: single ? stringifyValueLabel(selectedValue.value) : '',
        })
      }),
    }
    return initial.value
  }
  const inputValue = createControllableState<any>(host, {
    controlled: () => getProps().inputValue,
    default: readInitialInputValue,
    name: 'Combobox',
    state: 'inputValue',
  })
  return {
    selectedValue,
    inputValue,
    get initialInputValue() {
      return readInitialInputValue()
    },
  }
}

/** The part of the root's store the selection, highlight and input value paths read and write. */
export interface ComboboxRootStore {
  readonly state: {
    readonly selectedValue: any
    readonly inputInsidePopup: boolean
    readonly inputElement: HTMLInputElement | null
    readonly activeIndex: number | null
    readonly listElement: HTMLElement | null
    readonly virtualized: boolean
  }
  set(key: 'selectedValue', value: any): void
  set(key: 'activeIndex', value: number | null): void
  set(key: 'forceMounted', value: boolean): void
  update(values: { activeIndex?: number | null; selectedIndex?: number | null }): void
  setOpen(open: boolean, eventDetails: ChangeEventDetails<any>): void
}

/** What `setIndices` changes: an index left `undefined` keeps its value. */
export interface ComboboxIndicesUpdate {
  activeIndex?: number | null | undefined
  selectedIndex?: number | null | undefined
  /** Why the highlight changed (`onItemHighlighted`'s reason); `'none'` when omitted. */
  type?: string | undefined
  event?: Event | undefined
}

/**
 * The values the adapter's selected index effect depends on, read (and tracked) by that effect and
 * handed to `syncSelectedIndex`.
 */
export interface ComboboxSelectedIndexInput {
  open: boolean
  /** The query the list was frozen with on close; `null` once released. */
  closeQuery: string | null
  selectionMode: 'single' | 'multiple' | 'none'
  selectedValue: any
  multiple: boolean
  isItemEqualToValue: ItemEqualityComparer
  /** Whether the root has an `items` prop: the selected index is then looked up in it. */
  hasItems: boolean
  flatFilteredValues: readonly any[]
}

/**
 * A request to highlight once the query (typed, or cleared by a selection) has settled. The adapter
 * holds it: its highlight effect resolves it.
 */
export interface ComboboxPendingQueryHighlight {
  hasQuery: boolean
  selection?: boolean | undefined
  /** The value a selection-driven clear just added, kept highlighted through the restore. */
  toggledValue?: any
}

/**
 * The root's view of the combobox for the input value path (`setInputValue`,
 * `handleInterruptedReopen` and the selected label sync). Read on every call; the values are the
 * rendered ones, as the adapter's handlers read them.
 */
export interface ComboboxInputValueParams {
  /** Calls the consumer's `onInputValueChange` (Vue and Angular emit it). */
  onInputValueChange: (value: string, eventDetails: ChangeEventDetails<any>) => void
  /** Sets the adapter's own input value state (a controlled one keeps the prop). */
  setUncontrolledInputValue: (value: string) => void
  /** The rendered input value. */
  inputValue: unknown
  open: boolean
  inline: boolean
  /** Whether the input sits inside the popup, as the adapter renders it. */
  inputInsidePopup: boolean
  autoHighlightMode: false | 'always' | 'input-change'
  /** Whether the root has an `inputValue` or `defaultInputValue` prop. */
  hasInputValue: boolean
  /** The query the list was frozen with on close; `null` once released. */
  closeQuery: string | null
  setCloseQuery: (query: string | null) => void
  queryChangedAfterOpen: boolean
  setQueryChangedAfterOpen: (changed: boolean) => void
  setPendingQueryHighlight: (request: ComboboxPendingQueryHighlight | null) => void
  /** The label of the selected value in single mode, `''` otherwise. */
  selectedLabel: string
  /** Whether a single selection's label is what the input shows (input outside the popup). */
  inputMatchesSelectedValue: boolean
  /**
   * Schedules the release of the selected label sync, which lets one write through per update.
   * Defaults to a microtask (Solid's); Vue passes `nextTick`, Svelte `tick`, Angular (which does
   * not dedupe) runs it at once, and the mirror releases it per commit itself.
   */
  scheduleSelectedLabelSyncRelease?: ((release: () => void) => void) | undefined
}

/**
 * The root's view of the combobox for the hidden input's autofill (`handleAutofill`). Read when the
 * autofill arrives; the match itself runs a microtask later with those same values, as upstream's
 * `onChange` closure does.
 */
export interface ComboboxAutofillParams {
  disabled: boolean
  readOnly: boolean
  /** Whether the root has an `items` prop. */
  hasItems: boolean
  itemToStringValue: ((item: any) => string) | undefined
  itemToStringLabel: ((item: any) => string) | undefined
  /** The text each mounted item rendered, in list order (the composite list's labels). */
  labelsRef: { current: ReadonlyArray<string | null | undefined> }
  /** Mounts the closed list (or derives its labels for `items`) so the autofill can match. */
  forceMount: () => void
  /** The value the hidden input shows: the serialized selected value. */
  serializedValue: string
  /**
   * Schedules putting `serializedValue` back into the hidden input after an autofill, as a
   * controlled input shows the value it holds. React restores its controlled input itself, so the
   * mirror omits it; Svelte and Solid pass a microtask, Vue `nextTick`, Angular runs it at once.
   */
  scheduleHiddenInputRestore?: ((restore: () => void) => void) | undefined
  /** Schedules the match of an autofill after the mount `forceMount` asked for; a microtask by default. */
  scheduleAutofill?: ((match: () => void) => void) | undefined
}

/**
 * The root's view of the combobox for the selection path. Read on every call, so a value reflects
 * the props and state the event handler belongs to. The input value fields are optional only until
 * Vue, Svelte, Angular and Solid switch to the controller's `setInputValue` (BN-290); they then
 * become required and the `setInputValue` param goes. The autofill fields are optional only until
 * they switch to `handleAutofill` (BN-291).
 */
export interface ComboboxRootParams
  extends Partial<ComboboxInputValueParams>, Partial<ComboboxAutofillParams> {
  selectionMode: 'single' | 'multiple' | 'none'
  fillInputOnItemPress: boolean
  isItemEqualToValue: ItemEqualityComparer
  /**
   * The selected value a press in multiple mode toggles from. An adapter whose own state settles
   * after the event passes `store.state.selectedValue`, which `setSelectedValue` updates at once.
   */
  selectedValue: any
  /** The `selectedValue` prop: `undefined` when the selection is uncontrolled. */
  controlledSelectedValue: any
  /** Calls the consumer's `onSelectedValueChange` (Vue and Angular emit it). */
  onSelectedValueChange: (value: any, eventDetails: ChangeEventDetails<any>) => void
  /** Sets the adapter's own selected value state (a controlled one keeps the prop). */
  setUncontrolledSelectedValue: (value: any) => void
  /**
   * The adapter's own input value setter, for an adapter not yet on the controller's
   * `setInputValue` (BN-290): the selection path writes the input through it when it is passed.
   */
  setInputValue?: ((value: string, eventDetails: ChangeEventDetails<any>) => void) | undefined
  /** The label the input shows for a value. */
  stringifyValueLabel: (value: any) => string
  popupElement: () => HTMLElement | null
  /** The combobox input: its text tells whether a press in multiple mode ends a filter. */
  inputElement: () => HTMLInputElement | null
  hiddenInputElement: () => HTMLInputElement | null
  /** The event that started the selection (the `pointerdown` before a `click`), taken once. */
  selectionEventRef: { current: MouseEvent | PointerEvent | KeyboardEvent | null }
  /** The highlight restore waiting for the query to clear, if one is pending. */
  pendingQueryHighlight: () => { toggledValue?: any } | null
  // The three below are optional only until Vue, Svelte, Angular and Solid switch to the highlight
  // path (BN-289); they then become required.
  /** Calls the consumer's `onItemHighlighted` (Vue and Angular emit it). */
  onItemHighlighted?: (
    value: any,
    eventDetails: { reason: string; event: Event; index: number },
  ) => void
  /** The visible item values, in list order: what an active index points at. */
  valuesRef?: { current: readonly any[] }
  /** The item that received the last `pointerdown`; a closed popup clears it. */
  pointerDownItemRef?: { current: Element | null }
  /** The registry of the Virtualizer rendering the items; its scroller is reset on typing. */
  virtualizerRegistry?: VirtualizerRegistry | undefined
  /**
   * Called when an event sets the active index, before `onItemHighlighted`. Angular renders soon
   * there, as the change comes from outside its zone-less render cycle; the others omit it.
   */
  scheduleRender?: (() => void) | undefined
}

/**
 * The root's selection, highlight and input value paths: the change of the selected value (which
 * the consumer may cancel), the press on an item, the form submit that follows it, the active and
 * selected indices, the `onItemHighlighted` reports, the change of the input value, the input's
 * sync to the selected label and the hidden input's autofill.
 */
export class ComboboxRootController {
  private lastHighlightValue: LastHighlight = INITIAL_LAST_HIGHLIGHT
  private previousCloseQuery: string | null = null
  private hadInputClearValue = false
  private selectedLabelSynced = false
  private hiddenInput: HTMLInputElement | null = null
  private unbindHiddenInput: (() => void) | null = null

  constructor(
    private getParams: () => ComboboxRootParams,
    private store: ComboboxRootStore,
  ) {}

  dispose() {
    this.syncHiddenInput(null)
  }

  /**
   * Listens to the hidden input's `input` event (what React's `onChange` of a text input hears) for
   * a browser autofill; `null` stops. The adapter calls it from the hidden input's ref. The mirror
   * calls `handleAutofill` from React's `onChange` instead, which also hears `change`.
   */
  syncHiddenInput(element: HTMLInputElement | null) {
    if (element === this.hiddenInput) {
      return
    }

    this.unbindHiddenInput?.()
    this.unbindHiddenInput = null
    this.hiddenInput = element

    if (element) {
      const listener = (event: Event) => this.handleAutofill(event)
      element.addEventListener('input', listener)
      this.unbindHiddenInput = () => element.removeEventListener('input', listener)
    }
  }

  /**
   * Handles a browser autofill of the hidden input: `none` writes the input value, `single` selects
   * the item whose serialized value, label or rendered text the autofill names, `multiple` ignores
   * it (autofill writes one scalar). The list is mounted first so its labels register, and the
   * change runs a microtask later, once they have.
   */
  handleAutofill(event: Event) {
    const params = this.getParams()
    const input = params.hiddenInputElement()
    if (!input) {
      return
    }

    const nextValue = input.value
    params.scheduleHiddenInputRestore?.(() => {
      const expected = this.getParams().serializedValue ?? ''
      if (input.value !== expected) {
        input.value = expected
      }
    })

    // Workaround for https://github.com/react/react/issues/9023
    if (event.defaultPrevented || params.disabled || params.readOnly) {
      return
    }

    const details = createChangeEventDetails(REASONS.none, event)
    const values = () => params.valuesRef?.current ?? []
    const findMatchIndex = () =>
      findSerializedMatchIndex(
        values(),
        nextValue,
        params.itemToStringValue,
        params.itemToStringLabel,
      )

    const handleChange = () => {
      // Browser autofill only writes a single scalar value.
      if (params.selectionMode === 'multiple') {
        return
      }

      if (params.selectionMode === 'none') {
        this.setInputValue(nextValue, details)
        return
      }

      // Preserve the original serialized matching, then fall back to rendered text, which
      // browsers can autofill for primitive values like `value="US">United States`.
      let matchingIndex = findMatchIndex()

      if (matchingIndex === -1) {
        matchingIndex = findRenderedLabelMatchIndex(
          params.labelsRef?.current ?? [],
          values().length,
          nextValue,
        )
      }

      const matchingValue = matchingIndex === -1 ? undefined : values()[matchingIndex]
      if (matchingValue != null) {
        // `setSelectedValue` may be canceled by `onSelectedValueChange`; the adapter's value
        // watcher marks the field dirty and validates only when the value actually changes.
        this.setSelectedValue(matchingValue, details)
      }
    }

    // Only single-selection autofill matches against the registered values/labels. `multiple`
    // ignores autofill and `none` just writes the input value, so avoid the sticky `forceMounted`
    // mount (which never resets) for those modes.
    if (params.selectionMode === 'single') {
      params.forceMount?.()
      if (params.hasItems && findMatchIndex() === -1) {
        // `forceMount` only refreshes the derived labels for the `items` prop. When serialized
        // matching misses, also mount the list so rendered labels (which can differ from the
        // serialized values) are registered for autofill matching.
        this.store.set('forceMounted', true)
      }
    }
    ;(params.scheduleAutofill ?? queueMicrotask)(handleChange)
  }

  /**
   * Whether the last input value change that went through was a clear (`input-clear`); the close
   * cleanup reads it. A canceled change leaves it as it was.
   */
  get hadInputClear(): boolean {
    return this.hadInputClearValue
  }

  /** The item `onItemHighlighted` last reported, `INITIAL_LAST_HIGHLIGHT` when none. */
  get lastHighlight(): LastHighlight {
    return this.lastHighlightValue
  }

  /**
   * Reports `onItemHighlighted` for the item at `index`, or clears the highlight when `index` is
   * `-1` (a no-op if nothing was highlighted). Keeps `lastHighlight` in sync with what it reported.
   */
  emitHighlight(value: any, index: number, type: string, event?: Event) {
    const next = nextLastHighlight(this.lastHighlightValue, index, value)
    this.lastHighlightValue = next.last
    if (!next.report) {
      return
    }

    this.getParams().onItemHighlighted?.(value, {
      ...createGenericEventDetails(type, event),
      index,
    })
  }

  /** Sets the active and selected indices; a set active index reports the highlight. */
  setIndices(options: ComboboxIndicesUpdate) {
    const update: { activeIndex?: number | null; selectedIndex?: number | null } = {}

    if (options.activeIndex !== undefined) {
      update.activeIndex = options.activeIndex
    }

    if (options.selectedIndex !== undefined) {
      update.selectedIndex = options.selectedIndex
    }

    this.store.update(update)

    const activeIndex = options.activeIndex
    if (activeIndex === undefined) {
      return
    }

    const params = this.getParams()
    if (options.event) {
      params.scheduleRender?.()
    }

    const type = options.type || REASONS.none

    if (activeIndex === null) {
      this.emitHighlight(undefined, -1, type, options.event)
    } else {
      this.emitHighlight(params.valuesRef?.current[activeIndex], activeIndex, type, options.event)
    }
  }

  /**
   * Keeps the selected index in the coordinates of the rendered list. The adapter calls it from
   * the effect that tracks `input`'s values, after the items have registered.
   */
  syncSelectedIndex(input: ComboboxSelectedIndexInput) {
    const closeQueryReleased = this.previousCloseQuery !== null && input.closeQuery === null
    this.previousCloseQuery = input.closeQuery

    // Closing indexes against the frozen filtered list. Reopening releases that query, so its
    // rendered coordinates must be synchronized again even though the popup is already open.
    if (input.open && (!closeQueryReleased || !input.hasItems)) {
      return
    }

    const params = this.getParams()

    // State-driven (not tied to the internal event path) so controlled closes also clear a
    // pointerdown that never received a matching item mouseup.
    if (!input.open && params.pointerDownItemRef) {
      params.pointerDownItemRef.current = null
    }

    if (input.selectionMode === 'none') {
      return
    }

    // Without `items`, look the selection up in the live registry of mounted item values (the
    // list stays mounted while closed when closed-state features need it). Mounted items
    // re-assert the index themselves when their registration moves; when nothing is mounted the
    // lookup resolves to `null` and each item re-registers the index on the next open.
    const registry = input.hasItems ? input.flatFilteredValues : (params.valuesRef?.current ?? [])

    this.setIndices({
      selectedIndex: findSelectionIndex(
        registry,
        input.selectedValue,
        input.isItemEqualToValue,
        input.multiple,
      ),
    })
  }

  setSelectedValue(nextValue: any, eventDetails: ChangeEventDetails<any>) {
    const params = this.getParams()
    params.onSelectedValueChange(nextValue, eventDetails)

    if (eventDetails.isCanceled) {
      return
    }

    params.setUncontrolledSelectedValue(nextValue)
    // Handlers that run before the adapter settles (several presses in one task) read the new
    // value. A controlled value stays what the consumer holds until it passes another.
    const controlled = params.controlledSelectedValue
    this.store.set('selectedValue', controlled !== undefined ? controlled : nextValue)

    if (
      shouldFillInputOnSelection({
        selectionMode: params.selectionMode,
        hasPopup: params.popupElement() != null,
        fillInputOnItemPress: params.fillInputOnItemPress,
        inputInsidePopup: this.store.state.inputInsidePopup,
      })
    ) {
      this.writeInputValue(
        params.stringifyValueLabel(nextValue),
        createChangeEventDetails(eventDetails.reason, eventDetails.event),
      )
    }
  }

  handleSelection(event: MouseEvent | PointerEvent | KeyboardEvent, itemValue: any) {
    const params = this.getParams()
    const store = this.store
    const targetEl = getTarget(event) as HTMLElement | null
    const overrideEvent = params.selectionEventRef.current ?? event
    params.selectionEventRef.current = null
    const eventDetails = createChangeEventDetails(REASONS.itemPress, overrideEvent)

    // Let the link handle the click.
    const href = closest(targetEl, 'a')?.getAttribute('href')
    if (href) {
      if (href.startsWith('#')) {
        store.setOpen(false, eventDetails)
      }
      return
    }

    if (params.selectionMode === 'multiple') {
      const current = params.selectedValue
      const comparer = params.isItemEqualToValue
      const isCurrentlySelected = selectedValueIncludes(
        Array.isArray(current) ? current : [],
        itemValue,
        comparer,
      )
      const nextValue = toggleSelectedItem(current, itemValue, isCurrentlySelected, comparer)

      this.setSelectedValue(nextValue, eventDetails)

      if (eventDetails.isCanceled) {
        return
      }

      const input = params.inputElement()
      const wasFiltering = input ? input.value.trim() !== '' : false
      if (!wasFiltering) {
        return
      }

      if (store.state.inputInsidePopup) {
        this.writeInputValue(
          '',
          createChangeEventDetails(REASONS.inputClear, eventDetails.event, undefined, {
            isItemPress: true,
          }),
        )
        // A newly selected item stays highlighted through the clear; a deselection falls back to
        // the standard selection anchor.
        const pendingHighlight = params.pendingQueryHighlight()
        if (pendingHighlight && !isCurrentlySelected) {
          pendingHighlight.toggledValue = itemValue
        }
      } else {
        store.setOpen(false, eventDetails)
      }
    } else {
      this.setSelectedValue(itemValue, eventDetails)

      if (eventDetails.isCanceled) {
        return
      }

      store.setOpen(false, eventDetails)
    }
  }

  /** The selection path's input write: the adapter's own setter while it passes one. */
  private writeInputValue(value: string, eventDetails: ChangeEventDetails<any>) {
    const legacySetInputValue = this.getParams().setInputValue
    if (legacySetInputValue) {
      legacySetInputValue(value, eventDetails)
    } else {
      this.setInputValue(value, eventDetails)
    }
  }

  /**
   * Changes the input value (which the consumer may cancel). Typing also releases a close query a
   * controlled popup kept open, marks the query as changed, asks for the highlight the new results
   * need and resets the list's scroll; a selection's clear of the query asks for the selected item
   * to be highlighted again.
   */
  setInputValue(next: string, eventDetails: ChangeEventDetails<any>) {
    const params = this.getParams()
    const store = this.store
    params.onInputValueChange?.(next, eventDetails)

    if (eventDetails.isCanceled) {
      return
    }

    // A canceled selection clear must not suppress close-completion cleanup.
    this.hadInputClearValue = eventDetails.reason === REASONS.inputClear

    // If user is typing, ensure we don't auto-highlight on open due to a race with the post-open
    // effect that sets this flag.
    if (eventDetails.reason === REASONS.inputChange) {
      // A controlled popup may ignore a close request. Resuming input proves the popup is
      // remaining open, so release the query captured for an exit animation.
      if (params.open && params.closeQuery != null) {
        params.setCloseQuery?.(null)
      }

      const event = eventDetails.event as Event
      const typedInput = isTypedInput(event.type, (event as InputEvent).inputType)
      if (typedInput) {
        const hasQuery = next.trim() !== ''
        if (hasQuery) {
          params.setQueryChangedAfterOpen?.(true)
        }
        // Defer index updates until after the filtered items have been derived to ensure
        // `onItemHighlighted` receives the latest item.
        params.setPendingQueryHighlight?.({ hasQuery })

        // Virtualized lists own their scroller.
        const virtualizer = params.virtualizerRegistry?.get()
        const list = store.state.listElement
        if (virtualizer?.enabled) {
          virtualizer.resetScroll()
        } else if (!store.state.virtualized && list) {
          resetListScroll(list, params.popupElement())
        }

        if (
          hasQuery &&
          params.autoHighlightMode &&
          store.state.activeIndex == null &&
          (params.open || params.inline)
        ) {
          store.set('activeIndex', 0)
        }
      }
    } else if (
      eventDetails.reason === REASONS.inputClear &&
      next === '' &&
      store.state.inputInsidePopup
    ) {
      // A programmatic clear of an active query (e.g. after selecting an item with the input inside
      // the popup): restore the highlight to the selected item.
      params.setPendingQueryHighlight?.({ hasQuery: false, selection: true })
    }

    params.setUncontrolledInputValue?.(next)
  }

  /**
   * A reopen during the close's exit animation (`isInputChange` when typing reopened it): releases
   * the frozen close query and clears the filter the interrupted close still owned. A value the
   * reopen brought along stays.
   */
  handleInterruptedReopen(isInputChange: boolean) {
    const params = this.getParams()
    const inputValue = params.inputValue
    // Preserve values supplied with the reopen rather than owned by the interrupted close.
    const clearsPendingInput =
      !isInputChange &&
      Boolean(params.inputInsidePopup) &&
      !params.inline &&
      inputValue !== '' &&
      (String(inputValue).trim() === params.closeQuery || inputValue === params.selectedLabel)

    // Keep the flag while a visible filter survives so the `items` sync cannot overwrite it.
    if (
      !isInputChange &&
      (clearsPendingInput || inputValue === '' || params.inputMatchesSelectedValue)
    ) {
      params.setQueryChangedAfterOpen?.(false)
    }

    params.setCloseQuery?.(null)

    if (clearsPendingInput) {
      // Cleanup clears omit the selection flag and reopening gesture.
      this.setInputValue('', createChangeEventDetails(REASONS.inputClear))
    }
  }

  /**
   * Writes the selected label to the input when it shows something else. Triggers that run in the
   * same update still see the input value before the write, so one write goes through until the
   * sync is released (`scheduleSelectedLabelSyncRelease`); a canceled write can then retry.
   */
  syncInputToSelectedLabel() {
    const params = this.getParams()
    const label = params.selectedLabel ?? ''
    if (this.selectedLabelSynced || params.inputValue === label) {
      return
    }

    this.selectedLabelSynced = true
    const release = () => this.releaseSelectedLabelSync()
    if (params.scheduleSelectedLabelSyncRelease) {
      params.scheduleSelectedLabelSyncRelease(release)
    } else {
      queueMicrotask(release)
    }
    this.setInputValue(label, createChangeEventDetails(REASONS.none))
  }

  /** Lets the next selected label sync write again. */
  releaseSelectedLabelSync() {
    this.selectedLabelSynced = false
  }

  /**
   * After the selected label or the items change: puts the label back in a single-mode input that
   * sits outside the popup, unless the root has an input value prop or the query changed since
   * opening.
   */
  syncInputAfterItemsOrLabelChange() {
    const params = this.getParams()
    if (
      params.selectionMode === 'single' &&
      !params.hasInputValue &&
      !params.inputInsidePopup &&
      !params.queryChangedAfterOpen
    ) {
      this.syncInputToSelectedLabel()
    }
  }

  /** Submits the owning form, after an item press with `submitOnItemClick`. */
  requestSubmit() {
    // Not the Field's validation input: outside a Field, every control shares it.
    const formElement =
      this.getParams().hiddenInputElement()?.form ?? this.store.state.inputElement?.form
    if (formElement && typeof formElement.requestSubmit === 'function') {
      formElement.requestSubmit()
    }
  }
}
