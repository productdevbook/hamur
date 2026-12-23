import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { withChildrenText } from '../internals/triggerText'
import { cameraCaptureParts, useCameraCaptureInstance } from './CameraCaptureRoot'

/**
 * Takes a photo of the live picture.
 * Renders a `<button>` element.
 */
export function CameraCaptureCaptureTrigger(props: CameraCaptureCaptureTriggerProps): JSX.Element {
  return createComponent(
    cameraCaptureParts.CaptureTrigger,
    withChildrenText(props, useCameraCaptureInstance(), 'captureTrigger') as never,
  )
}

export interface CameraCaptureCaptureTriggerState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  /** Whether the control cannot be used. */
  disabled: boolean
}

export interface CameraCaptureCaptureTriggerProps
  extends
    PartProps<CameraCaptureCaptureTriggerState>,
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

export namespace CameraCaptureCaptureTrigger {
  export type State = CameraCaptureCaptureTriggerState
  export type Props = CameraCaptureCaptureTriggerProps
}
