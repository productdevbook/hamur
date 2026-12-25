import { RadioGroupFieldLink, radioGroupPrimitive, radioGroupTags } from '@hamur/ui-dom/radio-group'
import { defineControl } from '../internals/form'
import { groupRoot } from '../internals/field'
import { attributeOption } from '../internals/own-parts'

/** Shared state for a series of radio buttons: `<hamur-radio-group>`. */
export const RadioGroup = defineControl(radioGroupPrimitive, radioGroupTags, {
  formAssociated: true,
  parts: {
    root: {
      disabledByItems: true,
      ...groupRoot(RadioGroupFieldLink, {
        legend: true,
        scoped: false,
        roving: true,
        groupField: true,
      }),
      options: attributeOption('value', 'defaultValue'),
    },
  },
}).Root
