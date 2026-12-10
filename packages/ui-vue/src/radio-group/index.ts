import { radioGroupPrimitive, radioGroupTags } from '@hamur/ui-dom/radio-group'
import type { FieldRootState, RadioGroupState } from '@hamur/ui-core'
import { createParts } from '../primitive'
import { radioGroupParent } from './radioGroupParent'

export { useRadioGroupContext } from './context'
export type { RadioGroupContextValue } from './context'

export interface RadioGroupRootState extends FieldRootState, RadioGroupState {
  disabled: boolean
}

const parts = createParts(radioGroupPrimitive, radioGroupTags, radioGroupParent)

/**
 * Provides a shared state to a series of radio buttons.
 * Renders a `<div>` element.
 */
export const RadioGroup = parts.Root
