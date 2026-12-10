import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './SwitchRoot'
import type { SwitchRootState } from './SwitchRoot'

/**
 * The movable part of the switch that indicates whether the switch is on or off.
 * Renders a `<span>`.
 *
 * Documentation: [Base UI Switch](https://base-ui.com/react/components/switch)
 */
export function SwitchThumb(props: SwitchThumbProps): JSX.Element {
  return createComponent(parts.Thumb, props as never)
}

export interface SwitchThumbState extends SwitchRootState {}

export interface SwitchThumbProps
  extends
    PartProps<SwitchThumbState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SwitchThumb {
  export type Props = SwitchThumbProps
  export type State = SwitchThumbState
}
