import { ownerDocument } from '@hamur/ui-utils/owner'
import type { Dimensions } from '@floating-ui/utils'
import * as CommonPopupCssVars from './CommonPopupCssVars'

export const activationDirectionAttribute = 'data-activation-direction'

export const popupViewportStateMapping = {
  activationDirection: (value: string | undefined) =>
    value ? { [activationDirectionAttribute]: value } : null,
}

export interface PopupViewportState {
  /** Direction from which the popup was activated, used for directional animations. */
  activationDirection: string | undefined
  /** Whether the viewport is currently transitioning between contents. */
  transitioning: boolean
}

export type Offset = {
  horizontal: number
  vertical: number
}

/**
 * Returns a string describing the provided offset.
 * It describes both the horizontal and vertical offset, separated by a space.
 */
export function getActivationDirection(offset: Offset | null): string | undefined {
  if (!offset) {
    return undefined
  }

  return `${getValueWithTolerance(offset.horizontal, 5, 'right', 'left')} ${getValueWithTolerance(offset.vertical, 5, 'down', 'up')}`
}

/**
 * Returns a label describing the value (positive/negative) treating values within tolerance as
 * zero.
 */
function getValueWithTolerance(
  value: number,
  tolerance: number,
  positiveLabel: string,
  negativeLabel: string,
) {
  if (value > tolerance) {
    return positiveLabel
  }

  if (value < -tolerance) {
    return negativeLabel
  }

  return ''
}

/** Calculates the relative position between centers of two elements. */
export function calculateRelativePosition(from: Element, to: Element): Offset {
  const fromRect = from.getBoundingClientRect()
  const toRect = to.getBoundingClientRect()

  const fromCenter = {
    x: fromRect.left + fromRect.width / 2,
    y: fromRect.top + fromRect.height / 2,
  }
  const toCenter = {
    x: toRect.left + toRect.width / 2,
    y: toRect.top + toRect.height / 2,
  }

  return {
    horizontal: toCenter.x - fromCenter.x,
    vertical: toCenter.y - fromCenter.y,
  }
}

/**
 * Captures a clone of the current content DOM subtree. A previous framework node may be stateful,
 * so the viewport keeps DOM clones for visual continuity.
 */
export function captureViewportContent(source: HTMLElement): HTMLElement {
  const wrapper = ownerDocument(source).createElement('div')
  for (const child of Array.from(source.childNodes)) {
    wrapper.appendChild(child.cloneNode(true))
  }
  return wrapper
}

/** Whether a change of the active trigger starts a transition between contents. */
export function shouldStartViewportTransition(input: {
  open: boolean
  activeTrigger: Element | null
  previousActiveTrigger: Element | null
  lastHandledTrigger: Element | null
  hasCapturedContent: boolean
}) {
  const { open, activeTrigger, previousActiveTrigger, lastHandledTrigger, hasCapturedContent } =
    input
  // `previousActiveTrigger` keeps the last open trigger while closed, so a trigger that remounts
  // while the popup is closed must not start a transition.
  return Boolean(
    open &&
    activeTrigger &&
    previousActiveTrigger &&
    activeTrigger !== previousActiveTrigger &&
    lastHandledTrigger !== activeTrigger &&
    hasCapturedContent,
  )
}

/** Hides the previous content and stops the current from animating while the size is measured. */
export function startViewportMeasure(
  current: HTMLElement | null | undefined,
  previous: HTMLElement | null | undefined,
) {
  current?.style.setProperty('animation', 'none')
  current?.style.setProperty('transition', 'none')

  previous?.style.setProperty('display', 'none')
}

export function endViewportMeasure(
  current: HTMLElement | null | undefined,
  previous: HTMLElement | null | undefined,
) {
  current?.style.removeProperty('animation')
  current?.style.removeProperty('transition')

  previous?.style.removeProperty('display')
}

/** The styles of the container that holds the previous content. */
export function getPreviousContainerStyle(
  previousContentDimensions: Dimensions | { width: number; height: number } | null,
): Record<string, string> {
  return {
    ...(previousContentDimensions
      ? {
          [CommonPopupCssVars.popupWidth]: `${previousContentDimensions.width}px`,
          [CommonPopupCssVars.popupHeight]: `${previousContentDimensions.height}px`,
        }
      : null),
    position: 'absolute',
  }
}

/**
 * Decides when the current content remounts: immediately on a trigger switch, and once more if the
 * payload arrives on a later render, to avoid reusing the old DOM (such as an `<img>`).
 */
export class PopupContentKey {
  private previousActiveTriggerId: string | null
  private previousPayload: unknown
  private pendingPayloadUpdate = false

  constructor(activeTriggerId: string | null, payload: unknown) {
    this.previousActiveTriggerId = activeTriggerId
    this.previousPayload = payload
  }

  /** Compares against the last committed values. @returns Whether to remount the content. */
  update(activeTriggerId: string | null, payload: unknown): boolean {
    const triggerIdChanged = activeTriggerId !== this.previousActiveTriggerId
    const payloadChanged = payload !== this.previousPayload
    let remount = false

    if (triggerIdChanged) {
      // Remount immediately on trigger change; remember if payload hasn't caught up yet.
      remount = true
      this.pendingPayloadUpdate = !payloadChanged
    } else if (this.pendingPayloadUpdate && payloadChanged) {
      // Payload arrived a render later, so remount once more.
      remount = true
      this.pendingPayloadUpdate = false
    }

    this.previousActiveTriggerId = activeTriggerId
    this.previousPayload = payload
    return remount
  }

  static getKey(activeTriggerId: string | null, counter: number) {
    return `${activeTriggerId ?? 'current'}-${counter}`
  }
}
