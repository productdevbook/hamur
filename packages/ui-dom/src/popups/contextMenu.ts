import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import { stopEvent } from './event'
import { findRootOwnerId } from './menuTrigger'
import { contextMenuRuntimePreset } from './popupRuntimePresets'
import { Timeout } from './timeout'

type Ref<T> = { current: T }

/** A virtual element the menu positions against: the point of the press. */
export interface ContextMenuAnchor {
  getBoundingClientRect(): DOMRect
}

/** What `ContextMenu.Root` shares with its trigger and the menu below it. */
export interface ContextMenuRootContextValue {
  anchor: ContextMenuAnchor
  setAnchor(anchor: ContextMenuAnchor): void
  actionsRef: Ref<{ setOpen(open: boolean, eventDetails: any): void } | null>
  backdropRef: Ref<HTMLElement | null>
  internalBackdropRef: Ref<HTMLElement | null>
  positionerRef: Ref<HTMLElement | null>
  allowMouseUpTriggerRef: Ref<boolean>
  initialCursorPointRef: Ref<{ x: number; y: number } | null>
  rootId: string | undefined
}

/** The anchor before the first press: a zero-size rect at the origin. */
export function createInitialContextMenuAnchor(): ContextMenuAnchor {
  return {
    getBoundingClientRect() {
      return DOMRect.fromRect({ width: 0, height: 0, x: 0, y: 0 })
    },
  }
}

/** The refs of `ContextMenu.Root`, created once per root. */
export function createContextMenuRefs() {
  return {
    backdropRef: { current: null } as Ref<HTMLElement | null>,
    internalBackdropRef: { current: null } as Ref<HTMLElement | null>,
    actionsRef: { current: null } as ContextMenuRootContextValue['actionsRef'],
    positionerRef: { current: null } as Ref<HTMLElement | null>,
    allowMouseUpTriggerRef: { current: true } as Ref<boolean>,
    initialCursorPointRef: { current: null } as Ref<{ x: number; y: number } | null>,
  }
}

export const CONTEXT_MENU_LONG_PRESS_DELAY = 500
const TOUCH_MOVE_THRESHOLD = 10

/** The styles the trigger needs: iOS shows its own callout on a long press otherwise. */
export const CONTEXT_MENU_TRIGGER_STYLE = { WebkitTouchCallout: 'none' } as const

interface TouchEventLike {
  touches: ArrayLike<{ clientX: number; clientY: number }>
  stopPropagation(): void
}

interface ContextMenuTriggerParams {
  context: ContextMenuRootContextValue
  disabled: boolean
  getTriggerElement(): Element | null
}

/**
 * The trigger of a context menu: a right click (`contextmenu`) or a long touch press opens the
 * menu at the pointer, and releasing the mouse away from the menu after a long right press
 * closes it again. Handlers take native events or framework events wrapping them (`nativeEvent`).
 */
export class ContextMenuTriggerController {
  private readonly longPressTimeout = new Timeout()
  private readonly allowMouseUpTimeout = new Timeout()
  private allowMouseUp = false
  private touchPosition: { x: number; y: number } | null = null
  private mouseUpAbortController: AbortController | null = null

  constructor(private readonly getParams: () => ContextMenuTriggerParams) {}

  private handleLongPress(x: number, y: number, event: MouseEvent | TouchEvent) {
    const { context } = this.getParams()
    const isTouchEvent = event.type.startsWith('touch')

    context.initialCursorPointRef.current = { x, y }
    context.setAnchor({
      getBoundingClientRect() {
        return DOMRect.fromRect({
          width: isTouchEvent ? 10 : 0,
          height: isTouchEvent ? 10 : 0,
          x,
          y,
        })
      },
    })

    this.allowMouseUp = false
    context.actionsRef.current?.setOpen(true, createChangeEventDetails(REASONS.triggerPress, event))

    this.allowMouseUpTimeout.start(CONTEXT_MENU_LONG_PRESS_DELAY, () => {
      this.allowMouseUp = true
    })
  }

  onContextMenu = (event: any) => {
    const { context, disabled, getTriggerElement } = this.getParams()
    if (disabled) {
      return
    }
    context.allowMouseUpTriggerRef.current = true
    stopEvent(event)
    const nativeEvent: MouseEvent = event.nativeEvent ?? event
    this.handleLongPress(nativeEvent.clientX, nativeEvent.clientY, nativeEvent)
    const doc = ownerDocument(getTriggerElement())

    // Abort a listener from a previous press that never saw its mouseup, and scope this one to a
    // fresh controller so it is removed on dispose if the mouseup never arrives.
    this.mouseUpAbortController?.abort()
    const mouseUpAbortController = new AbortController()
    this.mouseUpAbortController = mouseUpAbortController
    doc.addEventListener(
      'mouseup',
      (mouseEvent) => {
        const current = this.getParams().context
        current.allowMouseUpTriggerRef.current = false

        if (!this.allowMouseUp) {
          return
        }

        this.allowMouseUpTimeout.clear()
        this.allowMouseUp = false

        const mouseUpTarget = getTarget(mouseEvent) as Element | null

        if (contains(current.positionerRef.current, mouseUpTarget)) {
          return
        }

        if (current.rootId && mouseUpTarget && findRootOwnerId(mouseUpTarget) === current.rootId) {
          return
        }

        current.actionsRef.current?.setOpen(
          false,
          createChangeEventDetails(REASONS.cancelOpen, mouseEvent),
        )
      },
      { once: true, signal: mouseUpAbortController.signal },
    )
  }

  cancelLongPress = () => {
    this.longPressTimeout.clear()
    this.touchPosition = null
  }

  onTouchStart = (event: TouchEventLike & { nativeEvent?: TouchEvent }) => {
    const { context, disabled } = this.getParams()
    if (disabled) {
      this.cancelLongPress()
      return
    }
    context.allowMouseUpTriggerRef.current = false
    if (event.touches.length !== 1) {
      this.cancelLongPress()
      return
    }

    event.stopPropagation()
    const touch = event.touches[0]
    const touchPosition = { x: touch.clientX, y: touch.clientY }
    this.touchPosition = touchPosition
    const nativeEvent = (event.nativeEvent ?? event) as TouchEvent
    this.longPressTimeout.start(CONTEXT_MENU_LONG_PRESS_DELAY, () => {
      this.handleLongPress(touchPosition.x, touchPosition.y, nativeEvent)
    })
  }

  onTouchMove = (event: TouchEventLike) => {
    if (event.touches.length !== 1) {
      this.cancelLongPress()
      return
    }

    if (this.longPressTimeout.isStarted() && this.touchPosition) {
      const touch = event.touches[0]
      const deltaX = Math.abs(touch.clientX - this.touchPosition.x)
      const deltaY = Math.abs(touch.clientY - this.touchPosition.y)

      if (deltaX > TOUCH_MOVE_THRESHOLD || deltaY > TOUCH_MOVE_THRESHOLD) {
        this.cancelLongPress()
      }
    }
  }

  /** The trigger's handlers, merged before the consumer's props. */
  getProps() {
    return {
      onContextMenu: this.onContextMenu,
      onTouchStart: this.onTouchStart,
      onTouchMove: this.onTouchMove,
      onTouchEnd: this.cancelLongPress,
      onTouchCancel: this.cancelLongPress,
      style: CONTEXT_MENU_TRIGGER_STYLE,
    }
  }

  /**
   * Suppresses the browser's own menu over the trigger and the backdrops while enabled.
   * @returns A function that removes the listener.
   */
  connectDocumentContextMenu() {
    const { getTriggerElement } = this.getParams()
    const handleDocumentContextMenu = (event: MouseEvent) => {
      const { context, disabled } = this.getParams()
      if (disabled) {
        return
      }
      const target = getTarget(event) as HTMLElement | null
      if (
        contains(getTriggerElement(), target) ||
        contains(context.internalBackdropRef.current, target) ||
        contains(context.backdropRef.current, target)
      ) {
        event.preventDefault()
      }
    }
    return addEventListener(
      ownerDocument(getTriggerElement()),
      'contextmenu',
      handleDocumentContextMenu,
    )
  }

  /** Aborts a pending mouseup listener when the trigger goes away before it fires. */
  dispose() {
    this.mouseUpAbortController?.abort()
    this.longPressTimeout.clear()
    this.allowMouseUpTimeout.clear()
  }
}

/**
 * What a menu runtime adds for a ContextMenu (`createMenuRuntime`'s `contextMenu`): the root's
 * context, its preset and its triggers. A Menu's runtime never reaches it.
 */
export function createContextMenuRuntime(rootId: string, onAnchor: () => void) {
  let anchor = createInitialContextMenuAnchor()
  const value: ContextMenuRootContextValue = {
    ...createContextMenuRefs(),
    get anchor() {
      return anchor
    },
    setAnchor(next) {
      anchor = next
      onAnchor()
    },
    rootId,
  }
  const triggers = new WeakMap<Element, ContextMenuTriggerController>()
  return {
    value,
    preset: contextMenuRuntimePreset,
    bindTrigger(element: Element, disabled: () => boolean) {
      const trigger = new ContextMenuTriggerController(() => ({
        context: value,
        disabled: disabled(),
        getTriggerElement: () => element,
      }))
      triggers.set(element, trigger)
      const stop = trigger.connectDocumentContextMenu()
      return () => {
        stop()
        trigger.dispose()
        triggers.delete(element)
      }
    },
    triggerEvent(type: string, event: Event, element: Element) {
      const trigger = triggers.get(element)
      if (!trigger) return
      switch (type) {
        case 'contextmenu':
          trigger.onContextMenu(event)
          break
        case 'touchstart':
          trigger.onTouchStart(event as never)
          break
        case 'touchmove':
          trigger.onTouchMove(event as never)
          break
        default:
          trigger.cancelLongPress()
      }
    },
  }
}

export type ContextMenuRuntime = ReturnType<typeof createContextMenuRuntime>
