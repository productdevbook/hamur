import {
  CameraCapture,
  CameraCaptureCaptureTrigger,
  CameraCaptureConfirmTrigger,
  CameraCaptureDeviceSelect,
  CameraCaptureErrorMessage,
  CameraCapturePreview,
  CameraCaptureRetakeTrigger,
  CameraCaptureStartTrigger,
  CameraCaptureStopTrigger,
  CameraCaptureVideo,
} from '@hamur/ui/react/camera-capture'

export default function CameraCaptureDemo() {
  return (
    <CameraCapture className="group w-80 max-w-full">
      <div className="relative grid w-full aspect-[var(--camera-capture-aspect-ratio,4/3)] place-items-center overflow-hidden rounded-lg border bg-muted">
        <span className="hidden text-sm font-medium group-data-[status=idle]:block">
          Camera off
        </span>
        <CameraCaptureVideo />
        <CameraCapturePreview />
        <CameraCaptureErrorMessage />
      </div>
      <CameraCaptureStartTrigger>Start camera</CameraCaptureStartTrigger>
      <CameraCaptureCaptureTrigger>Take photo</CameraCaptureCaptureTrigger>
      <CameraCaptureRetakeTrigger>Retake</CameraCaptureRetakeTrigger>
      <CameraCaptureConfirmTrigger>Use photo</CameraCaptureConfirmTrigger>
      <CameraCaptureStopTrigger>Stop camera</CameraCaptureStopTrigger>
      <CameraCaptureDeviceSelect />
    </CameraCapture>
  )
}
