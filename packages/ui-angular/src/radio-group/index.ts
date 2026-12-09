import type { ChangeEventDetails, REASONS } from '@hamur/ui-core'
import { RadioGroup } from './parts'

export { RadioGroup }
export type { RadioGroupState } from './parts'

export interface RadioGroupValueChangeEvent {
  value: any
  details: ChangeEventDetails<typeof REASONS.none>
}
