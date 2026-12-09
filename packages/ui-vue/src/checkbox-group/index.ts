import { checkboxGroupPrimitive, checkboxGroupTags } from '@hamur/ui-core/checkbox-group'
import type { FieldRootState } from '@hamur/ui-core'
import { CheckboxGroupFieldLink } from '@hamur/ui-dom/checkbox-group'
import { createBareParts } from '../primitive'
import { groupControl } from '../primitive-form'

export { useCheckboxGroupContext } from './context'
export type { CheckboxGroupContextValue } from './context'

export interface CheckboxGroupState extends FieldRootState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

const parts = createBareParts(
  checkboxGroupPrimitive,
  checkboxGroupTags,
  groupControl(CheckboxGroupFieldLink),
)

/**
 * Provides a shared state to a series of checkboxes.
 * Renders a `<div>` element.
 */
export const CheckboxGroup = parts.Root
