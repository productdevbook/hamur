import {
  getCheckboxGroupControls,
  getCheckboxGroupFormValue,
  getCheckboxGroupParentState,
  isCheckboxGroupDirty,
  isCheckboxGroupFilled,
} from '@hamur/ui-core/checkbox-group'
import type {
  CheckboxGroupApi,
  CheckboxGroupParentApi,
  CheckboxGroupView,
} from '@hamur/ui-core/checkbox-group'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'

/** What a CheckboxGroup's root read in its render. */
export type CheckboxGroupFieldInput = GroupFieldInput

const valueOf = (instance: AnyInstance) => (instance.state as { value: string[] }).value

const CHECKBOX_GROUP_FIELD: GroupFieldKind = {
  value: valueOf,
  // Unnamed: the Field's name, echoed back as its registered name, would outlive its removal.
  registration: (_, field, disabled) => ({
    enabled: Boolean(field.name) && !disabled,
    name: undefined,
  }),
  formValue: (value, form, inputs) => getCheckboxGroupFormValue(value as string[], form, inputs),
  filled: (value) => isCheckboxGroupFilled(value as string[]),
  dirty: (value, initialValue) => isCheckboxGroupDirty(value as string[], initialValue),
  fillsOnMount: true,
  clearsControlId: true,
  errorsName: (_, field) => field.name,
}

/**
 * A CheckboxGroup's side of its Field (`GroupFieldLink`): its labelable scope's control id is
 * `null`, so a Field label names it through `aria-labelledby` only.
 */
export class CheckboxGroupFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, CHECKBOX_GROUP_FIELD)
  }
}

/**
 * A group's parent checkbox registry for a consumer that drives a parent by hand (a renderer's
 * public context): delegated to the instance, so the ids and disabled states it registers are the
 * ones the primitive checkboxes report to, and a press runs the instance's change.
 */
export function checkboxGroupParentApi(instance: AnyInstance): CheckboxGroupParentApi {
  const api = instance.api as unknown as CheckboxGroupApi
  const view = () => ({
    state: instance.state as unknown as CheckboxGroupView,
    options: instance.options as never,
  })
  return {
    get disabledStates() {
      return view().state.childDisabled
    },
    registerChildId: api.registerChild,
    getParentProps() {
      const { state, options } = view()
      return {
        ...getCheckboxGroupParentState(state, options),
        'aria-controls': getCheckboxGroupControls(state, options),
        onCheckedChange: (_, details) => api.toggleParent(details as never),
      }
    },
    getChildProps: (value) => ({
      checked: view().state.value.includes(value),
      onCheckedChange: (checked, details) => api.toggleChild(value, checked, details as never),
    }),
  }
}
