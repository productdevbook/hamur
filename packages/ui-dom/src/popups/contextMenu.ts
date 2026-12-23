import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import { LONG_PRESS_DELAY, LongPressController } from '../long-press'
import type { LongPressDetails, LongPressEventLike, LongPressState } from '../long-press'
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

export const CONTEXT_MENU_LONG_PRESS_DELAY = LONG_PRESS_DELAY

/** The styles the trigger needs: iOS shows its own callout on a long press otherwise. */
export const CONTEXT_MENU_TRIGGER_STYLE = { WebkitTouchCallout: 'none' } as const

interface ContextMenuTriggerParams {
  context: ContextMenuRootContextValue
  disabled: boolean
  getTriggerElement(): Element | null
  /** Called when a touch or pen press starts, when it opens the menu, and when it ends. */
  onPressStateChange?: ((state: LongPressState) => void) | undefined
}

/**
 * The trigger of a context menu: a right click (`contextmenu`) or a long touch or pen press opens
 * the menu at the pointer, and releasing the mouse away from the menu after a long right press
 * closes it again. Handlers take native events or framework events wrapping them (`nativeEvent`).
 */
export class ContextMenuTriggerController {
  private readonly allowMouseUpTimeout = new Timeout()
  private allowMouseUp = false
  private mouseUpAbortController: AbortController | null = null
  private readonly longPress: LongPressController

  constructor(private readonly getParams: () => ContextMenuTriggerParams) {
    this.longPress = new LongPressController(() => ({
      element: this.getParams().getTriggerElement(),
      disabled: this.getParams().disabled,
      delay: CONTEXT_MENU_LONG_PRESS_DELAY,
      onPressStart: () => {
        this.getParams().context.allowMouseUpTriggerRef.current = false
        this.getParams().onPressStateChange?.('pressing')
      },
      onLongPress: this.handleLongPress,
      onPressEnd: () => this.getParams().onPressStateChange?.('idle'),
    }))
  }

  private handleLongPress = ({ x, y, event }: LongPressDetails) => {
    this.getParams().onPressStateChange?.('held')
    this.openFromTouch(x, y, event)
  }

  /** The mouse events a browser sends after a touch are no release of the right button. */
  private openFromTouch(x: number, y: number, event: MouseEvent) {
    this.mouseUpAbortController?.abort()
    this.allowMouseUpTimeout.clear()
    this.allowMouseUp = false
    this.openAt(x, y, 10, event)
  }

  private openAt(x: number, y: number, size: number, event: MouseEvent) {
    const { context } = this.getParams()

    context.initialCursorPointRef.current = { x, y }
    context.setAnchor({
      getBoundingClientRect() {
        return DOMRect.fromRect({ width: size, height: size, x, y })
      },
    })
    context.actionsRef.current?.setOpen(true, createChangeEventDetails(REASONS.triggerPress, event))
  }

  onContextMenu = (event: any) => {
    const { context, disabled, getTriggerElement } = this.getParams()
    if (disabled) {
      return
    }
    stopEvent(event)
    const nativeEvent: MouseEvent = event.nativeEvent ?? event
    if (this.longPress.ignoresContextMenu(nativeEvent)) {
      return
    }
    if ((nativeEvent as PointerEvent).pointerType === 'touch') {
      context.allowMouseUpTriggerRef.current = false
      this.openFromTouch(nativeEvent.clientX, nativeEvent.clientY, nativeEvent)
      return
    }
    context.allowMouseUpTriggerRef.current = true
    this.allowMouseUp = false
    this.openAt(nativeEvent.clientX, nativeEvent.clientY, 0, nativeEvent)
    this.allowMouseUpTimeout.start(CONTEXT_MENU_LONG_PRESS_DELAY, () => {
      this.allowMouseUp = true
    })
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

  onPointerDown = (event: LongPressEventLike) => {
    this.longPress.onPointerDown(event)
  }

  cancelLongPress = () => {
    this.longPress.cancel()
  }

  /** The trigger's handlers, merged before the consumer's props. */
  getProps() {
    return {
      onContextMenu: this.onContextMenu,
      onPointerDown: this.onPointerDown,
      style: CONTEXT_MENU_TRIGGER_STYLE,
    }
  }

  /**
   * Suppresses the browser's own menu over the trigger and the backdrops while enabled, and watches
   * for presses on the trigger that its content keeps.
   * @returns A function that removes the listeners.
   */
  connect() {
    const { getTriggerElement } = this.getParams()
    const element = getTriggerElement()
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
    const stopContextMenu = addEventListener(
      ownerDocument(element),
      'contextmenu',
      handleDocumentContextMenu,
    )
    // The press that wakes a sleeping root binds this trigger midway, at the latest on the document.
    const stopPointerDown = addEventListener(ownerWindow(element), 'pointerdown', (event) => {
      if (contains(element, getTarget(event) as Element | null)) {
        this.longPress.trackPointerDown(event)
      }
    })
    return () => {
      stopContextMenu()
      stopPointerDown()
    }
  }

  /** Aborts a pending press and mouseup listener when the trigger goes away before it fires. */
  dispose() {
    this.mouseUpAbortController?.abort()
    this.longPress.dispose()
    this.allowMouseUpTimeout.clear()
  }
}

/**
 * What a menu runtime adds for a ContextMenu (`createMenuRuntime`'s `contextMenu`): the root's
 * context, its preset and its triggers. A Menu's runtime never reaches it.
 */
export function createContextMenuRuntime(
  rootId: string,
  onAnchor: () => void,
  onPressStateChange: (state: LongPressState) => void,
) {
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
  const triggers = new Map<Element, ContextMenuTriggerController>()
  return {
    value,
    preset: contextMenuRuntimePreset,
    bindTrigger(element: Element, disabled: () => boolean) {
      const trigger = new ContextMenuTriggerController(() => ({
        context: value,
        disabled: disabled(),
        getTriggerElement: () => element,
        onPressStateChange,
      }))
      triggers.set(element, trigger)
      const stop = trigger.connect()
      return () => {
        stop()
        trigger.dispose()
        triggers.delete(element)
      }
    },
    cancelLongPress() {
      for (const trigger of triggers.values()) trigger.cancelLongPress()
    },
    triggerEvent(type: string, event: Event, element: Element) {
      const trigger = triggers.get(element)
      if (!trigger) return
      switch (type) {
        case 'contextmenu':
          trigger.onContextMenu(event)
          break
        case 'pointerdown':
          trigger.onPointerDown(event as PointerEvent)
          break
        default:
      }
    },
  }
}

export type ContextMenuRuntime = ReturnType<typeof createContextMenuRuntime>
