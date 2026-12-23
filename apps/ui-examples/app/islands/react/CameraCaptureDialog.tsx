import * as React from 'react'
import { CameraCapture } from '@hamur/ui-react/camera-capture'
import { Dialog } from '@hamur/ui-react/dialog'

export default function CameraCaptureDialogExample() {
  const [open, setOpen] = React.useState(false)
  const [photo, setPhoto] = React.useState('')
  React.useEffect(() => () => URL.revokeObjectURL(photo), [photo])
  return (
    <div className="camera-capture-demo">
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger className="button">Take a photo</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop className="camera-capture-backdrop" />
          <Dialog.Popup className="camera-capture-dialog">
            <Dialog.Title className="camera-capture-heading">Take a photo</Dialog.Title>
            <CameraCapture.Root
              className="camera-capture"
              autoStart
              onCapture={(file) => {
                setPhoto(URL.createObjectURL(file))
                setOpen(false)
              }}
            >
              <div className="camera-capture-frame">
                <CameraCapture.Video className="camera-capture-media" />
                <CameraCapture.Preview className="camera-capture-media" />
                <CameraCapture.ErrorMessage className="camera-capture-error" />
              </div>
              <div className="camera-capture-controls">
                <CameraCapture.StartTrigger className="button">
                  Start camera
                </CameraCapture.StartTrigger>
                <CameraCapture.CaptureTrigger className="button">
                  Take photo
                </CameraCapture.CaptureTrigger>
                <CameraCapture.RetakeTrigger className="button">Retake</CameraCapture.RetakeTrigger>
                <CameraCapture.ConfirmTrigger className="button">
                  Use photo
                </CameraCapture.ConfirmTrigger>
                <CameraCapture.StopTrigger className="button">
                  Stop camera
                </CameraCapture.StopTrigger>
                <CameraCapture.DeviceSelect className="camera-capture-select" />
              </div>
            </CameraCapture.Root>
            <Dialog.Close className="button">Cancel</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      {photo ? (
        <img className="camera-capture-avatar" src={photo} alt="The photo you took" />
      ) : null}
    </div>
  )
}
