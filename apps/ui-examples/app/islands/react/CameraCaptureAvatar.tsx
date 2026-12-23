import * as React from 'react'
import { CameraCapture } from '@hamur/ui-react/camera-capture'
import { ImageCropper, type ImageCropperRootActions } from '@hamur/ui-react/image-cropper'

export default function CameraCaptureAvatarExample() {
  const cropper = React.useRef<ImageCropperRootActions | null>(null)
  const [photo, setPhoto] = React.useState<File | null>(null)
  const [avatar, setAvatar] = React.useState('')
  React.useEffect(() => () => URL.revokeObjectURL(avatar), [avatar])
  const save = async () => {
    const blob = await cropper.current?.toBlob()
    if (blob) setAvatar(URL.createObjectURL(blob))
  }
  return (
    <div className="camera-capture-demo">
      <CameraCapture.Root className="camera-capture" onCapture={setPhoto}>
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
      {photo ? (
        <React.Fragment>
          <ImageCropper.Root
            className="camera-capture-cropper"
            actionsRef={cropper}
            fixedArea
            shape="circle"
            aspectRatio={1}
          >
            <ImageCropper.Viewport className="camera-capture-viewport">
              <ImageCropper.Image src={photo} alt="The photo to crop" />
              <ImageCropper.Area className="camera-capture-area" />
            </ImageCropper.Viewport>
            <ImageCropper.Status />
          </ImageCropper.Root>
          <button type="button" className="button" onClick={save}>
            Save avatar
          </button>
        </React.Fragment>
      ) : null}
      {avatar ? <img className="camera-capture-avatar" src={avatar} alt="Your avatar" /> : null}
    </div>
  )
}
