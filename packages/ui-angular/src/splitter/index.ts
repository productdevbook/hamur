import type {
  SplitterChangeEventDetails,
  SplitterChangeReason,
  SplitterValue,
} from '@hamur/ui-core'
import type { SplitterActions } from '@hamur/ui-dom/splitter'
import { Splitter, SplitterPanel, SplitterRoot, SplitterSeparator } from './parts'

export { Splitter, SplitterPanel, SplitterRoot, SplitterSeparator }
export type { SplitterPanelState, SplitterRootState, SplitterSeparatorState } from './parts'

export type SplitterRootActions = SplitterActions
export type SplitterRootChangeEventReason = SplitterChangeReason
export type SplitterRootChangeEventDetails = SplitterChangeEventDetails

/** `valueChange` and `valueCommitted`: each Panel's size in percent, by its `value`. */
export interface SplitterValueChangeEvent {
  value: SplitterValue
  details: SplitterRootChangeEventDetails
}
