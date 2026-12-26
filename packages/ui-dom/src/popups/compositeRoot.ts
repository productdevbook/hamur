import { composingKey } from './event'
import { getComputedStyle, isHTMLElement } from '@floating-ui/utils/dom'
import { isElementDisabled } from '@hamur/ui-utils/isElementDisabled'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { createChangeEventDetails, toNativeEvent } from '@hamur/ui-core'
import type { CompositeChangeEventDetails, CompositeChangeReason } from '@hamur/ui-core'
import {
  findNonDisabledListIndex,
  getMaxListIndex,
  getMinListIndex,
  isElementVisible,
  isIndexOutOfListBounds,
  isListIndexDisabled,
} from './listIndex'
import type { CompositeMetadata } from './compositeList'
import type { CompositeGridNavigator } from './gridNavigation'
import { Typeahead } from './typeahead'
import { ARROW_DOWN, ARROW_LEFT, ARROW_RIGHT, ARROW_UP, TYPEAHEAD_RESET_MS } from './constants'

export const HOME = 'Home'
export const END = 'End'
export const COMPOSITE_KEYS = new Set([ARROW_UP, ARROW_DOWN, ARROW_LEFT, ARROW_RIGHT, HOME, END])
export const MODIFIER_KEYS = ['Shift', 'Control', 'Alt', 'Meta'] as const
export type ModifierKey = (typeof MODIFIER_KEYS)[number]

/** Marks the item that should hold the tab stop when the composite first registers its items. */
export const ACTIVE_COMPOSITE_ITEM = 'data-composite-item-active'

export type CompositeOrientation = 'horizontal' | 'vertical' | 'both'
export type TextDirection = 'ltr' | 'rtl'

/** A keyboard event as the adapters hand it over: native, or a wrapper with `nativeEvent`. */
export interface CompositeKeyboardEvent {
  key: string
  shiftKey: boolean
  target?: EventTarget | null
  nativeEvent?: Event | undefined
  getModifierState(key: string): boolean
  preventDefault(): void
  stopPropagation(): void
}

/** A focus event as the adapters hand it over: native, or a wrapper with `nativeEvent`. */
export interface CompositeFocusEvent {
  target?: EventTarget | null
  nativeEvent?: Event | undefined
}

export interface CompositeRootParams {
  orientation?: CompositeOrientation | undefined
  loopFocus?: boolean | undefined
  enableHomeAndEndKeys?: boolean | undefined
  /** @default true */
  stopEventPropagation?: boolean | undefined
  direction?: TextDirection | undefined
  disabledIndices?: number[] | undefined
  modifierKeys?: ModifierKey[] | undefined
  /** The grid navigator built by `gridNavigation`; without it the items are a flat list. */
  grid?: CompositeGridNavigator | undefined
  /** The index a wrap lands on, called with the event the adapter handed over. */
  onLoop?: ((event: any, prevIndex: number, nextIndex: number) => number) | undefined
  /** Matches the items' labels (`labelsRef`) as the user types. */
  typeahead?: boolean | undefined
  /** Whether a character that does not go on with the typed text is matched on its own. */
  restartsTypeahead?: boolean | undefined
  /**
   * Whether the starting tab stop follows its element when items are inserted or moved before
   * anything moved it. Upstream's internals keep the index instead.
   */
  followStartingTabStop?: boolean | undefined
  keepCaretOnPress?: boolean | undefined
  /** The highlighted index the adapter holds. */
  highlightedIndex: number
  setHighlightedIndex(index: number): void
  /** Called before a different index commits; `cancel()` keeps the key and the tab stop alone. */
  onHighlightedIndexChange?:
    | ((index: number, eventDetails: CompositeChangeEventDetails) => void)
    | undefined
  getRootElement(): HTMLElement | null
}

export function isNativeInput(
  element: EventTarget,
): element is HTMLElement & (HTMLInputElement | HTMLTextAreaElement) {
  if (
    isHTMLElement(element) &&
    element.tagName === 'INPUT' &&
    (element as any).selectionStart != null
  ) {
    return true
  }
  return isHTMLElement(element) && element.tagName === 'TEXTAREA'
}

const KEY_OWNING_INPUT_TYPES = new Set([
  'email',
  'number',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
  'range',
])

function isEditable(element: HTMLElement) {
  if (element.isContentEditable != null) {
    return element.isContentEditable
  }
  // jsdom does not implement `isContentEditable`.
  return closest(element, '[contenteditable]:not([contenteditable="false"])') != null
}

/**
 * A field that keeps every arrow, Home and End key: a `select`, an editable element, or an input
 * whose type takes the keys without a caret the page can read.
 */
export function isKeyOwningField(element: EventTarget) {
  if (!isHTMLElement(element)) {
    return false
  }
  if (element.tagName === 'SELECT' || isEditable(element)) {
    return true
  }
  return (
    element.tagName === 'INPUT' &&
    KEY_OWNING_INPUT_TYPES.has((element as HTMLInputElement).type.toLowerCase())
  )
}

/**
 * A disabled-state test for the first registration that forces no style recalculation: the
 * element's own `hidden` attribute and inline `display` stand in for the computed visibility.
 */
function isIndexDisabledWithoutStyles(
  elements: ReadonlyArray<HTMLElement | null>,
  index: number,
  disabledIndices: number[] | undefined,
) {
  if (disabledIndices?.includes(index)) {
    return true
  }
  const element = elements[index]
  if (!element) {
    return false
  }
  return (
    element.hidden ||
    element.style.display === 'none' ||
    element.matches(':disabled') ||
    (!disabledIndices && isElementDisabled(element))
  )
}

/**
 * The roving tab stop of a composite (upstream's `useCompositeRoot`): the arrow, Home and End
 * keys in one dimension or in a grid, typeahead, and the registry handling. The adapter holds the
 * highlighted index and renders the items' `tabIndex` from it. Every index change goes through a
 * request with core's `ChangeEventDetails`.
 */
export class CompositeRootController {
  readonly elementsRef: { current: Array<HTMLElement | null> } = { current: [] }
  /** The items' labels, filled by the list when the adapter passes it on for typeahead. */
  readonly labelsRef: { current: Array<string | null> } = { current: [] }
  private hasSetDefaultIndex = false
  private highlightedElement: HTMLElement | null = null
  private isMovingFocus = false
  private isPointerPressing = false
  private typeaheadInstance: Typeahead | null = null
  private hiddenObserver: MutationObserver | null = null
  private observedRoot: HTMLElement | null = null

  constructor(private readonly getParams: () => CompositeRootParams) {}

  dispose() {
    this.typeaheadInstance?.dispose()
    this.hiddenObserver?.disconnect()
    this.hiddenObserver = null
    this.observedRoot = null
  }

  /**
   * Watches the `hidden` attributes under the Root, so a hidden tab stop can move (row 31). The
   * item registration calls it; an adapter whose `dispose()` can be followed by a remount (React's
   * Strict Mode) calls it again from its mount.
   */
  observeHidden() {
    const root = this.getParams().getRootElement()
    // Items hidden before the Root bound (an Overflow List hides its Items first) raise no mutation.
    queueMicrotask(this.moveHiddenStop)
    if (root === this.observedRoot) {
      return
    }
    this.hiddenObserver?.disconnect()
    this.hiddenObserver = null
    this.observedRoot = root
    if (!root || typeof MutationObserver === 'undefined') {
      return
    }
    this.hiddenObserver = new MutationObserver(this.onHiddenChange)
    // Filtered in the callback: jsdom reports nothing for an `attributeFilter` under Vitest's VM pool.
    this.hiddenObserver.observe(root, { attributes: true, subtree: true })
  }

  /**
   * Moves the tab stop off an item that is no longer rendered to the first rendered, enabled
   * item, unless focus is inside the Root: a hidden tab stop would take the whole group out of
   * the tab order.
   */
  private onHiddenChange = (records: MutationRecord[]) => {
    if (!records.some((record) => record.attributeName === 'hidden')) {
      return
    }
    this.moveHiddenStop()
  }

  private moveHiddenStop = () => {
    if (!this.hiddenObserver) {
      return
    }
    const { highlightedIndex, disabledIndices, getRootElement } = this.getParams()
    const root = getRootElement()
    const elements = this.elementsRef.current
    const element = elements[highlightedIndex]
    if (!root || !element || !element.closest('[hidden]') || isElementVisible(element)) {
      return
    }
    if (contains(root, activeElement(ownerDocument(root)))) {
      return
    }
    const index = elements.findIndex(
      (item, itemIndex) =>
        item != null && !isListIndexDisabled(elements, itemIndex, disabledIndices),
    )
    if (index !== -1 && index !== highlightedIndex) {
      this.onHighlightedIndexChange(index)
    }
  }

  /**
   * Builds the change details, asks the adapter's callback when the index differs, and commits
   * unless the callback canceled. Returns the details, or `null` when canceled.
   */
  private request(
    index: number,
    reason: CompositeChangeReason,
    event?: unknown,
  ): CompositeChangeEventDetails | null {
    const params = this.getParams()
    const element = this.elementsRef.current[index] ?? null
    const details = createChangeEventDetails(
      reason,
      event == null ? undefined : toNativeEvent(event),
      element ?? undefined,
    )
    if (index !== params.highlightedIndex && params.onHighlightedIndexChange) {
      params.onHighlightedIndexChange(index, details)
      if (details.isCanceled) {
        return null
      }
    }
    this.highlightedElement = element
    params.setHighlightedIndex(index)
    return details
  }

  /** Moves the tab stop from outside the key path (`none`). */
  onHighlightedIndexChange = (index: number, shouldScrollIntoView = false) => {
    if (!this.request(index, 'none') || !shouldScrollIntoView) {
      return
    }
    const params = this.getParams()
    scrollIntoViewIfNeeded(
      params.getRootElement(),
      this.elementsRef.current[index] ?? null,
      params.direction ?? 'ltr',
      params.orientation ?? 'both',
    )
  }

  /** Focus entered the item at `index`, or an element inside it (`focus-in`). */
  onItemFocus = (index: number, event?: unknown) => {
    // While a key move is on its way, a focus is its own (already reported as `keyboard`) or one a
    // nested Root's move made on the same key, which must not pull the stop back.
    if (this.isMovingFocus) {
      return
    }
    this.request(index, 'focus-in', event)
  }

  onMapChange = (map: Map<Element, CompositeMetadata<any>>) => {
    this.observeHidden()
    if (map.size === 0) {
      return
    }
    const params = this.getParams()
    const { highlightedIndex, disabledIndices } = params
    const elements = this.elementsRef.current

    if (this.hasSetDefaultIndex) {
      // Items added or removed around the highlighted one shift its index.
      const nextIndex = elements.indexOf(this.highlightedElement)
      if (nextIndex === -1) {
        const replacement = elements[highlightedIndex]
        if (!replacement || isListIndexDisabled(elements, highlightedIndex, disabledIndices)) {
          this.onHighlightedIndexChange(getFallbackIndex(elements, disabledIndices))
        } else {
          this.highlightedElement = replacement
        }
      } else if (nextIndex !== highlightedIndex) {
        this.onHighlightedIndexChange(nextIndex)
      }
      return
    }

    this.hasSetDefaultIndex = true
    if (params.followStartingTabStop) {
      this.highlightedElement = elements[highlightedIndex] ?? null
    }

    const sortedElements = Array.from(map.keys()) as Array<HTMLElement | null>
    const activeItem =
      sortedElements.find((element) => element?.hasAttribute(ACTIVE_COMPOSITE_ITEM)) ?? null
    const activeIndex = activeItem ? (map.get(activeItem)?.index ?? -1) : -1
    const isDisabled = (index: number) =>
      isIndexDisabledWithoutStyles(elements, index, disabledIndices)
    // Upstream keeps the stop on an active item the DOM marks disabled (a checked disabled radio);
    // only one the `disabledIndices` skip, or a natively disabled one, passes it on.
    const isActiveSkipped =
      activeIndex !== -1 &&
      (disabledIndices?.includes(activeIndex) ||
        elements[activeIndex]?.matches(':disabled') === true)

    if (activeIndex !== -1 && !isActiveSkipped) {
      this.onHighlightedIndexChange(activeIndex)
    } else if (
      isActiveSkipped ||
      isIndexOutOfListBounds(elements, highlightedIndex) ||
      isDisabled(highlightedIndex)
    ) {
      // A disabled item should not hold the single roving tab stop.
      const firstEnabledIndex = elements.findIndex(
        (element, index) => element != null && !isDisabled(index),
      )
      if (firstEnabledIndex !== -1 && firstEnabledIndex !== highlightedIndex) {
        this.onHighlightedIndexChange(firstEnabledIndex)
      }
    }

    scrollIntoViewIfNeeded(
      params.getRootElement(),
      activeItem as HTMLElement | null,
      params.direction ?? 'ltr',
      params.orientation ?? 'both',
    )
  }

  /**
   * Moves an uncontrolled tab stop that `disabledIndices` now skips to the first enabled item.
   * The adapter calls it when `disabledIndices` changes.
   */
  onDisabledIndicesChange = () => {
    const { disabledIndices, highlightedIndex } = this.getParams()
    const elements = this.elementsRef.current
    if (disabledIndices == null || !this.hasSetDefaultIndex || elements.length === 0) {
      return
    }
    if (isIndexDisabledWithoutStyles(elements, highlightedIndex, disabledIndices)) {
      const firstEnabledIndex = elements.findIndex(
        (element, index) =>
          element != null && !isIndexDisabledWithoutStyles(elements, index, disabledIndices),
      )
      if (firstEnabledIndex !== -1) {
        this.onHighlightedIndexChange(firstEnabledIndex)
      }
    }
  }

  /** The Root's `keydown`: ignores a key whose target is outside the Root's element. */
  onKeyDown = (event: CompositeKeyboardEvent) => {
    if (composingKey(event)) return
    const root = this.getParams().getRootElement()
    if (!root || !contains(root, event.target as Element | null)) {
      return
    }
    this.handleKeyDown(event)
  }

  /** A key relayed from outside the Root's element (Menubar's detached menus). */
  onRelayedKeyDown = (event: CompositeKeyboardEvent) => {
    this.handleKeyDown(event)
  }

  /** The Root's focus within: selects the text of a text field that receives focus inside it. */
  onFocus = (event: CompositeFocusEvent) => {
    const root = this.getParams().getRootElement()
    if (!root || !contains(root, event.target as Element | null)) {
      return
    }
    const target = getTarget((event.nativeEvent ?? event) as Event)
    // A press places the caret after the focus, so its focus leaves the selection alone.
    if (
      target == null ||
      !isNativeInput(target) ||
      (this.isPointerPressing && this.getParams().keepCaretOnPress)
    ) {
      return
    }
    target.setSelectionRange(0, target.value.length)
  }

  /** The Root's `pointerdown`: the focus the press makes is not a key move into a field. */
  onPointerDown = (event: { target?: EventTarget | null }) => {
    const root = this.getParams().getRootElement()
    if (!root || !contains(root, event.target as Element | null)) {
      return
    }
    this.isPointerPressing = true
    const doc = ownerDocument(root)
    const release = () => {
      this.isPointerPressing = false
      doc.removeEventListener('pointerup', release, true)
      doc.removeEventListener('pointercancel', release, true)
    }
    doc.addEventListener('pointerup', release, true)
    doc.addEventListener('pointercancel', release, true)
  }

  /** The Root's focus out: ends a typeahead session when focus leaves the Root. */
  onBlur = (event: { relatedTarget?: EventTarget | null }) => {
    this.typeaheadInstance?.onBlur(event)
  }

  private getTypeahead() {
    if (!this.typeaheadInstance) {
      this.typeaheadInstance = new Typeahead(() => {
        const params = this.getParams()
        const root = params.getRootElement()
        return {
          store: { select: (key) => (key === 'anchorElement' ? root : null) },
          open: false,
          listRef: this.labelsRef,
          elementsRef: this.elementsRef,
          activeIndex: params.highlightedIndex,
          selectedIndex: null,
          disabledIndices: params.disabledIndices,
          onMatch: (index, event) => this.commitKeyboardMove(index, event, true),
          onTyping: undefined,
          resetMs: TYPEAHEAD_RESET_MS,
          restarts: params.restartsTypeahead,
        }
      }, this.getParams().highlightedIndex)
    }
    return this.typeaheadInstance
  }

  private handleKeyDown(event: CompositeKeyboardEvent) {
    const params = this.getParams()
    const {
      orientation = 'both',
      loopFocus = true,
      enableHomeAndEndKeys = false,
      direction = 'ltr',
      disabledIndices,
      modifierKeys = [],
      grid,
      onLoop,
      highlightedIndex,
      getRootElement,
    } = params

    const target = getTarget((event.nativeEvent ?? event) as Event)
    const isEnabledField =
      target != null && isHTMLElement(target) && !isElementDisabled(target as HTMLElement)

    if (
      params.typeahead &&
      !(isEnabledField && (isNativeInput(target) || isKeyOwningField(target)))
    ) {
      this.getTypeahead().onKeyDown(event)
    }

    const isHomeOrEnd = event.key === HOME || event.key === END
    if (!COMPOSITE_KEYS.has(event.key) || (!enableHomeAndEndKeys && isHomeOrEnd)) {
      return
    }
    if (isModifierKeySet(event, modifierKeys)) {
      return
    }
    if (!getRootElement()) {
      return
    }

    const isRtl = direction === 'rtl'
    const horizontalForwardKey = isRtl ? ARROW_LEFT : ARROW_RIGHT
    const horizontalBackwardKey = isRtl ? ARROW_RIGHT : ARROW_LEFT
    const forwardKey = orientation === 'vertical' ? ARROW_DOWN : horizontalForwardKey
    const backwardKey = orientation === 'vertical' ? ARROW_UP : horizontalBackwardKey

    if (isEnabledField) {
      if (isKeyOwningField(target)) {
        return
      }
      if (isNativeInput(target)) {
        const selectionStart = target.selectionStart
        const selectionEnd = target.selectionEnd
        const textContent = target.value
        if (selectionStart == null || event.shiftKey || selectionStart !== selectionEnd) {
          return
        }
        if (event.key !== backwardKey && selectionStart < textContent.length) {
          return
        }
        if (event.key !== forwardKey && selectionStart > 0) {
          return
        }
      }
    }

    const elementsRef = this.elementsRef
    let nextIndex = highlightedIndex
    const minIndex = getMinListIndex(elementsRef, disabledIndices)
    const maxIndex = getMaxListIndex(elementsRef, disabledIndices)

    if (grid) {
      nextIndex = grid({
        disabledIndices,
        elementsRef,
        event,
        highlightedIndex,
        loopFocus,
        maxIndex,
        minIndex,
        onLoop: (loopEvent, prevIndex, loopIndex) =>
          onLoop ? onLoop(loopEvent, prevIndex, loopIndex) : loopIndex,
        orientation,
        rtl: isRtl,
      })
    }

    const isForwardKey =
      (orientation !== 'vertical' && event.key === horizontalForwardKey) ||
      (orientation !== 'horizontal' && event.key === ARROW_DOWN)
    const isBackwardKey =
      (orientation !== 'vertical' && event.key === horizontalBackwardKey) ||
      (orientation !== 'horizontal' && event.key === ARROW_UP)

    if (enableHomeAndEndKeys) {
      if (event.key === HOME) {
        nextIndex = minIndex
      } else if (event.key === END) {
        nextIndex = maxIndex
      }
    }

    // In a grid only `'horizontal'` falls back to the flat order; the other keys stay in the row
    // and the column.
    const isFlatMove = !grid || orientation === 'horizontal'
    if (isFlatMove && nextIndex === highlightedIndex && (isForwardKey || isBackwardKey)) {
      if (loopFocus && nextIndex === maxIndex && isForwardKey) {
        nextIndex = onLoop ? onLoop(event, highlightedIndex, minIndex) : minIndex
      } else if (loopFocus && nextIndex === minIndex && isBackwardKey) {
        nextIndex = onLoop ? onLoop(event, highlightedIndex, maxIndex) : maxIndex
      } else {
        nextIndex = findNonDisabledListIndex(elementsRef.current, {
          startingIndex: nextIndex,
          decrement: isBackwardKey,
          disabledIndices,
        })
      }
    }

    if (nextIndex !== highlightedIndex && !isIndexOutOfListBounds(elementsRef.current, nextIndex)) {
      this.commitKeyboardMove(
        nextIndex,
        event,
        grid != null || isHomeOrEnd || isForwardKey || isBackwardKey,
      )
    }
  }

  private commitKeyboardMove(
    index: number,
    event: CompositeKeyboardEvent,
    shouldPreventDefault: boolean,
  ) {
    const details = this.request(index, 'keyboard', event)
    if (!details) {
      return
    }
    const params = this.getParams()
    if ((params.stopEventPropagation ?? true) && !details.isPropagationAllowed) {
      event.stopPropagation()
    }
    if (shouldPreventDefault) {
      event.preventDefault()
    }
    scrollIntoViewIfNeeded(
      params.getRootElement(),
      this.elementsRef.current[index] ?? null,
      params.direction ?? 'ltr',
      params.orientation ?? 'both',
    )

    // Wait for the focus manager's `returnFocus` to run.
    this.isMovingFocus = true
    queueMicrotask(() => {
      try {
        this.elementsRef.current[index]?.focus()
      } finally {
        this.isMovingFocus = false
      }
    })
  }
}

/**
 * The props of an item of a composite (upstream's `useCompositeItem`): the roving `tabIndex`,
 * highlighting when focus enters the item, and focusing on hover when the root asks for it.
 */
export function getCompositeItemProps(params: {
  index: number
  highlightedIndex: number
  highlightItemOnHover: boolean
  onHighlightedIndexChange(index: number): void
  /** Reports focus entering the item as `focus-in`; without it the index is set directly. */
  onItemFocus?: ((index: number, event: unknown) => void) | undefined
  getElement(): HTMLElement | null
}) {
  const {
    index,
    highlightedIndex,
    highlightItemOnHover,
    onHighlightedIndexChange,
    onItemFocus,
    getElement,
  } = params
  const isHighlighted = highlightedIndex === index
  return {
    tabIndex: isHighlighted ? 0 : -1,
    onFocus(event?: CompositeFocusEvent) {
      const item = getElement()
      // A portaled popup's focus reaches the item through the component tree, not the DOM.
      if (event?.target != null && item && !contains(item, event.target as Element)) {
        return
      }
      if (onItemFocus) {
        onItemFocus(index, event)
      } else {
        onHighlightedIndexChange(index)
      }
    },
    onMouseMove() {
      const item = getElement()
      if (!highlightItemOnHover || !item) {
        return
      }
      if (!isHighlighted && !isElementDisabled(item)) {
        item.focus()
      }
    },
  }
}

/**
 * Upstream's `useMixedToggleClickHandler`: a trigger that opens on mousedown and closes on click
 * ignores the click that ends the opening press.
 */
export class MixedToggleClickHandler {
  private ignoreClick = false

  getProps(params: { open: boolean; mouseDownAction: 'open' | 'close' }) {
    const { open, mouseDownAction } = params
    return {
      onMouseDown: (event: { currentTarget: EventTarget | null }) => {
        if ((mouseDownAction === 'open' && !open) || (mouseDownAction === 'close' && open)) {
          this.ignoreClick = true
          ownerDocument(event.currentTarget as Element).addEventListener(
            'click',
            () => {
              this.ignoreClick = false
            },
            { once: true },
          )
        }
      },
      onClick: (event: { preventBaseUIHandler(): void }) => {
        if (this.ignoreClick) {
          this.ignoreClick = false
          event.preventBaseUIHandler()
        }
      },
    }
  }
}

function getFallbackIndex(elements: Array<HTMLElement | null>, disabledIndices?: number[]) {
  let fallbackIndex = -1
  for (let index = 0; index < elements.length; index += 1) {
    const element = elements[index]
    if (!element || isListIndexDisabled(elements, index, disabledIndices)) {
      continue
    }
    if (element.hasAttribute(ACTIVE_COMPOSITE_ITEM)) {
      return index
    }
    if (fallbackIndex === -1) {
      fallbackIndex = index
    }
  }
  return Math.max(fallbackIndex, 0)
}

function isModifierKeySet(event: CompositeKeyboardEvent, ignoredModifierKeys: ModifierKey[]) {
  for (const key of MODIFIER_KEYS) {
    if (ignoredModifierKeys.includes(key)) {
      continue
    }
    if (event.getModifierState(key)) {
      return true
    }
  }
  return false
}

export function scrollIntoViewIfNeeded(
  scrollContainer: HTMLElement | null,
  element: HTMLElement | null,
  direction: TextDirection,
  orientation: CompositeOrientation,
  behavior: ScrollBehavior = 'auto',
) {
  if (!scrollContainer || !element || !element.scrollTo) {
    return
  }

  const offsets = getScrollIntoViewOffsets(scrollContainer, element, direction, orientation)
  scrollContainer.scrollTo({ ...offsets, behavior })
}

/**
 * The scroll offsets that put `element` in view inside the scroll padding and with its scroll margin:
 * the container's own when it is, else the nearest ones, which can be out of the container's range.
 */
export function getScrollIntoViewOffsets(
  scrollContainer: HTMLElement,
  element: HTMLElement,
  direction: TextDirection,
  orientation: CompositeOrientation,
) {
  let targetX = scrollContainer.scrollLeft
  let targetY = scrollContainer.scrollTop

  const isOverflowingX = scrollContainer.clientWidth < scrollContainer.scrollWidth
  const isOverflowingY = scrollContainer.clientHeight < scrollContainer.scrollHeight

  if (isOverflowingX && orientation !== 'vertical') {
    const elementOffsetLeft = getOffset(scrollContainer, element, 'left')
    const containerStyles = getStyles(scrollContainer)
    const elementStyles = getStyles(element)
    const overflowsRight =
      elementOffsetLeft + element.offsetWidth + elementStyles.scrollMarginRight >
      scrollContainer.scrollLeft + scrollContainer.clientWidth - containerStyles.scrollPaddingRight
    const overflowsLeft =
      elementOffsetLeft - elementStyles.scrollMarginLeft <
      scrollContainer.scrollLeft + containerStyles.scrollPaddingLeft
    const alignRight =
      elementOffsetLeft +
      element.offsetWidth +
      elementStyles.scrollMarginRight -
      scrollContainer.clientWidth +
      containerStyles.scrollPaddingRight
    const alignLeft =
      elementOffsetLeft - elementStyles.scrollMarginLeft - containerStyles.scrollPaddingLeft

    // Upstream checks the trailing edge first in LTR and the leading edge first in RTL.
    if (direction === 'ltr') {
      if (overflowsRight) {
        targetX = alignRight
      } else if (overflowsLeft) {
        targetX = alignLeft
      }
    } else if (overflowsLeft) {
      targetX = alignLeft
    } else if (overflowsRight) {
      targetX = alignRight
    }
  }

  if (isOverflowingY && orientation !== 'horizontal') {
    const elementOffsetTop = getOffset(scrollContainer, element, 'top')
    const containerStyles = getStyles(scrollContainer)
    const elementStyles = getStyles(element)

    if (
      elementOffsetTop - elementStyles.scrollMarginTop <
      scrollContainer.scrollTop + containerStyles.scrollPaddingTop
    ) {
      targetY = elementOffsetTop - elementStyles.scrollMarginTop - containerStyles.scrollPaddingTop
    } else if (
      elementOffsetTop + element.offsetHeight + elementStyles.scrollMarginBottom >
      scrollContainer.scrollTop + scrollContainer.clientHeight - containerStyles.scrollPaddingBottom
    ) {
      targetY =
        elementOffsetTop +
        element.offsetHeight +
        elementStyles.scrollMarginBottom -
        scrollContainer.clientHeight +
        containerStyles.scrollPaddingBottom
    }
  }

  return { left: targetX, top: targetY }
}

function getOffset(ancestor: HTMLElement, element: HTMLElement, side: 'left' | 'top') {
  const propName = side === 'left' ? 'offsetLeft' : 'offsetTop'
  let result = 0
  while (element.offsetParent) {
    result += element[propName]
    if (element.offsetParent === ancestor) {
      break
    }
    // An ancestor with no position is no offset parent: both are measured from the one they share.
    if (element.offsetParent === ancestor.offsetParent) {
      return result - ancestor[propName] - ancestor[side === 'left' ? 'clientLeft' : 'clientTop']
    }
    element = element.offsetParent as HTMLElement
  }
  return result
}

function getStyles(element: HTMLElement) {
  const styles = getComputedStyle(element)
  return {
    scrollMarginTop: parseFloat(styles.scrollMarginTop) || 0,
    scrollMarginRight: parseFloat(styles.scrollMarginRight) || 0,
    scrollMarginBottom: parseFloat(styles.scrollMarginBottom) || 0,
    scrollMarginLeft: parseFloat(styles.scrollMarginLeft) || 0,
    scrollPaddingTop: parseFloat(styles.scrollPaddingTop) || 0,
    scrollPaddingRight: parseFloat(styles.scrollPaddingRight) || 0,
    scrollPaddingBottom: parseFloat(styles.scrollPaddingBottom) || 0,
    scrollPaddingLeft: parseFloat(styles.scrollPaddingLeft) || 0,
  }
}
