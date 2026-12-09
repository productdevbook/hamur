import type { ChangeEventDetails, REASONS } from '@hamur/ui-core'
import { ToggleGroup } from './parts'

export { ToggleGroup }
export type { ToggleGroupState } from './parts'

export interface ToggleGroupValueChangeEvent {
  value: string[]
  details: ChangeEventDetails<typeof REASONS.none>
}
