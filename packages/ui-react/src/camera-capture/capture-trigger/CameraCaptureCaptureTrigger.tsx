'use client'
import type * as React from 'react'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { getChildrenText } from '../../utils/childrenText'
import { cameraCaptureParts } from '../root/CameraCaptureRoot'

const Part = cameraCaptureParts.CaptureTrigger as React.FC<
  CameraCaptureCaptureTrigger.Props & { text: string }
>

/**
 * Takes a photo of the live picture.
 * Renders a `<button>` element.
 */
export function CameraCaptureCaptureTrigger(componentProps: CameraCaptureCaptureTrigger.Props) {
  return <Part {...componentProps} text={getChildrenText(componentProps.children)} />
}

export interface CameraCaptureCaptureTriggerState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  /** Whether the control cannot be used. */
  disabled: boolean
}

export interface CameraCaptureCaptureTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CameraCaptureCaptureTriggerState> {
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace CameraCaptureCaptureTrigger {
  export type State = CameraCaptureCaptureTriggerState
  export type Props = CameraCaptureCaptureTriggerProps
}
