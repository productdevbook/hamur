import { EMPTY_ARRAY, EMPTY_OBJECT } from '@hamur/ui-utils/empty'
import { createGenericEventDetails, mergeProps, REASONS, toNativeEvent } from '@hamur/ui-core'
import { FOCUSABLE_POPUP_PROPS, TYPEAHEAD_RESET_MS } from './constants'
import { Timeout } from './timeout'
import type { RefLike } from './types'

type MenuStoreLike = any

/**
 * The `onItemHighlighted` reason for a list navigation event, matching the event type that the
 * reason promises in its details.
 */
export function getHighlightReason(event: { type: string } | undefined) {
  if (event == null) {
    return REASONS.none
  }
  if (event.type.startsWith('key')) {
    return REASONS.keyboard
  }
  if (event.type.startsWith('mouse') || event.type.startsWith('pointer')) {
    return REASONS.pointer
  }
  return REASONS.none
}

/**
 * Whether an initially open submenu animates in. It does only when the user watches it appear,
 * i.e. when its subtree mounts because the parent popup is playing its own enter transition.
 */
export function shouldAnimateInitialOpen(open: boolean, parentMenuStore: MenuStoreLike) {
  return open && parentMenuStore?.state.transitionStatus === 'starting'
}

export interface MenuRootControllerParams {
  store: MenuStoreLike
  virtualFocus: boolean
  /** Undefined when the Root has no `onItemHighlighted`. */
  onItemHighlighted: ((item: HTMLElement | undefined, details: any) => void) | undefined
}

/**
 * The parts of a menu Root that don't depend on the framework: reporting the highlighted item and
 * the grace period that keeps a context menu from dismissing right after it opens.
 */
export class MenuRootController {
  private lastHighlightIndex = -1
  private allowOutsidePressDismissalTimeout = new Timeout()
  /** Whether the touch or pen press that opened the menu is still down. */
  private openingPressHeld = false
  private openedByPress = false
  readonly allowOutsidePressDismissal: RefLike<boolean>

  constructor(
    private getParams: () => MenuRootControllerParams,
    initialParentType: string | undefined,
  ) {
    this.allowOutsidePressDismissal = { current: initialParentType !== 'context-menu' }
  }

  /**
   * Runs when `activeIndex` commits and again when the item registry settles, since an index can
   * come to point at a different element while its value stays the same.
   */
  syncHighlightedItem = () => {
    const { store, virtualFocus, onItemHighlighted } = this.getParams()
    const index = store.state.activeIndex
    const item =
      index === null ? undefined : (store.context.itemDomElements.current[index] ?? undefined)
    // An item removed in this commit stays registered until the list flushes, which calls back
    // here with the settled registry.
    if (item?.isConnected === false) {
      return
    }

    const itemIndex = item === undefined ? -1 : index!
    if (this.lastHighlightIndex === itemIndex && store.context.reportedItem === item) {
      return
    }

    this.lastHighlightIndex = itemIndex
    store.context.reportedItem = item
    // Only virtual focus renders from the highlighted element. Publishing it in every menu would
    // notify each item's subscription on every highlight change.
    if (virtualFocus) {
      store.set('highlightedItem', item)
    }
    // The tag left by the write that produced this committed value.
    const { highlightReason, highlightEvent } = store.context
    store.context.highlightReason = REASONS.none
    store.context.highlightEvent = undefined
    if (!onItemHighlighted) {
      return
    }
    onItemHighlighted(
      item,
      createGenericEventDetails(highlightReason, highlightEvent, {
        label:
          item === undefined
            ? undefined
            : (store.context.itemLabels.current[itemIndex] ?? undefined),
      }),
    )
  }

  /** Runs when `open` or the parent type changes. */
  syncOpen(open: boolean, parentType: string | undefined) {
    const { store } = this.getParams()
    if (!open) {
      store.context.lastOpenChangeEvent = undefined
    }

    if (parentType !== 'context-menu') {
      return
    }

    if (!open) {
      this.allowOutsidePressDismissalTimeout.clear()
      this.allowOutsidePressDismissal.current = false
      this.openedByPress = false
      return
    }

    if (!this.openingPressHeld) {
      this.startDismissalGrace()
    }
  }

  /** Runs when a long press opens a context menu (`held`) and when that press ends. */
  syncOpeningPress(held: boolean) {
    if (held === this.openingPressHeld) {
      return
    }
    this.openingPressHeld = held
    if (held) {
      this.openedByPress = true
      this.allowOutsidePressDismissalTimeout.clear()
      this.allowOutsidePressDismissal.current = false
    } else if (this.getParams().store.select('open')) {
      this.startDismissalGrace()
    } else {
      this.openedByPress = false
    }
  }

  private startDismissalGrace() {
    // With `mousedown` outside press events and long press touch input, there
    // needs to be a grace period after opening to ensure the dismissal event
    // doesn't fire immediately after open, or after a long press is released.
    this.allowOutsidePressDismissalTimeout.start(500, () => {
      this.allowOutsidePressDismissal.current = true
    })
  }

  /** The `outsidePress` option of the dismiss interaction. */
  isOutsidePressAllowed = () => {
    const { store } = this.getParams()
    if (
      store.select('parent').type !== 'context-menu' ||
      (!this.openedByPress && store.context.lastOpenChangeEvent?.type === 'contextmenu')
    ) {
      return true
    }
    return this.allowOutsidePressDismissal.current
  }

  dispose() {
    this.allowOutsidePressDismissalTimeout.clear()
  }
}

/** Restores `hoverEnabled` once the menu closes. Run when `open` or `hoverEnabled` change. */
export function restoreHoverEnabled(store: MenuStoreLike, open: boolean, hoverEnabled: boolean) {
  if (!open && !hoverEnabled) {
    store.set('hoverEnabled', true)
  }
}

/**
 * Makes the Root's committed open state readable to the store, which compares repeated requests
 * against it. Open changes are run only while the Root is attached.
 * @returns A function that detaches it.
 */
export function connectCommittedOpenState(
  store: MenuStoreLike,
  getCommittedOpenState: () => unknown,
) {
  store.context.getCommittedOpenState = getCommittedOpenState
  return () => {
    store.context.getCommittedOpenState = undefined
  }
}

/**
 * An inherited `instantType` is only for the initial reveal. A later controlled `open` flip
 * bypasses `setOpen`, so nothing would reset it and `[data-instant]` would wrongly suppress
 * every subsequent transition. Clears it once the enter phase settles, unless an interactive
 * open change already replaced it.
 * @returns A cleanup function, or undefined if there is nothing to wait for.
 */
export function connectSeededInstantType(
  params: {
    store: MenuStoreLike
    seededInstantType: string | undefined
    open: boolean
    transitionStatus: string | undefined
  },
  runOnceAnimationsFinish: (callback: () => void, signal: AbortSignal) => void,
) {
  const { store, seededInstantType, open, transitionStatus } = params
  if (seededInstantType === undefined) {
    return undefined
  }

  const clearSeededInstantType = () => {
    if (store.state.instantType === seededInstantType) {
      store.set('instantType', undefined)
    }
  }

  // A controlled close can interrupt the initial enter before the animations-finished cleanup
  // below fires. Nothing is left to protect once closing starts, so clear now or the next reopen
  // renders a stale `[data-instant]`.
  if (!open) {
    clearSeededInstantType()
    return undefined
  }

  if (transitionStatus !== undefined) {
    return undefined
  }

  // With no popup element there is no enter transition to protect, and the animations-finished
  // helper would return without invoking the callback. Clear immediately.
  if (store.context.popupRef.current == null) {
    clearSeededInstantType()
    return undefined
  }

  const abortController = new AbortController()
  runOnceAnimationsFinish(clearSeededInstantType, abortController.signal)

  return () => {
    abortController.abort()
  }
}

export interface MenuListNavigationInput<Tree = unknown> {
  store: MenuStoreLike
  disabled: boolean
  activeIndex: number | null
  virtualFocus: boolean
  parent: { type: string | undefined; context?: any }
  isSubmenu: boolean
  loopFocus: boolean
  allowEscape: boolean
  orientation: 'horizontal' | 'vertical'
  rtl: boolean
  keyboardOpen: boolean
  highlightItemOnHover: boolean
  resetOnPointerLeave: boolean
  /** Whether the menu is nested in the floating tree. */
  nested: boolean
  floatingTreeRoot: Tree
  parentMenuStore: MenuStoreLike | undefined
}

/** The list navigation options of a menu, without the open state its adapter reads. */
export function getMenuListNavigationOptions<Tree>(input: MenuListNavigationInput<Tree>) {
  const {
    store,
    disabled,
    activeIndex,
    virtualFocus,
    parent,
    isSubmenu,
    loopFocus,
    allowEscape,
    orientation,
    rtl,
    keyboardOpen,
    highlightItemOnHover,
    resetOnPointerLeave,
    nested,
    floatingTreeRoot,
    parentMenuStore,
  } = input

  return {
    enabled: !disabled,
    listRef: store.context.itemDomElements,
    activeIndex,
    virtual: virtualFocus,
    nested: parent.type === 'menubar' || (!virtualFocus && parent.type !== undefined),
    parentOrientation: parent.type === 'menubar' ? parent.context.orientation : undefined,
    loopFocus,
    // Filtered menus keep DOM focus on the input, while keyboard and virtual opens initially
    // highlight an item as ordinary menus do. The input stays in the arrow-key loop unless the
    // filter highlights automatically.
    focusItemOnOpen: virtualFocus ? keyboardOpen : undefined,
    allowEscape: virtualFocus && loopFocus && allowEscape,
    orientation,
    // A virtual-focus list can navigate on either axis, but its trigger always opens on the
    // vertical one.
    triggerOrientation: virtualFocus ? ('vertical' as const) : orientation,
    rtl,
    disabledIndices: EMPTY_ARRAY as ReadonlyArray<number>,
    onNavigate(nextActiveIndex: number | null, event: { type: string } | undefined) {
      store.setActiveIndex(
        nextActiveIndex,
        getHighlightReason(event),
        event ? toNativeEvent(event) : undefined,
      )
    },
    // A virtual-focus submenu's keyboard opening is orchestrated by its navigation wrapper based
    // on both menus' orientations; the generic arrow-key opening would also react to the parent's
    // forwarded cross-axis keys while closed.
    openOnArrowKeyDown: parent.type !== 'context-menu' && !(virtualFocus && isSubmenu),
    externalTree: !virtualFocus && nested ? floatingTreeRoot : (undefined as Tree | undefined),
    nestedReturnFocusRef: parentMenuStore?.context.virtualFocusRef as
      | RefLike<HTMLElement | null>
      | undefined,
    focusItemOnHover: highlightItemOnHover,
    resetOnPointerLeave,
  }
}

/** The typeahead options of a menu, without the open state its adapter reads. */
export function getMenuTypeaheadOptions(input: {
  store: MenuStoreLike
  disabled: boolean
  virtualFocus: boolean
  activeIndex: number | null
  open: boolean
}) {
  const { store, disabled, virtualFocus, activeIndex, open } = input
  return {
    // Under virtual focus the input owns typing, so typeahead would race the filter query.
    enabled: !disabled && !virtualFocus,
    listRef: store.context.itemLabels,
    elementsRef: store.context.itemDomElements,
    activeIndex,
    resetMs: TYPEAHEAD_RESET_MS,
    onMatch(index: number, event: { type: string }) {
      if (open && index !== activeIndex) {
        store.setActiveIndex(index, REASONS.keyboard, toNativeEvent(event))
      }
    },
    onTyping(nextTyping: boolean) {
      store.context.typingRef.current = nextTyping
    },
  }
}

interface InteractionProps {
  reference?: Record<string, any> | undefined
  floating?: Record<string, any> | undefined
  trigger?: Record<string, any> | undefined
}

/**
 * Under virtual focus an element inside the popup holds real focus, so it takes the navigation's
 * reference props and the trigger keeps only the props that open the menu.
 */
export function getOpenTriggerProps(virtualFocus: boolean, listNavigation: InteractionProps) {
  if (!virtualFocus) {
    return listNavigation.reference
  }
  if (!listNavigation.trigger) {
    return EMPTY_OBJECT
  }
  // Focusing the trigger while the menu is open must not seed the virtual highlight. This can
  // happen before a pointer press closes the menu in Safari.
  const { onFocus, ...rest } = listNavigation.trigger
  return rest
}

export function getMenuActiveTriggerProps(input: {
  store: MenuStoreLike
  typeahead: InteractionProps
  openTriggerProps: Record<string, any> | undefined
  dismiss: InteractionProps
  interactionTypeProps: Record<string, any>
  open: boolean
}) {
  const { store, typeahead, openTriggerProps, dismiss, interactionTypeProps, open } = input
  const mergedProps = mergeProps(
    typeahead.reference,
    openTriggerProps,
    dismiss.reference,
    {
      onMouseMove() {
        store.set('allowMouseEnter', true)
      },
    },
    interactionTypeProps,
  )

  mergedProps['aria-haspopup'] = 'menu'
  mergedProps['aria-expanded'] = open

  return mergedProps
}

export function getMenuInactiveTriggerProps(input: {
  listNavigation: InteractionProps
  dismiss: InteractionProps
  interactionTypeProps: Record<string, any>
}) {
  const { listNavigation, dismiss, interactionTypeProps } = input
  const mergedProps = mergeProps(listNavigation.trigger, dismiss.trigger, interactionTypeProps)

  mergedProps['aria-haspopup'] = 'menu'
  mergedProps['aria-expanded'] = false

  return mergedProps
}

export function getMenuPopupProps(input: {
  store: MenuStoreLike
  parentType: string | undefined
  typeahead: InteractionProps
  listNavigation: InteractionProps
  dismiss: InteractionProps
}) {
  const { store, parentType, typeahead, listNavigation, dismiss } = input
  return mergeProps(
    FOCUSABLE_POPUP_PROPS,
    {
      onMouseMove() {
        store.set('allowMouseEnter', true)
        if (parentType === 'menu') {
          store.set('hoverEnabled', false)
        }
      },
      onClick() {
        if (store.select('hoverEnabled')) {
          store.set('hoverEnabled', false)
        }
      },
      onKeyDown(event: any) {
        // The Menubar's CompositeRoot captures keyboard events via event delegation. This works
        // well when Menu.Root is nested inside Menubar, but with detached triggers we need to
        // manually forward the event to the CompositeRoot.
        const relay = store.select('keyboardEventRelay')
        const stopped =
          typeof event.isPropagationStopped === 'function'
            ? event.isPropagationStopped()
            : event.cancelBubble
        if (relay && !stopped) {
          relay(event)
        }
      },
    },
    typeahead.floating,
    listNavigation.floating,
    dismiss.floating,
  )
}
