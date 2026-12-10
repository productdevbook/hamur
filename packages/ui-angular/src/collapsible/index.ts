import type { CollapsibleChangeEventDetails } from '@hamur/ui-core'

export { CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel } from './parts'
export type { CollapsibleRootState, CollapsibleTriggerState, CollapsiblePanelState } from './parts'
export type { CollapsibleRootDefaultInputs } from './collapsibleParts'
export type { CollapsibleChangeEventDetails }
export interface CollapsibleOpenChangeEvent {
  open: boolean
  details: CollapsibleChangeEventDetails
}
export { provideDefaultInputs } from '../internals/defaultInputs'
