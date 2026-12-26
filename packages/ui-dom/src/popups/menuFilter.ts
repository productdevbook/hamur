import { composingKey } from './event'
import { EMPTY_ARRAY } from '@hamur/ui-utils/empty'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { isElement, isHTMLElement } from '@floating-ui/utils/dom'
import { createChangeEventDetails, dispatchClickWithModifiers, REASONS } from '@hamur/ui-core'
import { isTypeableElement } from './element'
import { isVirtualPointerEvent, stopEvent } from './event'
import { getMaxListIndex, getMinListIndex, getNextListIndex } from './listIndex'
import {
  isCrossOrientationCloseKey,
  isCrossOrientationOpenKey,
  isMainOrientationKey,
  isMainOrientationToEndKey,
} from './listNavigation'
import { isKeyboardOpen } from './isKeyboardOpen'
import { isRefocusingOwner, refocusOwner } from './filterDropdown'
import type { RefLike } from './types'

/**
 * The menu side of `Menu.FilterProvider`: key routing for the input, the filterable popup's focus
 * handling, the list's key replay, a filterable submenu's navigation between its parent and its
 * input, and the handoff of a plain submenu back to a filterable parent. Ported from
 * `tests/ui-upstream/react/src/menu/filter-*`. Handlers take a native event or a React synthetic one.
 */

type Orientation = 'horizontal' | 'vertical'

/** What the filter reads and writes on a menu store; every adapter's `MenuStore` has it. */
export interface MenuFilterStore {
  state: Record<string, any>
  select(key: string, ...args: any[]): any
  set(key: string, value: any): void
  setOpen(open: boolean, details: any): void
  setActiveIndex(index: number | null, reason: string, event?: Event): void
  highlightItem(element: Element | null, reason: string, event?: Event): void
  context: {
    itemDomElements: RefLike<Array<HTMLElement | null>>
    virtualFocusRef: RefLike<HTMLElement | null> | undefined
    popupRef: RefLike<HTMLElement | null>
    triggerElements: { elements(): Iterable<Element> }
    virtualPress?: boolean | undefined
  }
}

/** A key event, native or synthetic. */
export interface KeyEventLike {
  key: string
  which: number
  type: string
  shiftKey: boolean
  ctrlKey: boolean
  altKey: boolean
  metaKey: boolean
  defaultPrevented: boolean
  currentTarget: EventTarget | null
  preventDefault(): void
  stopPropagation(): void
  nativeEvent?: KeyboardEvent
  /** Set on a Base UI event; keeps the part's own handler from running. */
  preventBaseUIHandler?: () => void
}

function native<E extends Event>(event: any): E {
  return (event?.nativeEvent ?? event) as E
}

// Key routing

export type MenuFilterKeyAction =
  /** Native text editing in the input; list navigation and parent handlers stay out of it. */
  | 'edit'
  /** The menu's list navigation handles the key. */
  | 'navigate'
  /** A horizontal list is entered from the input with a vertical arrow. */
  | 'enter-list'
  /** The highlighted item handles the key, which opens or closes its submenu. */
  | 'submenu'
  /** The highlighted item is activated. */
  | 'activate'
  /** The key does nothing, not even its default action. */
  | 'block'
  /** The popup closes and focus returns to where it came from. */
  | 'close'
  /** The key belongs to an IME composition or leaves the popup (Tab). */
  | 'ignore'

export interface MenuFilterKeyContext {
  orientation: Orientation
  rtl: boolean
  /** Whether an item is highlighted. */
  hasActiveItem: boolean
  /** Whether the highlighted item opens a submenu. */
  activeItemOpensSubmenu: boolean
  /** Whether the input has text. */
  hasValue: boolean
  /** Whether the caret is collapsed at the start of the text. */
  caretAtStart: boolean
  /** Whether the caret is collapsed at the end of the text. */
  caretAtEnd: boolean
}

/** Decides what a key does while the filter input owns the keyboard. */
export function getMenuFilterKeyAction(
  event: Pick<KeyEventLike, 'key' | 'which' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>,
  context: MenuFilterKeyContext,
): MenuFilterKeyAction {
  const {
    orientation,
    rtl,
    hasActiveItem,
    activeItemOpensSubmenu,
    hasValue,
    caretAtStart,
    caretAtEnd,
  } = context
  const { key } = event
  // Enter that commits an IME composition belongs to the input, not the list.
  if (composingKey(event)) {
    return 'ignore'
  }
  if (key === 'Tab') {
    return event.shiftKey ? 'close' : 'ignore'
  }
  if (key === 'Enter') {
    return hasActiveItem ? 'activate' : 'navigate'
  }

  const isArrow = key.startsWith('Arrow')
  const isBoundary = key === 'Home' || key === 'End'

  // Modified arrows and boundary keys are text-editing commands (extend the selection, move by
  // word or to a text boundary), like a modified character.
  if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) {
    return isArrow || isBoundary || key.length === 1 ? 'edit' : 'navigate'
  }
  // Space types into a non-empty input, and otherwise acts on the highlighted item.
  if (key === ' ' && !hasValue) {
    return hasActiveItem ? 'activate' : 'block'
  }
  // Characters stay out of parent handlers such as typeahead.
  if (key.length === 1) {
    return 'edit'
  }
  // Home and End move the caret while the input has text, and jump to the ends of the list
  // otherwise once an item is highlighted.
  if (isBoundary) {
    return hasActiveItem && !hasValue ? 'navigate' : 'edit'
  }
  if (!isArrow) {
    return 'navigate'
  }

  if (isMainOrientationKey(key, orientation)) {
    // Left and Right move the caret of a non-empty input while nothing is highlighted.
    return orientation === 'horizontal' && !hasActiveItem && hasValue ? 'edit' : 'navigate'
  }

  const isOpenKey = isCrossOrientationOpenKey(key, orientation, rtl)

  if (orientation === 'vertical') {
    // Left and Right move the caret within the text. Past its edge they act as they would in an
    // empty input: a highlighted submenu trigger takes them, and otherwise they can close a
    // submenu.
    if (hasValue && !(isOpenKey ? caretAtEnd : caretAtStart)) {
      return 'edit'
    }
    return activeItemOpensSubmenu ? 'submenu' : 'navigate'
  }

  // A highlighted submenu trigger takes the cross-axis keys to open or close its submenu.
  if (
    activeItemOpensSubmenu &&
    (isOpenKey || isCrossOrientationCloseKey(key, orientation, rtl, false))
  ) {
    return 'submenu'
  }
  if (!hasActiveItem) {
    return 'enter-list'
  }
  return hasValue ? 'edit' : 'navigate'
}

export interface MenuFilterKeyDownParams {
  store: MenuFilterStore
  orientation: Orientation
  rtl: boolean
  hasValue: boolean
  /** The submenu root's return element, when the menu is a submenu. */
  getSubmenuReturnElement?: (() => HTMLElement | null | false) | undefined
}

/**
 * Routes keys for a filterable menu's input, which holds real focus while the list is navigated
 * with `aria-activedescendant`. Keys reaching the input, and those an item that received real
 * focus from assistive technology hands back, go through here; the trigger relays only the
 * vertical arrows while the popup is open. Navigation runs the menu's list navigation handler
 * (`inputProps.onKeyDown`) directly.
 */
export function handleMenuFilterKeyDown(event: KeyEventLike, params: MenuFilterKeyDownParams) {
  const { store, orientation, rtl, hasValue } = params
  // Like a plain menu, ignore keys while the popup animates out with the input still focused.
  if (!store.select('open')) {
    return
  }
  const activeItem = store.state.highlightedItem as HTMLElement | undefined
  const input = store.context.virtualFocusRef?.current as HTMLInputElement | null | undefined
  const caretCollapsed = input != null && input.selectionStart === input.selectionEnd
  const action = getMenuFilterKeyAction(event, {
    orientation,
    rtl,
    hasActiveItem: activeItem != null,
    activeItemOpensSubmenu: activeItem?.hasAttribute('aria-haspopup') ?? false,
    hasValue,
    caretAtStart: caretCollapsed && input.selectionStart === 0,
    caretAtEnd: caretCollapsed && input.selectionEnd === input.value.length,
  })
  const nativeEvent = native<KeyboardEvent>(event)

  switch (action) {
    case 'edit':
      event.stopPropagation()
      // Typing ends pointer modality, as it does in a combobox, so a result change that moves
      // the highlighted item out from under a resting pointer doesn't clear the highlight.
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        store.state.inputProps.onKeyDown?.(event)
      }
      break
    case 'navigate': {
      if (isMainOrientationKey(event.key, orientation)) {
        // Keep the same event from reaching the popup's list navigation and moving the virtual
        // cursor a second time.
        event.stopPropagation()
      }
      store.state.inputProps.onKeyDown?.(event)
      break
    }
    case 'enter-list': {
      event.stopPropagation()
      const listRef = store.context.itemDomElements
      const index =
        event.key === 'ArrowDown'
          ? getMinListIndex(listRef, EMPTY_ARRAY)
          : getMaxListIndex(listRef, EMPTY_ARRAY)
      if (listRef.current[index]) {
        event.preventDefault()
        store.setActiveIndex(index, REASONS.keyboard, nativeEvent)
      }
      break
    }
    case 'submenu': {
      // The highlighted item's own handlers decide, since opening depends on the item and on
      // both menus' orientations, and they read `currentTarget`, so the key is dispatched on it.
      // Its propagation reaches the popup, which closes a submenu.
      stopEvent(event as any)
      const KeyboardEventConstructor = ownerWindow(activeItem).KeyboardEvent
      activeItem!.dispatchEvent(new KeyboardEventConstructor(event.type, nativeEvent))
      break
    }
    case 'activate':
      event.preventDefault()
      dispatchClickWithModifiers(activeItem!, event)
      break
    case 'block':
      stopEvent(event as any)
      break
    case 'close': {
      // Mirror the plain menu: Shift+Tab closes the popup and returns focus. A submenu returns to
      // the element that held focus in its parent, which is the parent's input rather than its
      // untabbable trigger when the parent is filterable too.
      stopEvent(event as any)
      const returnElement =
        (store.state.parent.type === 'menu' && params.getSubmenuReturnElement?.()) ||
        store.state.activeTriggerElement
      const details = createChangeEventDetails(REASONS.focusOut, nativeEvent)
      store.setOpen(false, details)
      if (!details.isCanceled && isHTMLElement(returnElement)) {
        returnElement.focus()
      }
      break
    }
    default:
      break
  }
}

/**
 * Moves a menu's highlight from `item` one step in the direction of a main-orientation arrow key,
 * with the same step as the menu's own list navigation, and returns the newly highlighted item.
 * A step that would leave a menu whose navigation escapes to its input keeps the highlight.
 */
export function moveHighlightFrom(
  store: MenuFilterStore,
  item: HTMLElement,
  event: KeyEventLike,
  options: {
    orientation: Orientation
    rtl: boolean
    loopFocus: boolean
    /** Whether the menu's navigation escapes to its input at either end instead of wrapping. */
    allowEscape: boolean
  },
): HTMLElement | undefined {
  const { orientation, rtl, loopFocus, allowEscape } = options
  const listRef = store.context.itemDomElements
  const items = listRef.current
  const { index } = getNextListIndex(items, items.indexOf(item), {
    decrement: !isMainOrientationToEndKey(event.key, orientation, rtl),
    loopFocus,
    allowEscape,
    // Match the menu's list navigation: `aria-disabled` items stay reachable.
    disabledIndices: EMPTY_ARRAY,
    minIndex: getMinListIndex(listRef, EMPTY_ARRAY),
    maxIndex: getMaxListIndex(listRef, EMPTY_ARRAY),
  })

  const next = items[index]
  if (next) {
    store.setActiveIndex(index, REASONS.keyboard, native(event))
    next.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }
  return next ?? undefined
}

// Trigger

function isTypeaheadKey(event: KeyEventLike) {
  return (
    event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey
  )
}

/**
 * The props a filterable menu adds to its triggers: dialog semantics, screen reader press
 * tracking, and a relay of list navigation typed on the trigger to the input, since the input
 * holds real focus while the popup is open.
 */
export function getMenuFilterTriggerProps(params: {
  store: MenuFilterStore
  isInMenubar: boolean
  handleInputKeyDown: (event: KeyEventLike) => void
}) {
  const { store, isInMenubar, handleInputKeyDown } = params
  return {
    'aria-haspopup': 'dialog',
    onPointerDown(event: any) {
      store.context.virtualPress = isVirtualPointerEvent(native(event))
    },
    onKeyDown(event: KeyEventLike) {
      if (composingKey(event)) return
      const focusOwner = store.context.virtualFocusRef?.current
      if (!store.select('open') || !focusOwner || isInMenubar) {
        return
      }

      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        focusOwner.focus({ preventScroll: true })
        handleInputKeyDown(event)
        event.preventDefault()
        event.preventBaseUIHandler?.()
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        // Cross-axis keys drive submenu open/close, which the trigger must not relay.
        event.preventBaseUIHandler?.()
      } else if (isTypeaheadKey(event)) {
        focusOwner.focus({ preventScroll: true })
      }
    },
  }
}

// Popup

/** Whether the filterable popup may move focus to its input when it opens. */
export function getMenuFilterPopupInitialFocus(params: {
  store: MenuFilterStore
  open: boolean
  parentType: string | undefined
  openMethod: string | null
  lastOpenChangeReason: string | null
}): false | (() => HTMLElement | false) {
  const { store, open, parentType, openMethod, lastOpenChangeReason } = params
  const openedByHover = open && lastOpenChangeReason === REASONS.triggerHover
  const mayFocusInput =
    parentType !== 'menu' ||
    (open &&
      (openMethod === 'keyboard' ||
        lastOpenChangeReason === REASONS.listNavigation ||
        lastOpenChangeReason === REASONS.triggerHover ||
        lastOpenChangeReason === REASONS.triggerPress))

  // The input holds real focus; the popup is never the focus target.
  if (!mayFocusInput) {
    return false
  }
  return () => {
    // A tap would raise the on-screen keyboard, but a screen reader press (such as an iOS
    // VoiceOver double-tap) still reports a touch and needs the input focused.
    const touchOpen =
      (openMethod === 'touch' || openMethod === 'pen') && !store.context.virtualPress
    if (openedByHover || touchOpen) {
      return false
    }
    return store.context.virtualFocusRef?.current ?? false
  }
}

/**
 * The filterable popup's handlers. Focus that entered a nested popup by keyboard or click stays
 * there while the pointer crosses the parent popup. Returning to a submenu trigger restores focus
 * to the parent input. Focus that merely followed the pointer in follows it back out.
 *
 * Nested popups are portaled; React delivers their events to this popup through its component
 * tree. An adapter whose events follow the DOM forwards them with `handleNested*`.
 */
export class MenuFilterPopupInteraction {
  private nestedFocus: Element | null = null
  // A tap fires compatibility mouse events, which must not focus the input and raise the
  // on-screen keyboard.
  private pointerType = 'mouse'

  constructor(
    private readonly getParams: () => {
      open: boolean
      focusOwnerRef: RefLike<HTMLElement | null>
      orientation: Orientation
      rtl: boolean
    },
  ) {}

  private trackPointerType = (event: any) => {
    this.pointerType = event.pointerType || 'mouse'
  }

  private restoreInputFocus(event: any, enteredTrigger: boolean) {
    const { open, focusOwnerRef } = this.getParams()
    const focusOwner = focusOwnerRef.current
    const currentTarget = event.currentTarget as HTMLElement
    if (!open || !focusOwner) {
      return
    }

    const activeEl = activeElement(ownerDocument(currentTarget))
    if (activeEl === focusOwner || contains(currentTarget, activeEl)) {
      return
    }

    // The composed path only contains this popup when the pointer is really over it, and a
    // closing popup must not re-capture focus during its exit transition.
    let submenuTrigger: HTMLElement | null = null
    const nearestPopup = native<MouseEvent>(event)
      .composedPath()
      .find((node) => {
        if (!isHTMLElement(node)) {
          return false
        }
        if (node.getAttribute('role') === 'dialog' || node.hasAttribute('data-rootownerid')) {
          return true
        }
        if (node.hasAttribute('aria-haspopup')) {
          submenuTrigger = node
        }
        return false
      })
    if (nearestPopup !== currentTarget) {
      return
    }

    // A nested popup that took focus keeps it while the pointer moves over the parent popup.
    // Entering a submenu trigger returns focus to the parent's input.
    if (this.nestedFocus && !(enteredTrigger && submenuTrigger)) {
      return
    }
    if (
      enteredTrigger &&
      submenuTrigger &&
      isElement(event.relatedTarget) &&
      contains(submenuTrigger, event.relatedTarget)
    ) {
      return
    }
    refocusOwner(focusOwner)
  }

  /** Records focus that moved into a nested popup (or back to the input). */
  trackFocus(target: EventTarget | null, popup: Element) {
    const { focusOwnerRef } = this.getParams()
    if (target === focusOwnerRef.current) {
      this.nestedFocus = null
    } else if (isHTMLElement(target) && !contains(popup, target) && !isRefocusingOwner()) {
      this.nestedFocus = target
    }
  }

  readonly props = {
    // The input owns virtual focus.
    'aria-activedescendant': undefined,
    // Not valid on a dialog; the list's implicit orientation is already vertical.
    'aria-orientation': undefined,
    onMouseDown: (event: any) => {
      if (getTarget(native(event)) === event.currentTarget) {
        // Keep focus on the virtual focus owner when the popup's own background is pressed.
        event.preventDefault()
      }
    },
    onPointerDown: this.trackPointerType,
    // `pointerover` precedes the compatibility `mouseover`, so a mouse entering right after a tap
    // is recognized before the handoff below.
    onPointerOver: this.trackPointerType,
    onPointerMove: this.trackPointerType,
    onMouseMove: (event: any) => {
      if (this.pointerType === 'mouse') {
        this.restoreInputFocus(event, false)
      }
    },
    onMouseOver: (event: any) => {
      if (this.pointerType === 'mouse' && this.nestedFocus) {
        this.restoreInputFocus(event, true)
      }
    },
    onFocus: (event: any) => {
      // `focusin` bubbles, so this also sees the owner itself being focused.
      const target = getTarget(native(event))
      const { open, focusOwnerRef } = this.getParams()
      this.trackFocus(target, event.currentTarget)

      // Focus that lands on the popup itself, the focus manager's fallback target, moves on to
      // the input, which owns focus while the menu filters.
      if (open && target === event.currentTarget) {
        focusOwnerRef.current?.focus({ preventScroll: true })
      }
    },
    onKeyDown: (event: KeyEventLike) => {
      const target = getTarget(native(event))
      const { focusOwnerRef, orientation, rtl } = this.getParams()
      if (target === focusOwnerRef.current || isTypeableElement(target)) {
        return
      }

      if (isCrossOrientationCloseKey(event.key, orientation, rtl, false)) {
        focusOwnerRef.current?.focus({ preventScroll: true })
        // Nested popups bubble through the component tree, so keep the key from the parent.
        event.stopPropagation()
      }
    },
  }
}

// List

/**
 * The item whose `aria-controls` popup holds `target`. The popup shares the target's root, which
 * is a shadow root when it's portaled into one.
 */
function getNestedPopupTrigger(items: readonly (HTMLElement | null)[], target: Element) {
  const root = target.getRootNode() as Document | ShadowRoot
  return items.find((item): item is HTMLElement => {
    const popupId = item?.getAttribute('aria-controls')
    return popupId != null && isHTMLElement(item) && contains(root.getElementById(popupId), target)
  })
}

/**
 * The key handler of a filterable menu's list: it forwards keys that land on the list to the
 * input, and moves on from a submenu trigger when a nested popup closes on a main-axis key.
 */
export function handleMenuFilterListKeyDown(
  event: KeyEventLike,
  params: {
    store: MenuFilterStore
    focusOwnerRef: RefLike<HTMLElement | null>
    orientation: Orientation
    rtl: boolean
    loopFocus: boolean
    allowEscape: boolean
    handleInputKeyDown: (event: KeyEventLike) => void
  },
) {
  if (composingKey(event)) return
  const { store, focusOwnerRef, orientation, rtl, loopFocus, allowEscape } = params
  const owner = focusOwnerRef.current
  const target = getTarget(native(event)) as Element
  const ownerFocused = owner != null && activeElement(ownerDocument(owner)) === owner
  const fromNestedPopup = !contains(event.currentTarget as Element, target)
  // Keys the input forwards to its highlighted item arrive here while the input still holds
  // focus, and a nested popup's keys bubble through the component tree from outside the list.
  if (owner == null || ownerFocused || fromNestedPopup) {
    if (
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      isMainOrientationKey(event.key, orientation)
    ) {
      // Keep main-axis keys from reaching this popup's own list navigation, which lost its place
      // while the nested popup held focus. A plain submenu that closes on the key hands focus back
      // and lets it through, so move on from its trigger as a plain parent would.
      event.stopPropagation()
      const trigger =
        fromNestedPopup && ownerFocused
          ? getNestedPopupTrigger(store.context.itemDomElements.current, target)
          : undefined
      if (trigger) {
        moveHighlightFrom(store, trigger, event, { orientation, rtl, loopFocus, allowEscape })
      }
    }
    return
  }

  // An item that already acted on the key (Enter and Space activate it) keeps it.
  if (event.defaultPrevented) {
    return
  }

  // Real focus can land inside the list while the input still owns the keyboard: a scrollbar
  // press focuses the list itself, and a screen reader following `aria-activedescendant` focuses
  // the highlighted item. Hand focus back and route the key as the input would; a typing key's
  // default action follows the moved focus into the input.
  refocusOwner(owner)
  params.handleInputKeyDown(event)
}

/**
 * Tells the filter when the list's items change after they first registered. `null` before the
 * first registration distinguishes it from a list emptied by filtering.
 */
export class MenuFilterItemsTracker {
  private previousItems: readonly (HTMLElement | null)[] | null = null

  constructor(
    private readonly listRef: RefLike<Array<HTMLElement | null>>,
    private readonly onItemsChange: (previousItems: readonly (HTMLElement | null)[]) => void,
  ) {}

  handleMapChange = () => {
    const items = [...this.listRef.current]
    const previousItems = this.previousItems
    const changed =
      previousItems === null ||
      previousItems.length !== items.length ||
      items.some((item, index) => item !== previousItems[index])

    if (changed && previousItems !== null) {
      this.onItemsChange(previousItems)
    }
    this.previousItems = items
  }
}

// Plain submenu below a filterable parent

/**
 * A plain submenu whose parent is filterable. The parent keeps real focus on its input, so its
 * trigger never blurs and its return focus waits for this popup's exit animation. The submenu
 * hands focus and the parent's highlight back itself.
 */
export class VirtualFocusParentHandoff {
  constructor(
    private readonly getParams: () => {
      store: MenuFilterStore
      parentStore: MenuFilterStore | null
      virtualFocus: boolean
    },
  ) {}

  get parentVirtualFocusRef() {
    return this.getParams().parentStore?.context.virtualFocusRef
  }

  private returnToParent(trigger: Element | null, reason: string | null) {
    const { store, parentStore, virtualFocus } = this.getParams()
    const focusOwner = parentStore?.context.virtualFocusRef?.current
    if (virtualFocus || store.select('open') || !parentStore?.select('open') || !focusOwner) {
      return
    }

    if (contains(store.context.popupRef.current, activeElement(ownerDocument(focusOwner)))) {
      focusOwner.focus({ preventScroll: true })
    }

    if (
      (reason === REASONS.listNavigation || reason === REASONS.escapeKey) &&
      parentStore.state.activeIndex == null
    ) {
      // The closing key is gone by this microtask, so there is no event to report it with.
      parentStore.highlightItem(trigger, REASONS.none)
    }
  }

  /** Runs after each committed change of `open`. */
  syncOpen(open: boolean) {
    if (!open) {
      // A parent closing in the same pass, such as on an item press, syncs its controlled `open`
      // later. An unmount can clear the trigger by then, so read it now.
      const { store } = this.getParams()
      const trigger = store.state.activeTriggerElement as Element | null
      const reason = store.select('lastOpenChangeReason') as string | null
      queueMicrotask(() => this.returnToParent(trigger, reason))
    }
  }

  /**
   * Real focus entering this submenu is when a plain parent's trigger would blur: the parent has
   * no active item until a keyboard close hands the cursor back to the trigger.
   */
  handleFocus = () => {
    const { parentStore, virtualFocus } = this.getParams()
    if (
      !virtualFocus &&
      parentStore?.context.virtualFocusRef &&
      parentStore.state.activeIndex != null
    ) {
      parentStore.setActiveIndex(null, REASONS.none)
    }
  }
}

// Submenu trigger in a filterable list

/**
 * The props a submenu trigger takes when its parent or its own submenu is filterable. Returns the
 * press handlers (`useEnhancedClickHandler` in React) and the focus handoff.
 */
export class MenuFilterSubmenuTriggerProps {
  private lastClickInteractionType = ''

  constructor(
    private readonly getParams: () => {
      store: MenuFilterStore
    },
  ) {}

  private handleClickType(event: any, interactionType: string) {
    const { store } = this.getParams()
    if (
      event.type === 'click' &&
      store.select('open') &&
      (interactionType === 'keyboard' ||
        (interactionType === 'mouse' &&
          store.select('lastOpenChangeReason') === REASONS.triggerPress))
    ) {
      store.context.virtualFocusRef?.current?.focus({ preventScroll: true })
    }
  }

  /** `virtualFocus`: whether the submenu this trigger opens is filterable. */
  getProps(virtualFocus: boolean) {
    return {
      // Omitted rather than `undefined`, which would clear the `'menu'` the root puts on every
      // trigger.
      ...(virtualFocus ? { 'aria-haspopup': 'dialog' as const } : undefined),
      onClick: (event: any) => {
        // `detail` is the number of clicks; 0 means it was triggered by the keyboard.
        if (event.detail === 0) {
          this.handleClickType(event, 'keyboard')
          return
        }
        if ('pointerType' in event) {
          this.handleClickType(event, event.pointerType)
        } else {
          this.handleClickType(event, this.lastClickInteractionType)
        }
        this.lastClickInteractionType = ''
      },
      onPointerDown: (event: any) => {
        const { store } = this.getParams()
        if (!event.defaultPrevented) {
          this.lastClickInteractionType = event.pointerType
          this.handleClickType(event, event.pointerType)
        }
        store.context.virtualPress = isVirtualPointerEvent(native(event))
      },
      onFocus: (event: any) => {
        // A plain parent menu moves DOM focus to whichever item the pointer crosses. While this
        // trigger's submenu is open and its input held focus, hand focus straight back so crossing
        // the trigger doesn't interrupt typing.
        const { store } = this.getParams()
        const focusOwner = store.context.virtualFocusRef?.current
        if (focusOwner && store.select('open') && event.relatedTarget === focusOwner) {
          event.preventBaseUIHandler?.()
          focusOwner.focus({ preventScroll: true })
        }
      },
    }
  }
}

// Filterable submenu root

interface ParentReference {
  reference: HTMLElement
  trigger: HTMLElement
}

export interface MenuFilterSubmenuParams {
  /** The submenu's own store. */
  store: MenuFilterStore
  parentStore: MenuFilterStore
  parentVirtualFocus: boolean
  parentAllowEscape: boolean
  parentOrientation: Orientation
  parentLoopFocus: boolean
  orientation: Orientation
  rtl: boolean
}

/**
 * The navigation of a filterable submenu between its parent list and its input: entering and
 * leaving with the cross-axis keys, moving on in the parent with the main-axis keys, and focus
 * returned to the parent once the popup unmounts.
 */
export class MenuFilterSubmenu {
  private parentReference: ParentReference | null = null
  private wasMounted = false

  constructor(private readonly getParams: () => MenuFilterSubmenuParams) {}

  private handleSubmenuEnter(trigger: HTMLElement, event: KeyboardEvent | undefined) {
    const { parentStore, parentVirtualFocus } = this.getParams()
    const focusedElement = parentVirtualFocus
      ? parentStore.context.virtualFocusRef?.current
      : activeElement(ownerDocument(trigger))

    if (isHTMLElement(focusedElement)) {
      this.parentReference = { reference: focusedElement, trigger }
      parentStore.setActiveIndex(null, event ? REASONS.keyboard : REASONS.none, event)
    }
  }

  private highlightTrigger(trigger: HTMLElement, event: Event | undefined) {
    this.getParams().parentStore.highlightItem(trigger, REASONS.keyboard, event)
  }

  private handleSubmenuExit(event: KeyboardEvent) {
    const parentReference = this.parentReference
    if (!parentReference) {
      return
    }
    parentReference.reference.focus({ preventScroll: true })
    this.highlightTrigger(parentReference.trigger, event)
  }

  /** Runs after the consumer's `onOpenChange` for a change that wasn't canceled. */
  handleOpenChange(nextOpen: boolean, details: { reason: string; trigger?: Element; event: any }) {
    const { parentStore, parentVirtualFocus } = this.getParams()
    if (!nextOpen) {
      if (details.reason === REASONS.escapeKey && isHTMLElement(details.trigger)) {
        this.highlightTrigger(details.trigger, details.event)
        // The popup returns focus through `getReturnElement`, so point it at the element that
        // can hold real focus: the parent's input, not its untabbable trigger.
        this.parentReference = {
          reference: parentVirtualFocus
            ? (parentStore.context.virtualFocusRef?.current ?? details.trigger)
            : details.trigger,
          trigger: details.trigger,
        }
      }
      return
    }

    this.parentReference = null
    if (isHTMLElement(details.trigger) && isKeyboardOpen(details.reason, details.event)) {
      // A keyboard click reports its click, which isn't the key that opened the submenu.
      this.handleSubmenuEnter(
        details.trigger,
        details.reason === REASONS.listNavigation ? details.event : undefined,
      )
    }
  }

  private getReturnElement() {
    const { parentStore, parentVirtualFocus } = this.getParams()
    return (
      this.parentReference?.reference ??
      (parentVirtualFocus ? parentStore.context.virtualFocusRef?.current : null) ??
      null
    )
  }

  /** The submenu popup's return focus target. */
  handleReturnFocus = () => {
    // A plain parent has no input to return to. Focus the trigger this submenu opened from, as a
    // plain submenu does, so a hover close doesn't strand focus on the body.
    const { store } = this.getParams()
    const [ownTrigger] = store.context.triggerElements.elements()
    return this.getReturnElement() ?? (isHTMLElement(ownTrigger) ? ownTrigger : null)
  }

  /**
   * Runs after each committed change of `mounted`. A hover close makes the focus manager skip its
   * return focus, which would strand the submenu input's focus on the body once the popup
   * unmounts.
   */
  syncMounted(mounted: boolean) {
    const wasMounted = this.wasMounted
    this.wasMounted = mounted
    if (mounted || !wasMounted) {
      return
    }
    const { store, parentStore } = this.getParams()
    const returnElement = this.handleReturnFocus()
    if (!returnElement || !parentStore.select('open')) {
      return
    }
    const doc = ownerDocument(returnElement)
    const activeEl = activeElement(doc)
    if (activeEl === doc.body || contains(store.select('popupElement'), activeEl)) {
      returnElement.focus({ preventScroll: true })
    }
  }

  private moveInParent(from: HTMLElement, event: KeyEventLike) {
    const { parentStore, parentOrientation, rtl, parentLoopFocus, parentAllowEscape } =
      this.getParams()
    const item = moveHighlightFrom(parentStore, from, event, {
      orientation: parentOrientation,
      rtl,
      loopFocus: parentLoopFocus,
      allowEscape: parentAllowEscape,
    })
    if (!this.getParams().parentVirtualFocus) {
      item?.focus({ preventScroll: true })
    }
  }

  private close(event: KeyEventLike) {
    const { store, parentOrientation } = this.getParams()
    if (!store.select('open')) {
      return
    }

    // The key can reach this popup re-dispatched on its highlighted item, so it can't be left to
    // bubble to the parent. A close key that also navigates the parent moves it from here.
    stopEvent(event as any)
    const trigger = store.select('activeTriggerElement')
    const nativeEvent = native<KeyboardEvent>(event)

    const eventDetails = createChangeEventDetails(REASONS.listNavigation, nativeEvent)
    store.setOpen(false, eventDetails)

    if (!eventDetails.isCanceled) {
      this.handleSubmenuExit(nativeEvent)
    }

    // `handleSubmenuExit` bails when the submenu was opened by pointer, so return focus here.
    const returnElement = this.getReturnElement() ?? store.select('activeTriggerElement')
    if (
      !store.select('open') &&
      isHTMLElement(returnElement) &&
      activeElement(ownerDocument(returnElement)) !== returnElement
    ) {
      returnElement.focus()
    }

    if (
      !store.select('open') &&
      isHTMLElement(trigger) &&
      isMainOrientationKey(event.key, parentOrientation)
    ) {
      this.moveInParent(trigger, event)
    }
  }

  handleTriggerKeyDown = (event: KeyEventLike) => {
    if (composingKey(event)) return
    const { store, orientation, parentOrientation, rtl } = this.getParams()
    const currentTarget = event.currentTarget as HTMLElement
    if (isMainOrientationKey(event.key, parentOrientation)) {
      this.moveInParent(currentTarget, event)
      event.preventBaseUIHandler?.()
      stopEvent(event as any)
      return
    }

    const open = store.select('open')
    const isCloseKey = isCrossOrientationCloseKey(event.key, orientation, rtl, false)

    if (open && isCloseKey) {
      this.close(event)
      return
    }

    const isOpenKey = isCrossOrientationOpenKey(event.key, parentOrientation, rtl)
    if (!isOpenKey) {
      return
    }

    stopEvent(event as any)
    const nativeEvent = native<KeyboardEvent>(event)

    if (open) {
      // Re-entering an already-open submenu hands the cursor to its own focus owner. The submenu
      // is always virtually focused, so there is no roving-focus branch here. The highlight is
      // kept, so an automatic highlight or an earlier keyboard position survives re-entry.
      this.handleSubmenuEnter(currentTarget, nativeEvent)
      store.context.virtualFocusRef?.current?.focus({ preventScroll: true })
      return
    }

    store.setOpen(
      true,
      createChangeEventDetails(REASONS.listNavigation, nativeEvent, currentTarget),
    )
  }

  handlePopupKeyDown = (event: KeyEventLike) => {
    // A key that composes text in the input must not close the submenu.
    if (composingKey(event)) {
      return
    }
    const { orientation, rtl } = this.getParams()
    if (isCrossOrientationCloseKey(event.key, orientation, rtl, false)) {
      this.close(event)
    }
  }
}

/** Splits a filterable root's props between the menu root and the filter below it. */
export function getMenuFilterRootProps(autoHighlight: boolean | 'always' | undefined) {
  return {
    virtualFocus: true,
    allowEscape: !autoHighlight,
    resetOnPointerLeave: autoHighlight !== 'always',
  }
}

export const MENU_FILTER_PART_ERROR = (part: string) =>
  `Base UI: <Menu.${part}> must be placed in a menu wrapped in <Menu.FilterProvider>. ` +
  'It reads the filter query and the matching items from the provider, which a plain menu ' +
  'does not have. Wrap the <Menu.Root> or <Menu.SubmenuRoot> it belongs to in ' +
  '<Menu.FilterProvider>. See https://base-ui.com/react/components/menu#filtering'

export const MENU_FILTER_MISSING_INPUT_WARNING =
  'A filterable menu opened without a <Menu.Input>. Render the input inside ' +
  '<Menu.Popup>, or drop <Menu.FilterProvider> for a menu that does not filter.'

export const FILTER_CONTEXT_MISSING_ERROR =
  'Base UI: Filter parts are missing their filter context and cannot access the query or items. ' +
  'Wrap the component root in its filter provider.'
