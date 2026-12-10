import type { Snippet } from 'svelte'
import type {
  FieldRootState,
  FieldValidate,
  FieldValidityData,
  FormValidationMode,
} from '@hamur/ui-core'
import type { InputChangeEventDetails, InputProps } from '../input/types'
import type { TransitionStatus } from '../internals/internals.svelte'
import type { PartProps } from '../internals/primitive.svelte'

export interface FieldRootActions {
  /** Validates the field now. */
  validate(): void
}

export interface FieldRootProps extends PartProps<FieldRootState> {
  name?: string | undefined
  disabled?: boolean | undefined
  invalid?: boolean | undefined
  dirty?: boolean | undefined
  touched?: boolean | undefined
  /** Returns an error message (or messages) for an invalid value, otherwise `null`. */
  validate?: FieldValidate | undefined
  validationMode?: FormValidationMode | undefined
  /** Debounce of `validate` on change, in milliseconds. */
  validationDebounceTime?: number | undefined
  /** A ref to imperative actions: `validate` validates the field now. */
  actionsRef?: { current: FieldRootActions | null } | undefined
}

export interface FieldItemProps extends PartProps<FieldRootState> {
  disabled?: boolean | undefined
}

export interface FieldLabelProps extends PartProps<FieldRootState> {
  id?: string | undefined
  /** Set to `false` when `render` produces something other than a `<label>`. */
  nativeLabel?: boolean | undefined
}

export interface FieldDescriptionProps extends PartProps<FieldRootState> {
  id?: string | undefined
}

export interface FieldErrorState extends FieldRootState {
  transitionStatus: TransitionStatus
}

export interface FieldErrorProps extends PartProps<FieldErrorState> {
  id?: string | undefined
  /**
   * Whether to render. `true` always renders; a `ValidityState` key renders only for that error.
   * By default it renders while the field has an error.
   */
  match?: boolean | keyof ValidityState | undefined
}

export interface FieldValidityState extends Omit<FieldValidityData, 'state'> {
  validity: FieldValidityData['state']
  transitionStatus: TransitionStatus
}

export interface FieldValidityProps {
  /** Receives the validity data, with the native `ValidityState` as `validity`. */
  children?: Snippet<[state: FieldValidityState]> | undefined
}

export type FieldControlProps = InputProps
export type FieldControlChangeEventDetails = InputChangeEventDetails
