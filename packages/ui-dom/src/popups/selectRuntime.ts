import { composingKey } from './event'
import { contains } from '@hamur/ui-utils/shadowDom'
import {
  createChangeEventDetails,
  defaultItemEquality,
  findAutofillMatchIndex,
  getScrollArrowVisibility,
  resolveItemsChange,
  isItemValueSelected,
  REASONS,
} from '@hamur/ui-core'
import type { ListboxEngine } from '../listbox-engine'
import {
  createSelectSelectionState,
  getSelectCollection,
  SelectAlignController,
  SelectItemPressState,
  SelectScrollArrowController,
  SelectTriggerController,
} from '../select'
import { DROPDOWN_COLLISION_AVOIDANCE } from './constants'
import { Dismiss, DISMISS_CAPTURE_KEYS } from './dismiss'
import { enqueueFocus } from './enqueueFocus'
import { isVirtualClick } from './event'
import { isMouseWithinBounds } from './pointerBounds'
import { selectRuntimePreset } from './popupRuntimePresets'
import { createFocusLayer } from './popupFocus'
import { createPopupPositioner } from './popupPositioner'
import { createClickTriggers } from './popupTrigger'
import { connectDismiss, createPopupRuntime, popupEvent, RuntimeStore } from './popupRuntime'
import type { PopupKernel, PopupPart, PopupRenderer } from './popupRuntime'
import { shouldTouchOpenLockScroll } from './anchoredScrollLock'
import type { AnchoredPosition } from './anchoredPosition'
import { createVirtualizerRegistry } from '../virtualizer-host'
import { SCROLL_LOCKER } from './scrollLock'
import { Frame } from './timeout'
import { createInitialPopupStoreState, createPopupStoreContext, popupStoreSelectors } from './store'
import type { PopupStoreState } from './store'

type Props = Record<string, any>

export interface SelectRuntimeState extends PopupStoreState<unknown> {
  modal: boolean
  openMethod: string | null
  forceMounted: boolean
  alignActive: boolean
  scrollUp: boolean
  scrollDown: boolean
  listElement: HTMLElement | null
  valueElement: HTMLElement | null
}

/** What the runtime reads from the instance beside its options: the engine and the value. */
export interface SelectRuntimeHost {
  listbox(): ListboxEngine
  value(): unknown
  hasValue(): boolean
  disabled(): boolean
  field(): SelectField | undefined
  setValue(value: unknown, reason: string, event: Event | undefined): boolean
}

interface SelectField {
  setTouched(touched: boolean): void
  setFocused(focused: boolean): void
  validationMode: string
  validation: { commit(value: unknown): void }
}

const COMPOSITE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])
const NAVIGATION_KEYS = new Set(['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

/**
 * Select on the popup layer (01 · Popup layer, BN-489): the store, the open path through
 * `createPopup` with `selectPreset`, the trigger that opens on press, the dismissal, the focus
 * manager, the anchored or item-aligned placement and the scroll arrows. Highlight, typeahead and
 * the selection are the listbox engine's (`listboxRoot` in virtual focus on the popup); this
 * runtime moves real focus to the item the engine highlights and picks the item an open starts on.
 */
export function createSelectRuntime(kernel: PopupKernel, host: SelectRuntimeHost) {
  const options = () => kernel.options
  const renderer = () => (options().renderer as PopupRenderer | undefined) ?? NOOP_FLUSH
  const flushSync = (fn: () => void) => renderer().flushSync(fn)
  const initiallyOpen = Boolean(options().open ?? options().defaultOpen)
  const woken = initiallyOpen && !(kernel.instance.state as { open?: boolean }).open
  const context = createPopupStoreContext()
  const store = new RuntimeStore<SelectRuntimeState>(
    {
      ...createInitialPopupStoreState(),
      open: Boolean(options().defaultOpen),
      openProp: options().open,
      mounted: initiallyOpen,
      transitionStatus: woken ? 'starting' : undefined,
      modal: options().modal ?? true,
      openMethod: null,
      forceMounted: false,
      alignActive: false,
      scrollUp: false,
      scrollDown: false,
      listElement: null,
      valueElement: null,
    },
    context,
    popupStoreSelectors as never,
    {
      prepareUnmount: () => {
        host.listbox().leave()
        return { openMethod: null, scrollUp: false, scrollDown: false }
      },
    },
    flushSync,
  )
  let focus: ReturnType<typeof createFocusLayer> | undefined
  const base = createPopupRuntime(kernel, {
    store,
    preset: selectRuntimePreset,
    syncOptions: (o) => ({ modal: o.modal ?? true }),
    instant: () => undefined,
    mirror: () => {
      const s = store.state
      kernel.set('guards', focus?.guards() ?? false)
      kernel.set('openMethod', s.openMethod)
      kernel.set('alignActive', s.alignActive)
      kernel.set('scrollUp', s.scrollUp && s.openMethod !== 'touch')
      kernel.set('scrollDown', s.scrollDown && s.openMethod !== 'touch')
      kernel.set('forceMounted', s.forceMounted)
      kernel.set('hasList', s.listElement != null)
      kernel.set('controlsId', (s.listElement ?? s.popupElement)?.id || undefined)
    },
  })
  const positioner = createPopupPositioner(base)
  const { effects, keep } = base
  focus = createFocusLayer(base)
  const layer = focus
  const open = () => store.select('open') as boolean
  const isTouchOpen = () => store.state.openMethod === 'touch'
  const lockable = () => open() && (store.state.alignActive || store.state.modal)
  // The runtime outlives a StrictMode rebuild of the api, so the registry a renderer's host holds
  // stays the one the list reads.
  const virtualizer = createVirtualizerRegistry()
  const virtualized = () => Boolean(options().virtualized) || virtualizer.isActive()
  virtualizer.subscribe(() => {
    kernel.set('hostActive', virtualizer.isActive())
    effects.flush()
  })
  const selection = createSelectSelectionState()
  const local = {
    backdrop: null as HTMLElement | null,
    trigger: null as HTMLElement | null,
    alignItemWithTrigger: false,
    keyboardOpen: null as 'first' | 'last' | null,
    scrollOnHighlight: true,
    centerOnHighlight: false,
    itemTexts: new Map<HTMLElement, HTMLElement>(),
    anchored: undefined as AnchoredPosition | undefined,
    align: undefined as SelectAlignController | undefined,
  }

  base.addRootEffects(false)
  effects.add(
    () => [store.state.mounted, open()],
    () => {
      if (store.state.mounted && open()) queueMicrotask(() => open() && highlightOnOpen())
    },
  )
  // A close by a focus or press outside touches the Field, after the root's `onOpenChange`.
  context.events.on('openchange', (details: { open: boolean; reason: string }) => {
    if (details.open) return
    if (details.reason !== REASONS.focusOut && details.reason !== REASONS.outsidePress) return
    const field = host.field()
    field?.setTouched(true)
    field?.setFocused(false)
    if (field?.validationMode === 'onBlur') field.validation.commit(host.value())
  })

  const dismiss = new Dismiss(() => ({
    store: store as never,
    tree: base.tree(),
    open: open(),
    enabled: true,
    escapeKey: true,
    outsidePress: true,
    outsidePressEvent: 'sloppy',
    referencePress: () => false,
    bubbles: undefined,
    isVirtualClick,
  }))
  const { referenceProps, floatingProps } = connectDismiss(
    base,
    dismiss,
    () => open() || store.state.mounted,
  )
  const reactTreeProps: Props = {}
  for (const key of DISMISS_CAPTURE_KEYS) {
    reactTreeProps[key] = (event: unknown) => floatingProps[key](event)
  }

  const triggers = createClickTriggers(base, {
    referenceProps,
    data: () => ({}),
    event: 'mousedown',
  })
  const triggerController = new SelectTriggerController(
    () => ({
      open: open(),
      alignItemWithTriggerActive: store.state.alignActive,
      triggerElement: local.trigger,
      positionerElement: store.state.positionerElement,
      selection,
      closeOnCancelledOpen: (event) =>
        store.setOpen(false, createChangeEventDetails(REASONS.cancelOpen, event)),
      closeOnFocus: (event) => store.setOpen(false, createChangeEventDetails(REASONS.none, event)),
      forceMountItems: () => store.set('forceMounted', true),
    }),
    isMouseWithinBounds,
  )
  // A runtime built in a render that never commits (a server render) changes nothing until a part
  // binds an element: an open state set on the store there would show the popup without a document.
  let connected = false
  base.whenConnected(() => {
    connected = true
    effects.flush()
  })
  effects.add(
    () => [open(), connected],
    () => {
      if (!connected) return
      // An opened select keeps its items mounted once closed, as a trigger focus does.
      if (open()) store.set('forceMounted', true)
      triggerController.syncOpen(open())
    },
  )

  function bindTrigger(element: HTMLElement, part: PopupPart) {
    local.trigger = element
    const release = triggers.bind(element, part)
    store.set('activeTriggerElement', element)
    return () => {
      release()
      // An unmounted trigger gets no blur: the Field's focus it holds ends here.
      host.field()?.setFocused(false)
      if (local.trigger === element) local.trigger = null
    }
  }

  /** The highlight an open by key starts from: Arrow Down the first item, Arrow Up the last. */
  function triggerKeyDown(event: KeyboardEvent) {
    if (composingKey(event)) return
    const listbox = host.listbox()
    if (!open()) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        local.keyboardOpen = event.key === 'ArrowDown' ? 'first' : 'last'
        store.setOpen(true, createChangeEventDetails(REASONS.listNavigation, event, local.trigger!))
        return
      }
      if (!options().readOnly && !options().multiple && event.key.length === 1) {
        listbox.onKeyDown(event)
      }
      return
    }
    if (NAVIGATION_KEYS.has(event.key) || event.key.length === 1) listbox.onKeyDown(event)
  }

  function triggerEvent(type: string, event: Event, element: Element, disabled?: boolean) {
    if (host.disabled() || disabled) {
      if (type === 'click' || type === 'pointerdown' || type === 'mousedown') event.preventDefault()
      return
    }
    switch (type) {
      case 'keydown':
        triggerKeyDown(event as KeyboardEvent)
        if (!event.defaultPrevented) triggers.event('keydown', event, element)
        return
      case 'mousedown':
        triggerController.handleMouseDown()
        if (!open()) local.keyboardOpen = null
        triggers.event('mousedown', event, element)
        return
      case 'click':
        if ((event as MouseEvent).detail === 0 && !open()) local.keyboardOpen = 'first'
        triggers.event('click', event, element)
        return
      case 'focus':
        triggerController.handleFocus(event as FocusEvent)
        host.field()?.setFocused(true)
        return
      case 'blur':
        if (!open()) host.listbox().endTypeahead()
        if (!triggerController.isBlurOutsidePopup(event as FocusEvent) || open()) return
        host.field()?.setTouched(true)
        host.field()?.setFocused(false)
        if (host.field()?.validationMode === 'onBlur') host.field()!.validation.commit(host.value())
        return
      default:
        triggers.event(type, event, element)
    }
  }

  /** Real focus follows the engine's highlight; a keyboard move scrolls the item into view. */
  function onHighlightChange(value: unknown) {
    if (!open()) {
      if (value != null && !options().multiple && host.listbox().typing) {
        host.setValue(value, REASONS.none, undefined)
      }
      host.listbox().leave()
      return
    }
    const element = host.listbox().highlightedElement
    if (!element) return
    enqueueFocus(element, { sync: true, preventScroll: true })
    const centered = local.centerOnHighlight
    local.centerOnHighlight = false
    if (centered) centerIfNeeded(element)
    else if (local.scrollOnHighlight) {
      element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
    local.scrollOnHighlight = true
  }

  // The five open by key into a hidden list and the browser's focus then centers the selected item only when it is out of view.
  function centerIfNeeded(element: HTMLElement) {
    const list = scroller()
    if (!list) return
    const box = list.getBoundingClientRect()
    const item = element.getBoundingClientRect()
    if (item.top >= box.top && item.bottom <= box.bottom) return
    list.scrollTop += item.top + item.height / 2 - (box.top + box.height / 2)
  }

  /** The item an open starts on: the selected one, else the first or last for an open by key. */
  let highlightPending = false
  function highlightOnOpen() {
    const listbox = host.listbox()
    const items = listbox.getOrderedItems()
    // An open before the items mounted (no trigger focus to force them) waits for them.
    highlightPending = items.length === 0
    if (highlightPending) return
    const selected = items.findIndex((item) =>
      isSelected(item.getMeta().value, host.value(), Boolean(options().multiple)),
    )
    const key = local.keyboardOpen
    local.keyboardOpen = null
    // A virtualized list highlights by the position in its collection.
    const at = (index: number) => (index === -1 ? -1 : (items[index].getMeta().index ?? index))
    if (selected !== -1) {
      local.centerOnHighlight = Boolean(key)
      listbox.highlight(at(selected), 'none')
      return
    }
    if (key === 'first') listbox.highlight(at(firstEnabled(items, 1)), 'keyboard')
    else if (key === 'last') listbox.highlight(at(firstEnabled(items, -1)), 'keyboard')
  }

  function bindPositioner(element: HTMLElement, part: PopupPart) {
    const props = () => part.props
    const alignRequested = () => props().alignItemWithTrigger ?? true
    const alignActive = () =>
      store.state.mounted &&
      local.alignItemWithTrigger &&
      store.state.openMethod !== 'touch' &&
      !virtualized()
    local.alignItemWithTrigger = alignRequested()
    return positioner.bindPositioner(element, part, {
      defaults: {
        get collisionAvoidance() {
          return DROPDOWN_COLLISION_AVOIDANCE as never
        },
        get disableAnchorTracking() {
          return alignActive()
        },
      } as Props,
      keepMounted: () => true,
      extend(add, anchored) {
        local.anchored = anchored
        add(
          () => [alignRequested(), store.state.mounted],
          () => {
            if (store.state.mounted) return
            // A close, unmount and reopen in one batch renders no unmounted positioner: a
            // fallback to anchored placement holds through it.
            queueMicrotask(() => {
              if (!store.state.mounted) local.alignItemWithTrigger = alignRequested()
            })
          },
        )
        add(
          () => [alignActive()],
          () => store.set('alignActive', alignActive()),
        )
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
            // A kept-mounted positioner is still `hidden` until the renderer commits the open.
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
          () => [store.state.mounted && store.state.modal],
          () => {
            if (!(store.state.mounted && store.state.modal)) return undefined
            const backdrop = element.ownerDocument.createElement('div')
            backdrop.setAttribute('role', 'presentation')
            backdrop.setAttribute('data-base-ui-inert', '')
            backdrop.style.cssText =
              'position:fixed;inset:0;user-select:none;-webkit-user-select:none;'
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

  function updateScrollArrows(scroller: HTMLElement) {
    const visibility = getScrollArrowVisibility(
      scroller.scrollTop,
      scroller.scrollHeight,
      scroller.clientHeight,
    )
    store.update({ scrollUp: visibility.up, scrollDown: visibility.down })
  }
  const scroller = () => store.state.listElement ?? store.state.popupElement

  function bindPopup(element: HTMLElement, part: PopupPart) {
    const release = base.bindPopupElement(element)
    const cleanups: (() => void)[] = []
    const add = (deps: () => unknown[], run: () => void | (() => void)) =>
      cleanups.push(effects.add(deps, run))
    const align = new SelectAlignController(() => {
      const selectedText = selectedItemText()
      const items = host.listbox().getOrderedItems()
      const selectedIndex = items.findIndex((item) =>
        isSelected(item.getMeta().value, host.value(), Boolean(options().multiple)),
      )
      const activeIndex = host.listbox().highlightedIndex
      return {
        open: open(),
        alignItemWithTriggerActive: store.state.alignActive,
        isPositioned: Boolean(local.anchored?.context.isPositioned),
        transitionStatus: store.select('transitionStatus'),
        direction: renderer().rtl ? 'rtl' : 'ltr',
        highlightItemOnHover: options().highlightItemOnHover ?? true,
        positionerElement: store.state.positionerElement,
        popupElement: element,
        triggerElement: local.trigger,
        listElement: store.state.listElement,
        valueElement: store.state.valueElement,
        selectedItemTextElement: selectedText,
        firstItemTextElement: items[0] ? (local.itemTexts.get(items[0].element) ?? null) : null,
        hasSelectedValue: host.hasValue(),
        selectedIndex: selectedIndex === -1 ? null : selectedIndex,
        activeIndex: activeIndex === -1 ? null : activeIndex,
        hasFirstItem: items.length > 0,
        updateScrollArrows,
        highlightFirstItem: () => host.listbox().highlight(0, 'none'),
      }
    })
    local.align = align
    add(
      () => [store.state.positionerElement],
      () => align.captureOriginalStyles(),
    )
    add(
      () => [open(), store.state.alignActive, store.state.positionerElement],
      () => {
        if (!open() && !store.state.alignActive) align.reset()
      },
    )
    add(
      () => [
        open(),
        store.state.positionerElement,
        local.trigger,
        store.state.alignActive,
        store.state.listElement,
        options().highlightItemOnHover ?? true,
        renderer().rtl,
        Boolean(local.anchored?.context.isPositioned),
      ],
      () => {
        if (align.align() === 'fallback') {
          local.alignItemWithTrigger = false
          store.set('alignActive', false)
        }
      },
    )
    add(
      () => [open(), store.state.alignActive],
      () =>
        open() && store.state.alignActive
          ? align.listenForResize((event) =>
              store.setOpen(false, createChangeEventDetails(REASONS.windowResize, event)),
            )
          : undefined,
    )
    cleanups.push(
      layer.connectFocusManager(element, part, {
        disabled: () => !store.state.mounted,
        modal: () => false,
        closeOnFocusOut: () => true,
        restoreFocus: () => true,
        previousFocusableElement: () => local.trigger ?? undefined,
        getInsideElements: () => [...store.context.insideElements],
        marker: () => local.backdrop,
      }),
    )
    const stopProps = part.watchProps?.(effects.flush)
    return () => {
      stopProps?.()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      align.dispose()
      if (local.align === align) local.align = undefined
      release()
    }
  }

  function selectedItemText() {
    for (const item of host.listbox().getOrderedItems()) {
      if (isSelected(item.getMeta().value, host.value(), Boolean(options().multiple))) {
        return local.itemTexts.get(item.element) ?? null
      }
    }
    return null
  }

  /** The popup's keys before the engine's: a close by Shift+Tab, a key while composing. */
  function popupKeyDown(event: KeyboardEvent & { preventBaseUIHandler(): void }) {
    if (composingKey(event) || store.select('transitionStatus') === 'ending') {
      event.preventBaseUIHandler()
      return
    }
    if (COMPOSITE_KEYS.has(event.key) && local.trigger?.closest('[role="toolbar"]')) {
      event.stopPropagation()
    }
    if (event.key === 'Tab' && event.shiftKey) {
      store.setOpen(false, createChangeEventDetails(REASONS.focusOut, event))
    }
    if ((event.key === 'Enter' || event.key === ' ') && !host.listbox().typing) {
      event.preventBaseUIHandler()
      return
    }
    const listbox = host.listbox()
    const highlighted = listbox.highlightedElement
    const target = event.target as Element | null
    if (
      (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
      highlighted &&
      !listbox.getOrderedItems().some((item) => contains(item.element, target))
    ) {
      // Focus in the popup's own controls: the first arrow returns to the highlighted item.
      event.preventDefault()
      event.preventBaseUIHandler()
      enqueueFocus(highlighted, { sync: true, preventScroll: true })
      return
    }
    popupEvent(floatingProps, 'keydown', event)
  }

  /** A closing popup keeps its highlight until it unmounts; focus returning to the trigger ends only the typing. */
  function popupFocusOut(event: Event & { preventBaseUIHandler(): void }) {
    if (open()) return
    host.listbox().endTypeahead()
    event.preventBaseUIHandler()
  }

  const isSelected = (itemValue: unknown, value: unknown, multiple: boolean) =>
    isItemValueSelected(
      value,
      itemValue,
      multiple,
      options().isItemEqualToValue ?? defaultItemEquality,
    )

  const presses = new WeakMap<Element, SelectItemPressState>()
  const pressOf = (element: Element) =>
    presses.get(element) ?? presses.set(element, new SelectItemPressState()).get(element)!

  /** An item's own event, before the engine's; returns whether the engine still sees it. */
  function itemEvent(type: string, event: Event, element: HTMLElement, props: Props) {
    const press = pressOf(element)
    const pointer = event as PointerEvent
    const disabled = host.disabled() || Boolean(props.disabled)
    switch (type) {
      case 'pointerenter':
        press.handlePointerEnter(pointer.pointerType)
        return true
      case 'pointerdown':
        press.handlePointerDown(pointer.pointerType, selection)
        return true
      case 'pointermove':
        press.handlePointerMove(pointer, selection)
        return true
      case 'mousemove':
        if (!open() || !(options().highlightItemOnHover ?? true)) return false
        local.scrollOnHighlight = false
        return true
      case 'pointerleave':
        if (!(options().highlightItemOnHover ?? true) || pointer.pointerType === 'touch')
          return false
        if (host.listbox().highlightedElement === element) {
          host.listbox().leave()
          store.state.popupElement?.focus({ preventScroll: true })
        }
        return false
      case 'mouseup':
        press.handleMouseUp(
          {
            disabled,
            selected: isSelected(props.value ?? null, host.value(), Boolean(options().multiple)),
          },
          selection,
          () => {
            element.focus()
            element.click()
          },
        )
        return false
      case 'click': {
        const highlighted = host.listbox().highlightedElement === element
        const commit = press.shouldCommitClick({
          disabled,
          highlighted,
          isVirtualClick: isVirtualClick(event as MouseEvent),
          clickPointerType: (event as PointerEvent).pointerType,
        })
        if (commit && !options().readOnly) commitItem(props.value ?? null, event)
        return false
      }
      default:
        return true
    }
  }

  function commitItem(value: unknown, event: Event) {
    const details = REASONS.itemPress
    if (options().multiple) {
      const current = (host.value() as unknown[] | null) ?? []
      const selected = isSelected(value, current, true)
      const next = selected
        ? current.filter((entry) => !isSelected(value, [entry], true))
        : [...current, value]
      host.setValue(next, details, event)
      return
    }
    host.setValue(value, details, event)
    store.setOpen(false, createChangeEventDetails(REASONS.itemPress, event))
  }

  function bindItemText(element: HTMLElement) {
    const item = element.closest('[role="option"]') as HTMLElement | null
    if (item) local.itemTexts.set(item, element)
    return () => {
      if (item && local.itemTexts.get(item) === element) local.itemTexts.delete(item)
    }
  }

  function bindList(element: HTMLElement) {
    store.set('listElement', element)
    return () => {
      if (store.state.listElement === element) store.set('listElement', null)
    }
  }

  const given = options()
  const initialValue = given.value !== undefined ? given.value : given.defaultValue
  let itemsSize = 0
  let windowedItems: unknown
  let itemsQueued = false
  const stopItems = kernel.instance.watch((tracker) => {
    const items = kernel.instance.view(tracker).options.items
    if (virtualized() && items !== windowedItems) itemsChanged()
  })
  /** A selected item that left the list resets the value (upstream's positioner effect). */
  let previousSize = 0
  function itemsChanged() {
    if (itemsQueued) return
    itemsQueued = true
    previousSize = itemsSize
    queueMicrotask(flushItems)
  }
  function flushItems() {
    if (!itemsQueued) return
    itemsQueued = false
    if (highlightPending && open()) highlightOnOpen()
    applyAutofill()
    if (!store.state.positionerElement?.isConnected) {
      windowedItems = undefined
      itemsSize = 0
      return
    }
    const data = virtualized() ? options().items : undefined
    if (data && data === windowedItems) return
    windowedItems = data
    const values = data
      ? getSelectCollection(data).map((item) => item.value)
      : host
          .listbox()
          .getOrderedItems()
          .map((item) => item.getMeta().value)
    itemsSize = values.length
    const change = resolveItemsChange({
      previousSize,
      values,
      value: host.value(),
      initialValue,
      multiple: Boolean(options().multiple),
      comparer: options().isItemEqualToValue ?? defaultItemEquality,
    })
    if (change) host.setValue(change.nextValue, REASONS.none, undefined)
  }

  /** The hidden input's autofill: the item whose value or text it names, once the items mount. */
  let pendingAutofill: { next: string; event: Event } | null = null
  function autofill(next: string, event: Event) {
    pendingAutofill = options().multiple ? null : { next, event }
    store.set('forceMounted', true)
    queueMicrotask(applyAutofill)
  }
  /** Waits for the items: before a first open they mount only once `forceMounted` renders. */
  function applyAutofill() {
    const items = host.listbox().getOrderedItems()
    if (!pendingAutofill || items.length === 0) return
    const { next, event } = pendingAutofill
    pendingAutofill = null
    const values = items.map((item) => item.getMeta().value)
    const labels = items.map(
      (item) =>
        item.getMeta().label ??
        (local.itemTexts.get(item.element) ?? item.element).textContent?.trim() ??
        null,
    )
    const { itemToStringValue, itemToStringLabel } = options()
    const index = findAutofillMatchIndex(values, labels, next, itemToStringValue, itemToStringLabel)
    if (values[index] != null) host.setValue(values[index], REASONS.none, event)
  }

  function bindValue(element: HTMLElement) {
    store.set('valueElement', element)
    return () => {
      if (store.state.valueElement === element) store.set('valueElement', null)
    }
  }

  function bindScrollArrow(element: HTMLElement, direction: 'up' | 'down') {
    const controller = new SelectScrollArrowController(() => ({
      isUp: direction === 'up',
      scrollerElement: scroller,
      arrowElement: () => element,
      items: () =>
        host
          .listbox()
          .getOrderedItems()
          .map((item) => item.element),
      clearHighlight: () => host.listbox().leave(),
      updateScrollArrows,
    }))
    arrows.set(element, controller)
    return () => {
      controller.dispose()
      arrows.delete(element)
    }
  }
  const arrows = new WeakMap<Element, SelectScrollArrowController>()

  function scrollArrowEvent(type: string, event: Event, element: Element) {
    const controller = arrows.get(element)
    if (type === 'mousemove') controller?.handleMouseMove(event as MouseEvent)
    else controller?.handleMouseLeave()
  }

  /** The list scrolls, or the popup when there is no list: an aligned popup grows with it. */
  function popupScroll(event: Event) {
    const target = event.currentTarget as HTMLElement | null
    if (!target || (target === store.state.popupElement && store.state.listElement)) return
    local.align?.handleScroll(target)
  }

  const api = {
    ...base.api,
    /** The Virtualizer registry a renderer's host shares with a `Virtualizer` in the list. */
    virtualizer,
    reactTreeProps,
    portalGuards: layer.portalGuards,
    onHighlightChange,
    bindTrigger,
    triggerEvent,
    bindPortal: keep(layer.bindPortal),
    bindPositioner: keep(bindPositioner),
    bindPopup: keep(bindPopup),
    popupKeyDown,
    popupFocusOut,
    popupEvent: (type: string, event: Event) => popupEvent(floatingProps, type, event),
    popupScroll,
    itemEvent,
    bindItemText,
    bindList,
    bindValue,
    bindScrollArrow,
    scrollArrowEvent,
    autofill,
    itemsChanged,
    flushItems,
    // `focusVisible` is in Chrome from 144.
    triggerElement: () => local.trigger,
    focusTrigger: () => local.trigger?.focus({ focusVisible: true } as FocusOptions),
    bindArrow: keep(positioner.bindArrow),
    destroy() {
      stopItems()
      base.destroy()
      dismiss.dispose()
      triggerController.dispose()
    },
  }
  base.mirror()
  return api
}

export type SelectRuntime = ReturnType<typeof createSelectRuntime>

const NOOP_FLUSH: PopupRenderer = { flushSync: (fn) => fn() }

function firstEnabled(items: ReturnType<ListboxEngine['getOrderedItems']>, step: 1 | -1) {
  const start = step === 1 ? 0 : items.length - 1
  for (let index = start; index >= 0 && index < items.length; index += step) {
    if (!items[index].element.hasAttribute('data-disabled')) return index
  }
  return -1
}
