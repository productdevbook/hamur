import type { Middleware, VirtualElement } from '@floating-ui/dom'
import { isElement } from '@floating-ui/utils/dom'
import { findLineIndex, getInlineReferenceRect, getLineRects } from '@hamur/ui-core'
import type { ClientRectsReference, InlineRectPoint } from '@hamur/ui-core'
import type { RefLike } from './types'

/** The hovered point and the trigger element whose rects produced it. */
export interface InlineRectCoords extends InlineRectPoint {
  /** The trigger element whose rects produced these coordinates. */
  element: Element
}

function getInlineRectCoords(
  element: Element,
  clientX: number,
  clientY: number,
): InlineRectCoords | undefined {
  const { lines } = getLineRects(element.getClientRects())

  if (lines.length < 2) {
    return undefined
  }

  const lineIndex = findLineIndex(lines, clientX, clientY)

  return {
    x: clientX,
    y: clientY,
    lineIndex: lineIndex === -1 ? undefined : lineIndex,
    element,
  }
}

function getContextElement(reference: Element | VirtualElement): Element | undefined {
  if ('contextElement' in reference && reference.contextElement) {
    return reference.contextElement
  }

  return isElement(reference) ? reference : undefined
}

/**
 * The handlers a trigger applies to track the hovered point: focus clears it, and enter and move
 * record it while the card is closed.
 */
export function getInlineRectTriggerHandlers(
  coordsRef: RefLike<InlineRectCoords | undefined>,
  isOpen: boolean,
) {
  function updateCoords(event: { currentTarget: Element; clientX: number; clientY: number }) {
    updateInlineRectCoords(coordsRef, event.currentTarget, event.clientX, event.clientY)
  }

  function updateCoordsIfClosed(event: {
    currentTarget: Element
    clientX: number
    clientY: number
  }) {
    if (!isOpen) {
      updateCoords(event)
    }
  }

  return {
    onFocus() {
      coordsRef.current = undefined
    },
    onMouseEnter: updateCoordsIfClosed,
    onMouseMove: updateCoordsIfClosed,
  }
}

export function updateInlineRectCoords(
  coordsRef: RefLike<InlineRectCoords | undefined>,
  element: Element,
  clientX: number,
  clientY: number,
) {
  const nextCoords = getInlineRectCoords(element, clientX, clientY)
  coordsRef.current = nextCoords
  return nextCoords
}

export function createInlineMiddleware(
  coordsRef: RefLike<InlineRectCoords | undefined>,
): Middleware {
  return {
    name: 'inline',
    async fn(state) {
      const reference = state.elements.reference

      if (
        typeof (reference as Partial<ClientRectsReference> | null)?.getClientRects !== 'function'
      ) {
        return {}
      }

      const contextElement = getContextElement(reference)
      const coords = coordsRef.current
      const currentCoords =
        coords?.element === reference || coords?.element === contextElement ? coords : undefined
      const rect = getInlineReferenceRect(
        reference as ClientRectsReference,
        state.placement,
        currentCoords,
      )

      if (!rect || typeof state.platform.getElementRects !== 'function') {
        return {}
      }

      const resetRects = await state.platform.getElementRects({
        reference: {
          contextElement,
          getBoundingClientRect() {
            return rect
          },
        },
        floating: state.elements.floating,
        strategy: state.strategy,
      })

      if (
        state.rects.reference.x === resetRects.reference.x &&
        state.rects.reference.y === resetRects.reference.y &&
        state.rects.reference.width === resetRects.reference.width &&
        state.rects.reference.height === resetRects.reference.height
      ) {
        return {}
      }

      return {
        reset: {
          rects: resetRects,
        },
      }
    },
  }
}
