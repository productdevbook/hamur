'use client'
import * as React from 'react'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { ComboboxPositioner } from '../../combobox/positioner/ComboboxPositioner'
import type {
  ComboboxPositionerProps,
  ComboboxPositionerState,
} from '../../combobox/positioner/ComboboxPositioner'
import type { TokenFieldPartProps } from '../utils/TokenFieldPartProps'

/**
 * Positions the popup against the query in the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Token Field](https://base-ui.com/react/components/token-field)
 */
export const TokenFieldPositioner = function TokenFieldPositioner(
  props: TokenFieldPositioner.Props,
) {
  const { align = 'start', ...rest } = props
  return (
    <ComboboxPositioner dir={useDirection()} {...(rest as ComboboxPositionerProps)} align={align} />
  )
} as unknown as React.ForwardRefExoticComponent<
  TokenFieldPositioner.Props & React.RefAttributes<HTMLDivElement>
>

export type TokenFieldPositionerState = ComboboxPositionerState

export interface TokenFieldPositionerProps extends TokenFieldPartProps<
  ComboboxPositionerProps,
  TokenFieldPositionerState
> {
  /**
   * How to align the popup relative to the specified side.
   * @default 'start'
   */
  align?: ComboboxPositionerProps['align']
}

export namespace TokenFieldPositioner {
  export type State = TokenFieldPositionerState
  export type Props = TokenFieldPositionerProps
}
