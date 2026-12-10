import type { ChangeEventDetails, REASONS } from '@hamur/ui-core'
import { CheckboxGroup } from './parts'

export { CheckboxGroup }
export type { CheckboxGroupState } from './parts'

export interface CheckboxGroupValueChangeEvent {
  value: string[]
  details: ChangeEventDetails<typeof REASONS.none>
}
