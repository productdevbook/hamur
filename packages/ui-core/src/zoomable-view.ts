import { formatCarouselLabel } from './carousel'
import { REASONS } from './events'
import type { ChangeEventDetails } from './events'
import { clampPanZoom } from './pan-zoom'
import type { PanZoomDirection, PanZoomPoint } from './pan-zoom'
import { mergeTagListLabels } from './tag-list'

/**
 * The pure decisions of ZoomableView: the defaults, the zoom of a step, how the box shares touches
 * with the page, and the texts. The maths of the pan and the keys are in `pan-zoom.ts`; the
 * listeners and the gestures are dom's.
 */

export type ZoomableViewWheelZoom = 'ctrl' | 'always' | 'never'
export type ZoomableViewDirection = PanZoomDirection
/** The content's offset in px from where it is fitted. */
export type ZoomableViewOffset = PanZoomPoint

export const ZOOMABLE_VIEW_DEFAULTS = {
  zoom: 1,
  minZoom: 1,
  maxZoom: 4,
  zoomStep: 0.5,
  wheelZoom: 'ctrl' as ZoomableViewWheelZoom,
  pinchZoom: true,
  doubleTapZoom: true,
  disabled: false,
}

export const ZOOMABLE_VIEW_ZOOM_REASONS = [
  REASONS.wheel,
  REASONS.pinch,
  REASONS.pointer,
  REASONS.keyboard,
  REASONS.triggerPress,
  REASONS.imperativeAction,
  REASONS.imageChange,
] as const

export type ZoomableViewZoomChangeReason = (typeof ZOOMABLE_VIEW_ZOOM_REASONS)[number]
export type ZoomableViewZoomChangeEventDetails = ChangeEventDetails<ZoomableViewZoomChangeReason>

export type ZoomableViewPanChangeReason =
  | ZoomableViewZoomChangeReason
  | typeof REASONS.drag
  | typeof REASONS.containerResize
  | typeof REASONS.none

export interface ZoomableViewPanChangeEventDetails {
  reason: ZoomableViewPanChangeReason
  event: Event
}

/** A press of a Pan button, as a fraction of the Viewport. */
export const ZOOMABLE_VIEW_PAN_STEP = 0.25

export const ZOOMABLE_VIEW_KEY_SHORTCUTS = '+ - 0'

/**
 * The texts, in English by default. `{percent}` is the zoom as a percentage. An empty
 * `zoomStatus` announces nothing, and empty `instructions` describe nothing.
 */
export interface ZoomableViewLabels {
  /** The Viewport's `aria-label` when it has no `aria-labelledby`. */
  viewport: string
  /** The Viewport's `aria-roledescription`. */
  roleDescription: string
  /** The Viewport's description. */
  instructions: string
  /** The `aria-label` of ZoomIn. */
  zoomIn: string
  /** The `aria-label` of ZoomOut. */
  zoomOut: string
  /** The `aria-label` of Reset. */
  reset: string
  /** The `aria-label` of a Pan button, by its direction. */
  panUp: string
  panDown: string
  panLeft: string
  panRight: string
  /** The text of Value. */
  value: string
  /** What is announced after a zoom by a key, a button, a double tap or an action. */
  zoomStatus: string
}

export const DEFAULT_ZOOMABLE_VIEW_LABELS: ZoomableViewLabels = {
  viewport: 'Picture',
  roleDescription: 'zoomable view',
  instructions:
    'Press plus and minus to zoom, zero to fit, and the arrow keys to pan while zoomed.',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  reset: 'Reset zoom',
  panUp: 'Pan up',
  panDown: 'Pan down',
  panLeft: 'Pan left',
  panRight: 'Pan right',
  value: '{percent}%',
  zoomStatus: '{percent}%',
}

/** `labels` over the English defaults; an `undefined` override is ignored, `''` is kept. */
export function getZoomableViewLabels(
  labels: Partial<ZoomableViewLabels> | undefined,
): ZoomableViewLabels {
  return mergeTagListLabels(DEFAULT_ZOOMABLE_VIEW_LABELS, labels)
}

/** The name of a Pan button. */
export function getZoomableViewPanLabel(
  labels: ZoomableViewLabels,
  direction: ZoomableViewDirection,
) {
  return { up: labels.panUp, down: labels.panDown, left: labels.panLeft, right: labels.panRight }[
    direction
  ]
}

/** `template` with the zoom as a percentage: "200%". */
export function getZoomableViewZoomText(template: string, zoom: number) {
  return formatCarouselLabel(template, { percent: Math.round(zoom * 100) })
}

/** The zoom one step in or out, inside its limits. */
export function getZoomableViewStepZoom(
  zoom: number,
  direction: 1 | -1,
  limits: { minZoom: number; maxZoom: number; zoomStep: number },
) {
  // Rounded, so ten steps of 0.1 are 1 and not 0.9999999999999999.
  const next = Number((zoom + direction * limits.zoomStep).toFixed(4))
  return clampPanZoom(next, limits.minZoom, limits.maxZoom)
}

export interface ZoomableViewTouchInput {
  zoomed: boolean
  pinchZoom: boolean
  doubleTapZoom: boolean
  disabled: boolean
}

/**
 * The Viewport's `touch-action`. Fitted, one finger scrolls the page; zoomed, it pans. The
 * browser keeps a pinch the component does not take, so the page can still be zoomed.
 */
export function getZoomableViewTouchAction(input: ZoomableViewTouchInput) {
  const { zoomed, pinchZoom, doubleTapZoom, disabled } = input
  if (disabled) {
    return undefined
  }
  if (zoomed) {
    return pinchZoom ? 'none' : 'pinch-zoom'
  }
  if (pinchZoom) {
    return 'pan-x pan-y'
  }
  return doubleTapZoom ? 'manipulation' : undefined
}
