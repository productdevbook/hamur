import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import type { TransitionStatus } from '../internals/transition'
import { parts } from './CheckboxRoot'
import type { CheckboxRootState } from './CheckboxRoot'

/**
 * Indicates whether the checkbox is ticked.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Checkbox](https://base-ui.com/react/components/checkbox)
 */
export function CheckboxIndicator(props: CheckboxIndicatorProps): JSX.Element {
  return createComponent(parts.Indicator, props as never)
}

export interface CheckboxIndicatorState extends CheckboxRootState {
  transitionStatus: TransitionStatus
}

export interface CheckboxIndicatorProps
  extends
    PartProps<CheckboxIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to keep the element in the DOM when the checkbox is not checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace CheckboxIndicator {
  export type State = CheckboxIndicatorState
  export type Props = CheckboxIndicatorProps
}
