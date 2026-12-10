import {
  getNavigationMenuMutationBaseline,
  getNavigationMenuPlacement,
  NAVIGATION_MENU_DEFAULT_SIZE,
  parseNavigationMenuFixedSize,
} from '@hamur/ui-core'
import type { NavigationMenuSize } from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { contains } from '@hamur/ui-utils/shadowDom'
import { getCssDimensions } from './popups/cssDimensions'
import { getNodeChildren } from './popups/nodes'
import { Frame } from './popups/timeout'

/** The custom properties the popup and the positioner expose their fixed size through. */
export const NAVIGATION_MENU_POPUP_WIDTH = '--popup-width'
export const NAVIGATION_MENU_POPUP_HEIGHT = '--popup-height'
export const NAVIGATION_MENU_POSITIONER_WIDTH = '--positioner-width'
export const NAVIGATION_MENU_POSITIONER_HEIGHT = '--positioner-height'

const STARTING_STYLE_ATTRIBUTE = 'data-starting-style'

export function setSharedFixedSize(
  popupElement: HTMLElement,
  positionerElement: HTMLElement,
  width: number,
  height: number,
) {
  popupElement.style.setProperty(NAVIGATION_MENU_POPUP_WIDTH, `${width}px`)
  popupElement.style.setProperty(NAVIGATION_MENU_POPUP_HEIGHT, `${height}px`)
  positionerElement.style.setProperty(NAVIGATION_MENU_POSITIONER_WIDTH, `${width}px`)
  positionerElement.style.setProperty(NAVIGATION_MENU_POSITIONER_HEIGHT, `${height}px`)
}

export function setAutoSizes(element: HTMLElement) {
  element.style.setProperty(NAVIGATION_MENU_POPUP_WIDTH, 'auto')
  element.style.setProperty(NAVIGATION_MENU_POPUP_HEIGHT, 'auto')
}

export function clearFixedSizes(popup: HTMLElement, positioner: HTMLElement) {
  popup.style.removeProperty(NAVIGATION_MENU_POPUP_WIDTH)
  popup.style.removeProperty(NAVIGATION_MENU_POPUP_HEIGHT)
  positioner.style.removeProperty(NAVIGATION_MENU_POSITIONER_WIDTH)
  positioner.style.removeProperty(NAVIGATION_MENU_POSITIONER_HEIGHT)
}

/**
 * The last fixed positioner size, read from its custom properties rather than measured: during a
 * controlled close the popup can already be in its exit render and report 0 before the closing
 * transition gets a stable size to animate from.
 */
export function getPositionerFixedSize(positionerElement: HTMLElement): NavigationMenuSize | null {
  return parseNavigationMenuFixedSize(
    positionerElement.style.getPropertyValue(NAVIGATION_MENU_POSITIONER_WIDTH),
    positionerElement.style.getPropertyValue(NAVIGATION_MENU_POSITIONER_HEIGHT),
  )
}

interface Targets {
  currentTarget: HTMLElement | null
  relatedTarget: HTMLElement | null
}

interface OutsideParams {
  popupElement: HTMLElement | null
  rootElement: HTMLElement | null
  tree: { nodesRef: { current: any[] } } | null
  nodeId: string | undefined
}

/** Whether focus or the pointer moved out of the menu: its popup, its root and the open nested popups. */
export function isOutsideMenuEvent(
  { currentTarget, relatedTarget }: Targets,
  { popupElement, rootElement, tree, nodeId }: OutsideParams,
) {
  const nodeChildrenContains = tree
    ? getNodeChildren(tree.nodesRef.current, nodeId).some((node) =>
        contains(node.context?.elements.floating, relatedTarget),
      )
    : false

  if (!popupElement) {
    return !contains(rootElement, relatedTarget) && !nodeChildrenContains
  }

  return (
    !contains(popupElement, currentTarget) &&
    !contains(popupElement, relatedTarget) &&
    !contains(rootElement, relatedTarget) &&
    !nodeChildrenContains
  )
}

/** The context the safe polygon of a hover needs for a trigger and the popup it opens. */
export function getHandleCloseContext(
  anchorElement: Element,
  positionerElement: HTMLElement,
  nodeId: string | undefined,
) {
  return {
    placement: getNavigationMenuPlacement(
      anchorElement.getBoundingClientRect(),
      positionerElement.getBoundingClientRect(),
    ),
    elements: {
      domReference: anchorElement,
      floating: positionerElement,
    },
    nodeId,
  }
}

/** What the items share to cancel each other's pending auto-size reset. */
export interface NavigationMenuAutoSizeResetState {
  abortController: AbortController | null
  owner: unknown
}

export interface NavigationMenuSizeParams {
  /** The value of the item this controller belongs to. */
  itemValue: unknown
  /** Whether this item is the active one; read when a frame runs. */
  isActive: () => boolean
  /** Shared by the items, so a newly active one can cancel a stale reset of the previous one. */
  resetState: { current: NavigationMenuAutoSizeResetState }
  /** Runs the callback once the popup's animations finish, unless aborted. */
  runOnceAnimationsFinish: (callback: () => void, signal: AbortSignal) => void
}

/**
 * Keeps the shared popup and positioner sized while the active item changes or its content mutates:
 * measures the new content, sets fixed sizes so the size animates, and resets to `auto` once the
 * animations finish. One per trigger; the items share the pending-reset state.
 */
export class NavigationMenuSizeController {
  readonly mutationFrame = new Frame()
  readonly resizeFrame = new Frame()
  readonly sizeFrame = new Frame()

  prevSize: NavigationMenuSize = NAVIGATION_MENU_DEFAULT_SIZE
  skipAutoSizeSync = false

  constructor(private readonly getParams: () => NavigationMenuSizeParams) {}

  dispose = () => {
    this.mutationFrame.cancel()
    this.resizeFrame.cancel()
    this.sizeFrame.cancel()
  }

  /** Cancels the pending reset of this item, or of any item when forced. */
  cancelAutoSizeReset = (force = false) => {
    const { itemValue, resetState } = this.getParams()
    if (!force && resetState.current.owner !== itemValue) {
      return
    }

    resetState.current.abortController?.abort()
    resetState.current.abortController = null
    resetState.current.owner = null
  }

  /** Called when the item is no longer active. */
  deactivate() {
    this.mutationFrame.cancel()
    this.sizeFrame.cancel()
    this.cancelAutoSizeReset()
  }

  /** Called when the menu closes. */
  close() {
    this.mutationFrame.cancel()
    this.resizeFrame.cancel()
    this.sizeFrame.cancel()
    this.cancelAutoSizeReset(true)
    this.skipAutoSizeSync = false
  }

  private scheduleAutoSizeReset(popup: HTMLElement) {
    const { itemValue, resetState, runOnceAnimationsFinish } = this.getParams()
    this.cancelAutoSizeReset(true)

    const abortController = new AbortController()
    resetState.current.abortController = abortController
    resetState.current.owner = itemValue

    runOnceAnimationsFinish(() => {
      resetState.current.abortController = null
      resetState.current.owner = null
      setAutoSizes(popup)
    }, abortController.signal)
  }

  handleValueChange = (
    popup: HTMLElement,
    positioner: HTMLElement,
    currentWidth: number,
    currentHeight: number,
  ) => {
    this.cancelAutoSizeReset(true)

    clearFixedSizes(popup, positioner)

    const { width, height } = getCssDimensions(popup)
    const measuredWidth = width || this.prevSize.width
    const measuredHeight = height || this.prevSize.height

    if (currentHeight === 0 || currentWidth === 0) {
      currentWidth = measuredWidth
      currentHeight = measuredHeight
    }

    popup.style.setProperty(NAVIGATION_MENU_POPUP_WIDTH, `${currentWidth}px`)
    popup.style.setProperty(NAVIGATION_MENU_POPUP_HEIGHT, `${currentHeight}px`)
    positioner.style.setProperty(NAVIGATION_MENU_POSITIONER_WIDTH, `${measuredWidth}px`)
    positioner.style.setProperty(NAVIGATION_MENU_POSITIONER_HEIGHT, `${measuredHeight}px`)

    this.sizeFrame.request(() => {
      if (!this.getParams().isActive()) {
        return
      }

      popup.style.setProperty(NAVIGATION_MENU_POPUP_WIDTH, `${measuredWidth}px`)
      popup.style.setProperty(NAVIGATION_MENU_POPUP_HEIGHT, `${measuredHeight}px`)

      this.scheduleAutoSizeReset(popup)
    })
  }

  handleInterruptedMutationResize = (
    popup: HTMLElement,
    positioner: HTMLElement,
    currentWidth: number,
    currentHeight: number,
  ) => {
    this.sizeFrame.cancel()
    this.mutationFrame.cancel()
    this.cancelAutoSizeReset(true)

    if (currentWidth === 0 || currentHeight === 0) {
      return
    }

    setSharedFixedSize(popup, positioner, currentWidth, currentHeight)

    this.mutationFrame.request(() => {
      this.mutationFrame.request(() => {
        clearFixedSizes(popup, positioner)

        const { width, height } = getCssDimensions(popup)
        const measuredWidth = width || currentWidth
        const measuredHeight = height || currentHeight

        setSharedFixedSize(popup, positioner, currentWidth, currentHeight)

        this.sizeFrame.request(() => {
          if (!this.getParams().isActive()) {
            return
          }

          setSharedFixedSize(popup, positioner, measuredWidth, measuredHeight)
          this.scheduleAutoSizeReset(popup)
        })
      })
    })
  }

  /** Measures the content as it is now and fixes the positioner to it, leaving the popup `auto`. */
  syncCurrentSize = (popup: HTMLElement, positioner: HTMLElement) => {
    this.sizeFrame.cancel()
    this.cancelAutoSizeReset(true)

    clearFixedSizes(popup, positioner)

    const { width, height } = getCssDimensions(popup)

    if (width === 0 || height === 0) {
      return
    }

    this.prevSize = { width, height }
    setAutoSizes(popup)
    positioner.style.setProperty(NAVIGATION_MENU_POSITIONER_WIDTH, `${width}px`)
    positioner.style.setProperty(NAVIGATION_MENU_POSITIONER_HEIGHT, `${height}px`)
  }

  getMutationBaseline = (popup: HTMLElement) =>
    getNavigationMenuMutationBaseline({
      popupWidthVar: popup.style.getPropertyValue(NAVIGATION_MENU_POPUP_WIDTH),
      popupHeightVar: popup.style.getPropertyValue(NAVIGATION_MENU_POPUP_HEIGHT),
      offsetWidth: popup.offsetWidth,
      offsetHeight: popup.offsetHeight,
      previous: this.prevSize,
    })

  /** Remembers the popup's size as it changes. Returns the cleanup. */
  observePopupSize(popup: HTMLElement) {
    if (typeof ResizeObserver !== 'function') {
      return undefined
    }

    const resizeObserver = new ResizeObserver(() => {
      this.prevSize = { width: popup.offsetWidth, height: popup.offsetHeight }
    })

    resizeObserver.observe(popup)

    return () => {
      resizeObserver.disconnect()
    }
  }

  /** Measures the content again on a window resize while this item is active. Returns the cleanup. */
  connectWindowResize(popup: HTMLElement, positioner: HTMLElement) {
    const handleResize = () => {
      this.resizeFrame.cancel()
      this.resizeFrame.request(() => this.syncCurrentSize(popup, positioner))
    }

    const unsubscribe = addEventListener(ownerWindow(positioner), 'resize', handleResize)

    return () => {
      this.resizeFrame.cancel()
      unsubscribe()
    }
  }

  /**
   * Resizes the popup when the active content changes. `getTransitionStatus` tells whether the popup
   * is still starting. Returns the cleanup.
   */
  observeContentMutations(
    observedElement: HTMLElement,
    popup: HTMLElement,
    positioner: HTMLElement,
    getTransitionStatus: () => string | undefined,
  ) {
    if (typeof MutationObserver !== 'function') {
      return undefined
    }

    const mutationObserver = new MutationObserver(() => {
      if (getTransitionStatus() === 'starting' || popup.hasAttribute(STARTING_STYLE_ATTRIBUTE)) {
        this.syncCurrentSize(popup, positioner)
        return
      }

      const { size, syncPositioner } = this.getMutationBaseline(popup)

      if (syncPositioner) {
        this.handleInterruptedMutationResize(popup, positioner, size.width, size.height)
        return
      }

      this.handleValueChange(popup, positioner, size.width, size.height)
    })

    mutationObserver.observe(observedElement, {
      childList: true,
      subtree: true,
      characterData: true,
      // `keepMounted` submenu switches update dimensions by toggling hidden
      // content rather than inserting or removing content nodes.
      attributes: true,
      attributeFilter: ['hidden'],
    })

    return () => {
      mutationObserver.disconnect()
    }
  }
}
