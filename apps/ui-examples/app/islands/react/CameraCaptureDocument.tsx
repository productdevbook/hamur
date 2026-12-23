import * as React from 'react'
import { CameraCapture } from '@hamur/ui-react/camera-capture'

export default function CameraCaptureDocumentExample() {
  const [scan, setScan] = React.useState<File | null>(null)
  return (
    <div className="camera-capture-demo">
      <p className="camera-capture-hint">Lay the page flat and fit all of it inside the frame.</p>
      <CameraCapture.Root
        className="camera-capture"
        facingMode="environment"
        fileName="document"
        onCapture={setScan}
      >
        <div className="camera-capture-frame">
          <CameraCapture.Video className="camera-capture-media" />
          <CameraCapture.Preview className="camera-capture-media" />
          <CameraCapture.ErrorMessage className="camera-capture-error" />
          <div className="camera-capture-guide" aria-hidden="true" />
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
      <label className="camera-capture-hint">
        Or choose a file
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(event) => setScan(event.currentTarget.files?.[0] ?? null)}
        />
      </label>
      <p className="camera-capture-hint">
        {scan ? `${scan.name}, ${Math.round(scan.size / 1000)} kB` : 'No document yet.'}
      </p>
    </div>
  )
}
