'use client'
import type * as React from 'react'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { getChildrenText } from '../../utils/childrenText'
import { cameraCaptureParts } from '../root/CameraCaptureRoot'

const Part = cameraCaptureParts.StopTrigger as React.FC<
  CameraCaptureStopTrigger.Props & { text: string }
>

/**
 * Turns the camera off, also while it is being requested.
 * Renders a `<button>` element.
 */
export function CameraCaptureStopTrigger(componentProps: CameraCaptureStopTrigger.Props) {
  return <Part {...componentProps} text={getChildrenText(componentProps.children)} />
}

export interface CameraCaptureStopTriggerState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  /** Whether the control cannot be used. */
  disabled: boolean
}

export interface CameraCaptureStopTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CameraCaptureStopTriggerState> {
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace CameraCaptureStopTrigger {
  export type State = CameraCaptureStopTriggerState
  export type Props = CameraCaptureStopTriggerProps
}
