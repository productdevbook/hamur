import type { PartProps } from '../internals/primitive.svelte'

export interface FieldsetRootState {
  disabled: boolean
}

export interface FieldsetRootProps extends PartProps<FieldsetRootState> {
  /** Whether the fieldset and every Field inside it is disabled. */
  disabled?: boolean | undefined
}

export interface FieldsetLegendProps extends PartProps<FieldsetRootState> {
  id?: string | undefined
}
