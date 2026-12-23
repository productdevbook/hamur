import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { getCameraCaptureErrorText } from '@hamur/ui-dom/camera-capture'
import { useSelect } from '../internals/primitive'
import { cameraCaptureParts, useCameraCaptureInstance } from './CameraCaptureRoot'

/**
 * Says why the camera cannot be used and what to do. Its children replace the text.
 * Rendered after an error.
 * Renders a `<div>` element.
 */
export function CameraCaptureErrorMessage(props: CameraCaptureErrorMessageProps): JSX.Element {
  const text = useSelect(useCameraCaptureInstance(), getCameraCaptureErrorText)
  return createComponent(
    cameraCaptureParts.ErrorMessage,
    merge(props, {
      get children() {
        return props.children ?? text()
      },
    }) as never,
  )
}

export interface CameraCaptureErrorMessageState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
}

export interface CameraCaptureErrorMessageProps
  extends
    PartProps<CameraCaptureErrorMessageState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CameraCaptureErrorMessage {
  export type State = CameraCaptureErrorMessageState
  export type Props = CameraCaptureErrorMessageProps
}
