import { EMPTY_OBJECT, NOOP } from '@hamur/ui-utils/empty'
import type { Dimensions } from '@floating-ui/utils'
import * as CommonPopupCssVars from './CommonPopupCssVars'
import * as CommonPositionerCssVars from './CommonPositionerCssVars'
import { getCssDimensions } from './cssDimensions'
import { Frame } from './timeout'

type Side = string

export interface PopupAutoResizeParams {
  /** Element to resize. */
  popupElement: HTMLElement | null
  /** Positioner element (parent of the popup). */
  positionerElement: HTMLElement | null
  /** Whether the popup is mounted. */
  mounted: boolean
  side: Side
  direction: 'ltr' | 'rtl'
  /** Fired immediately before measuring the dimensions of the new content. */
  onMeasureLayout?: (() => void) | undefined
  /**
   * Fired after the new dimensions have been measured. `previousDimensions` is `null` for the
   * first measurement.
   */
  onMeasureLayoutComplete?:
    | ((previousDimensions: Dimensions | null, newDimensions: Dimensions) => void)
    | undefined
}

/**
 * Allows the element to automatically resize based on its content while supporting animations.
 * Call `sync()` as an effect whenever the content, elements, `mounted`, side or direction change.
 */
export class PopupAutoResize {
  private committedDimensions: Dimensions | null = null
  private frame = new Frame()

  /**
   * @param runOnceAnimationsFinish Runs the callback once the popup's animations finish.
   */
  constructor(
    private getParams: () => PopupAutoResizeParams,
    private runOnceAnimationsFinish: (callback: () => void, signal: AbortSignal) => void,
  ) {}

  /** @returns A cleanup function for the effect. */
  sync(): (() => void) | undefined {
    const {
      popupElement,
      positionerElement,
      mounted,
      side,
      direction,
      onMeasureLayout,
      onMeasureLayoutComplete,
    } = this.getParams()

    // Reset the state when the popup is closed.
    if (!mounted) {
      this.committedDimensions = null
      return undefined
    }

    if (!popupElement || !positionerElement) {
      return undefined
    }

    const restoreAnchoringStyles = applyElementStyles(
      popupElement,
      getPopupAnchoringStyles(side, direction),
    )

    // Measure the rendered size to enable transitions:
    setPopupCssSize(popupElement, 'auto')

    const restorePopupPosition = overrideElementStyle(popupElement, 'position', 'static')
    const restorePopupTransform = overrideElementStyle(popupElement, 'transform', 'none')
    const restorePopupScale = overrideElementStyle(popupElement, 'scale', '1')
    const restorePositionerAvailableSize = applyElementStyles(positionerElement, {
      [CommonPositionerCssVars.availableWidth]: 'max-content',
      [CommonPositionerCssVars.availableHeight]: 'max-content',
    })

    function restoreMeasurementOverrides() {
      restorePopupPosition()
      restorePopupTransform()
      restorePositionerAvailableSize()
      restorePopupScale()
    }

    onMeasureLayout?.()

    // Initial render (for each time the popup opens).
    if (this.committedDimensions === null) {
      setPositionerCssSize(positionerElement, 'max-content')

      const dimensions = getCssDimensions(popupElement)

      this.committedDimensions = dimensions

      setPositionerCssSize(positionerElement, dimensions)
      restoreMeasurementOverrides()
      onMeasureLayoutComplete?.(null, dimensions)

      return restoreAnchoringStyles
    }

    // Subsequent renders while open (when `content` changes).
    setPositionerCssSize(positionerElement, 'max-content')

    const previousDimensions = this.committedDimensions
    const newDimensions = getCssDimensions(popupElement)

    // Commit immediately so future content changes have a stable previous size.
    this.committedDimensions = newDimensions

    setPopupCssSize(popupElement, previousDimensions)
    restoreMeasurementOverrides()
    onMeasureLayoutComplete?.(previousDimensions, newDimensions)

    setPositionerCssSize(positionerElement, newDimensions)

    const abortController = new AbortController()

    this.frame.request(() => {
      setPopupCssSize(popupElement, newDimensions)

      this.runOnceAnimationsFinish(() => {
        popupElement.style.setProperty(CommonPopupCssVars.popupWidth, 'auto')
        popupElement.style.setProperty(CommonPopupCssVars.popupHeight, 'auto')
      }, abortController.signal)
    })

    return () => {
      abortController.abort()
      this.frame.cancel()
      restoreAnchoringStyles()
    }
  }

  dispose() {
    this.frame.cancel()
  }
}

function getPopupAnchoringStyles(side: Side, direction: 'ltr' | 'rtl'): Record<string, string> {
  // Ensure popup size transitions correctly when anchored to `bottom` (side=top) or `right` (side=left).
  const isPhysicalTop = side === 'top'
  const isPhysicalLeft =
    side === 'left' || side === (direction === 'rtl' ? 'inline-end' : 'inline-start')

  if (!isPhysicalTop && !isPhysicalLeft) {
    return EMPTY_OBJECT as Record<string, string>
  }

  return {
    position: 'absolute',
    [isPhysicalTop ? 'bottom' : 'top']: '0',
    [isPhysicalLeft ? 'right' : 'left']: '0',
  }
}

function overrideElementStyle(element: HTMLElement, property: string, value: string) {
  const originalValue = element.style.getPropertyValue(property)
  element.style.setProperty(property, value)

  return () => {
    element.style.setProperty(property, originalValue)
  }
}

function applyElementStyles(element: HTMLElement, styles: Record<string, string>) {
  const restorers: Array<() => void> = []

  for (const [key, value] of Object.entries(styles)) {
    restorers.push(overrideElementStyle(element, key, value))
  }

  return restorers.length
    ? () => {
        restorers.forEach((restore) => restore())
      }
    : NOOP
}

function setPopupCssSize(popupElement: HTMLElement, size: Dimensions | 'auto') {
  const width = size === 'auto' ? 'auto' : `${size.width}px`
  const height = size === 'auto' ? 'auto' : `${size.height}px`
  popupElement.style.setProperty(CommonPopupCssVars.popupWidth, width)
  popupElement.style.setProperty(CommonPopupCssVars.popupHeight, height)
}

function setPositionerCssSize(positionerElement: HTMLElement, size: Dimensions | 'max-content') {
  const width = size === 'max-content' ? 'max-content' : `${size.width}px`
  const height = size === 'max-content' ? 'max-content' : `${size.height}px`
  positionerElement.style.setProperty(CommonPositionerCssVars.positionerWidth, width)
  positionerElement.style.setProperty(CommonPositionerCssVars.positionerHeight, height)
}
