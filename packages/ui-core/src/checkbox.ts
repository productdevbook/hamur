import {
  forwardClickToInput,
  getHiddenInputChangeEvent,
  getHiddenInputStyle,
  handleHiddenInputClick,
  handleHiddenInputInvalid,
} from './checked-control'
import { createChangeEventDetails, REASONS } from './events'
import type { ChangeEventDetails } from './events'
import { fieldValidityMapping } from './field'
import type { CheckboxGroupChildProps, CheckboxGroupParentApi } from './checkbox-group'
import type { Props, StateAttributesMapping } from './props'

type NoneDetails = ChangeEventDetails<typeof REASONS.none>

/** Set on the root of a checkbox that controls the other checkboxes of a group. */
export const PARENT_CHECKBOX = 'data-parent'

export interface CheckboxState {
  checked: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
  indeterminate: boolean
}

/** The state `checkedChangeAction` adds (decision 210). */
export interface CheckboxActionState {
  /** Whether a `checkedChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last run failed, until the next change starts. */
  actionError: unknown
}

/** `data-indeterminate` comes from the `indeterminate` state key, so it replaces `data-checked`. */
export function getCheckboxStateAttributesMapping(state: {
  indeterminate: boolean
}): StateAttributesMapping<any> {
  return {
    checked(value: boolean): Record<string, string> {
      if (state.indeterminate) {
        return {}
      }
      return value ? { 'data-checked': '' } : { 'data-unchecked': '' }
    },
    ...fieldValidityMapping,
  }
}

/** Whether the indicator renders: the checkbox is ticked or mixed. */
export function isCheckboxIndicatorRendered(state: { checked: boolean; indeterminate: boolean }) {
  return state.checked || state.indeterminate
}

/** What a checkbox takes from the group it sits in. */
export interface CheckboxGroupBinding {
  /** Whether a parent drives this checkbox (the group has `allValues`). */
  isGroupedWithParent: boolean
  checked: boolean | undefined
  indeterminate: boolean | undefined
  onCheckedChange: ((checked: boolean, details: NoneDetails) => void) | undefined
  /** Props for the root, such as the parent's `aria-controls`. */
  rootProps: Props
}

/**
 * Resolves the checked state, indeterminate state and change handler that the group's parent
 * controller gives a checkbox: the parent's own for a parent checkbox, the child's for one with a
 * `value`, none for a checkbox outside a group or in one without `allValues`.
 */
export function resolveCheckboxGroupBinding(
  parentController: CheckboxGroupParentApi | undefined,
  parent: boolean,
  value: string | undefined,
): CheckboxGroupBinding {
  const isGroupedWithParent = parentController !== undefined
  let groupProps: Partial<CheckboxGroupChildProps> & { indeterminate?: boolean } & Props = {}
  if (parentController) {
    if (parent) {
      groupProps = parentController.getParentProps()
    } else if (value !== undefined) {
      groupProps = parentController.getChildProps(value)
    }
  }

  const { checked, indeterminate, onCheckedChange, ...rootProps } = groupProps
  return { isGroupedWithParent, checked, indeterminate, onCheckedChange, rootProps }
}

export interface CheckboxRootOptions {
  /** The rendered state: for a checkbox with a parent controller, the group's value. */
  checked: boolean
  indeterminate: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
  parent: boolean
  /** The id of the root element. */
  id: string | undefined
  labelledBy: string | undefined
  getInput(): HTMLInputElement | null
  setFocused?(focused: boolean): void
  /** Runs on blur of a checkbox that has its hidden input. */
  onBlur?(input: HTMLInputElement): void
}

export function getCheckboxRootProps(options: CheckboxRootOptions): Props {
  const { checked, indeterminate, disabled, readOnly, required, parent, id, labelledBy } = options
  return {
    id,
    role: 'checkbox',
    'aria-checked': indeterminate ? 'mixed' : checked,
    'aria-readonly': readOnly || undefined,
    'aria-required': required || undefined,
    'aria-labelledby': labelledBy,
    [PARENT_CHECKBOX]: parent ? '' : undefined,
    onFocus() {
      options.setFocused?.(true)
    },
    onBlur() {
      const input = options.getInput()
      if (!input) {
        return
      }
      options.onBlur?.(input)
    },
    onClick(event: any) {
      forwardClickToInput({ readOnly, disabled, getInput: options.getInput }, event)
    },
  }
}

export interface CheckboxInputOptions {
  checked: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
  parent: boolean
  form: string | undefined
  name: string | undefined
  /** The id of the input; `undefined` when the root carries the id (`nativeButton`). */
  id: string | undefined
  /** The `value` prop. */
  value: string | undefined
  /** Whether the checkbox sits in a `CheckboxGroup`. */
  grouped: boolean
  getRoot(): HTMLElement | null
  onCheckedChange?: ((checked: boolean, details: NoneDetails) => void) | undefined
  /** The parent controller's handler, for checkboxes whose group has `allValues`. */
  groupOnChange?: ((checked: boolean, details: NoneDetails) => void) | undefined
  /** Commits an uncontrolled change. */
  setChecked(checked: boolean): void
  /** Updates the group's value, for a plain grouped checkbox (no parent controller). */
  setGroupValue?: ((nextChecked: boolean, details: NoneDetails) => void) | undefined
  /** Frameworks without controlled inputs restore the DOM from state here. */
  onInputChanged?(input: HTMLInputElement): void
}

/**
 * The submitted `value` of the input. A grouped checkbox submits it only while ticked. `undefined`
 * keeps the attribute off, because React < 19 sets an empty value when `undefined` is passed.
 */
export function getCheckboxInputValue(
  options: Pick<CheckboxInputOptions, 'value' | 'grouped' | 'checked'>,
) {
  const { value, grouped, checked } = options
  if (value === undefined) {
    return undefined
  }
  return (grouped ? checked && value : value) || ''
}

export function getCheckboxInputProps(options: CheckboxInputOptions): Props {
  const { checked, disabled, readOnly, required, parent, form, name, id } = options
  const value = getCheckboxInputValue(options)
  return {
    checked,
    disabled,
    form,
    // parent checkboxes unset `name` to be excluded from form submission
    name: parent ? undefined : name,
    id,
    required,
    style: getHiddenInputStyle(name),
    onInvalid: handleHiddenInputInvalid,
    tabIndex: -1,
    type: 'checkbox',
    'aria-hidden': true,
    onChange(event: any) {
      const native = getHiddenInputChangeEvent(event)
      // Every path ends in `onInputChanged`, so a framework without controlled inputs can put the
      // DOM back from the state after a prevented, read-only or canceled change.
      if (native.defaultPrevented) {
        options.onInputChanged?.(event.currentTarget)
        return
      }

      if (readOnly) {
        event.preventDefault()
        options.onInputChanged?.(event.currentTarget)
        return
      }

      const nextChecked = event.currentTarget.checked as boolean
      const details = createChangeEventDetails(REASONS.none, native)

      options.onCheckedChange?.(nextChecked, details)
      if (details.isCanceled) {
        options.onInputChanged?.(event.currentTarget)
        return
      }

      options.groupOnChange?.(nextChecked, details)
      if (details.isCanceled) {
        options.onInputChanged?.(event.currentTarget)
        return
      }

      options.setChecked(nextChecked)
      options.setGroupValue?.(nextChecked, details)
      options.onInputChanged?.(event.currentTarget)
    },
    onClick: handleHiddenInputClick,
    onFocus() {
      options.getRoot()?.focus()
    },
    ...(value !== undefined ? { value } : {}),
  }
}

/**
 * Whether the extra `<input type="hidden">` that submits `uncheckedValue` renders: an unticked,
 * named checkbox outside a group that is not a parent.
 */
export function shouldRenderUncheckedValueInput(options: {
  checked: boolean
  grouped: boolean
  name: string | undefined
  parent: boolean
  uncheckedValue: string | undefined
}) {
  const { checked, grouped, name, parent, uncheckedValue } = options
  return !checked && !grouped && Boolean(name) && !parent && uncheckedValue !== undefined
}
