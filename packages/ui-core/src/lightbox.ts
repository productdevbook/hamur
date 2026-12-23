import type { ImageLoadingStatus } from './avatar'
import { formatCarouselLabel } from './carousel'
import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { DEFAULT_SWIPE_THRESHOLD, SWIPE_FLICK_DISTANCE, SWIPE_FLICK_VELOCITY } from './swipe'

/**
 * The pure decisions of Lightbox, a component upstream does not have
 * (`docs/design/log/lightbox-research.md`, decision of 2026-12-12): the item, the window of slides,
 * Previous and Next, the keys, the swipe release, the `sizes` of a fitted image, the open
 * animation's origin and the texts. The listeners, the gestures and the timers are dom's.
 */

export interface LightboxItem {
  /** The image's URL; a fallback when `srcSet` is given. */
  src: string
  /** The image's text alternative; `''` for a decorative image. */
  alt: string
  srcSet?: string | undefined
  /** Written only when `width` and `height` are absent. */
  sizes?: string | undefined
  /** The image's own width in px: the computed `sizes` and the open animation need it. */
  width?: number | undefined
  height?: number | undefined
  /** The image the Thumbnails show and the Image shows while the full one loads. */
  thumbnail?: string | undefined
  /** `'image'` by default; any other value is rendered by the application. */
  type?: string | undefined
  /** Plain text the status reads after the image's name. */
  caption?: string | undefined
}

export type LightboxOrientation = 'horizontal' | 'vertical'
export type LightboxWheelZoom = 'ctrl' | 'always' | 'never'
export type LightboxDirection = 'next' | 'previous'
export type LightboxGesture = 'none' | 'swipe' | 'pan' | 'pinch' | 'dismiss'
export type LightboxImageStatus = ImageLoadingStatus

export type LightboxChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.previousPress
  | typeof REASONS.nextPress
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.swipe
  | typeof REASONS.wheel
  | typeof REASONS.autoplay
  | typeof REASONS.imperativeAction
  | typeof REASONS.missing
  | typeof REASONS.none

export type LightboxZoomChangeReason =
  | typeof REASONS.wheel
  | typeof REASONS.pinch
  | typeof REASONS.keyboard
  | typeof REASONS.triggerPress
  | typeof REASONS.pointer
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type LightboxPlayingChangeReason =
  | typeof REASONS.autoplayPress
  | typeof REASONS.autoplay
  | typeof REASONS.imperativeAction
  | typeof REASONS.reducedMotion
  | typeof REASONS.closePress
  | LightboxChangeReason
  | LightboxZoomChangeReason

export type LightboxChangeEventDetails = ChangeEventDetails<LightboxChangeReason>
export type LightboxZoomChangeEventDetails = ChangeEventDetails<LightboxZoomChangeReason>
export type LightboxPlayingChangeEventDetails = ChangeEventDetails<LightboxPlayingChangeReason>

export const LIGHTBOX_VALUE_REASONS = [
  REASONS.triggerPress,
  REASONS.previousPress,
  REASONS.nextPress,
  REASONS.itemPress,
  REASONS.keyboard,
  REASONS.swipe,
  REASONS.wheel,
  REASONS.autoplay,
  REASONS.imperativeAction,
  REASONS.missing,
  REASONS.none,
] as const

export const LIGHTBOX_ZOOM_REASONS = [
  REASONS.wheel,
  REASONS.pinch,
  REASONS.keyboard,
  REASONS.triggerPress,
  REASONS.pointer,
  REASONS.imperativeAction,
  REASONS.none,
] as const

export function createLightboxChangeDetails<Reason extends string>(
  reason: Reason,
  event?: Event,
  trigger?: Element,
): ChangeEventDetails<Reason> {
  return createChangeEventDetails(reason, event, trigger)
}

/** The Root's defaults. */
export const LIGHTBOX_DEFAULTS = {
  value: 0,
  loop: false,
  preload: 2,
  zoom: 1,
  minZoom: 1,
  maxZoom: 4,
  zoomStep: 0.5,
  wheelZoom: 'ctrl' as LightboxWheelZoom,
  pinchZoom: true,
  doubleTapZoom: true,
  swipe: true,
  swipeToClose: true,
  disablePointerDismissal: false,
  autoplayInterval: 5000,
  playing: false,
  orientation: 'horizontal' as LightboxOrientation,
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/**
 * The texts of Lightbox, English by default. `{index}` and `{count}` are 1-based numbers, `{name}`
 * the item's `alt` and `{percent}` the zoom as a percentage.
 */
export interface LightboxLabels {
  /** The Popup's `aria-label` when it has no Title. */
  dialog: string
  /** The `aria-label` of Previous. */
  previous: string
  /** The `aria-label` of Next. */
  next: string
  /** The `aria-label` of Close when it has no text. */
  close: string
  /** A Slide's `aria-roledescription`. */
  slide: string
  /** A Slide's `aria-label`. */
  slideName: string
  /** The text of Value. */
  value: string
  /** What the status says after a change of the item. */
  status: string
  /** The status of an item whose `alt` is empty. */
  statusNoName: string
  /** The `aria-label` of ZoomIn. */
  zoomIn: string
  /** The `aria-label` of ZoomOut. */
  zoomOut: string
  /** What the status says after a zoom step by a key or a button. */
  zoomStatus: string
  /** The `aria-label` of Thumbnails. */
  thumbnails: string
  /** The `aria-label` of a Thumbnail with no content that names it. */
  thumbnail: string
  /** The `aria-label` of AutoplayControl while the slideshow is stopped. */
  autoplayStart: string
  /** The `aria-label` of AutoplayControl while the slideshow runs. */
  autoplayStop: string
  /** The `aria-label` of FullscreenButton outside fullscreen. */
  fullscreenEnter: string
  /** The `aria-label` of FullscreenButton in fullscreen. */
  fullscreenExit: string
  /** The text a Slide shows when its image fails to load. */
  loadError: string
}

export const DEFAULT_LIGHTBOX_LABELS: LightboxLabels = {
  dialog: 'Image viewer',
  previous: 'Previous image',
  next: 'Next image',
  close: 'Close',
  slide: 'slide',
  slideName: '{index} of {count}',
  value: '{index} of {count}',
  status: 'Image {index} of {count}: {name}',
  statusNoName: 'Image {index} of {count}',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  zoomStatus: '{percent}%',
  thumbnails: 'Thumbnails',
  thumbnail: 'Show image {index}',
  autoplayStart: 'Start slideshow',
  autoplayStop: 'Stop slideshow',
  fullscreenEnter: 'Enter fullscreen',
  fullscreenExit: 'Exit fullscreen',
  loadError: 'The image could not be loaded',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getLightboxLabels(labels: Partial<LightboxLabels> | undefined): LightboxLabels {
  const result = { ...DEFAULT_LIGHTBOX_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof LightboxLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** A slide's name or the Value's text, "3 of 12", from a 0-based index. */
export function getLightboxPositionText(template: string, index: number, count: number) {
  return count > 0 ? formatCarouselLabel(template, { index: index + 1, count }) : ''
}

/** What the status says once the item at `index` is current: "Image 3 of 12: {alt}". */
export function getLightboxStatusText(
  labels: LightboxLabels,
  index: number,
  count: number,
  item: Pick<LightboxItem, 'alt'> | undefined,
) {
  if (count === 0) {
    return ''
  }
  const name = item?.alt?.trim() ?? ''
  return formatCarouselLabel(name ? labels.status : labels.statusNoName, {
    index: index + 1,
    count,
    name,
  })
}

/** What the status says after a zoom step: "200%". */
export function getLightboxZoomText(labels: LightboxLabels, zoom: number) {
  return formatCarouselLabel(labels.zoomStatus, { percent: Math.round(zoom * 100) })
}

export const LIGHTBOX_MISSING_ALT_WARNING =
  'Lightbox: an item has no `alt`, so a screen reader cannot say what the image shows ' +
  '(WCAG 1.1.1). Give every item an `alt` with a short description, or `alt: ""` when the ' +
  'caption already says it.'

/** Whether an item of the list lacks an `alt` (an `''` one is given). */
export function hasLightboxMissingAlt(items: readonly LightboxItem[]) {
  return items.some((item) => item.alt == null)
}

// ---------------------------------------------------------------------------------------------
// The window and the controls
// ---------------------------------------------------------------------------------------------

/** The value clamped to the items: 0 with none. */
export function clampLightboxValue(value: number, count: number) {
  if (count <= 0 || !Number.isFinite(value)) {
    return 0
  }
  return Math.min(count - 1, Math.max(0, Math.trunc(value)))
}

/**
 * Where the slide of `index` sits from the current one, in slides: negative before it. With `loop`
 * the shorter way round.
 */
export function getLightboxSlideOffset(index: number, value: number, count: number, loop: boolean) {
  const offset = index - value
  if (!loop || count < 3) {
    return offset
  }
  const wrapped = (((offset % count) + count) % count) as number
  return wrapped > count / 2 ? wrapped - count : wrapped
}

/**
 * The items rendered: those within `preload` of the current one (the shorter way round with
 * `loop`), in the order they sit.
 */
export function getLightboxWindow(value: number, count: number, preload: number, loop: boolean) {
  if (count <= 0) {
    return []
  }
  const current = clampLightboxValue(value, count)
  const reach = Math.max(0, Math.trunc(Number.isFinite(preload) ? preload : 0))
  const seen = new Set<number>()
  const result: number[] = []
  for (let offset = -reach; offset <= reach; offset += 1) {
    let index = current + offset
    if (loop) {
      index = ((index % count) + count) % count
    } else if (index < 0 || index >= count) {
      continue
    }
    if (!seen.has(index)) {
      seen.add(index)
      result.push(index)
    }
  }
  return result.sort(
    (a, b) =>
      getLightboxSlideOffset(a, current, count, loop) -
      getLightboxSlideOffset(b, current, count, loop),
  )
}

export type LightboxControl = 'previous' | 'next'

export const LIGHTBOX_CONTROL_REASONS = {
  previous: REASONS.previousPress,
  next: REASONS.nextPress,
} as const

/**
 * Where Previous and Next go: one item, wrapping with `loop`; disabled at the ends without it and
 * with fewer than two items.
 */
export function getLightboxControlState(
  control: LightboxControl,
  value: number,
  count: number,
  loop: boolean,
) {
  const current = clampLightboxValue(value, count)
  if (count < 2) {
    return { disabled: true, value: current }
  }
  let target = current + (control === 'next' ? 1 : -1)
  if (target < 0 || target >= count) {
    if (!loop) {
      return { disabled: true, value: current }
    }
    target = (target + count) % count
  }
  return { disabled: false, value: target }
}

/** Which way a change from `from` to `to` moves: the sign of the slide offset. */
export function getLightboxDirection(
  from: number,
  to: number,
  count: number,
  loop: boolean,
): LightboxDirection {
  return getLightboxSlideOffset(to, from, count, loop) < 0 ? 'previous' : 'next'
}

// ---------------------------------------------------------------------------------------------
// Zoom
// ---------------------------------------------------------------------------------------------

export function clampLightboxZoom(zoom: number, minZoom: number, maxZoom: number) {
  const min = Math.max(Number.MIN_VALUE, Number.isFinite(minZoom) ? minZoom : 1)
  const max = Math.max(min, Number.isFinite(maxZoom) ? maxZoom : min)
  if (!Number.isFinite(zoom)) {
    return min
  }
  return Math.min(max, Math.max(min, zoom))
}

/** The zoom a double tap or double click goes to: the image's own pixels when larger, at least 2. */
export function getLightboxDoubleTapZoom(
  naturalWidth: number,
  fittedWidth: number,
  maxZoom: number,
) {
  const own = fittedWidth > 0 && naturalWidth > 0 ? naturalWidth / fittedWidth : 0
  return Math.min(maxZoom, Math.max(2, own))
}

/**
 * The `sizes` of the current image: its fitted width times the zoom, in px, never below the
 * largest written for it, so a larger candidate loads on zoom and none is dropped. Without the
 * item's width and height, its `sizes` (or none).
 */
export function getLightboxSizes(
  item: Pick<LightboxItem, 'width' | 'height' | 'sizes'>,
  viewport: { width: number; height: number },
  zoom: number,
  largest = 0,
) {
  const { width, height } = item
  if (!(width! > 0) || !(height! > 0) || !(viewport.width > 0) || !(viewport.height > 0)) {
    return { width: largest, sizes: largest > 0 ? `${largest}px` : item.sizes }
  }
  const fitted = Math.min(viewport.width, (viewport.height * width!) / height!)
  const next = Math.max(largest, Math.ceil(fitted * Math.max(1, zoom)))
  return { width: next, sizes: `${next}px` }
}

// ---------------------------------------------------------------------------------------------
// The open and close animation
// ---------------------------------------------------------------------------------------------

export interface LightboxRect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * The transform and clip that lay the fitted image over the thumbnail, for the Image's
 * `--lightbox-origin-transform` and `--lightbox-origin-clip`. `element` is the Image's box, its
 * transform origin the centre; `fitted` the image's size inside it; `objectFit` the thumbnail's.
 */
export function getLightboxOrigin(
  thumb: LightboxRect,
  element: LightboxRect,
  fitted: { width: number; height: number },
  objectFit: string,
) {
  if (!(fitted.width > 0) || !(fitted.height > 0) || !(thumb.width > 0) || !(thumb.height > 0)) {
    return null
  }
  const scaleX = thumb.width / fitted.width
  const scaleY = thumb.height / fitted.height
  const scale = objectFit === 'cover' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY)
  const dx = thumb.x + thumb.width / 2 - (element.x + element.width / 2)
  const dy = thumb.y + thumb.height / 2 - (element.y + element.height / 2)
  const visibleWidth = Math.min(fitted.width, thumb.width / scale)
  const visibleHeight = Math.min(fitted.height, thumb.height / scale)
  const insetX = Math.max(0, (element.width - visibleWidth) / 2)
  const insetY = Math.max(0, (element.height - visibleHeight) / 2)
  const round = (value: number) => Math.round(value * 100) / 100
  return {
    transform: `translate(${round(dx)}px, ${round(dy)}px) scale(${round(scale * 10000) / 10000})`,
    clip: `inset(${round(insetY)}px ${round(insetX)}px)`,
  }
}

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

export type LightboxKeyAction =
  | { type: 'none' }
  | { type: 'navigate'; to: 'previous' | 'next' | 'first' | 'last' }
  | { type: 'pan'; x: number; y: number }
  | { type: 'pan-edge'; edge: 'left' | 'right' }
  | { type: 'zoom'; to: 'in' | 'out' | 'fit' }

export interface LightboxKeyInput {
  key: string
  shiftKey?: boolean | undefined
  altKey?: boolean | undefined
  ctrlKey?: boolean | undefined
  metaKey?: boolean | undefined
  zoomed: boolean
  orientation: LightboxOrientation
  rtl: boolean
  /**
   * Whether the key belongs to its target: a text field, a `contenteditable`, a range, a
   * `select`, a media player's controls, or an event already handled.
   */
  ignored: boolean
}

const NONE: LightboxKeyAction = { type: 'none' }
/** A pan step by a key, as a fraction of the Viewport. */
export const LIGHTBOX_PAN_STEP = 0.1

/**
 * What a key does on the Popup (6.6): at fit the arrows of the orientation and Home and End change
 * the item; zoomed the arrows pan and Home and End pan to an edge; `+ =` zoom in, `- _` zoom out,
 * `0` back to fit. A modifier other than Shift leaves the key to the browser.
 */
export function getLightboxKeyAction(input: LightboxKeyInput): LightboxKeyAction {
  if (input.ignored || input.altKey || input.ctrlKey || input.metaKey) {
    return NONE
  }
  const { key, zoomed, orientation, rtl } = input
  switch (key) {
    case '+':
    case '=':
      return { type: 'zoom', to: 'in' }
    case '-':
    case '_':
      return zoomed ? { type: 'zoom', to: 'out' } : NONE
    case '0':
      return zoomed ? { type: 'zoom', to: 'fit' } : NONE
    default:
      break
  }
  if (zoomed) {
    switch (key) {
      case 'ArrowLeft':
        return { type: 'pan', x: LIGHTBOX_PAN_STEP, y: 0 }
      case 'ArrowRight':
        return { type: 'pan', x: -LIGHTBOX_PAN_STEP, y: 0 }
      case 'ArrowUp':
        return { type: 'pan', x: 0, y: LIGHTBOX_PAN_STEP }
      case 'ArrowDown':
        return { type: 'pan', x: 0, y: -LIGHTBOX_PAN_STEP }
      case 'Home':
        return { type: 'pan-edge', edge: 'left' }
      case 'End':
        return { type: 'pan-edge', edge: 'right' }
      default:
        return NONE
    }
  }
  const horizontal = orientation === 'horizontal'
  const back = horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp'
  const forward = horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown'
  switch (key) {
    case back:
      return { type: 'navigate', to: 'previous' }
    case forward:
      return { type: 'navigate', to: 'next' }
    case 'Home':
      return { type: 'navigate', to: 'first' }
    case 'End':
      return { type: 'navigate', to: 'last' }
    default:
      return NONE
  }
}

// ---------------------------------------------------------------------------------------------
// Swipes
// ---------------------------------------------------------------------------------------------

/** The release velocity, in px/ms, that changes the item or closes whatever the distance. */
export const LIGHTBOX_SWIPE_VELOCITY = SWIPE_FLICK_VELOCITY

/**
 * Where a swipe along the axis ends: `1` the next item, `-1` the previous, `0` back. `delta` is
 * the finger's travel along the axis in the reading direction (negative toward the next item);
 * `velocity` the release velocity along it.
 */
export function getLightboxSwipeRelease(delta: number, velocity: number) {
  const fast = Math.abs(velocity) >= LIGHTBOX_SWIPE_VELOCITY
  if (fast && Math.sign(velocity) === Math.sign(delta) && Math.abs(delta) >= SWIPE_FLICK_DISTANCE) {
    return delta < 0 ? 1 : -1
  }
  if (
    Math.abs(delta) >= DEFAULT_SWIPE_THRESHOLD &&
    !(fast && Math.sign(velocity) !== Math.sign(delta))
  ) {
    return delta < 0 ? 1 : -1
  }
  return 0
}

/** Whether a swipe down closes: past the threshold or fast, and not moving back up at release. */
export function shouldLightboxSwipeClose(deltaY: number, velocityY: number) {
  if (deltaY <= 0) {
    return false
  }
  if (velocityY >= LIGHTBOX_SWIPE_VELOCITY) {
    return true
  }
  return deltaY >= DEFAULT_SWIPE_THRESHOLD && velocityY > -LIGHTBOX_SWIPE_VELOCITY
}

/** The swipe-down progress, 0 to 1, over a quarter of the Viewport's height. */
export function getLightboxDismissProgress(deltaY: number, height: number) {
  if (!(height > 0)) {
    return 0
  }
  return Math.min(1, Math.max(0, deltaY / (height / 4)))
}
