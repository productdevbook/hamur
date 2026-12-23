import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  CameraCaptureError,
  CameraCaptureFacingMode,
  CameraCaptureStatus,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { cameraCaptureParts } from './CameraCaptureRoot'

/**
 * The live picture. Rendered while the camera starts and runs.
 * Renders a `<video>` element.
 */
export function CameraCaptureVideo(props: CameraCaptureVideoProps): JSX.Element {
  return createComponent(cameraCaptureParts.Video, props as never)
}

export interface CameraCaptureVideoState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  mirrored: boolean
  facing: CameraCaptureFacingMode | null
}

export interface CameraCaptureVideoProps
  extends
    PartProps<CameraCaptureVideoState>,
    Omit<JSX.VideoHTMLAttributes<HTMLVideoElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CameraCaptureVideo {
  export type State = CameraCaptureVideoState
  export type Props = CameraCaptureVideoProps
}
