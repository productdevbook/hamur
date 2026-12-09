import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import type { NumberFieldRootState } from './context'

export interface NumberFieldStepperButtonState extends NumberFieldRootState {}

export interface NumberFieldStepperButtonBaseProps
  extends
    PartProps<NumberFieldStepperButtonState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}
