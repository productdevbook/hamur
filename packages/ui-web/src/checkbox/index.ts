import { checkboxPrimitive, checkboxTags } from '@hamur/ui-dom/checkbox'
import type { CheckboxApi } from '@hamur/ui-dom/checkbox'
import { defineControl } from '../internals/form'
import { controlRoot, groupOf, itemDisabledOf } from '../internals/field'

const parts = defineControl(checkboxPrimitive, checkboxTags, {
  parts: {
    root: controlRoot('checkbox-group', (instance, host) =>
      (instance.api as CheckboxApi).setParent(
        groupOf(host, 'checkbox-group'),
        itemDisabledOf(host),
      ),
    ),
  },
})

/** A control that a user can mark as checked or unchecked: `<hamur-checkbox>` and its indicator. */
export const Checkbox = { Root: parts.Root, Indicator: parts.Indicator }
