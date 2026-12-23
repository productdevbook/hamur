'use client'
import type * as React from 'react'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { getChildrenText } from '../../utils/childrenText'
import { cameraCaptureParts } from '../root/CameraCaptureRoot'

const Part = cameraCaptureParts.ConfirmTrigger as React.FC<
  CameraCaptureConfirmTrigger.Props & { text: string }
>

/**
 * Hands the photo to `onCapture` and turns the camera off.
 * Renders a `<button>` element.
 */
export function CameraCaptureConfirmTrigger(componentProps: CameraCaptureConfirmTrigger.Props) {
  return <Part {...componentProps} text={getChildrenText(componentProps.children)} />
}

export interface CameraCaptureConfirmTriggerState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  /** Whether the control cannot be used. */
  disabled: boolean
}

export interface CameraCaptureConfirmTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CameraCaptureConfirmTriggerState> {
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace CameraCaptureConfirmTrigger {
  export type State = CameraCaptureConfirmTriggerState
  export type Props = CameraCaptureConfirmTriggerProps
}
