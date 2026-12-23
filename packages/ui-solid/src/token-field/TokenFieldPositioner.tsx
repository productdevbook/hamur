import { merge } from 'solid-js'
import { useDirection } from '../direction-provider'
import { ComboboxPositioner } from '../combobox/ComboboxPositioner'
import type {
  ComboboxPositionerProps,
  ComboboxPositionerState,
} from '../combobox/ComboboxPositioner'
import type { TokenFieldPartProps } from './context'

/**
 * Positions the popup against the query in the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Token Field](https://base-ui.com/react/components/token-field)
 */
export function TokenFieldPositioner(props: TokenFieldPositionerProps) {
  const direction = useDirection()
  return ComboboxPositioner(
    merge(props, {
      get dir() {
        return (props as Record<string, any>).dir ?? direction()
      },
      get align() {
        return props.align ?? 'start'
      },
    }) as ComboboxPositionerProps,
  )
}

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
