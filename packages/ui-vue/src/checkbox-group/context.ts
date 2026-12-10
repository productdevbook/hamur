import { checkboxGroupPrimitive } from '@hamur/ui-core/checkbox-group'
import type { CheckboxGroupApi } from '@hamur/ui-core/checkbox-group'
import { checkboxGroupParentApi } from '@hamur/ui-dom/checkbox-group'
import type { ChangeEventDetails, CheckboxGroupParentApi } from '@hamur/ui-core'
import { useFieldContext, useLabelableContext } from '../internals'
import type { FieldValidationApi, LabelableContext } from '../internals'
import { injectInstance, useOption } from '../primitive'

/** What a custom part reads from the `CheckboxGroup` it sits in. */
export interface CheckboxGroupContextValue {
  readonly value: string[]
  readonly allValues: string[] | undefined
  setValue(value: string[], details: ChangeEventDetails): void
  readonly disabled: boolean
  /** The parent checkbox's registry, delegated to the group's instance. */
  readonly parent: CheckboxGroupParentApi
  readonly validation: FieldValidationApi
  readonly registerControlId: LabelableContext['registerControlId']
}

const select = (
  state: { value: string[]; field: { disabled?: boolean } },
  options: { allValues?: string[]; disabled?: boolean },
) => ({
  value: state.value,
  allValues: options.allValues,
  disabled: Boolean(options.disabled || state.field.disabled),
})

/** The nearest `CheckboxGroup`'s context, or `undefined` outside one. */
export function useCheckboxGroupContext(): CheckboxGroupContextValue | undefined {
  const instance = injectInstance(checkboxGroupPrimitive)
  const field = useFieldContext()
  const { registerControlId } = useLabelableContext()
  if (!instance) return undefined
  const api = instance.api as CheckboxGroupApi
  const view = useOption(instance, select)
  return {
    get value() {
      return view.value.value
    },
    get allValues() {
      return view.value.allValues
    },
    get disabled() {
      return view.value.disabled
    },
    setValue: api.setValue,
    parent: checkboxGroupParentApi(instance),
    validation: field.validation,
    registerControlId,
  }
}
