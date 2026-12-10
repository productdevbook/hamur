'use client'
import type * as React from 'react'
import { parts } from '../root/SwitchRoot'
import type { SwitchRootState } from '../root/SwitchRoot'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * The movable part of the switch that indicates whether the switch is on or off.
 * Renders a `<span>`.
 *
 * Documentation: [Base UI Switch](https://base-ui.com/react/components/switch)
 */
export const SwitchThumb = parts.Thumb as unknown as React.ForwardRefExoticComponent<
  Omit<SwitchThumb.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface SwitchThumbProps extends BaseUIComponentProps<'span', SwitchThumbState> {}

export interface SwitchThumbState extends SwitchRootState {}

export namespace SwitchThumb {
  export type Props = SwitchThumbProps
  export type State = SwitchThumbState
}
