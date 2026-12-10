import { RadioGroupFieldLink, radioGroupPrimitive, radioGroupTags } from '@hamur/ui-dom/radio-group'
import { defineControl } from '../internals/form'
import { groupRoot } from '../internals/field'

/** Shared state for a series of radio buttons: `<hamur-radio-group>`. */
export const RadioGroup = defineControl(radioGroupPrimitive, radioGroupTags, {
  parts: {
    root: groupRoot(RadioGroupFieldLink, {
      legend: true,
      scoped: false,
      roving: true,
      groupField: true,
    }),
  },
}).Root
