import { createComponent, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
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
  ChangeEventDetails as CoreChangeEventDetails,
} from '@hamur/ui-core'
import { cameraCapturePrimitive, cameraCaptureTags } from '@hamur/ui-dom/camera-capture'
import type {
  CameraCaptureActions,
  CameraCaptureCaptureEventDetails,
  CameraCaptureDetector,
  CameraCaptureStatusChangeEventDetails,
} from '@hamur/ui-dom/camera-capture'
import type { PartProps } from '../internals/Element'
import { createParts, useRootInstance } from '../internals/primitive'
import { usePartState } from '../internals/triggerText'

export const cameraCaptureParts = createParts(cameraCapturePrimitive, cameraCaptureTags)

export const useCameraCaptureInstance = () =>
  useRootInstance(cameraCapturePrimitive, 'CameraCapture')

/**
 * Groups the parts and holds the camera from the request to the photo.
 * Renders a `<div>` element, with the status region as its last child.
 *
 * Documentation: [Base UI Camera Capture](https://base-ui.com/react/components/camera-capture)
 */
export function CameraCaptureRoot(props: CameraCaptureRootProps): JSX.Element {
  return createComponent(
    cameraCaptureParts.Root,
    merge(props, {
      // The status region is made once, whatever a function child reads.
      get children() {
        const content = props.children
        return untrack(() => [
          typeof content === 'function'
            ? content(usePartState(useCameraCaptureInstance(), 'root') as never)
            : content,
          createComponent(cameraCaptureParts.Status, {}),
        ])
      },
    }) as never,
  )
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

export type CameraCaptureRootStatusChangeEventReason = CameraCaptureStatusChangeReason
export type CameraCaptureRootStatusChangeEventDetails = CameraCaptureStatusChangeEventDetails
export type CameraCaptureRootCaptureEventReason = CameraCaptureCaptureReason
export type CameraCaptureRootCaptureEventDetails = CameraCaptureCaptureEventDetails
export type CameraCaptureRootDeviceIdChangeEventReason = CameraCaptureDeviceIdChangeReason
export type CameraCaptureRootDeviceIdChangeEventDetails =
  CoreChangeEventDetails<CameraCaptureRootDeviceIdChangeEventReason>

export interface CameraCaptureRootProps
  extends
    PartProps<CameraCaptureRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'onError'> {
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

export namespace CameraCaptureRoot {
  export type State = CameraCaptureRootState
  export type Props = CameraCaptureRootProps
  export type Actions = CameraCaptureActions
  export type Detector = CameraCaptureDetector
  export type Labels = CameraCaptureLabels
  export type StatusChangeEventReason = CameraCaptureRootStatusChangeEventReason
  export type StatusChangeEventDetails = CameraCaptureRootStatusChangeEventDetails
  export type CaptureEventReason = CameraCaptureRootCaptureEventReason
  export type CaptureEventDetails = CameraCaptureRootCaptureEventDetails
  export type DeviceIdChangeEventReason = CameraCaptureRootDeviceIdChangeEventReason
  export type DeviceIdChangeEventDetails = CameraCaptureRootDeviceIdChangeEventDetails
}
