'use client'
import type * as React from 'react'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { getCameraCaptureErrorText } from '@hamur/ui-dom/camera-capture'
import { useSelect } from '../../internals/primitive'
import { cameraCaptureParts, useCameraCaptureInstance } from '../root/CameraCaptureRoot'

const Part = cameraCaptureParts.ErrorMessage as React.FC<CameraCaptureErrorMessage.Props>

/**
 * Says why the camera cannot be used and what to do. Its children replace the text.
 * Rendered after an error.
 * Renders a `<div>` element.
 */
export function CameraCaptureErrorMessage(componentProps: CameraCaptureErrorMessage.Props) {
  const text = useSelect(useCameraCaptureInstance(), getCameraCaptureErrorText)
  return <Part {...componentProps}>{componentProps.children ?? text}</Part>
}

export interface CameraCaptureErrorMessageState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
}

export interface CameraCaptureErrorMessageProps extends BaseUIComponentProps<
  'div',
  CameraCaptureErrorMessageState
> {}

export namespace CameraCaptureErrorMessage {
  export type State = CameraCaptureErrorMessageState
  export type Props = CameraCaptureErrorMessageProps
}
