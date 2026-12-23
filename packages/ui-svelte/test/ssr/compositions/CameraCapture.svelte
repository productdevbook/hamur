<script lang="ts">
  import { CameraCapture } from '../../../src/camera-capture'
</script>

<CameraCapture.Root>
  <CameraCapture.Video />
  <CameraCapture.Preview />
  <CameraCapture.ErrorMessage />
  <CameraCapture.StartTrigger>Start camera</CameraCapture.StartTrigger>
  <CameraCapture.CaptureTrigger>Take photo</CameraCapture.CaptureTrigger>
  <CameraCapture.RetakeTrigger>Retake</CameraCapture.RetakeTrigger>
  <CameraCapture.ConfirmTrigger>Use photo</CameraCapture.ConfirmTrigger>
  <CameraCapture.StopTrigger>Stop</CameraCapture.StopTrigger>
  <CameraCapture.DeviceSelect />
</CameraCapture.Root>
<p>after</p>
