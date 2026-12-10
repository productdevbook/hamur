import type {
  FieldRootState,
  ImageCropperAspectRatio,
  ImageCropperChangeEventDetails,
  ImageCropperChangeReason,
  ImageCropperCrop,
  ImageCropperFlip,
  ImageCropperHandlePosition,
  ImageCropperLabels,
  ImageCropperShape,
  ImageCropperWheelZoom,
  ImageLoadingStatus,
} from '@hamur/ui-core'
import type {
  ImageCropperActions,
  ImageCropperCommitEventDetails,
  ImageCropperGenericChangeEventDetails,
} from '@hamur/ui-dom'
import type { HTMLImgAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export type ImageCropperRootLabels = ImageCropperLabels
export type ImageCropperRootActions = ImageCropperActions
export type ImageCropperRootChangeEventReason = ImageCropperChangeReason
export type ImageCropperRootChangeEventDetails = ImageCropperChangeEventDetails
export type ImageCropperRootCommitEventDetails = ImageCropperCommitEventDetails
export type ImageCropperRootZoomChangeEventDetails = ImageCropperGenericChangeEventDetails
export type ImageCropperRootRotationChangeEventDetails = ImageCropperGenericChangeEventDetails
export type ImageCropperRootFlipChangeEventDetails = ImageCropperGenericChangeEventDetails

export interface ImageCropperRootState extends FieldRootState {
  /** Whether the user should be unable to change the crop. */
  readOnly: boolean
  /** Whether the image and the viewport are both measured. */
  ready: boolean
  /** Whether the crop area or a handle is being dragged. */
  dragging: boolean
  /** Whether the image is being panned or pinched. */
  panning: boolean
  /** Whether the crop area is fixed and the image moves under it. */
  fixed: boolean
  /** The shape of the crop. */
  shape: ImageCropperShape
  /** Whether the image is loading. */
  loading: boolean
  /** Whether the image failed to load. */
  error: boolean
}

export interface ImageCropperRootProps extends PartProps<ImageCropperRootState> {
  /**
   * The crop, `{ x, y, width, height }` in integer pixels of the oriented, flipped and rotated
   * image, or `null` while there is no image. Use when controlled.
   */
  value?: ImageCropperCrop | null | undefined
  /**
   * The crop when the component is initially rendered, clamped once the image is measured.
   * Without one, the component picks a centred crop. Use when uncontrolled.
   * @default null
   */
  defaultValue?: ImageCropperCrop | null | undefined
  /**
   * Event handler called when the crop changes. `eventDetails.crop` holds the exact crop before
   * rounding.
   */
  onValueChange?:
    | ((value: ImageCropperCrop | null, eventDetails: ImageCropperRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when an interaction ends: a pointer release, the release of the keys
   * that changed the crop, or 300 ms after the last wheel or pinch event.
   */
  onValueCommitted?:
    | ((value: ImageCropperCrop | null, eventDetails: ImageCropperRootCommitEventDetails) => void)
    | undefined
  /** The zoom, 1 being the image fitted in the viewport. Use when controlled. */
  zoom?: number | undefined
  /**
   * The zoom when the component is initially rendered. Use when uncontrolled.
   * @default 1
   */
  defaultZoom?: number | undefined
  /** Event handler called when the zoom changes. */
  onZoomChange?:
    | ((zoom: number, eventDetails: ImageCropperRootZoomChangeEventDetails) => void)
    | undefined
  /**
   * The smallest zoom.
   * @default 1
   */
  minZoom?: number | undefined
  /**
   * The largest zoom.
   * @default 5
   */
  maxZoom?: number | undefined
  /**
   * The zoom a key adds or removes; the wheel and a pinch scale by it.
   * @default 0.1
   */
  zoomStep?: number | undefined
  /** The rotation in degrees, clockwise. Use when controlled. */
  rotation?: number | undefined
  /**
   * The rotation when the component is initially rendered. Use when uncontrolled.
   * @default 0
   */
  defaultRotation?: number | undefined
  /** Event handler called when the rotation changes. */
  onRotationChange?:
    | ((rotation: number, eventDetails: ImageCropperRootRotationChangeEventDetails) => void)
    | undefined
  /** The flip, applied before the rotation. Use when controlled. */
  flip?: ImageCropperFlip | undefined
  /**
   * The flip when the component is initially rendered. Use when uncontrolled.
   * @default 'none'
   */
  defaultFlip?: ImageCropperFlip | undefined
  /** Event handler called when the flip changes. */
  onFlipChange?:
    | ((flip: ImageCropperFlip, eventDetails: ImageCropperRootFlipChangeEventDetails) => void)
    | undefined
  /**
   * The width / height ratio of the crop: a number locks it, `{ min, max }` limits it. Free when
   * not given.
   */
  aspectRatio?: ImageCropperAspectRatio | undefined
  /**
   * The shape of the crop. A circle forces the ratio to 1; the value stays a rectangle.
   * @default 'rectangle'
   */
  shape?: ImageCropperShape | undefined
  /**
   * Whether the crop area is fixed in the centre and the image moves under it.
   * @default false
   */
  fixedArea?: boolean | undefined
  /**
   * The smallest crop width in image pixels.
   * @default 1
   */
  minWidth?: number | undefined
  /**
   * The smallest crop height in image pixels.
   * @default 1
   */
  minHeight?: number | undefined
  /**
   * The largest crop width in image pixels.
   * @default Infinity
   */
  maxWidth?: number | undefined
  /**
   * The largest crop height in image pixels.
   * @default Infinity
   */
  maxHeight?: number | undefined
  /**
   * Whether the crop must stay inside the rotated image.
   * @default true
   */
  restrictToImage?: boolean | undefined
  /**
   * The share of each side of the image the automatic crop covers, from 0 to 1.
   * @default 0.8
   */
  initialCoverage?: number | undefined
  /**
   * The distance an arrow key moves the crop, in image pixels.
   * @default 1
   */
  step?: number | undefined
  /**
   * The distance Shift with an arrow key, Page Up and Page Down move the crop, in image pixels.
   * @default 10
   */
  largeStep?: number | undefined
  /**
   * When the wheel zooms: with Ctrl or Cmd held, always, or never.
   * @default 'ctrl'
   */
  wheelZoom?: ImageCropperWheelZoom | undefined
  /**
   * Whether two pointers on the viewport zoom the image.
   * @default true
   */
  pinchZoom?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the crop. In free mode the zoom and the pan
   * still work.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Identifies the field when a form is submitted. The value is the JSON of
   * `{ x, y, width, height, rotation, flip, zoom }`.
   */
  name?: string | undefined
  /**
   * The texts, in English by default: the names, the instructions, the value texts and the
   * status messages.
   */
  labels?: Partial<ImageCropperLabels> | undefined
  /**
   * The locale of the numbers in the value text and the status messages.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /** A ref to imperative actions: `setValue`, `reset`, `toBlob`, `toCanvas` and `getDetails`. */
  actionsRef?: { current: ImageCropperRootActions | null } | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  id?: string | undefined
}

export interface ImageCropperViewportState {
  /** Whether the image and the viewport are both measured. */
  ready: boolean
  /** Whether the crop area or a handle is being dragged. */
  dragging: boolean
  /** Whether the image is being panned or pinched. */
  panning: boolean
  /** Whether the zoom is above 1. */
  zoomed: boolean
}

export interface ImageCropperViewportProps extends PartProps<ImageCropperViewportState> {}

export interface ImageCropperImageState {
  /** Whether the image is loading. */
  loading: boolean
  /** Whether the image failed to load. */
  error: boolean
  /** Whether the flip is `'horizontal'` or `'both'`. */
  flipHorizontal: boolean
  /** Whether the flip is `'vertical'` or `'both'`. */
  flipVertical: boolean
}

export interface ImageCropperImageProps
  extends
    PartProps<ImageCropperImageState>,
    Pick<
      HTMLImgAttributes,
      | 'alt'
      | 'crossorigin'
      | 'decoding'
      | 'fetchpriority'
      | 'height'
      | 'loading'
      | 'referrerpolicy'
      | 'sizes'
      | 'srcset'
      | 'width'
    > {
  /** The image: a URL, or a `Blob` or `File` shown through an object URL. */
  src?: string | Blob | undefined
  /** How the image is fetched: `'anonymous'` or `'use-credentials'`. */
  crossOrigin?: 'anonymous' | 'use-credentials' | '' | undefined
  /** Callback fired when the loading status changes. */
  onLoadingStatusChange?: ((status: ImageLoadingStatus) => void) | undefined
}

export interface ImageCropperAreaState {
  /** Whether the crop area or a handle is being dragged. */
  dragging: boolean
  /** Whether a handle is being dragged. */
  resizing: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to change the crop. */
  readOnly: boolean
  /** The shape of the crop. */
  shape: ImageCropperShape
  /** Whether the crop area is fixed and the image moves under it. */
  fixed: boolean
  /** Whether the crop area has keyboard focus. */
  focusVisible: boolean
}

export interface ImageCropperAreaProps extends PartProps<ImageCropperAreaState> {}

export interface ImageCropperHandleState {
  /** The edge or corner the handle resizes from. */
  position: ImageCropperHandlePosition
  /** Whether the handle is being dragged. */
  dragging: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the handle is on an edge. */
  edge: boolean
  /** Whether the handle is on a corner. */
  corner: boolean
}

export interface ImageCropperHandleProps extends PartProps<ImageCropperHandleState> {
  /** The edge or corner the handle resizes from, physical. */
  position: ImageCropperHandlePosition
}

export interface ImageCropperGridState {
  /** The number of rows. */
  rows: number
  /** The number of columns. */
  columns: number
  /** Whether the crop area or a handle is being dragged. */
  dragging: boolean
  /** Whether a handle is being dragged. */
  resizing: boolean
}

export interface ImageCropperGridProps extends PartProps<ImageCropperGridState> {
  /**
   * The number of rows, written to `--grid-rows`.
   * @default 3
   */
  rows?: number | undefined
  /**
   * The number of columns, written to `--grid-columns`.
   * @default 3
   */
  columns?: number | undefined
}

export interface ImageCropperStatusState {}

export interface ImageCropperStatusProps extends PartProps<ImageCropperStatusState> {}
