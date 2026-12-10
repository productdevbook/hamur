import { merge } from 'solid-js'
import { useDirection } from '../direction-provider'
import { ComboboxPositioner } from '../combobox/ComboboxPositioner'
import type {
  ComboboxPositionerProps,
  ComboboxPositionerState,
} from '../combobox/ComboboxPositioner'
import type { MentionInputPartProps } from './context'

/**
 * Positions the popup against the trigger character in the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Mention Input](https://base-ui.com/react/components/mention-input)
 */
export function MentionInputPositioner(props: MentionInputPositionerProps) {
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
