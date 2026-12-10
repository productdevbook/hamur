import { RadioGroupFieldLink } from '@hamur/ui-dom/radio-group'
import type { RootCapability } from '../primitive'
import { groupControl } from '../primitive-form'

/** The RadioGroup is its Field's control, and its roving focus gives each radio its tab stop. */
export const radioGroupParent: RootCapability = groupControl(RadioGroupFieldLink, {
  legend: true,
  roving: true,
  scoped: false,
})
