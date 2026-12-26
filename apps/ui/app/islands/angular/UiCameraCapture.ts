import { Component } from '@angular/core'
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
} from '@hamur/ui/angular/camera-capture/camera-capture'

@Component({
  selector: 'ui-camera-capture-demo',
  imports: [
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
  ],
  template: `
    <div uiCameraCapture class="group w-80 max-w-full">
      <div
        class="relative grid w-full aspect-[var(--camera-capture-aspect-ratio,4/3)] place-items-center overflow-hidden rounded-lg border bg-muted"
      >
        <span class="hidden text-sm font-medium group-data-[status=idle]:block">Camera off</span>
        <video uiCameraCaptureVideo></video>
        <img uiCameraCapturePreview />
        <div uiCameraCaptureErrorMessage></div>
      </div>
      <button uiCameraCaptureStartTrigger>Start camera</button>
      <button uiCameraCaptureCaptureTrigger>Take photo</button>
      <button uiCameraCaptureRetakeTrigger>Retake</button>
      <button uiCameraCaptureConfirmTrigger>Use photo</button>
      <button uiCameraCaptureStopTrigger>Stop camera</button>
      <select uiCameraCaptureDeviceSelect></select>
    </div>
  `,
})
export default class Example {}
