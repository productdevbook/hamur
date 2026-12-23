'use client'
import type * as React from 'react'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { getChildrenText } from '../../utils/childrenText'
import { cameraCaptureParts } from '../root/CameraCaptureRoot'

const Part = cameraCaptureParts.StartTrigger as React.FC<
  CameraCaptureStartTrigger.Props & { text: string }
>

/**
 * Requests the camera, and again after an error.
 * Renders a `<button>` element.
 */
export function CameraCaptureStartTrigger(componentProps: CameraCaptureStartTrigger.Props) {
  return <Part {...componentProps} text={getChildrenText(componentProps.children)} />
}

export interface CameraCaptureStartTriggerState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  /** Whether the control cannot be used. */
  disabled: boolean
}

export interface CameraCaptureStartTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CameraCaptureStartTriggerState> {
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace CameraCaptureStartTrigger {
  export type State = CameraCaptureStartTriggerState
  export type Props = CameraCaptureStartTriggerProps
}
