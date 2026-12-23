'use client'
import type * as React from 'react'
import type {
  CameraCaptureError,
  CameraCaptureFacingMode,
  CameraCaptureStatus,
} from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { cameraCaptureParts } from '../root/CameraCaptureRoot'

/**
 * The live picture. Rendered while the camera starts and runs.
 * Renders a `<video>` element.
 */
export const CameraCaptureVideo = cameraCaptureParts.Video as React.FC<CameraCaptureVideo.Props>

export interface CameraCaptureVideoState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  mirrored: boolean
  facing: CameraCaptureFacingMode | null
}

export interface CameraCaptureVideoProps extends BaseUIComponentProps<
  'video',
  CameraCaptureVideoState
> {}

export namespace CameraCaptureVideo {
  export type State = CameraCaptureVideoState
  export type Props = CameraCaptureVideoProps
}
