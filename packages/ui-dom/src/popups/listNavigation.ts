import { ownerDocument } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { isHTMLElement } from '@floating-ui/utils/dom'
import { createChangeEventDetails, getListboxTargetIndex, REASONS } from '@hamur/ui-core'
import {
  getMaxListIndex,
  getMinListIndex,
  getNextListIndex,
  isIndexOutOfListBounds,
  isListIndexDisabled,
} from './listIndex'
import { ARROW_DOWN, ARROW_LEFT, ARROW_RIGHT, ARROW_UP } from './constants'
import { getFloatingFocusElement, isTypeableCombobox, isTypeableElement } from './element'
import { enqueueFocus } from './enqueueFocus'
import { isReactEvent, isVirtualClick, isVirtualPointerEvent, stopEvent } from './event'
import { Frame } from './timeout'
import type { RefLike } from './types'

const native = (event: any) => (isReactEvent(event) ? event.nativeEvent : event)

type Orientation = 'vertical' | 'horizontal' | 'both'

// WebKit fires zero-delta `mousemove`/`pointermove` events when the list scrolls
// beneath a stationary pointer, moving the highlight during keyboard navigation.
// https://github.com/mui/base-ui/issues/4002
function isStationaryWebKitPointer(event: MouseEvent | { movementX: number; movementY: number }) {
  return platform.engine.webkit && event.movementX === 0 && event.movementY === 0
}

function doSwitch(orientation: Orientation | undefined, vertical: boolean, horizontal: boolean) {
  switch (orientation) {
    case 'vertical':
      return vertical
    case 'horizontal':
      return horizontal
    default:
      return vertical || horizontal
  }
}

export function isMainOrientationKey(key: string, orientation: Orientation | undefined) {
  const vertical = key === ARROW_UP || key === ARROW_DOWN
  const horizontal = key === ARROW_LEFT || key === ARROW_RIGHT
  return doSwitch(orientation, vertical, horizontal)
}

export function isMainOrientationToEndKey(
  key: string,
  orientation: Orientation | undefined,
  rtl: boolean,
) {
  const vertical = key === ARROW_DOWN
  const horizontal = rtl ? key === ARROW_LEFT : key === ARROW_RIGHT
  return doSwitch(orientation, vertical, horizontal) || key === 'Enter' || key === ' ' || key === ''
}

export function isCrossOrientationOpenKey(
  key: string,
  orientation: Orientation | undefined,
  rtl: boolean,
) {
  const vertical = rtl ? key === ARROW_LEFT : key === ARROW_RIGHT
  const horizontal = key === ARROW_DOWN
  return doSwitch(orientation, vertical, horizontal)
}

export function isCrossOrientationCloseKey(
  key: string,
  orientation: Orientation | undefined,
  rtl: boolean,
  grid: boolean,
) {
  const vertical = rtl ? key === ARROW_RIGHT : key === ARROW_LEFT
  const horizontal = key === ARROW_UP
  if (orientation === 'both' || (orientation === 'horizontal' && grid)) {
    return key === 'Escape'
  }
  return doSwitch(orientation, vertical, horizontal)
}

export interface ListNavigationStore {
  readonly context: { orientation?: Orientation | undefined }
  select(key: 'open'): boolean
  setOpen(open: boolean, eventDetails: any): void
}

export interface ListNavigationTree {
  nodesRef: {
    current: Array<{
      id: string | undefined
      parentId?: string | null | undefined
      context?: any
    }>
  }
}

export interface ListNavigationParams {
  store: ListNavigationStore
  tree: ListNavigationTree | null | undefined
  parentId: string | null
  open: boolean
  positionerElement: HTMLElement | null
  anchorElement: Element | null
  listRef: RefLike<Array<HTMLElement | null>>
  activeIndex: number | null
  onNavigate: (activeIndex: number | null, event: any) => void
  selectedIndex: number | null
  focusItemOnOpen: boolean | 'auto'
  focusItemOnHover: boolean
  openOnArrowKeyDown: boolean
  disabledIndices: ReadonlyArray<number> | ((index: number) => boolean) | undefined
  allowEscape: boolean
  loopFocus: boolean
  nested: boolean
  parentOrientation: Orientation | undefined
  rtl: boolean
  virtual: boolean
  orientation: Orientation
  triggerOrientation: Orientation
  id: string | undefined
  resetOnPointerLeave: boolean
  nestedReturnFocusRef: RefLike<HTMLElement | null> | undefined
  grid: ((...args: any[]) => number | undefined) | null | undefined
  enabled: boolean
  /**
   * Whether Page Up and Page Down move `LIST_PAGE_SIZE` enabled items: only while the host has an
   * enabled Virtualizer registered (`docs/design/log/virtualizer.md`, row 40).
   */
  pageKeys?: boolean | undefined
}

/** Warns about option combinations that can't work. */
export function warnListNavigationProps(
  allowEscape: boolean,
  loopFocus: boolean,
  virtual: boolean,
  orientation: Orientation,
  isGrid: boolean,
) {
  if (allowEscape) {
    if (!loopFocus) {
      console.warn('`useListNavigation` looping must be enabled to allow escaping.')
    }

    if (!virtual) {
      console.warn('`useListNavigation` must be virtual to allow escaping.')
    }
  }

  if (orientation === 'vertical' && isGrid) {
    console.warn(
      'In grid list navigation mode, the `orientation` should',
      'be either "horizontal" or "both".',
    )
  }
}

/** Arrow key navigation of a list of items, either using real DOM focus or virtual focus. */
export class ListNavigation {
  private focusItemOnOpen: boolean | 'auto'
  private index: number
  private key: string | null = null
  private isPointerModality = true
  private previousMounted: boolean
  private previousOpen: boolean
  private forceSyncFocus = false
  private forceScrollIntoView = false
  private cancelQueuedFocus: (() => void) | null = null
  private focusFrame = new Frame()
  private waitForListPopulatedFrame = new Frame()

  constructor(
    private getParams: () => ListNavigationParams,
    initial: Pick<
      ListNavigationParams,
      'focusItemOnOpen' | 'selectedIndex' | 'positionerElement' | 'open'
    >,
  ) {
    this.focusItemOnOpen = initial.focusItemOnOpen
    this.index = initial.selectedIndex ?? -1
    this.previousMounted = !!initial.positionerElement
    this.previousOpen = initial.open
  }

  dispose() {
    this.focusFrame.cancel()
    this.waitForListPopulatedFrame.cancel()
  }

  private getFloatingFocusElement() {
    return getFloatingFocusElement(this.getParams().positionerElement)
  }

  private onNavigate(event?: any) {
    this.getParams().onNavigate(this.index === -1 ? null : this.index, event)
  }

  private focusItem() {
    const { listRef, virtual } = this.getParams()

    // Synchronous navigation must also supersede any deferred focus from an earlier update.
    this.focusFrame.cancel()

    const runFocus = (item: HTMLElement) => {
      if (!virtual) {
        this.cancelQueuedFocus = enqueueFocus(item, {
          sync: this.forceSyncFocus,
          preventScroll: true,
        })
      }
    }

    const initialItem = listRef.current[this.index]
    const forceScrollIntoView = this.forceScrollIntoView

    if (initialItem) {
      runFocus(initialItem)
    }

    const scheduler = this.forceSyncFocus
      ? (callback: () => void) => callback()
      : (callback: () => void) => this.focusFrame.request(callback)

    scheduler(() => {
      const waitedItem = listRef.current[this.index] || initialItem

      if (!waitedItem) {
        return
      }

      if (!initialItem) {
        runFocus(waitedItem)
      }

      if (forceScrollIntoView || !this.isPointerModality) {
        // JSDOM doesn't support `.scrollIntoView()` but it's widely supported
        // by all browsers.
        waitedItem.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      }
    })
  }

  syncOrientation() {
    const { store, orientation } = this.getParams()
    store.context.orientation = orientation
  }

  // Reset on its own: an explicit `focusItemOnOpen` can change one render before `open` does,
  // which must not discard the key the trigger just recorded.
  resetKey() {
    if (!this.getParams().open) {
      this.key = null
    }
  }

  syncFocusItemOnOpen() {
    const { open, focusItemOnOpen } = this.getParams()
    // Explicit values can change with the opening interaction. Keep an inferred 'auto' value
    // from the trigger event, but apply a boolean before the initial highlight is synchronized.
    if (!open || focusItemOnOpen !== 'auto') {
      this.focusItemOnOpen = focusItemOnOpen
    }
  }

  // Sync `selectedIndex` to be the `activeIndex` upon opening the floating
  // element. Also, reset `activeIndex` upon closing the floating element.
  syncSelectedIndex() {
    const { enabled, open, positionerElement, selectedIndex } = this.getParams()
    if (!enabled) {
      return
    }

    if (open && positionerElement) {
      this.index = selectedIndex ?? -1
      if (this.focusItemOnOpen && selectedIndex != null) {
        // Regardless of the pointer modality, we want to ensure the selected
        // item comes into view when the floating element is opened.
        this.forceScrollIntoView = true
        this.onNavigate()
      }
    } else if (this.previousMounted) {
      // Reset the active index when the list is no longer open and mounted (closing or
      // unmounting).
      this.index = -1
      this.onNavigate()
    }
  }

  // Sync `activeIndex` to be the focused item while the floating element is
  // open.
  syncActiveIndex() {
    const {
      enabled,
      open,
      positionerElement,
      activeIndex,
      selectedIndex,
      listRef,
      triggerOrientation,
      rtl,
      nested,
    } = this.getParams()

    if (!enabled) {
      return
    }
    if (!open) {
      this.forceSyncFocus = false
      return
    }
    if (!positionerElement) {
      return
    }

    if (activeIndex == null) {
      this.forceSyncFocus = false

      if (selectedIndex != null) {
        return
      }

      // Reset while the floating element was open (e.g. the list changed).
      if (this.previousMounted) {
        this.index = -1
        this.focusItem()
      }

      // Initial sync.
      if (
        (!this.previousOpen || !this.previousMounted) &&
        this.focusItemOnOpen &&
        (this.key != null || (this.focusItemOnOpen === true && this.key == null))
      ) {
        let runs = 0
        const waitForListPopulated = () => {
          if (listRef.current[0] == null) {
            // Avoid letting the browser paint if possible on the first try,
            // otherwise use rAF. Don't try more than twice, since something
            // is wrong otherwise.
            if (runs < 2) {
              const scheduler = runs
                ? (callback: () => void) => this.waitForListPopulatedFrame.request(callback)
                : queueMicrotask
              scheduler(waitForListPopulated)
            }
            runs += 1
          } else {
            // Initially focus the first non-disabled item. `disabledIndices` is deliberately
            // omitted here so attribute-disabled items (`disabled`/`aria-disabled`) are skipped
            // on open even when the consumer passes an empty `disabledIndices` array. Passing it
            // would regress that behavior (see mui/base-ui#2604).
            // The key came from the trigger, so it is read on the trigger's orientation.
            this.index =
              this.key == null ||
              isMainOrientationToEndKey(this.key, triggerOrientation, rtl) ||
              nested
                ? getMinListIndex(listRef)
                : getMaxListIndex(listRef)
            this.key = null
            this.onNavigate()
          }
        }

        waitForListPopulated()
      }
    } else if (!isIndexOutOfListBounds(listRef.current, activeIndex)) {
      this.index = activeIndex
      this.focusItem()
      this.forceScrollIntoView = false
    }
  }

  // Ensure the parent floating element has focus when a nested child closes
  // to allow arrow key navigation to work after the pointer leaves the child.
  restoreParentFocus() {
    const { enabled, positionerElement, tree, virtual, parentId, anchorElement } = this.getParams()
    if (!enabled || positionerElement || !tree || virtual || !this.previousMounted) {
      return
    }

    const nodes = tree.nodesRef.current
    const parent = nodes.find((node) => node.id === parentId)?.context?.elements.floating
    // `positionerElement` is null here (see the guard above), so resolve the owner document
    // from an in-DOM element for realm-safety (shadow DOM/iframes): the reference element, falling
    // back to the parent floating element when the reference is virtual (`anchorElement` is null).
    const activeEl = activeElement(ownerDocument(anchorElement ?? parent ?? null))
    const treeContainsActiveEl = nodes.some(
      (node) => node.context && contains(node.context.elements.floating, activeEl),
    )

    if (parent && !treeContainsActiveEl && this.isPointerModality) {
      parent.focus({ preventScroll: true })
    }
  }

  commitPrevious() {
    const { open, positionerElement } = this.getParams()
    this.previousOpen = open
    this.previousMounted = !!positionerElement
  }

  private syncCurrentTarget(event: any) {
    const { open, listRef, activeIndex } = this.getParams()
    if (!open) {
      return
    }

    const index = listRef.current.indexOf(event.currentTarget)
    if (index !== -1 && (this.index !== index || activeIndex !== index)) {
      this.index = index
      this.onNavigate(event)
    }
  }

  private getParentOrientation() {
    const { parentOrientation, tree, parentId } = this.getParams()
    return (
      parentOrientation ??
      tree?.nodesRef.current.find((node) => node.id === parentId)?.context?.rootStore.context
        .orientation
    )
  }

  private commonOnKeyDown(event: any) {
    const params = this.getParams()
    const { store, open, listRef, activeIndex, nested, orientation, rtl, disabledIndices } = params
    const { virtual, loopFocus, allowEscape, anchorElement, nestedReturnFocusRef } = params
    const navigateGrid = params.grid

    this.isPointerModality = false
    this.forceSyncFocus = true

    // When composing a character, Chrome fires ArrowDown twice. Firefox/Safari
    // don't appear to suffer from this. `event.isComposing` is avoided due to
    // Safari not supporting it properly (although it's not needed in the first
    // place for Safari, just avoiding any possible issues).
    if (event.which === 229) {
      return
    }

    // If the floating element is animating out, ignore navigation. Otherwise,
    // the `activeIndex` gets set to 0 despite not being open so the next time
    // the user ArrowDowns, the first item won't be focused.
    if (!open && event.currentTarget === this.getFloatingFocusElement()) {
      return
    }

    if (nested && isCrossOrientationCloseKey(event.key, orientation, rtl, navigateGrid != null)) {
      // If the nested list's close key is also the parent navigation key,
      // let the parent navigate. Otherwise, stop propagating the event.
      if (!isMainOrientationKey(event.key, this.getParentOrientation())) {
        stopEvent(event)
      }

      store.setOpen(false, createChangeEventDetails(REASONS.listNavigation, native(event)))

      const returnElement = nestedReturnFocusRef?.current ?? anchorElement
      if (isHTMLElement(returnElement)) {
        returnElement.focus()
      }

      return
    }

    // The consumer owns `activeIndex` and may decline a navigation this hook proposed, such as a
    // virtual list keeping its highlight when the reference is refocused. Declining produces no
    // re-render, so reconcile here: otherwise the cursor drifts from the rendered highlight and
    // this key moves from the wrong position.
    if (
      activeIndex != null &&
      activeIndex !== this.index &&
      !isIndexOutOfListBounds(listRef.current, activeIndex)
    ) {
      this.index = activeIndex
    }

    const currentIndex = this.index
    const minIndex = getMinListIndex(listRef, disabledIndices)
    const maxIndex = getMaxListIndex(listRef, disabledIndices)

    if (params.pageKeys && (event.key === 'PageUp' || event.key === 'PageDown')) {
      stopEvent(event)
      const target = getListboxTargetIndex({
        move: event.key === 'PageUp' ? 'pageUp' : 'pageDown',
        from: isIndexOutOfListBounds(listRef.current, currentIndex) ? -1 : currentIndex,
        count: listRef.current.length,
        isDisabled: (index) => isListIndexDisabled(listRef.current, index, disabledIndices),
        loop: false,
      })
      if (target != null && target !== this.index) {
        this.index = target
        this.onNavigate(event)
      }
      return
    }

    if (!isTypeableCombobox(anchorElement)) {
      if (event.key === 'Home') {
        stopEvent(event)
        this.index = minIndex
        this.onNavigate(event)
      }

      if (event.key === 'End') {
        stopEvent(event)
        this.index = maxIndex
        this.onNavigate(event)
      }
    }

    // Grid navigation is injected by grid-capable consumers so non-grid
    // consumers (menu, select) tree-shake the grid helpers out.
    if (navigateGrid != null) {
      const index = navigateGrid(
        event,
        this.index,
        listRef,
        orientation,
        loopFocus,
        rtl,
        disabledIndices,
        minIndex,
        maxIndex,
      )

      // The grid navigator returns the unchanged index for keys it does not handle, and
      // reporting that as a navigation would re-emit the current highlight on every keydown.
      if (index != null && index !== this.index) {
        this.index = index
        this.onNavigate(event)
      }

      if (orientation === 'both') {
        return
      }
    }

    if (isMainOrientationKey(event.key, orientation)) {
      stopEvent(event)

      // Reset the index if no item is focused. Focus can also rest on a container inside the
      // popup, such as a list that holds the `menu` role. Keys bubbling from a portaled nested
      // popup are not in this popup's DOM, so they navigate from the current index.
      const focusedElement = activeElement(event.currentTarget.ownerDocument)
      if (
        open &&
        !virtual &&
        contains(event.currentTarget, focusedElement) &&
        !listRef.current.some((item) => item != null && contains(item, focusedElement))
      ) {
        this.index = isMainOrientationToEndKey(event.key, orientation, rtl) ? minIndex : maxIndex
        this.onNavigate(event)
        // The boundary item may already be highlighted, so `activeIndex` won't change and the
        // effect that moves focus to the highlighted item won't run.
        if (activeIndex === this.index) {
          this.focusItem()
        }
        return
      }

      const { index, wrapped } = getNextListIndex(listRef.current, currentIndex, {
        decrement: !isMainOrientationToEndKey(event.key, orientation, rtl),
        loopFocus,
        allowEscape,
        disabledIndices,
        minIndex,
        maxIndex,
      })
      if (wrapped) {
        // Give time for virtualizers to update the listRef.
        this.forceSyncFocus = false
      }
      this.index = index

      this.onNavigate(event)
    }
  }

  readonly itemProps = {
    onFocus: (event: any) => {
      this.forceSyncFocus = true
      this.syncCurrentTarget(event)
    },
    onMouseMove: (event: any) => {
      if (isStationaryWebKitPointer(event)) {
        return
      }
      this.forceSyncFocus = true
      this.forceScrollIntoView = false
      if (this.getParams().focusItemOnHover) {
        this.syncCurrentTarget(event)
      }
    },
    onPointerLeave: (event: any) => {
      const { open, focusItemOnHover, listRef, resetOnPointerLeave, virtual } = this.getParams()
      if (!open || !this.isPointerModality || event.pointerType === 'touch') {
        return
      }

      this.forceSyncFocus = true

      const relatedTarget = event.relatedTarget as HTMLElement | null

      if (!focusItemOnHover || listRef.current.includes(relatedTarget)) {
        return
      }

      if (!resetOnPointerLeave) {
        return
      }

      this.cancelQueuedFocus?.()
      this.cancelQueuedFocus = null

      this.index = -1
      this.onNavigate(event)

      if (!virtual) {
        const floatingFocusEl = this.getFloatingFocusElement()
        const activeEl = activeElement(ownerDocument(floatingFocusEl))
        if (floatingFocusEl && contains(floatingFocusEl, activeEl)) {
          floatingFocusEl.focus({ preventScroll: true })
        }
      }
    },
  }

  readonly floatingProps = {
    onKeyDown: (event: any) => {
      const { open, virtual, store, nestedReturnFocusRef, anchorElement } = this.getParams()

      // Close submenu on Shift+Tab
      if (event.key === 'Tab' && event.shiftKey && open && !virtual) {
        // If the event originated from within a nested element (e.g., a Dialog opened from
        // within the menu), don't close the menu. The nested element has its own focus
        // management and should handle the Tab key.
        const target = getTarget(native(event)) as Element | null
        if (target && !contains(this.getFloatingFocusElement(), target)) {
          return
        }

        stopEvent(event)
        const details = createChangeEventDetails(REASONS.focusOut, native(event))
        store.setOpen(false, details)

        const returnElement = nestedReturnFocusRef?.current ?? anchorElement
        if (!details.isCanceled && isHTMLElement(returnElement)) {
          returnElement.focus()
        }

        return
      }

      this.commonOnKeyDown(event)
    },
    onPointerMove: (event: any) => {
      if (isStationaryWebKitPointer(event)) {
        return
      }
      this.isPointerModality = true
    },
  }

  private openOnNavigationKeyDown(event: any) {
    this.getParams().store.setOpen(
      true,
      createChangeEventDetails(REASONS.listNavigation, native(event), event.currentTarget),
    )
  }

  private checkVirtualMouse = (event: any) => {
    const { focusItemOnOpen, virtual } = this.getParams()
    if (focusItemOnOpen === 'auto' && isVirtualClick(native(event))) {
      this.focusItemOnOpen = !virtual
    }
  }

  private checkVirtualPointer = (event: any) => {
    const { focusItemOnOpen } = this.getParams()
    // `pointerdown` fires first, reset the state then perform the checks.
    this.focusItemOnOpen = focusItemOnOpen
    if (focusItemOnOpen === 'auto' && isVirtualPointerEvent(native(event))) {
      this.focusItemOnOpen = true
    }
  }

  readonly triggerProps = {
    onKeyDown: (event: any) => {
      const params = this.getParams()
      const { store, rtl, orientation, triggerOrientation, nested, virtual } = params
      const { openOnArrowKeyDown, selectedIndex, listRef, disabledIndices } = params

      // non-reactive open state (to prevent re-creation of the handler)
      const currentOpen = store.select('open')
      this.isPointerModality = false

      const isArrowKey = event.key.startsWith('Arrow')
      const isParentCrossOpenKey = isCrossOrientationOpenKey(
        event.key,
        this.getParentOrientation(),
        rtl,
      )
      const isMainKey = isMainOrientationKey(
        event.key,
        currentOpen ? orientation : triggerOrientation,
      )
      const isNavigationKey =
        (nested ? isParentCrossOpenKey : isMainKey) ||
        event.key === 'Enter' ||
        event.key.trim() === ''

      if (virtual && currentOpen && (!nested || isTypeableElement(event.currentTarget))) {
        this.commonOnKeyDown(event)
        return
      }

      // If a floating element should not open on arrow key down, avoid
      // setting `activeIndex` while it's closed.
      if (!currentOpen && !openOnArrowKeyDown && isArrowKey) {
        return
      }

      if (isNavigationKey) {
        const isParentMainKey = isMainOrientationKey(event.key, this.getParentOrientation())
        this.key = nested && isParentMainKey ? null : event.key
      }

      if (nested) {
        if (isParentCrossOpenKey) {
          stopEvent(event)

          if (currentOpen) {
            this.index = getMinListIndex(listRef, disabledIndices)
            this.onNavigate(event)
            if (virtual) {
              this.getFloatingFocusElement()?.focus()
            }
          } else {
            this.openOnNavigationKeyDown(event)
          }
        }

        return
      }

      if (isMainKey) {
        if (selectedIndex != null) {
          this.index = selectedIndex
        }

        stopEvent(event)

        if (!currentOpen && openOnArrowKeyDown) {
          this.openOnNavigationKeyDown(event)
        } else {
          this.commonOnKeyDown(event)
        }

        if (currentOpen) {
          this.onNavigate(event)
        }
      }
    },
    onFocus: (event: any) => {
      if (event.target !== event.currentTarget) {
        return
      }

      const { store, virtual } = this.getParams()
      if (store.select('open') && !virtual) {
        this.index = -1
        this.onNavigate(event)
      }
    },
    onPointerDown: this.checkVirtualPointer,
    onPointerEnter: this.checkVirtualPointer,
    onMouseDown: this.checkVirtualMouse,
    onClick: this.checkVirtualMouse,
  }
}

/** The virtual focus props of the floating and reference elements. */
export function getAriaActiveDescendantProps(
  virtual: boolean,
  open: boolean,
  id: string | undefined,
  activeIndex: number | null,
) {
  return virtual && open && activeIndex != null
    ? { 'aria-activedescendant': `${id}-${activeIndex}` }
    : undefined
}
