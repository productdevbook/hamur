import type {
  CameraCaptureCode,
  CameraCaptureError,
  CameraCaptureFacingMode,
  CameraCaptureImageType,
  CameraCaptureLabels,
  CameraCaptureMirror,
  CameraCaptureStatus,
  CameraCaptureCaptureReason,
  CameraCaptureDeviceIdChangeReason,
  CameraCaptureStatusChangeReason,
  ChangeEventDetails,
} from '@hamur/ui-core'
import type {
  CameraCaptureActions,
  CameraCaptureCaptureEventDetails,
  CameraCaptureDetector,
  CameraCaptureStatusChangeEventDetails,
} from '@hamur/ui-dom/camera-capture'
import type { PartProps } from '../internals/primitive.svelte'

export type {
  CameraCaptureActions,
  CameraCaptureDetector,
  CameraCaptureLabels as CameraCaptureRootLabels,
}

export interface CameraCaptureRootState {
  /** Where the camera is. */
  status: CameraCaptureStatus
  /** Why it cannot be used, in `error`. */
  error: CameraCaptureError | null
  /** Whether the live picture is mirrored. */
  mirrored: boolean
  /** The side the camera faces, when it says. */
  facing: CameraCaptureFacingMode | null
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export interface CameraCaptureVideoState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  mirrored: boolean
  facing: CameraCaptureFacingMode | null
}
export interface CameraCapturePreviewState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
}
export interface CameraCaptureErrorMessageState extends CameraCapturePreviewState {}
export interface CameraCaptureStartTriggerState extends CameraCapturePreviewState {
  /** Whether the control cannot be used. */
  disabled: boolean
}
export interface CameraCaptureCaptureTriggerState extends CameraCaptureStartTriggerState {}
export interface CameraCaptureRetakeTriggerState extends CameraCaptureStartTriggerState {}
export interface CameraCaptureConfirmTriggerState extends CameraCaptureStartTriggerState {}
export interface CameraCaptureStopTriggerState extends CameraCaptureStartTriggerState {}
export interface CameraCaptureDeviceSelectState extends CameraCaptureStartTriggerState {}

export type CameraCaptureRootStatusChangeEventReason = CameraCaptureStatusChangeReason
export type CameraCaptureRootStatusChangeEventDetails = CameraCaptureStatusChangeEventDetails
export type CameraCaptureRootCaptureEventReason = CameraCaptureCaptureReason
export type CameraCaptureRootCaptureEventDetails = CameraCaptureCaptureEventDetails
export type CameraCaptureRootDeviceIdChangeEventReason = CameraCaptureDeviceIdChangeReason
export type CameraCaptureRootDeviceIdChangeEventDetails =
  ChangeEventDetails<CameraCaptureRootDeviceIdChangeEventReason>

export interface CameraCaptureRootProps extends PartProps<CameraCaptureRootState> {
  /**
   * The side the camera should face, while no `deviceId` is chosen: the person or away from them.
   * @default 'user'
   */
  facingMode?: CameraCaptureFacingMode | undefined
  /**
   * The chosen camera, `null` for none. When it is gone, another one is used.
   * To render an uncontrolled camera, use `defaultDeviceId` instead.
   */
  deviceId?: string | null | undefined
  /**
   * The chosen camera when the component is initially rendered.
   * @default null
   */
  defaultDeviceId?: string | null | undefined
  /**
   * Event handler called when another camera is chosen.
   */
  onDeviceIdChange?:
    | ((deviceId: string | null, eventDetails: CameraCaptureRootDeviceIdChangeEventDetails) => void)
    | undefined
  /**
   * What to ask of the camera beside `facingMode` and `deviceId`. Prefer `ideal` values: a camera
   * that cannot meet an exact one is not found.
   * @default { width: { ideal: 1920 }, height: { ideal: 1080 } }
   */
  constraints?: MediaTrackConstraints | undefined
  /**
   * Whether the live picture is mirrored. `auto` mirrors it unless the camera says it faces away.
   * @default 'auto'
   */
  mirror?: CameraCaptureMirror | undefined
  /**
   * Whether the photo itself is mirrored.
   * @default false
   */
  mirrorCapture?: boolean | undefined
  /**
   * The type of the photo. A browser that cannot write it writes a PNG.
   * @default 'image/jpeg'
   */
  type?: CameraCaptureImageType | undefined
  /**
   * The quality of a JPEG or WebP photo, from 0 to 1.
   * @default 0.92
   */
  quality?: number | undefined
  /**
   * The name of the photo's file. The extension of its type is added.
   * @default 'photo'
   */
  fileName?: string | undefined
  /**
   * Whether the camera is requested on mount, or once the component is first displayed.
   * @default false
   */
  autoStart?: boolean | undefined
  /**
   * Event handler called with the photo when it is confirmed.
   */
  onCapture?: ((file: File, eventDetails: CameraCaptureRootCaptureEventDetails) => void) | undefined
  /**
   * Event handler called when the status changes.
   */
  onStatusChange?:
    | ((
        status: CameraCaptureStatus,
        eventDetails: CameraCaptureRootStatusChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Event handler called when the camera fails, and with `failed` when `detector` does, which
   * leaves the camera on. `cause` is what was thrown, if anything was.
   */
  onError?: ((error: CameraCaptureError, cause: unknown) => void) | undefined
  /**
   * Reads codes from the live picture: a `BarcodeDetector`, or an object with the same `detect`.
   */
  detector?: CameraCaptureDetector | undefined
  /**
   * Event handler called with the codes that came into the frame, once each until they leave it.
   */
  onDetect?: ((codes: CameraCaptureCode[]) => void) | undefined
  /**
   * The milliseconds between the end of a detection and the next one.
   * @default 250
   */
  detectInterval?: number | undefined
  /**
   * Whether the component should ignore user interaction. A running camera is turned off.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The texts, in English by default.
   */
  labels?: Partial<CameraCaptureLabels> | undefined
  /**
   * A ref to imperative actions: `start()`, `stop()`, `capture()`, `retake()` and `confirm()`.
   */
  actionsRef?: { current: CameraCaptureActions | null } | undefined
}

export interface CameraCaptureVideoProps extends Omit<PartProps<CameraCaptureVideoState>, 'ref'> {
  ref?: HTMLVideoElement | null | undefined
}

export interface CameraCapturePreviewProps extends Omit<
  PartProps<CameraCapturePreviewState>,
  'ref'
> {
  ref?: HTMLImageElement | null | undefined
  /** The text alternative. Defaults to `labels.preview`. */
  alt?: string | undefined
}

export interface CameraCaptureStartTriggerProps extends Omit<
  PartProps<CameraCaptureStartTriggerState>,
  'ref'
> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface CameraCaptureCaptureTriggerProps extends Omit<
  PartProps<CameraCaptureCaptureTriggerState>,
  'ref'
> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface CameraCaptureRetakeTriggerProps extends Omit<
  PartProps<CameraCaptureRetakeTriggerState>,
  'ref'
> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface CameraCaptureConfirmTriggerProps extends Omit<
  PartProps<CameraCaptureConfirmTriggerState>,
  'ref'
> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface CameraCaptureStopTriggerProps extends Omit<
  PartProps<CameraCaptureStopTriggerState>,
  'ref'
> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface CameraCaptureDeviceSelectProps extends Omit<
  PartProps<CameraCaptureDeviceSelectState>,
  'ref'
> {
  ref?: HTMLSelectElement | null | undefined
}

export interface CameraCaptureStatusProps extends PartProps<CameraCaptureRootState> {}

export interface CameraCaptureErrorMessageProps extends PartProps<CameraCaptureErrorMessageState> {}
