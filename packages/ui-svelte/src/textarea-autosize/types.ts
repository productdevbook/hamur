import type { FieldRootState, TextareaAutosizeActions } from '@hamur/ui-core'
import type { HTMLTextareaAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'
import type { InputChangeEventDetails as FieldControlChangeEventDetails } from '../input/types'

export type TextareaAutosizeState = FieldRootState & { disabled: boolean }
export type TextareaAutosizeChangeEventReason = 'none'
export type TextareaAutosizeChangeEventDetails = FieldControlChangeEventDetails

export interface TextareaAutosizeProps
  extends
    PartProps<TextareaAutosizeState>,
    Omit<
      HTMLTextareaAttributes,
      keyof PartProps | 'id' | 'name' | 'value' | 'defaultValue' | 'disabled' | 'rows'
    > {
  id?: string | undefined
  name?: string | undefined
  /** Controlled value. Pair with `onValueChange`. */
  value?: string | number | undefined
  defaultValue?: string | number | undefined
  onValueChange?: ((value: string, details: TextareaAutosizeChangeEventDetails) => void) | undefined
  disabled?: boolean | undefined
  autofocus?: boolean | undefined
  /** The smallest height, in rows. @default 1 */
  minRows?: number | undefined
  /** The largest height, in rows. Past it the textarea scrolls. @default Infinity */
  maxRows?: number | undefined
  /** Called with the border-box height in CSS pixels after mount and after each change. */
  onHeightChange?: ((height: number) => void) | undefined
  /** `updateHeight()` sizes the textarea again after its value was written from script. */
  actionsRef?: { current: TextareaAutosizeActions | null } | undefined
}

export type TextareaAutosizeRootProps = TextareaAutosizeProps
