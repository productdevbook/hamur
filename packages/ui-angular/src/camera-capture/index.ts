import type {
  CameraCaptureCaptureReason,
  CameraCaptureCode,
  CameraCaptureDeviceIdChangeReason,
  CameraCaptureError,
  CameraCaptureImageType,
  CameraCaptureLabels,
  CameraCaptureMirror,
  CameraCaptureStatus,
  CameraCaptureStatusChangeReason,
  ChangeEventDetails,
} from '@hamur/ui-core'
import type {
  CameraCaptureActions,
  CameraCaptureCaptureEventDetails,
  CameraCaptureDetector,
  CameraCaptureStatusChangeEventDetails,
} from '@hamur/ui-dom/camera-capture'

export {
  CameraCapture,
  CameraCaptureRoot,
  CameraCaptureVideo,
  CameraCapturePreview,
  CameraCaptureStartTrigger,
  CameraCaptureCaptureTrigger,
  CameraCaptureRetakeTrigger,
  CameraCaptureConfirmTrigger,
  CameraCaptureStopTrigger,
  CameraCaptureDeviceSelect,
  CameraCaptureErrorMessage,
} from './parts'
export type {
  CameraCaptureRootState,
  CameraCaptureVideoState,
  CameraCapturePreviewState,
  CameraCaptureStartTriggerState,
  CameraCaptureCaptureTriggerState,
  CameraCaptureRetakeTriggerState,
  CameraCaptureConfirmTriggerState,
  CameraCaptureStopTriggerState,
  CameraCaptureDeviceSelectState,
  CameraCaptureErrorMessageState,
} from './parts'
export type {
  CameraCaptureActions,
  CameraCaptureCaptureEventDetails,
  CameraCaptureCode,
  CameraCaptureDetector,
  CameraCaptureError,
  CameraCaptureImageType,
  CameraCaptureLabels,
  CameraCaptureMirror,
  CameraCaptureStatus,
  CameraCaptureStatusChangeEventDetails,
}

export type CameraCaptureRootStatusChangeEventReason = CameraCaptureStatusChangeReason
export type CameraCaptureRootStatusChangeEventDetails = CameraCaptureStatusChangeEventDetails
export type CameraCaptureRootCaptureEventReason = CameraCaptureCaptureReason
export type CameraCaptureRootCaptureEventDetails = CameraCaptureCaptureEventDetails
export type CameraCaptureRootDeviceIdChangeEventReason = CameraCaptureDeviceIdChangeReason
export type CameraCaptureRootDeviceIdChangeEventDetails =
  ChangeEventDetails<CameraCaptureRootDeviceIdChangeEventReason>
