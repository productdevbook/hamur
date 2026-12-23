import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { cameraCaptureParts } from './CameraCaptureRoot'

/**
 * The photo that was taken, as the live picture looked. Rendered until it is confirmed or
 * retaken.
 * Renders an `<img>` element.
 */
export function CameraCapturePreview(props: CameraCapturePreviewProps): JSX.Element {
  return createComponent(cameraCaptureParts.Preview, props as never)
}

export interface CameraCapturePreviewState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
}

export interface CameraCapturePreviewProps
  extends
    PartProps<CameraCapturePreviewState>,
    Omit<JSX.ImgHTMLAttributes<HTMLImageElement>, 'class' | 'style' | 'ref' | 'children'> {
  /** The text alternative. Defaults to `labels.preview`. */
  alt?: string | undefined
}

export namespace CameraCapturePreview {
  export type State = CameraCapturePreviewState
  export type Props = CameraCapturePreviewProps
}
