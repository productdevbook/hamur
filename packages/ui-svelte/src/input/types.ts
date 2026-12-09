import type { ChangeEventDetails, FieldRootState } from '@hamur/ui-core'
import type { HTMLInputAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export type InputState = FieldRootState & { disabled: boolean }

export type InputChangeEventDetails = ChangeEventDetails<'none'>

export interface InputProps
  extends
    PartProps<InputState>,
    Omit<
      HTMLInputAttributes,
      keyof PartProps | 'value' | 'defaultValue' | 'disabled' | 'id' | 'name'
    > {
  id?: string | undefined
  name?: string | undefined
  /** Controlled value. Pair with `onValueChange`. */
  value?: string | number | undefined
  defaultValue?: string | number | undefined
  onValueChange?: ((value: string, details: InputChangeEventDetails) => void) | undefined
  disabled?: boolean | undefined
  autofocus?: boolean | undefined
}

export type InputRootProps = InputProps
