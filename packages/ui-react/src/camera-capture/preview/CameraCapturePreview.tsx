'use client'
import type * as React from 'react'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { cameraCaptureParts } from '../root/CameraCaptureRoot'

/**
 * The photo that was taken, as the live picture looked. Rendered until it is confirmed or
 * retaken.
 * Renders an `<img>` element.
 */
export const CameraCapturePreview =
  cameraCaptureParts.Preview as React.FC<CameraCapturePreview.Props>

export interface CameraCapturePreviewState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
}

export interface CameraCapturePreviewProps extends BaseUIComponentProps<
  'img',
  CameraCapturePreviewState
> {
  /** The text alternative. Defaults to `labels.preview`. */
  alt?: string | undefined
}

export namespace CameraCapturePreview {
  export type State = CameraCapturePreviewState
  export type Props = CameraCapturePreviewProps
}
