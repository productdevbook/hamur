import { checkboxGroupPrimitive, checkboxGroupTags } from '@hamur/ui-core/checkbox-group'
import { CheckboxGroupFieldLink } from '@hamur/ui-dom/checkbox-group'
import { defineControl } from '../internals/form'
import { groupRoot } from '../internals/field'

/** Shared state for a series of checkboxes: `<hamur-checkbox-group>`. */
export const CheckboxGroup = defineControl(checkboxGroupPrimitive, checkboxGroupTags, {
  formAssociated: true,
  parts: {
    root: { ...groupRoot(CheckboxGroupFieldLink, { groupField: true }), disabledByItems: true },
  },
}).Root
