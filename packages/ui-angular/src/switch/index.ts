import type { ChangeEventDetails } from '@hamur/ui-core'
export { Switch, SwitchRoot, SwitchThumb } from './parts'
export type { SwitchRootState, SwitchThumbState } from './parts'

export interface SwitchCheckedChangeEvent {
  checked: boolean
  details: ChangeEventDetails
}
