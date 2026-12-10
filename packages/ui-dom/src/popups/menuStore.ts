import { EMPTY_OBJECT } from '@hamur/ui-utils/empty'
import { platform } from '@hamur/ui-utils/platform'
import { REASONS } from '@hamur/ui-core'
import type { AdaptiveOriginMiddleware } from './adaptiveOriginConstants'
import { FloatingTreeStore } from './floatingTree'
import { isKeyboardClick, isKeyboardOpen } from './isKeyboardOpen'
import { createInitialPopupStoreState, createPopupStoreContext, popupStoreSelectors } from './store'
import type { PopupStoreContext, PopupStoreState } from './store'
import { Timeout } from './timeout'
import type { RefLike } from './types'

type InteractionType = 'mouse' | 'touch' | 'pen' | 'keyboard' | ''

export interface MenuChangeEventDetails {
  reason: string
  event?: Event | undefined
  trigger?: Element | undefined
}

export type MenuState<Payload> = PopupStoreState<Payload> & {
  disabled: boolean
  modal: boolean | undefined
  openMethod: InteractionType | null
  /** Whether the popup last opened from the keyboard or an assistive-technology press. */
  keyboardOpen: boolean
  allowMouseEnter: boolean
  highlightItemOnHover: boolean
  parent: any
  rootId: string | undefined
  activeIndex: number | null
  /** The `Menu.List` element, which takes the `menu` role from the popup when rendered. */
  listElement: HTMLElement | null
  /**
   * Props a filter root adds to its triggers (dialog semantics and the key relay to the input).
   * Published by the filter implementation so a plain menu never bundles them.
   */
  filterTriggerProps: Record<string, any>
  /** List navigation props for the element that holds real focus under virtual focus. */
  inputProps: Record<string, any>
  /** Whether this menu's filter input has focus. */
  inputFocused: boolean
  /** The element at `activeIndex` once the item list settles. Only virtual focus publishes it. */
  highlightedItem: HTMLElement | undefined
  hoverEnabled: boolean
  instantType: 'dismiss' | 'click' | 'group' | 'trigger-change' | undefined
  openChangeReason: string | null
  floatingTreeRoot: FloatingTreeStore
  floatingNodeId: string | undefined
  floatingParentNodeId: string | null
  itemProps: Record<string, any>
  closeDelay: number
  keyboardEventRelay: ((event: any) => void) | undefined
  adaptiveOrigin: AdaptiveOriginMiddleware | undefined
}

/**
 * @template Details The details `onOpenChange` receives: an adapter passes its own `Menu.Root`
 *   change event details. The default is the shape the store itself relies on.
 */
export type MenuContext<Details = MenuChangeEventDetails> = PopupStoreContext<Details> & {
  readonly positionerRef: RefLike<HTMLElement | null>
  readonly popupRef: RefLike<HTMLElement | null>
  readonly typingRef: RefLike<boolean>
  readonly itemDomElements: RefLike<(HTMLElement | null)[]>
  readonly itemLabels: RefLike<(string | null)[]>
  /** Why the next `activeIndex` write happens, consumed by `onItemHighlighted` on commit. */
  highlightReason: string
  /** The event that caused the next `activeIndex` write, reported along with `highlightReason`. */
  highlightEvent: Event | undefined
  /** The item last committed as highlighted, kept in every menu so reasons compare against it. */
  reportedItem: HTMLElement | undefined
  allowMouseUpTriggerRef: RefLike<boolean>
  /** The element that holds real focus while virtual list navigation is active. */
  virtualFocusRef: RefLike<HTMLElement | null> | undefined
  /** Whether a filterable menu's trigger was last pressed by a screen reader. */
  virtualPress?: boolean | undefined
  readonly triggerFocusTargetRef: RefLike<HTMLElement | null>
  readonly beforeTriggerFocusGuardRef: RefLike<HTMLElement | null>
  readonly beforeContentFocusGuardRef: RefLike<HTMLElement | null>
  /**
   * The event of the menu's last open change, unlike `openEvent`, which keeps the event of a
   * click open when a hover open follows. Cleared once the menu is closed.
   */
  lastOpenChangeEvent: Event | undefined
  /**
   * Whether a touch click may close the menu. Some mobile browsers fire `focus` and then a delayed
   * `click` for one tap, so a focus-open briefly ignores touch clicks.
   */
  allowTouchToClose: boolean
  readonly allowTouchToCloseTimeout: Timeout
  /**
   * Returns the open state the `Menu.Root` last committed, which tells a repeated request apart.
   * Set only while the Root is mounted, so open changes requested while it isn't are dropped.
   */
  getCommittedOpenState: (() => MenuCommittedOpenState) | undefined
}

/**
 * The open state a `Menu.Root` last committed.
 */
export interface MenuCommittedOpenState {
  open: boolean
  activeTriggerElement: Element | null
  openChangeReason: string | null
}

export const menuStoreSelectors = {
  ...popupStoreSelectors,
  disabled: (state: MenuState<unknown>) =>
    state.parent.type === 'menubar'
      ? state.parent.context.disabled || state.disabled
      : state.disabled,
  modal: (state: MenuState<unknown>) =>
    (state.parent.type === undefined || state.parent.type === 'context-menu') &&
    (state.modal ?? true),
  openMethod: (state: MenuState<unknown>) => state.openMethod,
  keyboardOpen: (state: MenuState<unknown>) => state.keyboardOpen,

  allowMouseEnter: (state: MenuState<unknown>) => state.allowMouseEnter,
  highlightItemOnHover: (state: MenuState<unknown>) => state.highlightItemOnHover,
  parent: (state: MenuState<unknown>) => state.parent,
  rootId: (state: MenuState<unknown>): string | undefined => {
    if (state.parent.type === 'menu') {
      return state.parent.store.select('rootId')
    }

    return state.parent.type !== undefined ? state.parent.context.rootId : state.rootId
  },
  activeIndex: (state: MenuState<unknown>) => state.activeIndex,
  listElement: (state: MenuState<unknown>) => state.listElement,
  /** The trigger's `aria-controls`: the list when one holds the `menu` role, else the popup. */
  triggerControlsId: (state: MenuState<unknown>, triggerId: string | undefined) => {
    const popupId = popupStoreSelectors.triggerPopupId(state, triggerId)
    return popupId ? state.listElement?.id || popupId : undefined
  },
  filterTriggerProps: (state: MenuState<unknown>) => state.filterTriggerProps,
  inputProps: (state: MenuState<unknown>) => state.inputProps,
  // `aria-selected` is invalid on `menuitem`, but Safari VoiceOver needs it for arrow-key
  // navigation. Limit it to WebKit while the input has focus so normal VoiceOver navigation
  // does not encounter the invalid attribute.
  webkitAriaSelected: (state: MenuState<unknown>, highlighted: boolean) =>
    platform.engine.webkit && state.inputFocused && highlighted ? true : undefined,
  highlightedItemId: (state: MenuState<unknown>) => state.highlightedItem?.id || undefined,
  isActive: (state: MenuState<unknown>, itemIndex: number) => state.activeIndex === itemIndex,
  hoverEnabled: (state: MenuState<unknown>) => state.hoverEnabled,
  // `trigger-change` describes a popup moving between triggers, which only has
  // meaning while it is open. Dropping it once closed keeps a late or stale
  // restoration from marking a closing popup instant and skipping its exit
  // transition, including on close paths that never reach `setOpen` — a
  // controlled consumer committing `open={false}` goes straight through the prop.
  instantType: (state: MenuState<unknown>) =>
    state.instantType === 'trigger-change' && !popupStoreSelectors.open(state)
      ? undefined
      : state.instantType,
  lastOpenChangeReason: (state: MenuState<unknown>) => state.openChangeReason,
  // The trigger's guards stand while the trigger's popup is open (a renderer places the portal by it).
  hasTriggerFocusGuards: (state: MenuState<unknown>, triggerId: string | undefined) =>
    popupStoreSelectors.isOpenedByTrigger(state, triggerId),
  floatingTreeRoot: (state: MenuState<unknown>): FloatingTreeStore => {
    if (state.parent.type === 'menu') {
      return state.parent.store.select('floatingTreeRoot')
    }

    return state.floatingTreeRoot
  },
  floatingNodeId: (state: MenuState<unknown>) => state.floatingNodeId,
  floatingParentNodeId: (state: MenuState<unknown>) => state.floatingParentNodeId,
  itemProps: (state: MenuState<unknown>) => state.itemProps,
  closeDelay: (state: MenuState<unknown>) => state.closeDelay,
  adaptiveOrigin: (state: MenuState<unknown>): AdaptiveOriginMiddleware | undefined =>
    state.adaptiveOrigin,
  keyboardEventRelay: (state: MenuState<unknown>): ((event: any) => void) | undefined => {
    if (state.keyboardEventRelay) {
      return state.keyboardEventRelay
    }

    if (state.parent.type === 'menu') {
      return state.parent.store.select('keyboardEventRelay')
    }

    return undefined
  },
}

interface MenuStoreLike<Payload> {
  readonly state: MenuState<Payload>
  readonly context: MenuContext
  set(key: 'activeIndex', value: number | null): void
  notifyAll(): void
}

/**
 * Propagates changes of the parent menu's shared tree state to the store's subscribers.
 * @returns A function that removes the parent store subscription.
 */
export function subscribeToParentMenu<Payload>(store: MenuStoreLike<Payload>) {
  const parent = store.state.parent
  if (parent.type !== 'menu') {
    return undefined
  }

  let rootId = parent.store.select('rootId')
  let floatingTreeRoot = parent.store.select('floatingTreeRoot')
  let keyboardEventRelay = parent.store.select('keyboardEventRelay')

  return parent.store.subscribe(() => {
    const nextRootId = parent.store.select('rootId')
    const nextFloatingTreeRoot = parent.store.select('floatingTreeRoot')
    const nextKeyboardEventRelay = parent.store.select('keyboardEventRelay')

    if (
      rootId === nextRootId &&
      floatingTreeRoot === nextFloatingTreeRoot &&
      keyboardEventRelay === nextKeyboardEventRelay
    ) {
      return
    }

    rootId = nextRootId
    floatingTreeRoot = nextFloatingTreeRoot
    keyboardEventRelay = nextKeyboardEventRelay
    store.notifyAll()
  })
}

export function isMenuOpenChangeIgnored(
  context: MenuContext,
  nextOpen: boolean,
  eventDetails: MenuChangeEventDetails,
) {
  const getCommittedOpenState = context.getCommittedOpenState
  if (!getCommittedOpenState) {
    return true
  }

  // Some mobile browsers fire `focus` and then a delayed `click` for one tap. Without this guard,
  // a menu that opened on focus would close on the click right away.
  const nativeEvent = eventDetails.event as Event | undefined
  if (
    !nextOpen &&
    eventDetails.reason !== REASONS.itemPress &&
    nativeEvent?.type === 'click' &&
    (nativeEvent as PointerEvent).pointerType === 'touch' &&
    !context.allowTouchToClose
  ) {
    return true
  }

  // Repeated requests are compared against what the Root last committed.
  const committed = getCommittedOpenState()
  return (
    committed.open === nextOpen &&
    eventDetails.trigger === committed.activeTriggerElement &&
    committed.openChangeReason === eventDetails.reason
  )
}

export function prepareMenuOpenChange<Payload>(
  store: MenuStoreLike<Payload>,
  nextOpen: boolean,
  eventDetails: MenuChangeEventDetails,
) {
  const reason = eventDetails.reason
  const nativeEvent = eventDetails.event as Event | undefined

  if (nextOpen && reason === REASONS.triggerFocus) {
    store.context.allowTouchToClose = false
    store.context.allowTouchToCloseTimeout.start(300, () => {
      store.context.allowTouchToClose = true
    })
  } else {
    store.context.allowTouchToClose = true
    store.context.allowTouchToCloseTimeout.clear()
  }

  store.context.lastOpenChangeEvent = eventDetails.event

  let instantType: MenuState<Payload>['instantType']
  if (
    store.state.parent.type === 'menubar' &&
    (reason === REASONS.triggerFocus ||
      reason === REASONS.focusOut ||
      reason === REASONS.triggerHover ||
      reason === REASONS.listNavigation ||
      reason === REASONS.siblingOpen)
  ) {
    instantType = 'group'
  } else if (isKeyboardClick(reason, nativeEvent)) {
    instantType = 'click'
  } else if (!nextOpen && (reason === REASONS.escapeKey || reason == null)) {
    instantType = 'dismiss'
  }

  // `instantType` lands in the same update that mounts the popup subtree: in React 17 legacy
  // mode the update can flush synchronously, and a separate `instantType` write after it would
  // come too late for an initially open submenu seeding its own store from this one.
  return {
    keyboardOpen: nextOpen && isKeyboardOpen(reason, nativeEvent),
    instantType,
  }
}

export function setMenuActiveIndex<Payload>(
  store: MenuStoreLike<Payload>,
  activeIndex: number | null,
  reason: string,
  event?: Event | undefined,
) {
  // Only a write that changes the index is reported. Tagging a no-op, or a write back to the
  // reported item before the change commits, would let a later registry-driven re-emit report
  // this reason instead of `none`.
  if (store.state.activeIndex !== activeIndex) {
    const item =
      activeIndex === null ? undefined : store.context.itemDomElements.current[activeIndex]
    const isWriteBack = item === store.context.reportedItem
    store.context.highlightReason = isWriteBack ? 'none' : reason
    store.context.highlightEvent = isWriteBack ? undefined : event
  }
  store.set('activeIndex', activeIndex)
}

export function createInitialMenuContext(): MenuContext {
  return {
    ...createPopupStoreContext(),
    positionerRef: { current: null },
    typingRef: { current: false },
    itemDomElements: { current: [] },
    itemLabels: { current: [] },
    highlightReason: 'none',
    highlightEvent: undefined,
    reportedItem: undefined,
    allowMouseUpTriggerRef: { current: false },
    virtualFocusRef: undefined,
    triggerFocusTargetRef: { current: null },
    beforeTriggerFocusGuardRef: { current: null },
    beforeContentFocusGuardRef: { current: null },
    lastOpenChangeEvent: undefined,
    allowTouchToClose: true,
    allowTouchToCloseTimeout: new Timeout(),
    getCommittedOpenState: undefined,
  }
}

export function createInitialMenuState<Payload>(
  defaultPopupId?: string | undefined,
  initialState?: Partial<MenuState<Payload>>,
): MenuState<Payload> {
  return {
    ...createInitialPopupStoreState<Payload>(defaultPopupId),
    disabled: false,
    modal: true,
    openMethod: null,
    keyboardOpen: false,
    allowMouseEnter: false,
    highlightItemOnHover: true,
    parent: {
      type: undefined,
    },
    rootId: undefined,
    activeIndex: null,
    listElement: null,
    filterTriggerProps: EMPTY_OBJECT,
    inputProps: EMPTY_OBJECT,
    inputFocused: false,
    highlightedItem: undefined,
    hoverEnabled: true,
    instantType: undefined,
    openChangeReason: null,
    floatingTreeRoot: new FloatingTreeStore(),
    floatingNodeId: undefined,
    floatingParentNodeId: null,
    itemProps: EMPTY_OBJECT,
    keyboardEventRelay: undefined,
    closeDelay: 0,
    adaptiveOrigin: undefined,
    ...initialState,
  }
}
