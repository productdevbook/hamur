import type { Snippet } from 'svelte'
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
import type { LightboxHandle, LightboxRootActions } from '@hamur/ui-dom/lightbox'
import type { PartProps } from '../internals/primitive.svelte'
import type {
  DialogBackdropProps,
  DialogBackdropState,
  DialogChangeEventDetails,
  DialogCloseProps,
  DialogPopupProps,
  DialogPortalProps,
  DialogTitleProps,
  DialogTriggerState,
} from '../dialog/types'

export type { LightboxItem, LightboxLabels, LightboxRootActions }
export type LightboxOpenChangeEventDetails = DialogChangeEventDetails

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
  onOpenChange?: ((open: boolean, details: LightboxOpenChangeEventDetails) => void) | undefined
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
  children?: Snippet<[{ payload: unknown }]> | undefined
}

export type LightboxTriggerState = DialogTriggerState
export interface LightboxTriggerProps extends PartProps<LightboxTriggerState> {
  /**
   * The index of the item the trigger opens.
   * @default 0
   */
  index?: number | undefined
  /** A handle to associate the trigger with a viewer. */
  handle?: LightboxHandle | undefined
  id?: string | undefined
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}
export interface LightboxPortalProps extends DialogPortalProps {}
export type LightboxBackdropState = DialogBackdropState
export interface LightboxBackdropProps extends DialogBackdropProps {}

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
export interface LightboxPopupProps
  extends Omit<DialogPopupProps, 'class' | 'style' | 'render'>,
    Pick<PartProps<LightboxPopupState>, 'class' | 'style' | 'render'> {}
export interface LightboxTitleProps extends DialogTitleProps {}
export interface LightboxCloseProps extends DialogCloseProps {}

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
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}
export type LightboxPreviousState = LightboxControlState
export type LightboxPreviousProps = LightboxControlProps
export type LightboxNextState = LightboxControlState
export type LightboxNextProps = LightboxControlProps
export type LightboxZoomInState = LightboxControlState
export type LightboxZoomInProps = LightboxControlProps
export type LightboxZoomOutState = LightboxControlState
export type LightboxZoomOutProps = LightboxControlProps
export type LightboxAutoplayControlState = LightboxControlState
export type LightboxAutoplayControlProps = LightboxControlProps
export type LightboxFullscreenButtonState = LightboxControlState
export type LightboxFullscreenButtonProps = LightboxControlProps

export interface LightboxValueState {
  /** The index of the item shown, 0-based. */
  value: number
  /** The number of items. */
  count: number
}
export interface LightboxValueProps extends Omit<PartProps<LightboxValueState>, 'children'> {
  /** The text, or a snippet of the index shown and the count. */
  children?: Snippet<[state: LightboxValueState]> | undefined
}

export interface LightboxViewportState {
  /** Whether the current image is zoomed in. */
  zoomed: boolean
  /** Whether a swipe between items is in progress. */
  swiping: boolean
  /** The axis the items move on. */
  orientation: LightboxOrientation
}
export interface LightboxViewportProps extends PartProps<LightboxViewportState> {
  /**
   * Renders the slide of each item the Viewport keeps: the current one and `preload` on each side.
   */
  item?: Snippet<[item: LightboxItem, index: number]> | undefined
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
}
export interface LightboxCaptionState {
  /** The item's index. */
  index: number
}
export interface LightboxCaptionProps extends PartProps<LightboxCaptionState> {
  /** The index of the item the caption describes. */
  index: number
}
export interface LightboxThumbnailsState {
  /** The axis the thumbnails are laid out on. */
  orientation: LightboxOrientation
}
export interface LightboxThumbnailsProps extends PartProps<LightboxThumbnailsState> {}
export interface LightboxThumbnailState {
  /** The item's index. */
  index: number
  /** Whether the item is the one shown. */
  current: boolean
}
export interface LightboxThumbnailProps extends PartProps<LightboxThumbnailState> {
  /** The index of the item the thumbnail shows. */
  index: number
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}
