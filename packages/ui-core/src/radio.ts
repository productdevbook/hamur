import {
  getHiddenInputChangeEvent,
  getHiddenInputStyle,
  handleHiddenInputClick,
  handleHiddenInputInvalid,
} from './checked-control'
import { createChangeEventDetails, REASONS } from './events'
import type { ChangeEventDetails } from './events'
import { fieldValidityMapping } from './field'
import type { Props } from './props'

type NoneDetails = ChangeEventDetails<typeof REASONS.none>

export interface RadioState {
  checked: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
}

/** Without the transition status, which the indicator adds. */
export const radioStateAttributes = {
  checked(value: boolean): Record<string, string> {
    return value ? { 'data-checked': '' } : { 'data-unchecked': '' }
  },
  ...fieldValidityMapping,
}

/** The string the hidden input submits for a radio's value. */
export function serializeValue(value: unknown): string {
  if (value == null) {
    return ''
  }
  if (typeof value === 'string') {
    return value
  }
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

/** What a radio takes from the group and Field it sits in. */
export interface RadioGroupValues {
  disabled: boolean | undefined
  readOnly: boolean | undefined
  required: boolean | undefined
  checkedValue: unknown
}

export function resolveRadioState(options: {
  /** `undefined` outside a RadioGroup. */
  group: RadioGroupValues | undefined
  fieldDisabled: boolean | undefined
  fieldItemDisabled: boolean | undefined
  value: unknown
  disabled: boolean
  readOnly: boolean
  required: boolean
}): RadioState {
  const { group } = options
  return {
    disabled: Boolean(
      options.fieldDisabled || options.fieldItemDisabled || group?.disabled || options.disabled,
    ),
    readOnly: Boolean(group?.readOnly || options.readOnly),
    required: Boolean(group?.required || options.required),
    // Outside a group, only the radio with the empty value counts as checked.
    checked: group ? group.checkedValue === options.value : options.value === '',
  }
}

export interface RadioInputOptions extends RadioState {
  id: string | undefined
  name: string | undefined
  form: string | undefined
  value: unknown
  getRoot(): HTMLElement | null
  /** Commits the value in the group. */
  setCheckedValue(value: any, details: NoneDetails): void
  /** Marks the Field as touched. */
  setFieldTouched(touched: boolean): void
}

export function getRadioInputProps(options: RadioInputOptions): Props {
  const { checked, disabled, readOnly, required, id, name, form, value } = options
  return {
    type: 'radio',
    form,
    id,
    name,
    tabIndex: -1,
    style: getHiddenInputStyle(name),
    onInvalid: handleHiddenInputInvalid,
    'aria-hidden': true,
    ...(value !== undefined ? { value: serializeValue(value) } : {}),
    disabled,
    checked,
    required,
    readOnly,
    onChange(event: any) {
      const native = getHiddenInputChangeEvent(event)
      if (native.defaultPrevented) {
        return
      }

      if (disabled || readOnly || value === undefined) {
        return
      }

      const details = createChangeEventDetails(REASONS.none, native)

      options.setCheckedValue(value, details)

      if (details.isCanceled) {
        return
      }

      options.setFieldTouched(true)
    },
    onClick: handleHiddenInputClick,
    onFocus() {
      options.getRoot()?.focus()
    },
  }
}
