'use client'
import type * as React from 'react'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { getChildrenText } from '../../utils/childrenText'
import { cameraCaptureParts } from '../root/CameraCaptureRoot'

const Part = cameraCaptureParts.RetakeTrigger as React.FC<
  CameraCaptureRetakeTrigger.Props & { text: string }
>

/**
 * Drops the photo and shows the live picture again.
 * Renders a `<button>` element.
 */
export function CameraCaptureRetakeTrigger(componentProps: CameraCaptureRetakeTrigger.Props) {
  return <Part {...componentProps} text={getChildrenText(componentProps.children)} />
}

export interface CameraCaptureRetakeTriggerState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  /** Whether the control cannot be used. */
  disabled: boolean
}

export interface CameraCaptureRetakeTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CameraCaptureRetakeTriggerState> {
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace CameraCaptureRetakeTrigger {
  export type State = CameraCaptureRetakeTriggerState
  export type Props = CameraCaptureRetakeTriggerProps
}
