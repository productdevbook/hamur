'use client'
import * as React from 'react'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { ComboboxPositioner } from '../../combobox/positioner/ComboboxPositioner'
import type {
  ComboboxPositionerProps,
  ComboboxPositionerState,
} from '../../combobox/positioner/ComboboxPositioner'
import type { MentionInputPartProps } from '../utils/MentionInputPartProps'

/**
 * Positions the popup against the trigger character in the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Mention Input](https://base-ui.com/react/components/mention-input)
 */
export const MentionInputPositioner = function MentionInputPositioner(
  props: MentionInputPositioner.Props,
) {
  const { align = 'start', ...rest } = props
  return (
    <ComboboxPositioner dir={useDirection()} {...(rest as ComboboxPositionerProps)} align={align} />
  )
} as unknown as React.ForwardRefExoticComponent<
  MentionInputPositioner.Props & React.RefAttributes<HTMLDivElement>
>

export type MentionInputPositionerState = ComboboxPositionerState

export interface MentionInputPositionerProps extends MentionInputPartProps<
  ComboboxPositionerProps,
  MentionInputPositionerState
> {
  /**
   * How to align the popup relative to the specified side.
   * @default 'start'
   */
  align?: ComboboxPositionerProps['align']
}

export namespace MentionInputPositioner {
  export type State = MentionInputPositionerState
  export type Props = MentionInputPositionerProps
}
