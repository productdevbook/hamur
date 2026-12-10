import type { ChangeEventDetails } from '@hamur/ui-core'

export { Toggle } from './parts'
export type { ToggleState } from './parts'

export interface TogglePressedChangeEvent {
  pressed: boolean
  details: ChangeEventDetails
}
