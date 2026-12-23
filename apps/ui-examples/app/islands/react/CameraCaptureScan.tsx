import * as React from 'react'
import type { CameraCaptureCode } from '@hamur/ui-core'
import { CameraCapture } from '@hamur/ui-react/camera-capture'

interface Detector {
  detect(source: HTMLVideoElement): Promise<CameraCaptureCode[]>
}

export default function CameraCaptureScanExample() {
  const [detector, setDetector] = React.useState<Detector>()
  const [missing, setMissing] = React.useState(false)
  const [codes, setCodes] = React.useState<string[]>([])
  React.useEffect(() => {
    const Native = (window as { BarcodeDetector?: new () => Detector }).BarcodeDetector
    if (Native) setDetector(new Native())
    else setMissing(true)
  }, [])
  const add = (values: string[]) => setCodes((previous) => [...previous, ...values])
  return (
    <div className="camera-capture-demo">
      <CameraCapture.Root
        className="camera-capture"
        facingMode="environment"
        detector={detector}
        onDetect={(found) => add(found.map((each) => each.rawValue))}
      >
        <div className="camera-capture-frame">
          <CameraCapture.Video className="camera-capture-media" />
          <CameraCapture.ErrorMessage className="camera-capture-error" />
        </div>
        <div className="camera-capture-controls">
          <CameraCapture.StartTrigger className="button">Start scanning</CameraCapture.StartTrigger>
          <CameraCapture.StopTrigger className="button">Stop camera</CameraCapture.StopTrigger>
          <CameraCapture.DeviceSelect className="camera-capture-select" />
        </div>
      </CameraCapture.Root>
      {missing ? (
        <p className="camera-capture-hint">
          This browser has no BarcodeDetector. Pass a polyfill with the same detect method.
        </p>
      ) : null}
      <input
        className="camera-capture-code-field"
        aria-label="Code"
        placeholder="Or type it here and press Enter"
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || !event.currentTarget.value) return
          add([event.currentTarget.value])
          event.currentTarget.value = ''
        }}
      />
      <ul className="camera-capture-codes" aria-label="Codes">
        {codes.map((entry, index) => (
          <li key={index}>{entry}</li>
        ))}
      </ul>
    </div>
  )
}
