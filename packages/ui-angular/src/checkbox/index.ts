import type { ChangeEventDetails } from '@hamur/ui-core'
import { Checkbox, CheckboxIndicator, CheckboxRoot } from './parts'

export { Checkbox, CheckboxIndicator, CheckboxRoot }
export type { CheckboxIndicatorState, CheckboxRootState } from './parts'

export interface CheckboxCheckedChangeEvent {
  checked: boolean
  details: ChangeEventDetails
}
