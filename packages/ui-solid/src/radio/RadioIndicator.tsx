import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import type { TransitionStatus } from '../internals/transition'
import { parts } from './RadioRoot'
import type { RadioRootState } from './RadioRoot'

/**
 * Indicates whether the radio button is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Radio](https://base-ui.com/react/components/radio)
 */
export function RadioIndicator(props: RadioIndicatorProps): JSX.Element {
  return createComponent(parts.Indicator, props as never)
}

export interface RadioIndicatorState extends RadioRootState {
  transitionStatus: TransitionStatus
}

export interface RadioIndicatorProps
  extends
    PartProps<RadioIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to keep the HTML element in the DOM when the radio button is inactive.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace RadioIndicator {
  export type State = RadioIndicatorState
  export type Props = RadioIndicatorProps
}
