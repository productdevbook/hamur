import * as React from 'react'
import { CameraCapture } from '@hamur/ui-react/camera-capture'
import { FileUpload } from '@hamur/ui-react/file-upload'

export default function CameraCaptureExample() {
  const upload = React.useRef<FileUpload.Root.Actions | null>(null)
  return (
    <div className="camera-capture-demo">
      <CameraCapture.Root
        className="camera-capture"
        onCapture={(file) => upload.current?.add([file])}
      >
        <div className="camera-capture-frame">
          <CameraCapture.Video className="camera-capture-media" />
          <CameraCapture.Preview className="camera-capture-media" />
          <CameraCapture.ErrorMessage className="camera-capture-error" />
        </div>
        <div className="camera-capture-controls">
          <CameraCapture.StartTrigger className="button">Start camera</CameraCapture.StartTrigger>
          <CameraCapture.CaptureTrigger className="button">Take photo</CameraCapture.CaptureTrigger>
          <CameraCapture.RetakeTrigger className="button">Retake</CameraCapture.RetakeTrigger>
          <CameraCapture.ConfirmTrigger className="button">Use photo</CameraCapture.ConfirmTrigger>
          <CameraCapture.StopTrigger className="button">Stop camera</CameraCapture.StopTrigger>
          <CameraCapture.DeviceSelect className="camera-capture-select" />
        </div>
      </CameraCapture.Root>
      <FileUpload.Root className="camera-capture-upload" accept="image/*" actionsRef={upload}>
        <FileUpload.Trigger className="button">Choose a file instead</FileUpload.Trigger>
        <FileUpload.List className="camera-capture-files">
          {(file: File) => (
            <FileUpload.Item file={file} className="camera-capture-file">
              <FileUpload.ItemPreview className="camera-capture-thumb" />
              <FileUpload.ItemName className="camera-capture-file-name" />
              <FileUpload.ItemRemove className="camera-capture-remove">×</FileUpload.ItemRemove>
            </FileUpload.Item>
          )}
        </FileUpload.List>
        <FileUpload.List rejected className="camera-capture-files">
          {(file: File) => (
            <FileUpload.Item file={file} className="camera-capture-file">
              <FileUpload.ItemName className="camera-capture-file-name" />
              <FileUpload.ItemRemove className="camera-capture-remove">×</FileUpload.ItemRemove>
              <FileUpload.ItemError className="camera-capture-file-error" />
            </FileUpload.Item>
          )}
        </FileUpload.List>
      </FileUpload.Root>
    </div>
  )
}
