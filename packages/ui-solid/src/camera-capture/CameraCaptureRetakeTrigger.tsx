import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { withChildrenText } from '../internals/triggerText'
import { cameraCaptureParts, useCameraCaptureInstance } from './CameraCaptureRoot'

/**
 * Drops the photo and shows the live picture again.
 * Renders a `<button>` element.
 */
export function CameraCaptureRetakeTrigger(props: CameraCaptureRetakeTriggerProps): JSX.Element {
  return createComponent(
    cameraCaptureParts.RetakeTrigger,
    withChildrenText(props, useCameraCaptureInstance(), 'retakeTrigger') as never,
  )
}

export interface CameraCaptureRetakeTriggerState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  /** Whether the control cannot be used. */
  disabled: boolean
}

export interface CameraCaptureRetakeTriggerProps
  extends
    PartProps<CameraCaptureRetakeTriggerState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  /**
   * Whether to keep the element in the DOM, hidden, while the button does not apply.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
}

export namespace CameraCaptureRetakeTrigger {
  export type State = CameraCaptureRetakeTriggerState
  export type Props = CameraCaptureRetakeTriggerProps
}
