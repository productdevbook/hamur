import { composingKey } from './event'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { createChangeEventDetails, createGenericEventDetails, REASONS } from '@hamur/ui-core'
import { dispatchClickWithModifiers } from '@hamur/ui-core'
import { platform } from '@hamur/ui-utils/platform'
import { getBackdropClipPath, shouldTouchOpenLockScroll } from './anchoredScrollLock'
import { ARROW_DOWN, ARROW_LEFT, ARROW_RIGHT, ARROW_UP } from './constants'
import type { LongPressState } from '../long-press'
import { CONTEXT_MENU_TRIGGER_STYLE } from './contextMenu'
import type { ContextMenuRootContextValue, ContextMenuRuntime } from './contextMenu'
import { Dismiss } from './dismiss'
import {
  FilterDropdownCloseQuery,
  FilterDropdownController,
  FilterDropdownInputController,
  getFilterDropdownListProps,
  isAutoHighlightEnabled,
  isFilterInputHighlighted,
  markInitialLiveRegionText,
} from './filterDropdown'
import type {
  FilterDropdownChangeEventDetails,
  FilterDropdownFilter,
  FilterDropdownState,
} from './filterDropdown'
import { getFloatingFocusElement } from './element'
import { isNativeInputArrow, isVirtualClick, isVirtualPointerEvent, stopEvent } from './event'
import { warn } from '@hamur/ui-utils/warn'
import { FloatingTreeStore } from './floatingTree'
import { connectHoverOpenChange } from './hoverInteractions'
import { FocusInteraction } from './focusInteraction'
import { getHoverIntent } from './hoverIntent'
import {
  isCrossOrientationCloseKey,
  isCrossOrientationOpenKey,
  isMainOrientationKey,
} from './listNavigation'
import {
  getMenuFilterPopupInitialFocus,
  handleMenuFilterKeyDown,
  handleMenuFilterListKeyDown,
  MenuFilterPopupInteraction,
  MenuFilterSubmenu,
  MenuFilterSubmenuTriggerProps,
  MENU_FILTER_MISSING_INPUT_WARNING,
  moveHighlightFrom,
  VirtualFocusParentHandoff,
} from './menuFilter'
import type { KeyEventLike, MenuFilterStore } from './menuFilter'
import { createAnimationsFinished } from './animations'
import { COMPOSITE_KEYS, MixedToggleClickHandler } from './compositeRoot'
import { TriggerSwitchTransition } from './triggerSwitchTransition'
import { connectMenuTreeClose } from './menuPopup'
import {
  getMenuBackdropState,
  MenuPositionerEvents,
  resolveMenuPositioning,
  shouldMenuLockScroll,
} from './menuPositioner'
import { getHighlightReason, MenuRootController, restoreHoverEnabled } from './menuRoot'
import {
  createInitialMenuContext,
  createInitialMenuState,
  isMenuOpenChangeIgnored,
  menuStoreSelectors,
  prepareMenuOpenChange,
  subscribeToParentMenu,
} from './menuStore'
import type { MenuState } from './menuStore'
import { getMenuTriggerInteractionOptions, MenuTriggerMouseUp, StickIfOpen } from './menuTrigger'
import {
  menuRuntimePreset,
  menubarRuntimePreset,
  submenuRuntimePreset,
} from './popupRuntimePresets'
import { createFocusLayer } from './popupFocus'
import { connectHoverPopupPart } from './popoverRuntime'
import {
  at,
  connectDismiss,
  createGuard,
  createPopupRuntime,
  popupEvent,
  RuntimeStore,
} from './popupRuntime'
import { getMaxListIndex, getMinListIndex } from './listIndex'
import { createPopupPositioner } from './popupPositioner'
import { createPositionerViewport } from './popupPositionerViewport'
import type { Cleanup, Effects, PopupKernel, PopupPart, PopupRenderer } from './popupRuntime'
import type { AnyInstance } from '@hamur/ui-core'
import { createClickTriggers } from './popupTrigger'
import { placeTriggerGuardAfterPortalNode } from './portalOwner'
import { SCROLL_LOCKER } from './scrollLock'
import { getSubmenuTriggerInteractionOptions, SubmenuGuardFocus } from './submenuTrigger'
import { createTriggerFocusGuards } from './triggerFocusGuards'
import type { ListboxEngine, ListboxHighlightCause } from '../listbox-engine'

type Props = Record<string, any>
type Add = (deps: () => unknown[], run: () => Cleanup) => void

/** Which root a menu runtime is: a Menu (or a submenu of one), or a ContextMenu. */
export type MenuKind = 'menu' | 'context-menu'

/**
 * What a menu is nested in. A submenu's renderer passes its menu's runtime; a Menubar passes the
 * context its upstream menus read (`orientation`, `modal`, `disabled`, `hasSubmenuOpen`, ...).
 */
export type MenuParentLink =
  | { readonly type: 'menu'; readonly runtime: MenuParentRuntime }
  | {
      readonly type: 'menubar'
      readonly context: Props
      /** The Menubar's floating tree, which its menus join, and its node. */
      readonly tree?: FloatingTreeStore | null | undefined
      readonly parentNodeId?: string | null | undefined
    }

/** What the renderer gives a menu runtime: the popup layer's, and the menu it is nested in. */
export interface MenuRenderer extends PopupRenderer {
  parent?: MenuParentLink | null | undefined
  /** The id the popup names its root by (`data-rootownerid`), when the renderer makes ids stable across a server render and the client. */
  rootId?: string | undefined
  /** Whether the renderer is rendering: what upstream runs in an effect waits for its end. */
  rendering?: (() => boolean) | undefined
  /** Whether the renderer's tree puts the menu inside a toolbar, which the DOM may not show. */
  toolbar?: boolean | undefined
  /**
   * The menu whose popup renders this one without being its parent (an independent `Menu.Root`
   * inside a popup). In React a portal's events reach it through the component tree.
   */
  enclosing?:
    | (() => { nestedFocus(target: EventTarget | null): void } | null | undefined)
    | undefined
}

/** The item kinds the parent's list holds; all but a submenu trigger are pressed by a drag release. */
type ItemKind = 'item' | 'checkbox' | 'radio' | 'link' | 'submenu-trigger'

/** What a submenu reads of the menu it is nested in. */
export interface MenuParentRuntime {
  readonly instance: AnyInstance
  readonly store: MenuRuntimeStore
  readonly nodeId: string
  options(): Props
  engine(): ListboxEngine
  bindItem(
    element: HTMLElement,
    part: PopupPart,
    kind: ItemKind,
    retain?: () => boolean,
  ): () => void
  itemEvent(type: string, event: Event, element: HTMLElement, props: Props): void
  /** Focus moved inside a popup nested in this menu. */
  nestedFocus(target: EventTarget | null): void
  /** Whether the parent filters, and its store as the filter's helpers read it. */
  filterable(): boolean
  readonly filterStore: MenuFilterStore
  /** The ContextMenu this menu is in, itself or an ancestor; `null` in a Menu. */
  contextMenuRoot?(): ContextMenuRootContextValue | null
  /** Whether the menu, or the menu it opens from, has its trigger inside a toolbar. */
  insideToolbar?(): boolean
}

/** The options of a filterable menu (`Menu.FilterProvider`'s props). */
export interface MenuFilterOptions {
  /** Custom item matching; `null` turns the filtering off. */
  filter?: FilterDropdownFilter | null | undefined
  value?: string | undefined
  defaultValue?: string | undefined
  onValueChange?: ((value: string, details: FilterDropdownChangeEventDetails) => void) | undefined
  /** Whether the first match is highlighted: as the query changes, or `'always'`. */
  autoHighlight?: boolean | 'always' | undefined
  locale?: Intl.LocalesArgument | undefined
}

interface FilterEntry {
  readonly id: symbol
  element: HTMLElement | null
  text: string | undefined
  group: () => string | undefined
  retain: () => boolean
  release: () => void
}

const causeOf = (reason: string): ListboxHighlightCause['reason'] =>
  reason === REASONS.keyboard ? 'keyboard' : reason === REASONS.pointer ? 'pointer' : 'none'

/** The `parent` of the store, as `menuStore`'s selectors read it. */
type MenuParentState = { type: string | undefined; context?: any; store?: MenuRuntimeStore }

interface RegisteredItem {
  readonly element: HTMLElement
  readonly kind: ItemKind
  props(): Props
}

interface RadioGroupEntry {
  props(): Props
  value: unknown
}

let nodeCounter = 0

/** A framework-free menu store: the state and selectors of `menuStore`. */
export class MenuRuntimeStore extends RuntimeStore<MenuState<unknown>> {
  constructor(state: MenuState<unknown>, flushSync: (fn: () => void) => void) {
    const context = createInitialMenuContext()
    const self: { store: MenuRuntimeStore | null } = { store: null }
    super(
      state,
      context,
      menuStoreSelectors as never,
      {
        prepareOpenChange: (open, details) =>
          prepareMenuOpenChange(self.store as never, open, details) as Partial<MenuState<unknown>>,
        isOpenChangeIgnored: (open, details) => isMenuOpenChangeIgnored(context, open, details),
        isCommittedSynchronously: () => false,
        prepareUnmount: () => ({ allowMouseEnter: false }),
      },
      flushSync,
    )
    self.store = this
    context.getCommittedOpenState = () => ({
      open: this.select('open'),
      activeTriggerElement: this.state.activeTriggerElement,
      openChangeReason: this.state.openChangeReason,
    })
  }
}

/**
 * Menu and ContextMenu on the popup layer (01 · Popup layer, BN-491): the store, the open path
 * through `createPopup` with `menuPreset`, `submenuPreset` or `contextMenuPreset`, and the list
 * on the listbox engine (BN-451) with no selection: the engine moves real focus between the
 * items and runs the typeahead; the runtime adds what a menu does around it (opening from the
 * trigger's arrows, submenus, the checked items, the drag release, the floating tree).
 */
export function createMenuRuntime(
  kernel: PopupKernel,
  contextMenu?: (
    rootId: string,
    onAnchor: () => void,
    onPressStateChange: (state: LongPressState) => void,
  ) => ContextMenuRuntime,
) {
  const options = () => kernel.options
  const renderer = () => (options().renderer as MenuRenderer | undefined) ?? NOOP_RENDERER
  const flushSync = (fn: () => void) => renderer().flushSync(fn)
  let link = renderer().parent ?? null
  const parentRuntime = link?.type === 'menu' ? link.runtime : null
  const counter = (nodeCounter += 1)
  const rootId = renderer().rootId ?? `base-ui-menu-${counter}`
  const nodeId = `base-ui-menu-node-${counter}`
  const context =
    contextMenu?.(
      rootId,
      () => kernel.set('anchorKey', ((kernel.instance.state as Props).anchorKey ?? 0) + 1),
      (state) => {
        kernel.set('pressing', state === 'pressing')
        controller.syncOpeningPress(state === 'held')
      },
    ) ?? null
  const contextValue: ContextMenuRootContextValue | null = context && context.value
  let parent: MenuParentState = parentRuntime
    ? { type: 'menu', store: parentRuntime.store }
    : link?.type === 'menubar'
      ? { type: 'menubar', context: link.context }
      : contextValue
        ? { type: 'context-menu', context: contextValue }
        : { type: undefined }
  const ownDisabled = (o: Props) =>
    Boolean(o.disabled) || Boolean(parentRuntime?.store.select('disabled'))
  const preset = parentRuntime
    ? submenuRuntimePreset
    : context
      ? context.preset
      : link?.type === 'menubar'
        ? menubarRuntimePreset
        : menuRuntimePreset
  const initiallyOpen = Boolean(options().open ?? options().defaultOpen)
  // A submenu open as its parent plays its enter transition plays its own (`animateInitialOpen`),
  // instant when the parent's is.
  const withParent = initiallyOpen && parentRuntime?.store.state.transitionStatus === 'starting'
  const woken = (initiallyOpen && !(kernel.instance.state as { open?: boolean }).open) || withParent
  const store = new MenuRuntimeStore(
    createInitialMenuState(undefined, {
      open: Boolean(options().defaultOpen),
      openProp: options().open,
      activeTriggerId: options().defaultTriggerId ?? null,
      triggerIdProp: options().triggerId,
      mounted: initiallyOpen,
      transitionStatus: woken ? 'starting' : undefined,
      instantType: withParent ? parentRuntime!.store.select('instantType') : undefined,
      parent,
      disabled: ownDisabled(options()),
      highlightItemOnHover: options().highlightItemOnHover ?? true,
      modal: parent.type === undefined || contextValue ? options().modal : undefined,
      rootId,
      floatingTreeRoot: parentRuntime
        ? parentRuntime.store.select('floatingTreeRoot')
        : link?.type === 'menubar'
          ? (link.tree ?? undefined)
          : undefined,
      floatingNodeId: nodeId,
      floatingParentNodeId: parentRuntime
        ? parentRuntime.nodeId
        : link?.type === 'menubar'
          ? (link.parentNodeId ?? null)
          : null,
    } as Partial<MenuState<unknown>>),
    flushSync,
  )
  if (!store.state.floatingTreeRoot) store.set('floatingTreeRoot', new FloatingTreeStore())
  // A Root outside the Menubar its detached triggers sit in joins it on their first bind, as
  // upstream's triggers forward their parent to the store.
  const adoptMenubar = (next: unknown) => {
    const menubar = next as MenuParentLink | undefined
    if (menubar?.type !== 'menubar' || link || contextValue) return
    link = menubar
    parent = { type: 'menubar', context: menubar.context }
    store.update({
      parent,
      modal: undefined,
      floatingTreeRoot: menubar.tree ?? store.state.floatingTreeRoot,
      floatingParentNodeId: menubar.parentNodeId ?? null,
    } as Partial<MenuState<unknown>>)
  }
  // What the root last committed (`MenuRoot`): a request is compared with the state before this
  // task's changes, and none runs before the commit that mounts the root (`hydrated`).
  const liveOpenState = () => ({
    open: Boolean(store.select('open')),
    activeTriggerElement: store.state.activeTriggerElement,
    openChangeReason: store.state.openChangeReason,
  })
  let committedOpenState = liveOpenState()
  let committing = false
  store.subscribe(() => {
    if (committing) return
    committing = true
    queueMicrotask(() => {
      committing = false
      committedOpenState = liveOpenState()
    })
  })
  const getCommittedOpenState = () => committedOpenState
  let retired = false
  const syncCommitted = (state: Props) => {
    store.context.getCommittedOpenState =
      state.hydrated && !retired ? getCommittedOpenState : undefined
  }
  const stopCommitted = kernel.instance.watch((tracker) =>
    syncCommitted(kernel.instance.view(tracker).state as Props),
  )
  // Items of a submenu read the ContextMenu's drag release (`useContextMenuRootContext`).
  const contextRoot = contextValue ?? parentRuntime?.contextMenuRoot?.() ?? null
  if (parentRuntime) {
    Object.assign(store.context, {
      allowMouseUpTriggerRef: parentRuntime.store.context.allowMouseUpTriggerRef,
    })
  }
  if (contextValue) {
    Object.assign(store.context, { allowMouseUpTriggerRef: contextValue.allowMouseUpTriggerRef })
    contextValue.actionsRef.current = { setOpen: store.setOpen }
  }
  const treeRoot = () => store.select('floatingTreeRoot') as FloatingTreeStore

  let focus: ReturnType<typeof createFocusLayer> | undefined
  const local = {
    backdrop: null as HTMLElement | null,
    openToLast: false,
    radioGroups: new Map<string, RadioGroupEntry>(),
    checkboxes: new Map<string, { props(): Props; checked: boolean }>(),
    radios: new Map<string, { props(): Props }>(),
    items: new Map<string, RegisteredItem>(),
    submenuTriggerKey: undefined as string | undefined,
    submenuTrigger: null as HTMLElement | null,
    reported: undefined as HTMLElement | undefined,
    reportedIndex: -1,
    resyncQueued: false,
    pointerModality: false,
    /** A screen reader's press opened the menu: it focuses the first item (`checkVirtualPointer`). */
    virtualOpen: false,
    virtualPress: false,
  }
  // `useListNavigation`'s `checkVirtualPointer` and `checkVirtualMouse` on a trigger.
  const checkVirtualPress = (type: string, event: Event) => {
    if (store.select('open')) return
    if (type === 'pointerdown') local.virtualOpen = isVirtualPointerEvent(event as PointerEvent)
    else if (type === 'mousedown' && isVirtualClick(event as MouseEvent)) local.virtualOpen = true
  }

  const base = createPopupRuntime(kernel, {
    store,
    preset,
    tree: treeRoot,
    syncOptions: (o) =>
      ({
        disabled: ownDisabled(o),
        highlightItemOnHover: o.highlightItemOnHover ?? true,
        modal: parent.type === undefined || contextValue ? o.modal : undefined,
      }) as Partial<MenuState<unknown>>,
    mirror: () => {
      kernel.set('guards', focus?.guards() ?? false)
      kernel.set('disabled', Boolean(store.select('disabled')))
      kernel.set('rootId', store.select('rootId'))
      kernel.set('backdrop', backdropState().shouldRenderBackdrop)
      kernel.set('nested', parent.type === 'menu')
      kernel.set(
        'keyboardOpened',
        store.state.openChangeReason === REASONS.listNavigation ||
          store.state.openMethod === 'keyboard',
      )
      const trigger = store.state.activeTriggerElement as Element | null
      kernel.set(
        'labelledBy',
        trigger ? trigger.id || undefined : store.state.activeTriggerId || undefined,
      )
    },
    instant: () => store.select('instantType'),
  })
  const positioner = createPopupPositioner(base)
  const { effects, keep } = base
  const intent = getHoverIntent(store as never, flushSync)
  focus = createFocusLayer(base)
  const layer = focus
  // The engine is the instance's api too, which is being built while this runs.
  let ready = false
  const listbox = () => (kernel.instance.api as { listbox: ListboxEngine }).listbox

  const controller = new MenuRootController(
    () => ({
      store,
      virtualFocus: false,
      onItemHighlighted: options().onItemHighlighted,
    }),
    parent.type,
  )

  // The root's effects (`MenuRoot`).
  base.addRootEffects(false)
  effects.add(
    () => [base.elements.connected],
    () => {
      if (!base.elements.connected || !parentRuntime) return undefined
      const release = subscribeToParentMenu(store as never)
      // The parent's `disabled` disables this submenu's trigger (`MenuSubmenuTrigger`).
      const stop = parentRuntime.store.subscribe(() =>
        store.set('disabled', ownDisabled(options())),
      )
      return () => {
        release?.()
        stop()
      }
    },
  )
  effects.add(
    () => [store.select('open')],
    () => {
      controller.syncOpen(store.select('open'), parent.type)
      if (!store.select('open')) {
        local.virtualOpen = false
        if (store.state.openMethod !== null) store.set('openMethod', null)
        if (ready) listbox().leave()
      }
    },
  )
  // The inherited `instantType` is for the initial reveal only: it goes once the enter settles.
  let seededInstant = store.state.instantType
  effects.add(
    () => [store.select('open'), store.state.transitionStatus],
    () => {
      if (seededInstant === undefined) return
      if (store.state.instantType !== seededInstant) seededInstant = undefined
      else if (!store.select('open') || store.state.transitionStatus === undefined) {
        seededInstant = undefined
        store.set('instantType', undefined)
      }
    },
  )
  if (context) {
    effects.add(
      () => [store.select('disabled')],
      () => {
        if (store.select('disabled')) context.cancelLongPress()
      },
    )
  }
  effects.add(
    () => [store.select('open'), store.state.hoverEnabled],
    () => restoreHoverEnabled(store, store.select('open'), store.state.hoverEnabled),
  )
  effects.add(
    () => [base.elements.connected, treeRoot()],
    () => (base.elements.connected ? connectMenuTreeClose(store, treeRoot()) : undefined),
  )
  // The submenu trigger is an item of the parent's list: its highlight and its place in the
  // parent's query are the parent's, followed for the bound trigger's key.
  const watchTrigger = (key: string) => {
    if (!parentRuntime) return () => {}
    const parentInstance = parentRuntime.instance
    return parentInstance.watch((tracker) => {
      const parentState = parentInstance.view(tracker).state as Props
      const highlighted = Boolean(parentState.highlighted?.is(key))
      const hidden = Boolean(parentState.hidden?.has(key))
      kernel.instance.batch(() => {
        kernel.set('triggerHighlighted', highlighted)
        kernel.set('parentInputFocused', Boolean(parentState.inputFocused))
        kernel.set('triggerHidden', hidden)
      })
      // Filtering the trigger out unmounts it, leaving its submenu open with no anchor.
      if (hidden && store.select('open')) {
        store.setOpen(false, createChangeEventDetails(REASONS.none))
      }
    })
  }
  const triggerWatch = { key: undefined as string | undefined, stop: () => {} }
  if (parentRuntime) kernel.set('parentFilterable', parentRuntime.filterable())
  effects.add(
    () => [],
    () => () => triggerWatch.stop(),
  )

  // `useDismiss`, rendered while open, mounted or with a handle.
  const dismiss = new Dismiss(() => ({
    store: store as never,
    tree: treeRoot(),
    open: store.select('open'),
    enabled: !store.select('disabled'),
    escapeKey: true,
    outsidePress: controller.isOutsidePressAllowed,
    outsidePressEvent: 'sloppy',
    referencePress: () => false,
    bubbles: { escapeKey: Boolean(options().closeParentOnEsc) && parent.type === 'menu' },
    isVirtualClick,
  }))
  const interactive = () => store.select('open') || store.state.mounted || options().handle != null
  const { referenceProps, floatingProps } = connectDismiss(base, dismiss, interactive)

  // Hoisted: the layer's `mirror` reads it while the runtime is still being built.
  function backdropState() {
    return getMenuBackdropState({
      mounted: store.state.mounted,
      parent,
      modal: store.select('modal'),
      lastOpenChangeReason: store.state.openChangeReason,
      triggerElement: store.state.activeTriggerElement,
    })
  }

  // The list: highlight, typeahead and the items' registration are the listbox engine's.
  const itemOf = (value: unknown) =>
    typeof value === 'string' ? local.items.get(value) : undefined
  function onHighlight(value: unknown, cause: ListboxHighlightCause) {
    const onItemHighlighted = options().onItemHighlighted
    const item = itemOf(value)
    if (filterable()) {
      kernel.set('highlightedId', item?.element.id || undefined)
      filtering!.syncInputState()
      if (cause.reason === 'keyboard') {
        item?.element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      }
    }
    // `MenuRoot` reports a change of the highlighted element or of its index.
    const index = item && !filterable() ? listbox().highlightedIndex : -1
    if (item?.element === local.reported && index === local.reportedIndex) return
    local.reported = item?.element
    local.reportedIndex = index
    if (!onItemHighlighted) return
    const reason =
      cause.reason === 'none' && cause.event ? getHighlightReason(cause.event) : cause.reason
    onItemHighlighted(
      item?.element,
      createGenericEventDetails(reason, cause.event, {
        label: item ? (item.props().label ?? item.element.textContent?.trim()) : undefined,
      }),
    )
  }
  // An index can come to point at another position while the element stays (`MenuRoot`'s
  // `syncHighlightedItem` after the registry settles).
  function resyncHighlight() {
    if (local.resyncQueued || filterable()) return
    local.resyncQueued = true
    queueMicrotask(() => {
      local.resyncQueued = false
      if (!local.reported?.isConnected) return
      for (const [key, entry] of local.items) {
        if (entry.element === local.reported) {
          onHighlight(key, { reason: 'none', event: undefined })
          return
        }
      }
    })
  }
  function bindItem(
    element: HTMLElement,
    part: PopupPart,
    kindOf: ItemKind,
    retain: () => boolean = () => false,
  ) {
    const key = part.props.key as string
    const entry: RegisteredItem = { element, kind: kindOf, props: () => part.props }
    local.items.set(key, entry)
    const release = filtering?.registerFilterItem(key, element, part, retain)
    const unregister = listbox().registerItem(element, () => ({
      value: part.props.key,
      // A disabled item is still highlighted and announced: only its press does nothing. A
      // natively disabled one cannot take focus, so the keys pass it.
      disabled: element.matches(':disabled'),
      label: part.props.label,
    }))
    // The query ran when the item registered with it, before the engine knew the element: an
    // auto highlight needs the element to land on.
    filtering?.runFilter()
    filtering?.filterItemsChanged()
    resyncHighlight()
    // Without a popup there is no focus manager: a keyboard open focuses the first item here.
    if (store.state.keyboardOpen && store.select('open') && !store.state.popupElement) {
      queueMicrotask(() => {
        if (store.state.popupElement || listbox().highlightedElement || filterable()) return
        keyboardInitialFocus()?.focus({ preventScroll: true })
      })
    }
    return () => {
      const highlighted = listbox().highlightedElement === element
      unregister()
      if (local.items.get(key) === entry) local.items.delete(key)
      release?.()
      if (!filtering?.filterItems.has(key)) filtering?.childrenTexts.delete(key)
      // The engine forgets an unbound highlighted item without reporting it.
      if (highlighted && filterable() && !filtering!.visibleElements().length)
        filtering!.clearHighlight()
      filtering?.filterItemsChanged()
    }
  }
  const findItemElement = (target: HTMLElement) => {
    for (const entry of local.items.values()) if (entry.element === target) return entry
    return undefined
  }
  function itemEvent(type: string, event: Event, element: HTMLElement, props: Props) {
    const engine = listbox()
    switch (type) {
      case 'keyup':
        // Space continues a typeahead session instead of pressing the item (`typingRef`).
        if ((event as KeyboardEvent).key === ' ' && engine.typing) event.preventDefault()
        break
      case 'focus':
        engine.onItemFocus(element)
        // A focus event the element did not take (a synthetic one) still moves real focus to the
        // highlighted item (`useListNavigation`'s focus sync).
        if (!filterable() && activeElement(element.ownerDocument) !== element) {
          element.focus({ preventScroll: true })
        }
        break
      case 'mousemove':
        local.pointerModality = true
        if (store.select('highlightItemOnHover')) engine.onItemHover(element, event)
        treeRoot().events.emit('itemhover', { nodeId, target: element })
        break
      case 'mousedown':
        // Real focus stays on the input that owns the virtual navigation.
        if (filterable()) event.preventDefault()
        break
      case 'pointerleave': {
        // `useListNavigation`'s item `onPointerLeave`: a mouse leaving for outside the list.
        const related = (event as PointerEvent).relatedTarget as HTMLElement | null
        if ((event as PointerEvent).pointerType === 'touch') break
        if (related && local.items.size && findItemElement(related)) break
        if (engine.highlightedElement === element && store.select('open')) {
          if (filterable()) {
            // Typing ends pointer modality: a result change that moves the highlighted item out
            // from under a resting pointer keeps the highlight (`useListNavigation`).
            if (autoHighlight() !== 'always' && local.pointerModality) filtering!.clearHighlight()
          } else {
            engine.leave({ reason: 'pointer', event })
            store.state.popupElement?.focus({ preventScroll: true })
          }
        }
        break
      }
      case 'mouseup':
        itemMouseUp(event as MouseEvent, element, props)
        break
      default:
    }
  }
  function itemMouseUp(event: MouseEvent, element: HTMLElement, props: Props) {
    const item = local.items.get(props.key)
    if (contextRoot) {
      const point = contextRoot.initialCursorPointRef.current
      contextRoot.initialCursorPointRef.current = null
      if (point && Math.abs(event.clientX - point.x) <= 1 && Math.abs(event.clientY - point.y) <= 1)
        return
      if (!platform.os.mac && event.button === 2) return
    }
    if (
      item != null &&
      item.kind !== 'submenu-trigger' &&
      store.context.allowMouseUpTriggerRef.current &&
      (!contextRoot || event.button === 2)
    ) {
      // Real focus stays on a filterable menu's input.
      if (!filterable()) element.focus({ preventScroll: true })
      dispatchClickWithModifiers(element, event, { detail: 1, pointerType: 'mouse' })
    }
  }
  function closeFromItem(event: Event) {
    treeRoot().events.emit('close', { domEvent: event, reason: REASONS.itemPress })
  }

  const filterOptions = () => options().filter as MenuFilterOptions | undefined
  const filterable = () => filterOptions() != null
  const autoHighlight = () => filterOptions()?.autoHighlight ?? false
  const inputRef = { current: null as HTMLElement | null }
  function highlightElement(
    element: HTMLElement,
    reason: ListboxHighlightCause['reason'] = 'none',
    event?: Event,
  ) {
    const engine = listbox()
    const index = engine.getOrderedItems().findIndex((item) => item.element === element)
    if (index !== -1) engine.highlight(index, reason, event)
  }

  /** The menu store as the filter's helpers read it: positions over the visible items. */
  const filterStore: MenuFilterStore = {
    state: {
      get highlightedItem() {
        return listbox().highlightedElement ?? undefined
      },
      get activeIndex() {
        return filtering ? filtering.getActiveIndex() : listbox().highlightedIndex
      },
      get parent() {
        return parent
      },
      get activeTriggerElement() {
        return store.state.activeTriggerElement
      },
      inputProps: {
        onKeyDown: (event: KeyEventLike) => filtering?.navigateFromInput(event),
      },
    },
    select: (key: string, ...args: any[]) =>
      key === 'lastOpenChangeReason'
        ? store.state.openChangeReason
        : (store.select as (key: string, ...args: any[]) => any)(key, ...args),
    set: (key: string, value: unknown) => store.set(key as never, value as never),
    setOpen: (open, details) => store.setOpen(open, details),
    setActiveIndex: (index, reason, event) => {
      if (filtering) filtering.highlightAt(index, causeOf(reason), event)
      else if (index == null) listbox().leave({ reason: causeOf(reason), event })
      else listbox().highlight(index, causeOf(reason), event)
    },
    highlightItem: (element, reason, event) => {
      if (!element) return
      highlightElement(element as HTMLElement, causeOf(reason), event)
    },
    context: {
      itemDomElements: {
        get current() {
          return (
            filtering?.visibleElements() ??
            listbox()
              .getOrderedItems()
              .map((entry) => entry.element)
          )
        },
      },
      virtualFocusRef: inputRef,
      popupRef: store.context.popupRef,
      triggerElements: store.context.triggerElements,
      get virtualPress() {
        return local.virtualPress
      },
      set virtualPress(value: boolean | undefined) {
        local.virtualPress = Boolean(value)
      },
    },
  }

  let listElement: HTMLElement | null = null
  function bindList(element: HTMLElement) {
    listElement = element
    kernel.set('listPresent', true)
    store.set('listElement' as never, element as never)
    // A reorder moves the bound items without binding or releasing any, which `filterItemsChanged`
    // would not hear of.
    const observer =
      filterable() && typeof MutationObserver === 'function'
        ? new MutationObserver((changes) => {
            if (changes.some((change) => change.target !== element)) filtering?.runFilter()
            filtering?.filterItemsChanged()
          })
        : null
    observer?.observe(element, { childList: true, characterData: true, subtree: true })
    return () => {
      observer?.disconnect()
      if (listElement !== element) return
      listElement = null
      kernel.set('listPresent', false)
      store.set('listElement' as never, null as never)
    }
  }

  const provider = filterOptions() ?? parentRuntime?.options().filter
  const factory: typeof createMenuFiltering | undefined =
    provider && (provider.createFiltering ?? directFilter)
  const filtering = factory?.({
    kernel,
    store,
    effects,
    options,
    renderer,
    parent,
    parentRuntime,
    local,
    listbox,
    filterOptions,
    filterable,
    autoHighlight,
    inputRef,
    filterStore,
    onHighlight,
    highlightElement,
  })
  const { submenuFilter, parentHandoff, submenuTriggerFilter } = filtering ?? {}

  // The checked items: checkbox items by their own value, radio items by their group's.
  const isChecked = (key: string) => {
    const checkbox = local.checkboxes.get(key)
    if (checkbox) return Boolean(checkbox.props().checked ?? checkbox.checked)
    const radio = local.radios.get(key)
    if (!radio) return false
    const group = local.radioGroups.get(radio.props().group)
    if (!group) return false
    const value = group.props().value !== undefined ? group.props().value : group.value
    return Object.is(value, radio.props().value)
  }
  function syncChecked() {
    const keys = [...local.checkboxes.keys(), ...local.radios.keys()].filter(isChecked)
    const current = (kernel.instance.state as Props).checked as { has(key: string): boolean }
    const all = [...local.checkboxes.keys(), ...local.radios.keys()]
    if (all.some((key) => current?.has(key) !== keys.includes(key))) kernel.set('checked', keys)
  }
  function bindCheckbox(element: HTMLElement, part: PopupPart) {
    const key = part.props.key as string
    const entry = {
      props: () => part.props,
      checked: filtering?.hiddenChecked.get(key) ?? Boolean(part.props.defaultChecked),
    }
    filtering?.hiddenChecked.delete(key)
    local.checkboxes.set(key, entry)
    syncChecked()
    const stop = part.watchProps?.(syncChecked)
    const release = bindItem(element, part, 'checkbox')
    return () => {
      stop?.()
      // The key is the item's own: a query hiding it binds the same item again with its state; a popup that unmounts takes it.
      if (filterable() && store.state.mounted) filtering?.hiddenChecked.set(key, entry.checked)
      release()
      if (local.checkboxes.get(key) === entry) local.checkboxes.delete(key)
      syncChecked()
    }
  }
  function toggleCheckbox(props: Props, event: Event) {
    const entry = local.checkboxes.get(props.key)
    if (!entry || props.disabled) return
    const next = !isChecked(props.key)
    const details = createChangeEventDetails(REASONS.itemPress, event)
    props.onCheckedChange?.(next, details)
    if (details.isCanceled) return
    if (props.checked === undefined) entry.checked = next
    syncChecked()
    if (props.closeOnClick ?? false) closeFromItem(event)
  }
  function bindRadioGroup(element: Element, part: PopupPart) {
    const key = part.props.key as string
    const entry: RadioGroupEntry = { props: () => part.props, value: part.props.defaultValue }
    local.radioGroups.set(key, entry)
    syncChecked()
    const stop = part.watchProps?.(syncChecked)
    // A radio group hides with its items, as a group does.
    const releaseGroup = filtering?.bindGroup(element, part)
    return () => {
      releaseGroup?.()
      stop?.()
      if (local.radioGroups.get(key) === entry) local.radioGroups.delete(key)
      syncChecked()
    }
  }
  function bindRadio(element: HTMLElement, part: PopupPart) {
    const key = part.props.key as string
    const entry = { props: () => part.props }
    local.radios.set(key, entry)
    syncChecked()
    const stop = part.watchProps?.(syncChecked)
    const release = bindItem(element, part, 'radio')
    return () => {
      stop?.()
      release()
      if (local.radios.get(key) === entry) local.radios.delete(key)
      syncChecked()
    }
  }
  function selectRadio(props: Props, event: Event) {
    const group = local.radioGroups.get(props.group)
    if (!group || props.disabled || group.props().disabled) return
    const groupValue = group.props().value !== undefined ? group.props().value : group.value
    if (!Object.is(groupValue, props.value)) {
      const details = createChangeEventDetails(REASONS.itemPress, event)
      group.props().onValueChange?.(props.value, details)
      if (details.isCanceled) return
      if (group.props().value === undefined) group.value = props.value
      syncChecked()
    }
    if (props.closeOnClick ?? false) closeFromItem(event)
  }

  // Opening the menu from the keyboard highlights its first item, or its last after ArrowUp.
  function keyboardInitialFocus() {
    // The first item not disabled by its attributes (`useListNavigation`'s open, mui/base-ui#2604).
    const items = listbox().getOrderedItems()
    const list = items.map((item) => item.element)
    const index = local.openToLast
      ? getMaxListIndex({ current: list })
      : getMinListIndex({ current: list })
    const target = items[index] ?? (local.openToLast ? items[items.length - 1] : items[0])
    local.openToLast = false
    return target?.element ?? store.state.popupElement
  }

  // Triggers (`MenuTrigger`).
  const triggers = createClickTriggers(base, {
    referenceProps,
    data: (props) => ({
      payload: props.payload,
      closeDelay: props.closeDelay ?? 0,
      ...(props.keyboardEventRelay ? { keyboardEventRelay: props.keyboardEventRelay } : null),
    }),
    click: (props) => {
      const opened = store.select('isOpenedByTrigger', props.key)
      const options = triggerOptions(props, opened)
      return options.click
    },
    stickIfOpen: () => stickIfOpen,
  })
  let stickIfOpen = false
  const stick = new StickIfOpen((value) => {
    stickIfOpen = value
  })
  effects.add(
    () => [store.select('open'), store.state.openChangeReason],
    () => stick.sync(store.select('open'), store.state.openChangeReason),
  )
  const triggerOptions = (props: Props, opened: boolean) =>
    getMenuTriggerInteractionOptions({
      disabled: Boolean(props.disabled) || Boolean(store.select('disabled')),
      openOnHover: props.openOnHover,
      delay: props.delay ?? 100,
      closeDelay: props.closeDelay ?? 0,
      parentType: parent.type,
      parentMenubarHasSubmenuOpen:
        parent.type === 'menubar' && Boolean(parent.context.hasSubmenuOpen),
      isMountedByThisTrigger: store.select('isMountedByTrigger', props.key),
      isOpenedByThisTrigger: opened,
      stickIfOpen,
    })
  const triggerHovers = new WeakMap<Element, Props>()
  const mouseUps = new WeakMap<Element, MenuTriggerMouseUp>()

  function connectTriggerHover(
    element: HTMLElement,
    props: () => Props,
    add: Add,
    id: () => unknown,
    hover: () => { enabled: boolean; restMs?: number; delay: Props; handleClose: unknown },
  ) {
    const isHoverCloseActive = { current: false }
    const options = {
      delay: {
        get current() {
          return hover().delay
        },
      },
      restMs: {
        get current() {
          return hover().restMs ?? 0
        },
      },
      handleClose: {
        get current() {
          return hover().handleClose
        },
      },
      enabled: {
        get current() {
          return hover().enabled
        },
      },
      isHoverCloseActive,
      triggerElementRef: { current: element },
      mouseOnly: true,
      tree: treeRoot(),
      shouldOpen: () =>
        !props().disabled && !store.select('disabled') && (props().shouldOpen?.() ?? true),
    }
    add(
      () => [hover().enabled, store.select('isTriggerActive', id())],
      () => {
        if (store.select('isTriggerActive', id())) {
          intent.handleCloseOptions = (hover().handleClose as { __options?: never })?.__options
        }
        if (!hover().enabled) return undefined
        return connectHoverOpenChange(store.context.events, intent, isHoverCloseActive)
      },
    )
    triggerHovers.set(element, options)
    add(
      () => [],
      () => () => {
        triggerHovers.delete(element)
        intent.cancelPendingOpen()
        intent.stopSafePolygon()
      },
    )
  }

  function connectTriggerGuards(element: HTMLElement, add: Add, id: () => unknown) {
    const guards = createTriggerFocusGuards(store as never, () => element, flushSync)
    add(
      () => [store.select('isOpenedByTrigger', id())],
      () => {
        if (!store.select('isOpenedByTrigger', id())) return undefined
        const doc = element.ownerDocument
        const before = createGuard(doc, (event) =>
          guards.handlePreFocusGuardFocus(at(event, before)),
        )
        const after = createGuard(doc, (event) => guards.handleFocusTargetFocus(at(event, after)))
        element.before(before)
        element.after(after)
        placeTriggerGuardAfterPortalNode(after, store.state.positionerElement)
        store.context.beforeTriggerFocusGuardRef.current = before
        store.context.triggerFocusTargetRef.current = after
        return () => {
          before.remove()
          after.remove()
          if (store.context.beforeTriggerFocusGuardRef.current === before) {
            store.context.beforeTriggerFocusGuardRef.current = null
          }
          if (store.context.triggerFocusTargetRef.current === after) {
            store.context.triggerFocusTargetRef.current = null
          }
        }
      },
    )
  }

  function bindTrigger(element: HTMLElement, part: PopupPart) {
    const props = () => part.props
    adoptMenubar(props().menubar)
    const mouseUp = new MenuTriggerMouseUp(() => ({
      store,
      floatingTreeRoot: treeRoot(),
      getTriggerElement: () => element,
    }))
    mouseUps.set(element, mouseUp)
    let stopMouseUp: (() => void) | undefined
    const release = triggers.bind(element, part, (add, id) => {
      stopMouseUp = base.effects.add(
        () => [store.select('isOpenedByTrigger', id())],
        () => {
          const opened = store.select('isOpenedByTrigger', id())
          mouseUp.resetAllowMouseUp(opened, parent.type)
          return mouseUp.connectOpenedByHover(opened)
        },
        true,
      )
      connectTriggerHover(element, props, add, id, () => {
        const opened = store.select('isOpenedByTrigger', id())
        return triggerOptions(props(), opened).hover
      })
      if (parent.type === undefined) connectTriggerGuards(element, add, id)
      if (parent.type === 'menubar') {
        const focus = new FocusInteraction(() => ({ store, delay: undefined }))
        triggerFocuses.set(element, focus)
        add(
          () => [],
          () => {
            const stopWindow = focus.connectWindow()
            const stopOpenChange = focus.connectOpenChange()
            return () => {
              stopWindow()
              stopOpenChange()
              focus.dispose()
              triggerFocuses.delete(element)
            }
          },
        )
      }
    })
    return () => {
      stopMouseUp?.()
      release()
      mouseUp.dispose()
      mouseUps.delete(element)
    }
  }

  /** A trigger's native event, after the author's handler (rule 9). */
  function triggerEvent(type: string, event: Event, element: HTMLElement, props: Props) {
    if (type === 'keydown' && composingKey(event as KeyboardEvent)) return
    const disabled = Boolean(props.disabled) || Boolean(store.select('disabled'))
    if (disabled) {
      if (type === 'click' || type === 'pointerdown') event.preventDefault()
      return
    }
    if (type === 'pointerdown' || type === 'pointerenter') {
      intent.pointerType = (event as PointerEvent).pointerType
    }
    checkVirtualPress(type, event)
    if (type === 'pointerdown' && filterable()) {
      local.virtualPress = isVirtualPointerEvent(event as PointerEvent)
    }
    if (type === 'keydown' && filtering?.filterTriggerKey(event as KeyboardEvent)) return
    if (type === 'mousedown') mouseUps.get(element)?.onMouseDown(at(event, element))
    if (type === 'keydown' && openFromKeys(event as KeyboardEvent, element)) return
    triggerFocus(type, event, element, props)
    if (type === 'focus' || type === 'blur') return
    // A menubar's trigger opens on mousedown and ignores the click that ends that press.
    if (parent.type === 'menubar' && (type === 'mousedown' || type === 'click')) {
      const opened = Boolean(store.select('isOpenedByTrigger', props.key))
      const handlers = mixedToggle.getProps({ open: opened, mouseDownAction: 'open' })
      if (type === 'mousedown') handlers.onMouseDown(event as never)
      else {
        let ignored = false
        handlers.onClick({ preventBaseUIHandler: () => (ignored = true) })
        if (ignored) return
      }
    }
    if (triggers.event(type, event, element)) return
    triggerHover(type, event, element, props)
  }

  const mixedToggle = new MixedToggleClickHandler()
  // `useFocus`: a menubar's trigger opens its menu on focus while another of its menus is open.
  const triggerFocuses = new WeakMap<Element, FocusInteraction>()
  function triggerFocus(type: string, event: Event, element: HTMLElement, props: Props) {
    const focus = triggerFocuses.get(element)
    const opened = store.select('isOpenedByTrigger', props.key)
    if (!focus || !triggerOptions(props, opened).focus.enabled) return
    const synthetic = at(event, element)
    if (type === 'focus') focus.referenceProps.onFocus(synthetic)
    else if (type === 'blur') focus.referenceProps.onBlur(synthetic)
    else if (type === 'mouseleave') focus.referenceProps.onMouseLeave()
  }

  function triggerHover(type: string, event: Event, element: HTMLElement, props: Props) {
    const hover = triggerHovers.get(element)
    switch (type) {
      case 'mousemove':
        store.set('allowMouseEnter', true)
        if (hover?.enabled.current) {
          intent.onTriggerMouseMove(at(event, element), {
            restMs: hover.restMs,
            mouseOnly: true,
            shouldOpen: hover.shouldOpen,
          })
        }
        break
      case 'mouseenter':
        if (hover?.enabled.current) intent.onTriggerMouseEnter(at(event, element), hover as never)
        if (props.onMouseEnterItem) props.onMouseEnterItem(event)
        break
      case 'mouseleave':
        if (hover?.enabled.current) intent.onTriggerMouseLeave(at(event, element), hover as never)
        break
      default:
    }
  }

  /** The trigger's arrows open the menu on its first item (`useListNavigation`'s reference). */
  function openFromKeys(event: KeyboardEvent, element: HTMLElement) {
    // A menubar's trigger opens on the key across the menubar; the keys along it move between
    // its triggers.
    if (parent.type === 'menubar') {
      const orientation = parent.context.orientation ?? 'horizontal'
      if (!isCrossOrientationOpenKey(event.key, orientation, Boolean(renderer().rtl))) return false
      event.preventDefault()
      event.stopPropagation()
      local.openToLast = false
      if (store.select('open')) keyboardInitialFocus()?.focus()
      else store.setOpen(true, createChangeEventDetails(REASONS.listNavigation, event, element))
      return true
    }
    // A filterable list can be navigated on either axis, but its trigger opens on the vertical.
    const vertical = filterable() || options().orientation !== 'horizontal'
    const toEnd = vertical ? ARROW_DOWN : ARROW_RIGHT
    const toStart = vertical ? ARROW_UP : ARROW_LEFT
    if (event.key !== toEnd && event.key !== toStart) return false
    event.preventDefault()
    local.openToLast = event.key === toStart
    if (store.select('open')) {
      if (filterable()) {
        filtering!.highlightFromOpen()
        inputRef.current?.focus({ preventScroll: true })
        return true
      }
      const element = keyboardInitialFocus()
      element?.focus()
      return true
    }
    store.setOpen(true, createChangeEventDetails(REASONS.listNavigation, event, element))
    return true
  }

  // Submenu trigger (`MenuSubmenuTrigger`): a trigger of this menu and an item of the parent's.
  const submenuHover = (props: Props) =>
    getSubmenuTriggerInteractionOptions({
      parentMenuStore: parentRuntime?.store,
      hoverEnabled: store.state.hoverEnabled,
      openOnHover: props.openOnHover ?? true,
      disabled: Boolean(props.disabled) || Boolean(store.select('disabled')),
      delay: props.delay ?? 100,
      closeDelay: props.closeDelay ?? 0,
    })
  const submenuTriggers = createClickTriggers(base, {
    referenceProps,
    data: (props) => ({ closeDelay: props.closeDelay ?? 0 }),
    click: (props) => submenuHover(props).click,
    stickIfOpen: false,
  })
  const submenuGuards = new WeakMap<Element, SubmenuGuardFocus>()
  function bindSubmenuTrigger(element: HTMLElement, part: PopupPart) {
    local.submenuTriggerKey = part.props.key
    local.submenuTrigger = element
    // Kept past an unbind: a trigger the query hides comes back when the parent's query lets it.
    const key = part.props.key as string
    if (triggerWatch.key !== key) {
      triggerWatch.stop()
      triggerWatch.key = key
      triggerWatch.stop = watchTrigger(key)
    }
    const props = () => part.props
    const guardFocus = new SubmenuGuardFocus(store, () => element)
    submenuGuards.set(element, guardFocus)
    const release = submenuTriggers.bind(element, part, (add, id) => {
      add(
        () => [store.select('open'), store.select('positionerElement')],
        () => guardFocus.connect(store.select('open'), store.select('positionerElement')),
      )
      connectTriggerHover(element, props, add, id, () => {
        const hover = submenuHover(props()).hover
        return { ...hover, restMs: hover.restMs }
      })
    })
    const unregister = parentRuntime?.bindItem(element, part, 'submenu-trigger', () =>
      Boolean(store.state.mounted),
    )
    return () => {
      release()
      unregister?.()
      if (local.submenuTrigger === element) {
        local.submenuTriggerKey = undefined
        local.submenuTrigger = null
      }
    }
  }
  function submenuTriggerEvent(type: string, event: Event, element: HTMLElement, props: Props) {
    checkVirtualPress(type, event)
    const filterProps =
      submenuTriggerFilter && (filterable() || parentRuntime?.filterable())
        ? submenuTriggerFilter.getProps(filterable())
        : null
    if (filterProps) {
      let stopped = false
      const wrapped = Object.assign(event, {
        preventBaseUIHandler: () => {
          stopped = true
        },
      })
      if (type === 'click') filterProps.onClick(wrapped)
      if (type === 'pointerdown') filterProps.onPointerDown(wrapped)
      if (type === 'focus') filterProps.onFocus(wrapped)
      if (stopped) return
    }
    if (type === 'keydown' && composingKey(event as KeyboardEvent)) return
    if (type === 'keydown' && submenuFilter) {
      let stopped = false
      submenuFilter.handleTriggerKeyDown(
        Object.assign(event, {
          preventBaseUIHandler: () => {
            stopped = true
          },
        }) as unknown as KeyEventLike,
      )
      if (stopped || event.defaultPrevented) return
    }
    if (type === 'focus' || type === 'pointerleave' || type === 'keyup') {
      parentRuntime?.itemEvent(type, event, element, props)
      if (type === 'focus') submenuGuards.get(element)?.onTriggerFocus(event as FocusEvent)
      return
    }
    if (type === 'mouseleave') {
      triggerHover(type, event, element, props)
      return
    }
    if (type === 'mousemove') {
      parentRuntime?.itemEvent(type, event, element, props)
      triggerHover(type, event, element, props)
      return
    }
    const disabled = Boolean(props.disabled) || Boolean(store.select('disabled'))
    if (disabled) return
    if (type === 'pointerdown' || type === 'pointerenter') {
      intent.pointerType = (event as PointerEvent).pointerType
    }
    if (type === 'keydown') {
      const key = (event as KeyboardEvent).key
      const parentOrientation = parentRuntime?.options().orientation ?? 'vertical'
      if (isCrossOrientationOpenKey(key, parentOrientation, Boolean(renderer().rtl))) {
        event.preventDefault()
        event.stopPropagation()
        local.openToLast = false
        if (!store.select('open')) {
          store.setOpen(true, createChangeEventDetails(REASONS.listNavigation, event, element))
        } else {
          keyboardInitialFocus()?.focus()
        }
        return
      }
    }
    if (submenuTriggers.event(type, event, element)) return
    if (type === 'mouseenter' && parentRuntime?.store.select('highlightItemOnHover')) {
      parentRuntime.engine().onItemHover(element, event)
    }
    triggerHover(type, event, element, props)
  }

  // ContextMenu's trigger: the right click and the long press (`ContextMenuTrigger`).
  function bindContextTrigger(element: HTMLElement) {
    base.connect()
    return context!.bindTrigger(element, () => Boolean(store.select('disabled')))
  }
  function contextTriggerEvent(type: string, event: Event, element: Element) {
    // A portal mounted inside the area is outside the trigger in React's tree, as upstream sees it.
    if (contains(base.elements.portal, getTarget(event) as Element | null)) return
    context!.triggerEvent(type, event, element)
  }

  // Positioner: `MenuPositioner`, its tree events, the scroll lock and the internal backdrop.
  function bindPositioner(element: HTMLElement, part: PopupPart) {
    if (contextValue) contextValue.positionerRef.current = element
    const resolved = () =>
      resolveMenuPositioning({
        parent,
        side: part.props.side,
        align: part.props.align,
        anchor: part.props.anchor ?? contextValue?.anchor,
        sideOffset: part.props.sideOffset,
        alignOffset: part.props.alignOffset,
        arrowPadding: part.props.arrowPadding,
        positionMethod: part.props.positionMethod,
        collisionAvoidance: part.props.collisionAvoidance,
        insideContextMenu: contextValue != null,
      })
    const extra = {
      get defaults() {
        const r = resolved()
        return {
          anchor: r.anchor,
          side: r.side,
          align: r.align,
          sideOffset: r.sideOffset,
          alignOffset: r.alignOffset,
          arrowPadding: r.arrowPadding,
          positionMethod: r.positionMethod,
          collisionAvoidance: r.collisionAvoidance,
          shift: r.shift,
        } as Props
      },
      // A filterable menu locks its flipped side and alignment while filtering resizes it.
      lazyFlip: () => (filterable() ? ('placement' as const) : false),
      extend(add: Add) {
        const events = new MenuPositionerEvents(() => ({
          store,
          floatingTreeRoot: treeRoot(),
          floatingNodeId: nodeId,
          floatingParentNodeId: store.state.floatingParentNodeId,
          open: store.select('open'),
          triggerElement: store.state.activeTriggerElement,
        }))
        add(
          () => [],
          () => {
            const stops = [
              events.connectOpenChange(),
              events.connectParentClose(),
              events.connectItemHover(),
            ]
            return () => {
              for (const stop of stops) stop?.()
              events.emitCloseOnUnmount()
              events.dispose()
            }
          },
        )
        add(
          () => [store.select('open')],
          () => {
            const open = store.select('open')
            events.syncOpen(open)
            // Upstream emits from the positioner's effect: a Menubar's listener sets its state.
            if (renderer().rendering?.()) queueMicrotask(() => events.emitOpenChange(open))
            else events.emitOpenChange()
          },
        )
        add(
          () => [(kernel.instance.state as Props).anchorKey],
          () => {
            base.effects.flush()
          },
        )
        // `useTriggerSwitchTransition`: a move between triggers is instant (`trigger-change`).
        const switching = new TriggerSwitchTransition(() => ({
          store: store as never,
          runOnceAnimationsFinish: (fn, signal) =>
            createAnimationsFinished({ getElement: () => element, flush: flushSync }).run(
              fn,
              signal,
            ),
        }))
        add(
          () => [store.select('open')],
          () => switching.syncOpen(store.select('open')),
        )
        add(
          () => [store.state.anchorElement],
          () => switching.syncTrigger(store.state.anchorElement),
        )
        const locked = () =>
          shouldMenuLockScroll({
            open: store.select('open'),
            parent,
            modal: store.select('modal'),
            lastOpenChangeReason: store.state.openChangeReason,
          })
        let touchLock = false
        add(
          () => [locked(), store.state.openMethod === 'touch'],
          () => {
            const measure = () =>
              shouldTouchOpenLockScroll(locked(), store.state.openMethod === 'touch', element)
            touchLock = measure()
            // A kept-mounted positioner is still `hidden` until the renderer commits the open.
            if (!touchLock && locked() && element.offsetWidth === 0) {
              queueMicrotask(() => {
                touchLock = measure()
                if (touchLock) base.effects.flush()
              })
            }
          },
        )
        add(
          () => [locked(), touchLock, store.state.activeTriggerElement],
          () => {
            if (!locked() || (store.state.openMethod === 'touch' && !touchLock)) return undefined
            return SCROLL_LOCKER.acquire(store.state.activeTriggerElement)
          },
        )
        add(
          () => [backdropState().shouldRenderBackdrop, backdropState().backdropCutout],
          () => {
            const state = backdropState()
            if (!state.shouldRenderBackdrop) return undefined
            const backdrop = element.ownerDocument.createElement('div')
            backdrop.setAttribute('role', 'presentation')
            backdrop.setAttribute('data-base-ui-inert', '')
            const clipPath = getBackdropClipPath(state.backdropCutout)
            backdrop.style.cssText = `position:fixed;inset:0;user-select:none;-webkit-user-select:none;${
              clipPath ? `clip-path:${clipPath};` : ''
            }`
            element.before(backdrop)
            local.backdrop = backdrop
            if (contextValue) contextValue.internalBackdropRef.current = backdrop
            const stopInert = effects.add(
              () => [store.select('open')],
              () => {
                if (store.select('open')) backdrop.removeAttribute('inert')
                else backdrop.setAttribute('inert', '')
              },
            )
            return () => {
              stopInert()
              backdrop.remove()
              if (local.backdrop === backdrop) local.backdrop = null
              if (contextValue?.internalBackdropRef.current === backdrop) {
                contextValue.internalBackdropRef.current = null
              }
            }
          },
        )
      },
    }
    // The menus of one tree are its nodes: the runtime names its own and its parent's.
    const placed: PopupPart = {
      get props() {
        const given = part.props
        const props: Props = Object.create(given)
        Object.defineProperty(props, 'nodeId', { value: nodeId })
        Object.defineProperty(props, 'parentId', { value: store.state.floatingParentNodeId })
        return props
      },
      watchProps: part.watchProps && ((fn) => part.watchProps!(fn)),
    }
    const release = positioner.bindPositioner(element, placed, extra)
    // A screen reader's press focuses the first item in the open's own task, once the menu is a
    // node of its tree, where upstream's focus manager focuses it a microtask later.
    const openEvent = store.context.openEvent as MouseEvent | undefined
    const pressed = openEvent?.type === 'mousedown' && isVirtualClick(openEvent)
    if (pressed && store.select('open') && !contextValue && !filterable()) {
      keyboardInitialFocus()?.focus()
    }
    return () => {
      release()
      if (contextValue?.positionerRef.current === element) {
        contextValue.positionerRef.current = null
      }
    }
  }

  let nestedFocused: EventTarget | null = null

  // Popup: `FloatingFocusManager`, the hover popup interaction, the submenu keys.
  function bindPopup(element: HTMLElement, part: PopupPart) {
    const cleanups: (() => void)[] = []
    cleanups.push(
      layer.connectFocusManager(element, part, {
        disabled: () => !store.state.mounted,
        modal: () => contextValue != null,
        closeOnFocusOut: () => true,
        nextFocusableElement:
          parent.type === undefined ? store.context.triggerFocusTargetRef : undefined,
        previousFocusableElement: () =>
          store.state.activeTriggerElement instanceof HTMLElement
            ? store.state.activeTriggerElement
            : undefined,
        getInsideElements:
          parent.type === undefined
            ? () => [store.context.beforeTriggerFocusGuardRef.current]
            : undefined,
        beforeContentFocusGuardRef: store.context.beforeContentFocusGuardRef,
        marker: () => local.backdrop,
        keepMovedFocus: true,
        focusInNested: () =>
          nestedFocused instanceof HTMLElement &&
          nestedFocused.isConnected &&
          activeElement(nestedFocused.ownerDocument) === nestedFocused,
        initialFocus: () => {
          if (filterable()) return filtering!.initialFocus()
          return (type: string) => {
            // A context menu has no trigger key that opens it on an item (`useListNavigation`).
            if ((store.state.keyboardOpen || local.virtualOpen) && !contextValue) {
              return keyboardInitialFocus()
            }
            if (parent.type === 'menu') return false
            // A `list` part holds the menu role, so a pointer open focuses it.
            if (listElement && type !== 'touch') return listElement
            return type === 'touch' ? store.context.popupRef.current : true
          }
        },
        returnFocus: () =>
          submenuFilter?.handleReturnFocus ??
          (parentRuntime?.filterable()
            ? parentRuntime.filterStore.context.virtualFocusRef
            : undefined),
        explicitReturnFocus: () =>
          submenuFilter || parentRuntime?.filterable() ? false : undefined,
      }),
    )
    cleanups.push(
      connectHoverPopupPart(base, intent, {
        enabled: () =>
          store.state.hoverEnabled &&
          !store.select('disabled') &&
          parent.type !== 'context-menu' &&
          parent.type !== 'menubar',
        closeDelay: () => store.select('closeDelay'),
        parentId: () => nodeId,
      }),
      // The renderer writes the positioner's style after the block: it keeps `auto` there.
      effects.add(
        () => [store.select('open'), store.state.positionerElement, store.state.anchorElement],
        () => kernel.set('hoverBlocked', intent.isBlockingOutsidePointerEvents),
      ),
    )
    const unbind = base.bindPopupElement(element)
    return () => {
      unbind()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    }
  }

  // `useListNavigation`'s floating handler: Shift+Tab closes and returns focus to the anchor.
  function closeOnShiftTab(event: KeyboardEvent) {
    if (event.key !== 'Tab' || !event.shiftKey || !store.select('open') || filterable()) {
      return false
    }
    const target = getTarget(event) as Element | null
    if (target && !contains(getFloatingFocusElement(store.state.positionerElement), target)) {
      return false
    }
    stopEvent(event)
    const details = createChangeEventDetails(REASONS.focusOut, event)
    store.setOpen(false, details)
    const returnElement =
      (parentRuntime?.filterable()
        ? parentRuntime.filterStore.context.virtualFocusRef?.current
        : null) ?? store.state.anchorElement
    if (!details.isCanceled && returnElement instanceof HTMLElement) returnElement.focus()
    return true
  }

  /** Whether the menu, or the menu it opens from, has its trigger inside a toolbar. */
  function insideToolbar(): boolean {
    if (parentRuntime?.insideToolbar?.() || renderer().toolbar) return true
    const trigger = store.state.activeTriggerElement
    // A closed menu (a kept-mounted popup) has no active trigger: any of its triggers decides.
    return trigger
      ? inToolbar(trigger)
      : store.context.triggerElements.hasMatchingElement(inToolbar)
  }

  function popupKeyEvent(event: KeyboardEvent) {
    if (COMPOSITE_KEYS.has(event.key) && insideToolbar()) event.stopPropagation()
    if (closeOnShiftTab(event)) return
    popupEvent(floatingProps, 'keydown', event)
    if (event.defaultPrevented) return
    const rtl = Boolean(renderer().rtl)
    if (
      parentRuntime &&
      !filterable() &&
      isCrossOrientationCloseKey(event.key, options().orientation ?? 'vertical', rtl, false)
    ) {
      const parentOrientation = parentRuntime.options().orientation ?? 'vertical'
      event.preventDefault()
      event.stopPropagation()
      const trigger = local.submenuTrigger
      const details = createChangeEventDetails(REASONS.listNavigation, event)
      store.setOpen(false, details)
      if (details.isCanceled) return
      // A filterable parent keeps focus on its input: the trigger is highlighted there instead.
      const parentFilterable = parentRuntime.filterable()
      const parentInput = parentFilterable
        ? parentRuntime.filterStore.context.virtualFocusRef?.current
        : null
      if (parentInput) {
        parentInput.focus({ preventScroll: true })
        parentRuntime.filterStore.highlightItem(trigger, REASONS.keyboard, event)
      } else {
        trigger?.focus()
      }
      // A close key that is also the parent's navigation key moves the parent on, as upstream's
      // nested list leaves it to bubble to the parent.
      if (trigger && isMainOrientationKey(event.key, parentOrientation)) {
        const item = moveHighlightFrom(parentRuntime.filterStore, trigger, event as never, {
          orientation: parentOrientation,
          rtl,
          loopFocus: parentRuntime.options().loopFocus ?? true,
          allowEscape:
            parentFilterable && !(parentRuntime.options().filter?.autoHighlight ?? false),
        })
        if (!parentInput) item?.focus({ preventScroll: true })
      }
      return
    }
    const relay = store.select('keyboardEventRelay')
    if (relay && !event.cancelBubble) relay(event)
  }

  const api = {
    ...base.api,
    instance: kernel.instance,
    nodeId,
    options,
    engine: listbox,
    onHighlight,
    bindItem,
    itemEvent,
    tree: treeRoot,
    // The portal's `aria-owns` owner reads its role from the guards: a group inside a parent menu or a menubar.
    portalGuards: Object.defineProperty(layer.portalGuards, 'ownerRole', {
      value: parent.type === 'menu' || parent.type === 'menubar' ? 'group' : undefined,
      configurable: true,
    }),
    /** The context a ContextMenu's parts read; `null` for a Menu. */
    contextMenu: contextValue,
    contextMenuRoot: () => contextRoot,
    contextTriggerStyle: CONTEXT_MENU_TRIGGER_STYLE,
    isChecked,
    filterable,
    filterStore,
    insideToolbar,
    bindGroup: (element: Element, part: PopupPart) => filtering?.bindGroup(element, part),
    bindInput: (element: HTMLInputElement) => filtering?.bindInput(element),
    inputEvent: (type: string, event: Event) => filtering?.inputEvent(type, event),
    bindList,
    listEvent: (type: string, event: Event) => filtering?.listEvent(type, event),
    clearPress: (props: Props, event: Event) => filtering?.clearPress(props, event),
    bindEmpty: (element: HTMLElement) => filtering?.bindEmpty(element),
    itemPress(kindOf: ItemKind, props: Props, event: Event) {
      if (props.disabled || store.select('disabled')) {
        event.preventDefault()
        return
      }
      if (kindOf === 'checkbox') toggleCheckbox(props, event)
      else if (kindOf === 'radio') selectRadio(props, event)
      // A slot's handlers see the raw props: the defaults of `closeOnClick` are applied here.
      else if (props.closeOnClick ?? kindOf === 'item') closeFromItem(event)
    },
    bindTrigger: (element: HTMLElement, part: PopupPart) =>
      contextValue ? bindContextTrigger(element) : bindTrigger(element, part),
    triggerEvent(type: string, event: Event, element: HTMLElement, props: Props) {
      if (contextValue) contextTriggerEvent(type, event, element)
      else triggerEvent(type, event, element, props)
    },
    bindSubmenuTrigger,
    submenuTriggerEvent,
    /** The role of the portal's `aria-owns` owner: a group inside a parent menu or a menubar. */
    ownerRole: parent.type === 'menu' || parent.type === 'menubar' ? 'group' : undefined,
    itemChildrenText(key: string, text: string) {
      filtering?.itemChildrenText(key, text)
    },
    /** A key the filter input handles itself, which the list's slot leaves to it. */
    ownsKey: (event: KeyboardEvent) =>
      isNativeInputArrow(event) ||
      (filterable() && inputRef.current != null && getTarget(event) === inputRef.current),
    /** Focus moved inside a submenu's popup. */
    nestedFocus(target: EventTarget | null) {
      nestedFocused = target
      const popup = store.state.popupElement as HTMLElement | null
      if (filterable() && popup) filtering!.popupInteraction.trackFocus(target, popup)
      parentRuntime?.nestedFocus(target)
    },
    bindPortal: keep(layer.bindPortal),
    bindPositioner: keep(bindPositioner),
    bindPopup: keep(bindPopup),
    popupEvent(type: string, event: Event) {
      if (
        type === 'keydown' &&
        (composingKey(event as KeyboardEvent) || isNativeInputArrow(event as KeyboardEvent))
      ) {
        event.stopPropagation()
        return
      }
      if (filterable()) filtering!.filterPopupEvent(type, event)
      if (type === 'focusin') {
        if (parentHandoff) parentHandoff.handleFocus()
        // React's focus event reaches the parents of a portal: the parent menus see it too.
        const above = parentRuntime ?? renderer().enclosing?.()
        above?.nestedFocus(getTarget(event))
        return
      }
      if (type === 'pointerover' || type === 'mouseover' || type === 'pointermove') return
      if (type === 'keydown') {
        if (submenuFilter) submenuFilter.handlePopupKeyDown(event as unknown as KeyEventLike)
        popupKeyEvent(event as KeyboardEvent)
        return
      }
      if (type === 'mousemove') {
        store.set('allowMouseEnter', true)
        if (parent.type === 'menu') store.set('hoverEnabled', false)
        return
      }
      if (type === 'click') {
        if (store.state.hoverEnabled) store.set('hoverEnabled', false)
        return
      }
      popupEvent(floatingProps, type, event)
    },
    bindCheckbox: (element: HTMLElement, part: PopupPart) => bindCheckbox(element, part),
    bindRadio: (element: HTMLElement, part: PopupPart) => bindRadio(element, part),
    bindRadioGroup,
    /** A context menu's own backdrop, over which the browser's menu stays suppressed. */
    bindBackdrop(element: HTMLElement) {
      if (!contextValue) return undefined
      contextValue.backdropRef.current = element
      return () => {
        if (contextValue.backdropRef.current === element) contextValue.backdropRef.current = null
      }
    },
    bindArrow: keep(positioner.bindArrow),
    bindViewport: keep(createPositionerViewport(base)),
    retire() {
      retired = true
      syncCommitted(kernel.instance.state as Props)
    },
    revive() {
      retired = false
      syncCommitted(kernel.instance.state as Props)
    },
    destroy() {
      base.destroy()
      dismiss.dispose()
      controller.dispose()
      intent.cancel()
      stick.dispose()
      store.context.allowTouchToCloseTimeout.clear()
      stopCommitted()
      store.context.getCommittedOpenState = undefined
      if (contextValue) contextValue.actionsRef.current = null
    },
  }
  base.mirror()
  syncChecked()
  ready = true
  return api
}

export type MenuRuntime = ReturnType<typeof createMenuRuntime>

const inToolbar = (element: Element) => element.closest('[role="toolbar"]') != null

const NOOP_RENDERER: MenuRenderer = { flushSync: (fn) => fn() }

let directFilter: typeof createMenuFiltering | undefined

export function enableDirectFiltering<T>(primitive: T) {
  directFilter = createMenuFiltering
  return primitive
}

export function withMenuFilter({
  filter,
  value,
  defaultValue,
  onValueChange,
  autoHighlight = false,
  locale,
}: MenuFilterOptions) {
  return {
    filter,
    value,
    defaultValue,
    onValueChange,
    autoHighlight,
    locale,
    createFiltering: createMenuFiltering,
  }
}

function createMenuFiltering({
  kernel,
  store,
  effects,
  options,
  renderer,
  parent,
  parentRuntime,
  local,
  listbox,
  filterOptions,
  filterable,
  autoHighlight,
  inputRef,
  filterStore,
  onHighlight,
  highlightElement,
}: {
  kernel: PopupKernel
  store: MenuRuntimeStore
  effects: Effects
  options(): Props
  renderer(): MenuRenderer & { stashedText?(element: Element): string | undefined }
  parent: MenuParentState
  parentRuntime: MenuParentRuntime | null
  local: { pointerModality: boolean; openToLast: boolean; virtualPress: boolean }
  listbox(): ListboxEngine
  filterOptions(): MenuFilterOptions | undefined
  filterable(): boolean
  autoHighlight(): boolean | 'always'
  inputRef: { current: HTMLElement | null }
  filterStore: MenuFilterStore
  onHighlight(value: unknown, cause: ListboxHighlightCause): void
  highlightElement(
    element: HTMLElement,
    reason?: ListboxHighlightCause['reason'],
    event?: Event,
  ): void
}) {
  // Filtering (`filter`, `Menu.FilterProvider`): the input holds real focus while the list is
  // navigated virtually (`aria-activedescendant`), and the query hides the items it does not
  // match. The filter engine (`FilterDropdownController`) works on positions in the list of the
  // visible items, which the runtime maps to the listbox engine's highlight.
  const filterItems = new Map<string, FilterEntry>()
  const filterGroups = new Map<string, { group: () => string | undefined }>()
  const filterState = {
    value: filterOptions()?.defaultValue ?? '',
    closeQuery: null as string | null,
    composing: null as string | null,
    pendingIndex: null as number | null,
    pendingReason: 'none' as ListboxHighlightCause['reason'],
    previousItems: null as HTMLElement[] | null,
    inputFocusVisible: false,
    keyboardModality: false,

    /** Whether the items a popup mounts with have registered (`FilterDropdownEmpty`'s `ready`). */
    emptyReady: false,
  }
  effects.add(
    () => [store.state.popupElement],
    () => {
      if (!store.state.popupElement) {
        filterState.emptyReady = false
        return
      }
      queueMicrotask(() => {
        if (filterState.emptyReady || !store.state.popupElement) return
        filterState.emptyReady = true
        syncEmpty()
      })
    },
  )
  if (process.env.NODE_ENV !== 'production') {
    effects.add(
      () => [store.select('open'), store.state.popupElement],
      () => {
        if (!filterable() || !store.select('open') || !store.state.popupElement) return
        // The parts inside the popup bind after it.
        queueMicrotask(() => {
          if (store.select('open') && store.state.popupElement && !inputRef.current) {
            warn(MENU_FILTER_MISSING_INPUT_WARNING)
          }
        })
      },
    )
  }
  const visibility = {
    state: { visibleItemIds: null, registeredItemCount: 0 } as FilterDropdownState,
    set<K extends keyof FilterDropdownState>(key: K, value: FilterDropdownState[K]) {
      visibility.state = { ...visibility.state, [key]: value }
      if (key === 'visibleItemIds') publishHidden()
    },
  }
  const filterController = new FilterDropdownController(visibility)
  const isHiddenKey = (key: string) => {
    const ids = visibility.state.visibleItemIds
    const entry = filterItems.get(key)
    return ids !== null && entry != null && !ids.has(entry.id)
  }
  /** The bound items the query keeps, in document order. */
  const visibleItems = () =>
    listbox()
      .getOrderedItems()
      .filter((item) => !isHiddenKey(item.getMeta().value as string))
  const visibleElements = () => visibleItems().map((item) => item.element)
  const filterValue = () => {
    const given = filterOptions()?.value
    return given !== undefined ? given : filterState.value
  }
  const filterQuery = () =>
    FilterDropdownCloseQuery.resolve(
      Boolean(store.select('open')),
      filterState.closeQuery,
      filterValue(),
    )

  function publishHidden() {
    const hidden = [...filterItems.keys()].filter(isHiddenKey)
    const hiddenGroup = (key: string, seen: Set<string>): boolean => {
      if (visibility.state.visibleItemIds === null || seen.has(key)) return false
      seen.add(key)
      let members = 0
      for (const [itemKey, entry] of filterItems) {
        if (entry.group() !== key) continue
        members += 1
        if (!isHiddenKey(itemKey) || entry.retain()) return false
      }
      for (const [groupKey, group] of filterGroups) {
        if (group.group() !== key) continue
        members += 1
        if (!hiddenGroup(groupKey, seen)) return false
      }
      return members > 0
    }
    kernel.instance.batch(() => {
      kernel.set('hidden', hidden)
      kernel.set(
        'hiddenGroups',
        [...filterGroups.keys()].filter((key) => hiddenGroup(key, new Set())),
      )
    })
  }

  function syncEmpty() {
    if (!filterable()) return
    const { visibleItemIds, registeredItemCount } = visibility.state
    kernel.set(
      'empty',
      filterState.emptyReady &&
        (visibleItemIds === null ? registeredItemCount === 0 : visibleItemIds.size === 0),
    )
  }

  function syncInputState() {
    const highlightedId = (kernel.instance.state as Props).highlightedId as string | undefined
    kernel.set(
      'inputHighlighted',
      isFilterInputHighlighted(
        filterState.inputFocusVisible,
        filterState.keyboardModality,
        highlightedId,
      ),
    )
  }

  function syncFilterValue() {
    if (!filterable()) return
    const query = filterQuery()
    const text = filterState.composing ?? query
    kernel.instance.batch(() => {
      kernel.set('filterValue', query)
      kernel.set('inputValue', text)
    })
    const input = inputRef.current as HTMLInputElement | null
    if (input && input.value !== text) input.value = text
  }

  /** The highlighted position among the visible items, `null` when none. */
  function getActiveIndex() {
    if (filterState.pendingIndex != null) return filterState.pendingIndex
    const element = listbox().highlightedElement
    if (!element) return null
    const index = visibleElements().indexOf(element)
    return index === -1 ? null : index
  }

  function clearHighlight(reason: ListboxHighlightCause['reason'] = 'none', event?: Event) {
    filterState.pendingIndex = null
    listbox().leave({ reason, event })
    if ((kernel.instance.state as Props).highlighted != null) {
      kernel.set('highlighted', undefined)
      onHighlight(null, { reason, event })
    }
  }

  /**
   * Highlights the visible item at `index`, `null` clearing the highlight. An item the query
   * just let through is not bound yet: the move waits until every visible item is.
   */
  function highlightAt(
    index: number | null,
    reason: ListboxHighlightCause['reason'] = 'none',
    event?: Event,
  ) {
    if (index == null) {
      clearHighlight(reason, event)
      return
    }
    filterState.pendingIndex = index
    filterState.pendingReason = reason
    resolvePending(event)
  }

  let pendingCheck = false
  function resolvePending(event?: Event, force = false) {
    const index = filterState.pendingIndex
    if (index == null) return
    const waiting = [...filterItems.entries()].some(
      ([key, entry]) => entry.element == null && !isHiddenKey(key),
    )
    if (waiting && !force) {
      if (!pendingCheck) {
        pendingCheck = true
        queueMicrotask(() => {
          pendingCheck = false
          resolvePending(undefined, true)
        })
      }
      return
    }
    filterState.pendingIndex = null
    const target = visibleElements()[index]
    if (!target) {
      clearHighlight()
      return
    }
    highlightElement(target, filterState.pendingReason, event)
  }

  function runFilter(event?: Event) {
    const filter = filterOptions()
    if (!filter) return
    // Resolved once the result is published: an index names a position among the new matches.
    let pending: [number | null] | undefined
    filterController.run({
      open: Boolean(store.select('open')),
      query: filterQuery(),
      value: filterValue(),
      filter: filter.filter,
      locale: filter.locale,
      autoHighlight: autoHighlight(),
      getActiveIndex,
      setActiveIndex: (index) => {
        pending = [index]
      },
    })
    publishHidden()
    if (pending) highlightAt(pending[0], 'none', event)
    syncEmpty()
  }

  /** A change of the bound items after they first registered (`MenuFilterItemsTracker`). */
  function filterItemsChanged() {
    if (!filterable()) return
    const items = visibleElements()
    const previous = filterState.previousItems
    filterState.previousItems = items
    resolvePending()
    if (previous === null || filterState.pendingIndex != null) return
    if (previous.length === items.length && items.every((item, i) => item === previous[i])) return
    filterController.handleItemsChange(previous, items, {
      getActiveIndex,
      setActiveIndex: (index) => highlightAt(index),
      autoHighlightEnabled: isAutoHighlightEnabled(
        Boolean(store.select('open')),
        autoHighlight(),
        filterQuery().trim(),
      ),
    })
  }

  /** Registers an item, or a submenu trigger of this menu's list, with the query. */
  const childrenTexts = new Map<string, string>()
  function registerFilterItem(
    key: string,
    element: HTMLElement,
    part: PopupPart,
    retain: () => boolean,
  ) {
    if (!filterable()) return () => {}
    let entry = filterItems.get(key)
    if (!entry) {
      const created: FilterEntry = {
        id: Symbol('menu-filter-item'),
        element,
        text: undefined,
        group: () => part.props.filterGroup as string | undefined,
        retain,
        release: () => {},
      }
      created.release = filterController.registerItem(created.id, {
        getText: () => {
          const label = part.props.label as string | undefined
          if (label != null) return label
          if (!created.element) return renderer().stashedText?.(element) ?? created.text
          created.text = created.element.textContent ?? ''
          return created.text
        },
      })
      filterItems.set(key, created)
      entry = created
    }
    const current = entry
    current.element = element
    current.group = () => part.props.filterGroup as string | undefined
    current.retain = retain
    current.text = (part.props.label as string | undefined) ?? element.textContent ?? ''
    runFilter()
    const stop = part.watchProps?.(() => {
      const text = (part.props.label as string | undefined) ?? element.textContent ?? ''
      if (text !== current.text) {
        current.text = text
        runFilter()
      }
    })
    return () => {
      stop?.()
      if (filterItems.get(key) !== current) return
      current.element = null
      // A query hides the item: it stays registered, with its text, to show again.
      if (!isHiddenKey(key)) {
        filterItems.delete(key)
        current.release()
        runFilter()
      }
    }
  }

  function bindGroup(_: Element, part: PopupPart) {
    const key = part.props.key as string
    const entry = { group: () => part.props.filterGroup as string | undefined }
    filterGroups.set(key, entry)
    publishHidden()
    return () => {
      if (filterGroups.get(key) === entry) filterGroups.delete(key)
      publishHidden()
    }
  }

  function changeFilterValue(next: string, details: FilterDropdownChangeEventDetails) {
    const filter = filterOptions()
    if (!filter) return
    filter.onValueChange?.(next, details)
    if (!details.isCanceled && filter.value === undefined) filterState.value = next
    filterController.handleValueChange(details, autoHighlight(), (index) => highlightAt(index))
    syncFilterValue()
    runFilter(details.event)
  }

  const closeQuery = new FilterDropdownCloseQuery(
    Boolean(store.select('open')),
    (query) => {
      filterState.closeQuery = query
    },
    () => filterState.closeQuery,
  )

  const inputController = new FilterDropdownInputController(
    () => ({
      open: Boolean(store.select('open')),
      autoHighlight: autoHighlight(),
      focusOwnerRef: inputRef,
      listRef: {
        get current() {
          return visibleElements()
        },
      },
      setInputFocusVisible(visible) {
        filterState.inputFocusVisible = visible
        syncInputState()
      },
      setKeyboardModality(keyboardModality) {
        filterState.keyboardModality = keyboardModality
        syncInputState()
      },
      setActiveIndex: (index) => highlightAt(index),
      onValueChange: changeFilterValue,
    }),
    (composing) => {
      filterState.composing = composing
      syncFilterValue()
    },
  )

  /** The keys the input hands to the list (`useListNavigation`'s reference handler). */
  function navigateFromInput(event: KeyEventLike) {
    const engine = listbox()
    const native = (event.nativeEvent ?? event) as unknown as KeyboardEvent
    if (event.key.length === 1) return
    engine.onKeyDown(native)
    const highlighted = engine.highlightedElement
    if (native.defaultPrevented && highlighted) {
      highlighted.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
  }

  const filterKeyDown = (event: KeyEventLike) =>
    handleMenuFilterKeyDown(event, {
      store: filterStore,
      orientation: options().orientation ?? 'vertical',
      rtl: Boolean(renderer().rtl),
      hasValue: filterQuery() !== '',
      getSubmenuReturnElement: submenuFilter ? submenuFilter.handleReturnFocus : undefined,
    })

  const popupInteraction = new MenuFilterPopupInteraction(() => ({
    open: Boolean(store.select('open')),
    focusOwnerRef: inputRef,
    orientation: options().orientation ?? 'vertical',
    rtl: Boolean(renderer().rtl),
  }))

  // A filterable submenu: its navigation between the parent's list and its own input.
  const submenuFilter =
    parentRuntime && filterable()
      ? new MenuFilterSubmenu(() => ({
          store: filterStore,
          parentStore: parentRuntime.filterStore,
          parentVirtualFocus: parentRuntime.filterable(),
          parentAllowEscape:
            parentRuntime.filterable() && !(parentRuntime.options().filter?.autoHighlight ?? false),
          parentOrientation: parentRuntime.options().orientation ?? 'vertical',
          parentLoopFocus: parentRuntime.options().loopFocus ?? true,
          orientation: options().orientation ?? 'vertical',
          rtl: Boolean(renderer().rtl),
        }))
      : null
  // A plain submenu of a filterable parent hands focus and the highlight back to its input.
  const parentHandoff =
    parentRuntime && !filterable()
      ? new VirtualFocusParentHandoff(() => ({
          store: filterStore,
          parentStore: parentRuntime.filterable() ? parentRuntime.filterStore : null,
          virtualFocus: false,
        }))
      : null
  const submenuTriggerFilter =
    parentRuntime != null ? new MenuFilterSubmenuTriggerProps(() => ({ store: filterStore })) : null
  if (submenuFilter) {
    const setOpen = store.setOpen
    store.setOpen = (open: boolean, details: any) => {
      const was = Boolean(store.select('open'))
      setOpen(open, details)
      if (!details.isCanceled && was !== open) submenuFilter.handleOpenChange(open, details)
    }
  }

  if (filterable()) {
    store.context.virtualFocusRef = inputRef
    effects.add(
      () => [store.select('open'), store.state.mounted, filterValue()],
      () => {
        closeQuery.sync(
          Boolean(store.select('open')),
          Boolean(store.state.mounted),
          filterValue(),
          changeFilterValue,
        )
        syncFilterValue()
        runFilter()
      },
    )
    effects.add(
      () => [store.state.keyboardOpen],
      () => {
        filterState.inputFocusVisible = Boolean(store.state.keyboardOpen)
        filterState.keyboardModality = Boolean(store.state.keyboardOpen)
        syncInputState()
      },
    )
    effects.add(
      () => [store.select('open')],
      () => {
        if (!store.select('open') && store.state.keyboardOpen) store.set('keyboardOpen', false)
      },
    )
    if (submenuFilter) {
      effects.add(
        () => [store.state.mounted],
        () => submenuFilter.syncMounted(Boolean(store.state.mounted)),
      )
    }
    // A controlled query follows the option.
    const stopValue = kernel.instance.watch((tracker) => {
      const filter = (kernel.instance.view(tracker).options as Props).filter as
        | MenuFilterOptions
        | undefined
      void filter?.value
      void filter?.filter
      void filter?.locale
      syncFilterValue()
      runFilter()
    })
    effects.add(
      () => [],
      () => () => {
        stopValue()
        closeQuery.dispose(filterValue(), changeFilterValue)
      },
    )
  }
  if (parentHandoff) {
    effects.add(
      () => [store.select('open')],
      () => parentHandoff.syncOpen(Boolean(store.select('open'))),
    )
  }

  function bindInput(element: HTMLInputElement) {
    inputRef.current = element
    inputController.attach(element)
    kernel.set('inputFocused', activeElement(element.ownerDocument) === element)
    syncFilterValue()
    // React's `onChange` also follows a `change` event that carries a new value.
    const onChange = (event: Event) => {
      if (filterable() && element.value !== (filterState.composing ?? filterQuery())) {
        inputController.props.onChange(event)
      }
    }
    element.addEventListener('change', onChange)
    return () => {
      element.removeEventListener('change', onChange)
      // A replacement input bound first (a keyed remount) owns the focus state.
      if (inputRef.current !== element) return
      inputRef.current = null
      kernel.set('inputFocused', false)
    }
  }

  function inputEvent(type: string, event: Event) {
    if (!filterable()) return
    const handlers = inputController.props
    switch (type) {
      case 'keydown':
        local.pointerModality = false
        handlers.onKeyDown()
        filterKeyDown(event as unknown as KeyEventLike)
        break
      case 'input':
        handlers.onChange(event)
        // A change the popup refused (it is closing) leaves the typed text in the element.
        syncFilterValue()
        break
      case 'compositionstart':
        handlers.onCompositionStart(event)
        break
      case 'compositionend':
        handlers.onCompositionEnd(event)
        break
      case 'pointerdown':
        handlers.onPointerDown()
        break
      case 'mouseenter':
        handlers.onMouseEnter(event)
        break
      case 'focus':
        kernel.set('inputFocused', true)
        handlers.onFocus(event)
        break
      case 'blur':
        // A replaced input's blur may arrive after its replacement took the focus.
        if (inputRef.current && event.target !== inputRef.current) break
        kernel.set('inputFocused', false)
        handlers.onBlur()
        break
      default:
    }
  }

  function setKeyboardModality(value: boolean) {
    filterState.keyboardModality = value
    syncInputState()
  }

  function listEvent(type: string, event: Event) {
    if (!filterable()) return
    switch (type) {
      case 'keydown':
        if (isNativeInputArrow(event as KeyboardEvent)) return
        handleMenuFilterListKeyDown(event as unknown as KeyEventLike, {
          store: filterStore,
          focusOwnerRef: inputRef,
          orientation: options().orientation ?? 'vertical',
          rtl: Boolean(renderer().rtl),
          loopFocus: options().loopFocus ?? true,
          allowEscape: !autoHighlight(),
          handleInputKeyDown: filterKeyDown,
        })
        break
      case 'focus':
        getFilterDropdownListProps({ focusOwnerRef: inputRef, setKeyboardModality }).onFocus(event)
        break
      default:
        setKeyboardModality(false)
    }
  }

  function clearPress(props: Props, event: Event) {
    if (props.disabled || store.select('disabled')) return
    changeFilterValue('', createChangeEventDetails(REASONS.clearPress, event) as never)
    inputRef.current?.focus({ preventScroll: true })
  }

  /** The popup's handlers while the menu filters (`MenuFilterPopupInteraction`). */
  function filterPopupEvent(type: string, event: Event) {
    const props = popupInteraction.props
    const synthetic = {
      nativeEvent: event,
      type: event.type,
      key: (event as KeyboardEvent).key,
      currentTarget: store.state.popupElement,
      relatedTarget: (event as MouseEvent).relatedTarget,
      pointerType: (event as PointerEvent).pointerType,
      preventDefault: () => event.preventDefault(),
      stopPropagation: () => event.stopPropagation(),
    } as any
    switch (type) {
      case 'mousedown':
        props.onMouseDown(synthetic)
        break
      case 'pointerdown':
        props.onPointerDown(synthetic)
        break
      case 'pointerover':
        props.onPointerOver(synthetic)
        break
      case 'pointermove':
        props.onPointerMove(synthetic)
        break
      case 'mousemove':
        props.onMouseMove(synthetic)
        break
      case 'mouseover':
        props.onMouseOver(synthetic)
        break
      case 'focusin':
        props.onFocus(synthetic)
        break
      case 'keydown':
        props.onKeyDown(synthetic)
        break
      default:
    }
  }

  // An item the query hides keeps its uncontrolled state, as its mounted component would.
  const hiddenChecked = new Map<string, boolean>()
  effects.add(
    () => [store.state.mounted],
    () => {
      if (!store.state.mounted) hiddenChecked.clear()
    },
  )
  /**
   * A filterable menu's trigger while open: the input holds focus, so the trigger hands it the
   * vertical arrows and the typing, and leaves the cross-axis keys to the submenus. True when the
   * trigger's own handling stops.
   */
  function filterTriggerKey(event: KeyboardEvent) {
    const input = inputRef.current
    if (!filterable() || !store.select('open') || !input || parent.type === 'menubar') {
      return false
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      input.focus({ preventScroll: true })
      filterKeyDown(event as unknown as KeyEventLike)
      event.preventDefault()
      return true
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') return true
    if (
      event.key.length === 1 &&
      event.key !== ' ' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      input.focus({ preventScroll: true })
    }
    return false
  }

  /** A keyboard open of a filterable menu highlights its first item, or its last after ArrowUp. */
  function highlightFromOpen() {
    const last = local.openToLast
    local.openToLast = false
    const list = { current: visibleElements() }
    if (!list.current.length) return
    const index = last ? getMaxListIndex(list) : getMinListIndex(list)
    const count = list.current.length
    highlightAt(index >= 0 && index < count ? index : last ? count - 1 : 0, 'keyboard')
  }

  function initialFocus() {
    const inputFocus = getMenuFilterPopupInitialFocus({
      store: filterStore,
      open: Boolean(store.select('open')),
      parentType: parent.type,
      openMethod: store.state.openMethod,
      lastOpenChangeReason: store.state.openChangeReason,
    })
    if (inputFocus === false) return false
    return () => {
      if (store.state.keyboardOpen) highlightFromOpen()
      return inputFocus()
    }
  }
  function itemChildrenText(key: string, text: string) {
    const previous = childrenTexts.get(key)
    childrenTexts.set(key, text)
    const entry = filterItems.get(key)
    if (!entry || entry.element || previous === undefined || previous === text) return
    entry.text = text
    runFilter()
  }

  return {
    filterItems,
    childrenTexts,
    hiddenChecked,
    submenuFilter,
    parentHandoff,
    submenuTriggerFilter,
    popupInteraction,
    filterPopupEvent,
    filterTriggerKey,
    highlightFromOpen,
    initialFocus,
    itemChildrenText,
    filterItemsChanged,
    registerFilterItem,
    runFilter,
    syncInputState,
    clearHighlight,
    visibleElements,
    navigateFromInput,
    getActiveIndex,
    highlightAt,
    bindGroup,
    bindInput,
    bindEmpty: markInitialLiveRegionText,
    inputEvent,
    listEvent,
    clearPress,
  }
}
