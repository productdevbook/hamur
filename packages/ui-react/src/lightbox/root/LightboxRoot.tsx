'use client'
import * as React from 'react'
import type {
  ImageLoadingStatus,
  LightboxChangeReason,
  LightboxDirection,
  LightboxItem,
  LightboxLabels,
  LightboxOrientation,
  LightboxPlayingChangeReason,
  LightboxWheelZoom,
  LightboxZoomChangeReason,
} from '@hamur/ui-core'
import { getLightboxPositionText, getLightboxLabels } from '@hamur/ui-core'
import {
  getLightboxRenderedItems,
  lightboxPrimitive,
  lightboxTags,
  parseLightboxRenderedItems,
} from '@hamur/ui-dom/lightbox'
import type { LightboxHandle, LightboxRootActions } from '@hamur/ui-dom/lightbox'
import type { InteractionType } from '@hamur/ui-utils/useEnhancedClickHandler'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { popupParts } from '../../internals/primitive-popup'
import type {
  BaseUIChangeEventDetails,
  BaseUIComponentProps,
  NativeButtonProps,
  TransitionStatus,
} from '../../internals/primitive-popup'
import type { REASONS } from '../../internals/reasons'

const parts = popupParts(lightboxPrimitive, lightboxTags, 'Lightbox')
const RootContext = instanceContext(lightboxPrimitive)
const useLightboxInstance = () => useRootInstance(RootContext, 'Lightbox')

const selectItems = (_: unknown, options: { items: readonly LightboxItem[] }) => options.items
const selectValue = (state: { value: number }, options: { items: readonly LightboxItem[] }) =>
  Math.min(Math.max(0, Math.trunc(state.value) || 0), Math.max(0, options.items.length - 1))
const selectLabels = (_: unknown, options: { labels?: Partial<LightboxLabels> }) => options.labels

/**
 * Groups all parts of the lightbox: a modal viewer of a collection of images, opened from a
 * Trigger at an index.
 * Doesn't render its own HTML element.
 */
export const LightboxRoot = parts.Root as unknown as <Item extends LightboxItem = LightboxItem>(
  props: LightboxRoot.Props<Item>,
) => React.JSX.Element

/**
 * A button that opens the lightbox at its `index`.
 * Renders a `<button>` element.
 */
export const LightboxTrigger = parts.Trigger as unknown as React.FC<
  LightboxTrigger.Props & React.RefAttributes<HTMLElement>
>

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 */
export const LightboxPortal = parts.Portal as unknown as React.FC<
  LightboxPortal.Props & React.RefAttributes<HTMLDivElement>
>

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 */
export const LightboxBackdrop = parts.Backdrop as unknown as React.FC<
  LightboxBackdrop.Props & React.RefAttributes<HTMLDivElement>
>

/**
 * The viewer: a modal dialog holding the controls, the Viewport and the Thumbnails, and the
 * visually hidden region that announces the item shown.
 * Renders a `<div>` element.
 */
export const LightboxPopup = parts.Popup as unknown as React.FC<
  LightboxPopup.Props & React.RefAttributes<HTMLDivElement>
>

/**
 * A heading that labels the viewer; without one the viewer is named by `labels.dialog`.
 * Renders an `<h2>` element.
 */
export const LightboxTitle = parts.Title as unknown as React.FC<
  LightboxTitle.Props & React.RefAttributes<HTMLHeadingElement>
>

/**
 * A button that closes the viewer, named by `labels.close` when it has no text.
 * Renders a `<button>` element.
 */
export const LightboxClose = parts.Close as unknown as React.FC<
  LightboxClose.Props & React.RefAttributes<HTMLButtonElement>
>

/**
 * Shows the previous item. Focusable but disabled on the first item without `loop`.
 * Renders a `<button>` element.
 */
export const LightboxPrevious = parts.Previous as unknown as React.FC<
  LightboxPrevious.Props & React.RefAttributes<HTMLButtonElement>
>

/**
 * Shows the next item. Focusable but disabled on the last item without `loop`.
 * Renders a `<button>` element.
 */
export const LightboxNext = parts.Next as unknown as React.FC<
  LightboxNext.Props & React.RefAttributes<HTMLButtonElement>
>

/**
 * Zooms the current image in by `zoomStep`. Disabled at `maxZoom` and while the item is not a
 * loaded image.
 * Renders a `<button>` element.
 */
export const LightboxZoomIn = parts.ZoomIn as unknown as React.FC<
  LightboxZoomIn.Props & React.RefAttributes<HTMLButtonElement>
>

/**
 * Zooms the current image out by `zoomStep`. Disabled at `minZoom` and while the item is not a
 * loaded image.
 * Renders a `<button>` element.
 */
export const LightboxZoomOut = parts.ZoomOut as unknown as React.FC<
  LightboxZoomOut.Props & React.RefAttributes<HTMLButtonElement>
>

/**
 * Starts and stops the slideshow; named by what pressing it does.
 * Renders a `<button>` element.
 */
export const LightboxAutoplayControl = parts.AutoplayControl as unknown as React.FC<
  LightboxAutoplayControl.Props & React.RefAttributes<HTMLButtonElement>
>

/**
 * Puts the viewer in fullscreen and back. Disabled where the document cannot go fullscreen.
 * Renders a `<button>` element.
 */
export const LightboxFullscreenButton = parts.FullscreenButton as unknown as React.FC<
  LightboxFullscreenButton.Props & React.RefAttributes<HTMLButtonElement>
>

/**
 * A slide: a group named "3 of 12", inert unless it is the current one.
 * Renders a `<div>` element.
 */
export const LightboxSlide = parts.Slide as unknown as React.FC<
  LightboxSlide.Props & React.RefAttributes<HTMLDivElement>
>

/**
 * The item's image: its source, `srcset`, a `sizes` that follows the zoom, and its `alt`.
 * Renders an `<img>` element.
 */
export const LightboxImage = parts.Image as unknown as React.FC<
  LightboxImage.Props & React.RefAttributes<HTMLImageElement>
>

/**
 * The item's caption: the Image's description.
 * Renders a `<div>` element.
 */
export const LightboxCaption = parts.Caption as unknown as React.FC<
  LightboxCaption.Props & React.RefAttributes<HTMLDivElement>
>

/**
 * A toolbar of thumbnails: one Tab stop, the arrow keys move focus, Enter or Space shows the item.
 * Renders a `<div>` element.
 */
export const LightboxThumbnails = parts.Thumbnails as unknown as React.FC<
  LightboxThumbnails.Props & React.RefAttributes<HTMLDivElement>
>

/**
 * Shows the item of its `index`; `aria-current` while it is shown.
 * Renders a `<button>` element.
 */
export const LightboxThumbnail = parts.Thumbnail as unknown as React.FC<
  LightboxThumbnail.Props & React.RefAttributes<HTMLButtonElement>
>

/**
 * The stage: it takes the gestures and renders the slides of the items around the current one.
 * Renders a `<div>` element.
 */
export function LightboxViewport(componentProps: LightboxViewport.Props) {
  const instance = useLightboxInstance()
  const key = useSelect(instance, getLightboxRenderedItems)
  const items = useSelect(instance, selectItems)
  const { children } = componentProps
  const indexes = React.useMemo(() => parseLightboxRenderedItems(key), [key])
  return usePart(
    instance,
    'viewport',
    {
      ...componentProps,
      children:
        typeof children === 'function'
          ? indexes.map((index) => (
              <React.Fragment key={index}>{children(items[index], index)}</React.Fragment>
            ))
          : children,
    } as UsePartProps,
    'div',
  )
}

/**
 * The position of the item shown as text, "3 of 12". Plain text, not a live region: the Popup
 * announces the change.
 * Renders a `<span>` element.
 */
export function LightboxValue(componentProps: LightboxValue.Props) {
  const instance = useLightboxInstance()
  const value = useSelect(instance, selectValue)
  const count = useSelect(instance, selectItems).length
  const labels = useSelect(instance, selectLabels)
  const { children } = componentProps
  const content =
    typeof children === 'function'
      ? children({ value, count })
      : (children ?? getLightboxPositionText(getLightboxLabels(labels).value, value, count))
  return usePart(
    instance,
    'value',
    { ...componentProps, children: content } as UsePartProps,
    'span',
  )
}

export interface LightboxRootState {}

export interface LightboxRootProps<Item extends LightboxItem = LightboxItem> {
  /**
   * The images and videos of the viewer. Each needs an `alt` (`''` for a decorative one).
   */
  items: readonly Item[]
  /**
   * Whether the viewer is currently open.
   */
  open?: boolean | undefined
  /**
   * Whether the viewer is initially open.
   *
   * To render a controlled viewer, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the viewer is opened or closed.
   */
  onOpenChange?: ((open: boolean, eventDetails: LightboxRoot.OpenChangeEventDetails) => void) | undefined
  /**
   * Event handler called after any animations complete when the viewer is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * The index of the item shown, 0-based. Use when controlled.
   */
  value?: number | undefined
  /**
   * The index of the item shown when the component is initially rendered. Use when uncontrolled.
   * @default 0
   */
  defaultValue?: number | undefined
  /**
   * Event handler called when the item shown changes.
   */
  onValueChange?: ((value: number, eventDetails: LightboxRoot.ChangeEventDetails) => void) | undefined
  /**
   * Event handler called after the item shown has changed and the viewer is settled.
   */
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
  /**
   * The zoom of the current image, 1 being fitted. Use when controlled.
   */
  zoom?: number | undefined
  /**
   * The zoom when the component is initially rendered. Use when uncontrolled.
   * @default 1
   */
  defaultZoom?: number | undefined
  /**
   * Event handler called when the zoom changes.
   */
  onZoomChange?: ((zoom: number, eventDetails: LightboxRoot.ZoomChangeEventDetails) => void) | undefined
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
   * When the wheel zooms: with Ctrl or Cmd held (a trackpad pinch), always, or never. Otherwise it
   * changes the item, or pans a zoomed image.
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
  /**
   * Whether the slideshow runs. Use when controlled.
   */
  playing?: boolean | undefined
  /**
   * Whether the slideshow runs when the component is initially rendered. Use when uncontrolled.
   * @default false
   */
  defaultPlaying?: boolean | undefined
  /**
   * Event handler called when the slideshow starts or stops.
   */
  onPlayingChange?:
    | ((playing: boolean, eventDetails: LightboxRoot.PlayingChangeEventDetails) => void)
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
  /**
   * The text the parts write: names of the controls and the dialog, and the announcements.
   */
  labels?: Partial<LightboxLabels> | undefined
  /**
   * A ref to imperative actions: `open(index?)`, `close`, `goTo`, `next`, `previous`,
   * `zoomTo(zoom, point?)`, `play`, `stop` and `unmount`.
   */
  actionsRef?: React.RefObject<LightboxRootActions | null> | undefined
  /**
   * A handle to associate the viewer with detached triggers. `openWithPayload(index)` opens it at
   * that item.
   */
  handle?: LightboxHandle | undefined
  /**
   * ID of the trigger that the viewer is associated with.
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that the viewer is associated with when initially open.
   */
  defaultTriggerId?: string | null | undefined
  /**
   * The content of the lightbox.
   */
  children?: React.ReactNode
}

export type LightboxRootOpenChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.closePress
  | typeof REASONS.closeWatcher
  | typeof REASONS.swipe
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type LightboxRootOpenChangeEventDetails =
  BaseUIChangeEventDetails<LightboxRootOpenChangeEventReason> & {
    /** Prevents the popup from unmounting until the `unmount` action is called. */
    preventUnmountOnClose: () => void
  }
export type LightboxRootChangeEventReason = LightboxChangeReason
export type LightboxRootChangeEventDetails = BaseUIChangeEventDetails<LightboxChangeReason>
export type LightboxRootZoomChangeEventReason = LightboxZoomChangeReason
export type LightboxRootZoomChangeEventDetails = BaseUIChangeEventDetails<LightboxZoomChangeReason>
export type LightboxRootPlayingChangeEventReason = LightboxPlayingChangeReason
export type LightboxRootPlayingChangeEventDetails =
  BaseUIChangeEventDetails<LightboxPlayingChangeReason>

export interface LightboxTriggerState {
  /** Whether the trigger is currently disabled. */
  disabled: boolean
  /** Whether the viewer is currently open and was opened by this trigger. */
  open: boolean
}

export interface LightboxTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', LightboxTriggerState> {
  /**
   * The index of the item the trigger opens.
   * @default 0
   */
  index?: number | undefined
  /**
   * A handle to associate the trigger with a viewer.
   */
  handle?: LightboxHandle | undefined
  /**
   * ID of the trigger, also used to name the active trigger in controlled mode.
   */
  id?: string | undefined
  /**
   * Whether the trigger ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export interface LightboxPortalState {}

export interface LightboxPortalProps extends BaseUIComponentProps<'div', LightboxPortalState> {
  /**
   * Whether to keep the portal mounted in the DOM while the popup is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * A parent element to render the portal element into.
   */
  container?: HTMLElement | ShadowRoot | React.RefObject<HTMLElement | ShadowRoot | null> | null | undefined
}

export interface LightboxBackdropState {
  /** Whether the viewer is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface LightboxBackdropProps extends BaseUIComponentProps<'div', LightboxBackdropState> {
  /**
   * Whether the backdrop is forced to render even when nested.
   * @default false
   */
  forceRender?: boolean | undefined
}

export interface LightboxPopupState {
  /** Whether the viewer is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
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

export interface LightboxPopupProps extends BaseUIComponentProps<'div', LightboxPopupState> {
  /**
   * Determines the element to focus when the viewer is opened. By default the Popup itself.
   */
  initialFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((openType: InteractionType) => boolean | HTMLElement | null | void)
    | undefined
  /**
   * Determines the element to focus when the viewer is closed. By default the Trigger of the item
   * shown, else the element focused before it opened.
   */
  finalFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((closeType: InteractionType) => boolean | HTMLElement | null | void)
    | undefined
}

export interface LightboxTitleState {}
export interface LightboxTitleProps extends BaseUIComponentProps<'h2', LightboxTitleState> {}

export interface LightboxCloseState {
  /** Whether the button is currently disabled. */
  disabled: boolean
}
export interface LightboxCloseProps
  extends NativeButtonProps, BaseUIComponentProps<'button', LightboxCloseState> {
  /**
   * Whether the button ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export interface LightboxControlState {
  /**
   * Whether the control cannot be used: at an end without `loop`, while the item is not a loaded
   * image (zoom), or with `disabled`.
   */
  disabled: boolean
}

export interface LightboxControlProps
  extends NativeButtonProps, BaseUIComponentProps<'button', LightboxControlState> {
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
}

export interface LightboxViewportState {
  /** Whether the current image is zoomed in. */
  zoomed: boolean
  /** Whether a swipe between items is in progress. */
  swiping: boolean
  /** The axis the items move on. */
  orientation: LightboxOrientation
}

export interface LightboxViewportProps
  extends Omit<BaseUIComponentProps<'div', LightboxViewportState>, 'children'> {
  /**
   * The slides, or a function that renders the slide of each item the Viewport keeps: the
   * current one and `preload` on each side.
   */
  children?: React.ReactNode | ((item: LightboxItem, index: number) => React.ReactNode) | undefined
}

export interface LightboxValueState {
  /** The index of the item shown, 0-based. */
  value: number
  /** The number of items. */
  count: number
}

export interface LightboxValueProps
  extends Omit<BaseUIComponentProps<'span', LightboxValueState>, 'children'> {
  /**
   * The text, or a function of the index shown and the count.
   */
  children?: React.ReactNode | ((state: LightboxValueState) => React.ReactNode) | undefined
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

export interface LightboxSlideProps extends BaseUIComponentProps<'div', LightboxSlideState> {
  /**
   * The index of the item the slide shows.
   */
  index: number
}

export interface LightboxImageState {
  /** The item's index. */
  index: number
  /** The loading status of the image. */
  status: ImageLoadingStatus
  /** Whether the image is zoomed in. */
  zoomed: boolean
}

export interface LightboxImageProps extends BaseUIComponentProps<'img', LightboxImageState> {
  /**
   * The index of the item the image shows.
   */
  index: number
}

export interface LightboxCaptionState {
  /** The item's index. */
  index: number
}

export interface LightboxCaptionProps extends BaseUIComponentProps<'div', LightboxCaptionState> {
  /**
   * The index of the item the caption describes.
   */
  index: number
}

export interface LightboxThumbnailsState {
  /** The axis the thumbnails are laid out on. */
  orientation: LightboxOrientation
}

export interface LightboxThumbnailsProps
  extends BaseUIComponentProps<'div', LightboxThumbnailsState> {}

export interface LightboxThumbnailState {
  /** The item's index. */
  index: number
  /** Whether the item is the one shown. */
  current: boolean
}

export interface LightboxThumbnailProps
  extends NativeButtonProps, BaseUIComponentProps<'button', LightboxThumbnailState> {
  /**
   * The index of the item the thumbnail shows.
   */
  index: number
}

export namespace LightboxRoot {
  export type State = LightboxRootState
  export type Props<Item extends LightboxItem = LightboxItem> = LightboxRootProps<Item>
  export type Actions = LightboxRootActions
  export type Labels = LightboxLabels
  export type OpenChangeEventReason = LightboxRootOpenChangeEventReason
  export type OpenChangeEventDetails = LightboxRootOpenChangeEventDetails
  export type ChangeEventReason = LightboxRootChangeEventReason
  export type ChangeEventDetails = LightboxRootChangeEventDetails
  export type ZoomChangeEventReason = LightboxRootZoomChangeEventReason
  export type ZoomChangeEventDetails = LightboxRootZoomChangeEventDetails
  export type PlayingChangeEventReason = LightboxRootPlayingChangeEventReason
  export type PlayingChangeEventDetails = LightboxRootPlayingChangeEventDetails
}
export namespace LightboxTrigger {
  export type State = LightboxTriggerState
  export type Props = LightboxTriggerProps
}
export namespace LightboxPortal {
  export type State = LightboxPortalState
  export type Props = LightboxPortalProps
}
export namespace LightboxBackdrop {
  export type State = LightboxBackdropState
  export type Props = LightboxBackdropProps
}
export namespace LightboxPopup {
  export type State = LightboxPopupState
  export type Props = LightboxPopupProps
}
export namespace LightboxTitle {
  export type State = LightboxTitleState
  export type Props = LightboxTitleProps
}
export namespace LightboxClose {
  export type State = LightboxCloseState
  export type Props = LightboxCloseProps
}
export namespace LightboxPrevious {
  export type State = LightboxControlState
  export type Props = LightboxControlProps
}
export namespace LightboxNext {
  export type State = LightboxControlState
  export type Props = LightboxControlProps
}
export namespace LightboxZoomIn {
  export type State = LightboxControlState
  export type Props = LightboxControlProps
}
export namespace LightboxZoomOut {
  export type State = LightboxControlState
  export type Props = LightboxControlProps
}
export namespace LightboxAutoplayControl {
  export type State = LightboxControlState
  export type Props = LightboxControlProps
}
export namespace LightboxFullscreenButton {
  export type State = LightboxControlState
  export type Props = LightboxControlProps
}
export namespace LightboxViewport {
  export type State = LightboxViewportState
  export type Props = LightboxViewportProps
}
export namespace LightboxValue {
  export type State = LightboxValueState
  export type Props = LightboxValueProps
}
export namespace LightboxSlide {
  export type State = LightboxSlideState
  export type Props = LightboxSlideProps
}
export namespace LightboxImage {
  export type State = LightboxImageState
  export type Props = LightboxImageProps
}
export namespace LightboxCaption {
  export type State = LightboxCaptionState
  export type Props = LightboxCaptionProps
}
export namespace LightboxThumbnails {
  export type State = LightboxThumbnailsState
  export type Props = LightboxThumbnailsProps
}
export namespace LightboxThumbnail {
  export type State = LightboxThumbnailState
  export type Props = LightboxThumbnailProps
}
