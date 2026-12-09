import type { ChangeEventDetails } from '@hamur/ui-core'
import { isRadioGroupDisabled, radioGroupPrimitive } from '@hamur/ui-dom/radio-group'
import type { RadioGroupApi } from '@hamur/ui-dom/radio-group'
import { useFieldContext } from '../internals'
import type { FieldValidationApi } from '../internals'
import { injectInstance, useOption } from '../primitive'

/** What a custom part reads from the `RadioGroup` it sits in. */
export interface RadioGroupContextValue {
  readonly disabled: boolean | undefined
  readonly readOnly: boolean | undefined
  readonly required: boolean | undefined
  readonly form: string | undefined
  readonly name: string | undefined
  readonly checkedValue: unknown
  setCheckedValue(value: any, details: ChangeEventDetails): void
  /** Whether the group got an arrow key since it last had focus (the next focus selects). */
  readonly touched: boolean
  setTouched(touched: boolean): void
  readonly validation: FieldValidationApi
  /** Reports a radio's input to the group, which forwards one of them through its `inputRef`. */
  registerInputRef(element: HTMLInputElement | null): (() => void) | undefined
  /** The radios put their own DOM state back after a change: this registers nothing. */
  registerRestore(restore: () => void): () => void
  restoreInputs(): void
}

const select = (
  state: Parameters<typeof isRadioGroupDisabled>[0] & { touched: boolean },
  options: Parameters<typeof isRadioGroupDisabled>[1] & {
    readOnly: boolean
    required: boolean
    form?: string | undefined
    name?: string | undefined
  },
) => ({
  disabled: isRadioGroupDisabled(state, options),
  readOnly: options.readOnly,
  required: options.required,
  form: options.form,
  name: state.field.name ?? options.name,
  checkedValue: state.value,
  touched: state.touched,
})

/** The nearest `RadioGroup`'s context, or `undefined` outside one. */
export function useRadioGroupContext(): RadioGroupContextValue | undefined {
  const instance = injectInstance(radioGroupPrimitive)
  const field = useFieldContext()
  if (!instance) return undefined
  const api = instance.api as unknown as RadioGroupApi
  const view = useOption(instance, select)
  return {
    get disabled() {
      return view.value.disabled
    },
    get readOnly() {
      return view.value.readOnly
    },
    get required() {
      return view.value.required
    },
    get form() {
      return view.value.form
    },
    get name() {
      return view.value.name
    },
    get checkedValue() {
      return view.value.checkedValue
    },
    get touched() {
      return view.value.touched
    },
    setCheckedValue: api.setValue,
    setTouched: api.setTouched,
    validation: field.validation,
    registerInputRef: api.registerInput,
    registerRestore: () => () => {},
    restoreInputs() {},
  }
}
