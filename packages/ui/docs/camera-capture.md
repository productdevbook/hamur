# Camera Capture

Take a photo, review it and choose whether to keep it.

## Usage

Put `CameraCaptureVideo`, `CameraCapturePreview` and `CameraCaptureErrorMessage` in the same relative frame. Size it with `--camera-capture-aspect-ratio`. Place the triggers and device selector after the frame. The headless [Camera Capture](/docs/camera-capture) requests access when started and supplies the confirmed file through `onCapture` (`capture` in templates).

## Examples

| Example | Shows                                                         |
| ------- | ------------------------------------------------------------- |
| Default | Start the camera, choose a device and take or retake a photo. |
