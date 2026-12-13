import { For, createComponent, merge, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getLightboxLabels, getLightboxPositionText } from '@hamur/ui-core'
import type {
  ImageLoadingStatus,
  LightboxChangeEventDetails,
  LightboxDirection,
  LightboxItem,
  LightboxLabels,
  LightboxOrientation,
  LightboxPlayingChangeEventDetails,
  LightboxWheelZoom,
  LightboxZoomChangeEventDetails,
} from '@hamur/ui-core'
import {
  getLightboxRenderedItems,
  lightboxPrimitive,
  lightboxTags,
  parseLightboxRenderedItems,
} from '@hamur/ui-dom/lightbox'
import type { LightboxHandle, LightboxRootActions } from '@hamur/ui-dom/lightbox'
import type { DialogChangeEventDetails } from '../dialog/context'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { popupParts } from '../internals/primitive-popup'

export {
  createLightboxHandle as createHandle,
  LightboxHandle as Handle,
} from '@hamur/ui-dom/lightbox'

const parts = popupParts(lightboxPrimitive, lightboxTags, 'Lightbox')
const useLightboxInstance = () => useRootInstance(lightboxPrimitive, 'Lightbox')

const selectItems = (_: unknown, options: { items: readonly LightboxItem[] }) => options.items
const selectValue = (state: { value: number }, options: { items: readonly LightboxItem[] }) =>
  Math.min(Math.max(0, Math.trunc(state.value) || 0), Math.max(0, options.items.length - 1))
const selectLabels = (_: unknown, options: { labels?: Partial<LightboxLabels> }) => options.labels

/**
 * Groups all parts of the lightbox: a modal viewer of a collection of images, opened from a
 * Trigger at an index. Doesn't render its own HTML element.
 */
export function Root(props: LightboxRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}
/** A button that opens the lightbox at its `index`. Renders a `<button>` element. */
export function Trigger(props: LightboxTriggerProps): JSX.Element {
  return createComponent(parts.Trigger, props as never)
}
/** A portal element that moves the popup to `<body>`. Renders a `<div>` element. */
export function Portal(props: LightboxPortalProps): JSX.Element {
  return createComponent(parts.Portal, props as never)
}
/** An overlay displayed beneath the popup. Renders a `<div>` element. */
export function Backdrop(props: LightboxBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}
/**
 * The viewer: a modal dialog holding the controls, the Viewport and the Thumbnails.
 * Renders a `<div>` element.
 */
export function Popup(props: LightboxPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}
/** A heading that labels the viewer. Renders an `<h2>` element. */
export function Title(props: LightboxTitleProps): JSX.Element {
  return createComponent(parts.Title, props as never)
}
/** A button that closes the viewer. Renders a `<button>` element. */
export function Close(props: LightboxCloseProps): JSX.Element {
  return createComponent(parts.Close, props as never)
}
/** Shows the previous item. Renders a `<button>` element. */
export function Previous(props: LightboxControlProps): JSX.Element {
  return createComponent(parts.Previous, props as never)
}
/** Shows the next item. Renders a `<button>` element. */
export function Next(props: LightboxControlProps): JSX.Element {
  return createComponent(parts.Next, props as never)
}
/** Zooms the current image in. Renders a `<button>` element. */
export function ZoomIn(props: LightboxControlProps): JSX.Element {
  return createComponent(parts.ZoomIn, props as never)
}
/** Zooms the current image out. Renders a `<button>` element. */
export function ZoomOut(props: LightboxControlProps): JSX.Element {
  return createComponent(parts.ZoomOut, props as never)
}
/** Starts and stops the slideshow. Renders a `<button>` element. */
export function AutoplayControl(props: LightboxControlProps): JSX.Element {
  return createComponent(parts.AutoplayControl, props as never)
}
/** Puts the viewer in fullscreen and back. Renders a `<button>` element. */
export function FullscreenButton(props: LightboxControlProps): JSX.Element {
  return createComponent(parts.FullscreenButton, props as never)
}
/** A slide: a group named "3 of 12", inert unless current. Renders a `<div>` element. */
export function Slide(props: LightboxSlideProps): JSX.Element {
  return createComponent(parts.Slide, props as never)
}
/** The item's image. Renders an `<img>` element. */
export function Image(props: LightboxImageProps): JSX.Element {
  return createComponent(parts.Image, props as never)
}
/** The item's caption: the Image's description. Renders a `<div>` element. */
export function Caption(props: LightboxCaptionProps): JSX.Element {
  return createComponent(parts.Caption, props as never)
}
/** A toolbar of thumbnails. Renders a `<div>` element. */
export function Thumbnails(props: LightboxThumbnailsProps): JSX.Element {
  return createComponent(parts.Thumbnails, props as never)
}
/** Shows the item of its `index`. Renders a `<button>` element. */
export function Thumbnail(props: LightboxThumbnailProps): JSX.Element {
  return createComponent(parts.Thumbnail, props as never)
}

/**
 * The stage: it takes the gestures and renders the slides of the items around the current one.
 * Renders a `<div>` element.
 */
export function Viewport(props: LightboxViewportProps): JSX.Element {
  const instance = useLightboxInstance()
  const window = useSelect(instance, getLightboxRenderedItems)
  const items = useSelect(instance, selectItems)
  // A function child that takes an item renders the slide of each item the Viewport keeps.
  const own = merge(props, {
    get children() {
      const child = props.children
      if (typeof child !== 'function' || child.length === 0) return child
      const render = child as (item: LightboxItem, index: number) => JSX.Element
      return (
        <For each={parseLightboxRenderedItems(window())} keyed={(index: number) => index}>
          {(index: Accessor<number>) => {
            const at = untrack(index)
            return untrack(() => render(items()[at], at))
          }}
        </For>
      )
    },
  })
  return usePart(instance, 'viewport', own as UsePartProps, 'div')
}

/** The position of the item shown as text, "3 of 12". Renders a `<span>` element. */
export function Value(props: LightboxValueProps): JSX.Element {
  const instance = useLightboxInstance()
  const value = useSelect(instance, selectValue)
  const items = useSelect(instance, selectItems)
  const labels = useSelect(instance, selectLabels)
  const own = merge(props, {
    get children() {
      const child = props.children
      if (typeof child !== 'function' && child !== undefined) return child
      return typeof child === 'function'
        ? (child as (state: LightboxValueState) => JSX.Element)({
            value: value(),
            count: items().length,
          })
        : getLightboxPositionText(getLightboxLabels(labels()).value, value(), items().length)
    },
  })
  return usePart(instance, 'value', own as UsePartProps, 'span')
}

export interface LightboxRootProps<Item extends LightboxItem = LightboxItem> {
  /** The images and videos of the viewer. Each needs an `alt` (`''` for a decorative one). */
  items: readonly Item[]
  /** Whether the viewer is currently open. */
  open?: boolean | undefined
  /**
   * Whether the viewer is initially open.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /** Event handler called when the viewer is opened or closed. */
  onOpenChange?: ((open: boolean, details: DialogChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the viewer is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** The index of the item shown, 0-based. Use when controlled. */
  value?: number | undefined
  /**
   * The index of the item shown when the component is initially rendered. Use when uncontrolled.
   * @default 0
   */
  defaultValue?: number | undefined
  /** Event handler called when the item shown changes. */
  onValueChange?: ((value: number, details: LightboxChangeEventDetails) => void) | undefined
  /** Event handler called after the item shown has changed and the viewer is settled. */
  onValueChangeComplete?: ((value: number) => void) | undefined
  /**
   * Whether Previous and Next go round from the last item to the first and back.
   * @default false
   */
  loop?: boolean | undefined
  /**
   * How many items on each side of the current one the Viewport renders and loads.
   * @default 2
   */
  preload?: number | undefined
  /** The zoom of the current image, 1 being fitted. Use when controlled. */
  zoom?: number | undefined
  /**
   * The zoom when the component is initially rendered. Use when uncontrolled.
   * @default 1
   */
  defaultZoom?: number | undefined
  /** Event handler called when the zoom changes. */
  onZoomChange?: ((zoom: number, details: LightboxZoomChangeEventDetails) => void) | undefined
  /**
   * The smallest zoom.
   * @default 1
   */
  minZoom?: number | undefined
  /**
   * The largest zoom.
   * @default 4
   */
  maxZoom?: number | undefined
  /**
   * How much ZoomIn, ZoomOut and the keys change the zoom.
   * @default 0.5
   */
  zoomStep?: number | undefined
  /**
   * When the wheel zooms: with Ctrl or Cmd held, always, or never.
   * @default 'ctrl'
   */
  wheelZoom?: LightboxWheelZoom | undefined
  /**
   * Whether a two-finger pinch zooms the image.
   * @default true
   */
  pinchZoom?: boolean | undefined
  /**
   * Whether a double tap or double click zooms in at the point, and back to fit.
   * @default true
   */
  doubleTapZoom?: boolean | undefined
  /**
   * Whether a swipe along the orientation changes the item.
   * @default true
   */
  swipe?: boolean | undefined
  /**
   * Whether a swipe down closes the viewer.
   * @default true
   */
  swipeToClose?: boolean | undefined
  /**
   * Whether a click on the Viewport outside the image does not close the viewer.
   * @default false
   */
  disablePointerDismissal?: boolean | undefined
  /** Whether the slideshow runs. Use when controlled. */
  playing?: boolean | undefined
  /**
   * Whether the slideshow runs when the component is initially rendered. Use when uncontrolled.
   * @default false
   */
  defaultPlaying?: boolean | undefined
  /** Event handler called when the slideshow starts or stops. */
  onPlayingChange?:
    | ((playing: boolean, details: LightboxPlayingChangeEventDetails) => void)
    | undefined
  /**
   * The time each item shows during the slideshow, in milliseconds.
   * @default 5000
   */
  autoplayInterval?: number | undefined
  /**
   * The axis the items move on and the arrow keys follow.
   * @default 'horizontal'
   */
  orientation?: LightboxOrientation | undefined
  /** The text the parts write: names of the controls and the dialog, and the announcements. */
  labels?: Partial<LightboxLabels> | undefined
  /** A ref to imperative actions. */
  actionsRef?: { current: LightboxRootActions | null } | undefined
  /** A handle to associate the viewer with detached triggers. */
  handle?: LightboxHandle | undefined
  /** ID of the trigger that the viewer is associated with. */
  triggerId?: string | null | undefined
  /** ID of the trigger that the viewer is associated with when initially open. */
  defaultTriggerId?: string | null | undefined
  children?: JSX.Element
}

export interface LightboxTriggerState {
  /** Whether the trigger is currently disabled. */
  disabled: boolean
  /** Whether the viewer is currently open and was opened by this trigger. */
  open: boolean
}
export interface LightboxTriggerProps extends PartProps<LightboxTriggerState> {
  /**
   * The index of the item the trigger opens.
   * @default 0
   */
  index?: number | undefined
  /** A handle to associate the trigger with a viewer. */
  handle?: LightboxHandle | undefined
  /** ID of the trigger. */
  id?: string | undefined
  /**
   * Whether the trigger ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}
export interface LightboxPortalProps extends PartProps<{}> {
  /**
   * Whether to keep the portal mounted in the DOM while the popup is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
  /** A parent element to render the portal element into. */
  container?: Element | ShadowRoot | null | undefined
  [attribute: string]: any
}
export interface LightboxBackdropState {
  /** Whether the viewer is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
}
export interface LightboxBackdropProps extends PartProps<LightboxBackdropState> {
  /**
   * Whether the backdrop is forced to render even when nested.
   * @default false
   */
  forceRender?: boolean | undefined
  [attribute: string]: any
}
export interface LightboxPopupState {
  /** Whether the viewer is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
  /** Whether the viewer is nested within a parent dialog. */
  nested: boolean
  /** Whether the viewer has nested dialogs open. */
  nestedDialogOpen: boolean
  /** Whether the current image is zoomed in. */
  zoomed: boolean
  /** Whether a swipe between items is in progress. */
  swiping: boolean
  /** Whether a swipe down to close is in progress. */
  dismissing: boolean
  /** Whether the slideshow runs. */
  playing: boolean
  /** Whether the viewer is fullscreen. */
  fullscreen: boolean
}
export interface LightboxPopupProps extends PartProps<LightboxPopupState> {
  /** Determines the element to focus when the viewer is opened. By default the Popup itself. */
  initialFocus?: unknown
  /**
   * Determines the element to focus when the viewer is closed. By default the Trigger of the item
   * shown.
   */
  finalFocus?: unknown
  [attribute: string]: any
}
export interface LightboxTitleProps extends PartProps<{}> {
  [attribute: string]: any
}
export interface LightboxCloseState {
  /** Whether the button is currently disabled. */
  disabled: boolean
}
export interface LightboxCloseProps extends PartProps<LightboxCloseState> {
  /**
   * Whether the button ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}
export interface LightboxControlState {
  /** Whether the control cannot be used. */
  disabled: boolean
}
export interface LightboxControlProps extends PartProps<LightboxControlState> {
  /**
   * Whether the button ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the button stays focusable while disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}
export interface LightboxViewportState {
  /** Whether the current image is zoomed in. */
  zoomed: boolean
  /** Whether a swipe between items is in progress. */
  swiping: boolean
  /** The axis the items move on. */
  orientation: LightboxOrientation
}
export interface LightboxViewportProps extends Omit<PartProps<LightboxViewportState>, 'children'> {
  /**
   * The slides, or a function that renders the slide of each item the Viewport keeps.
   */
  children?: JSX.Element | ((item: LightboxItem, index: number) => JSX.Element)
  [attribute: string]: any
}
export interface LightboxValueState {
  /** The index of the item shown, 0-based. */
  value: number
  /** The number of items. */
  count: number
}
export interface LightboxValueProps extends Omit<PartProps<LightboxValueState>, 'children'> {
  /** The text, or a function of the index shown and the count. */
  children?: JSX.Element | ((state: LightboxValueState) => JSX.Element)
  [attribute: string]: any
}
export interface LightboxSlideState {
  /** The item's index. */
  index: number
  /** Whether the item is the one shown. */
  current: boolean
  /** The way the viewer last moved. */
  direction: LightboxDirection | null
  /** The loading status of the item's image. */
  status: ImageLoadingStatus
}
export interface LightboxSlideProps extends PartProps<LightboxSlideState> {
  /** The index of the item the slide shows. */
  index: number
  [attribute: string]: any
}
export interface LightboxImageState {
  /** The item's index. */
  index: number
  /** The loading status of the image. */
  status: ImageLoadingStatus
  /** Whether the image is zoomed in. */
  zoomed: boolean
}
export interface LightboxImageProps extends PartProps<LightboxImageState> {
  /** The index of the item the image shows. */
  index: number
  [attribute: string]: any
}
export interface LightboxCaptionProps extends PartProps<{ index: number }> {
  /** The index of the item the caption describes. */
  index: number
  [attribute: string]: any
}
export interface LightboxThumbnailsProps extends PartProps<{ orientation: LightboxOrientation }> {
  [attribute: string]: any
}
export interface LightboxThumbnailState {
  /** The item's index. */
  index: number
  /** Whether the item is the one shown. */
  current: boolean
}
export interface LightboxThumbnailProps extends PartProps<LightboxThumbnailState> {
  /** The index of the item the thumbnail shows. */
  index: number
  /**
   * Whether the component renders a native `<button>` element.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}
