import { SaveBarBar, SaveBarDiscard, SaveBarRoot, SaveBarSave, SaveBarStatus } from './parts'

export { SaveBarBar, SaveBarDiscard, SaveBarRoot, SaveBarSave, SaveBarStatus }
export type {
  SaveBarBarState,
  SaveBarDiscardState,
  SaveBarSaveState,
  SaveBarStatusState,
} from './parts'
export type {
  SaveBarActionEventDetails,
  SaveBarActions as SaveBarRootActions,
  SaveBarDirtyChangeEventDetails,
  SaveBarLabels,
  SaveBarReason as SaveBarRootChangeEventReason,
  SaveBarSaveEventDetails,
  SaveBarSaveResult,
} from '@hamur/ui-core'
export type { SaveBarForm } from '@hamur/ui-dom/save-bar'

/** Every part of the save bar, for `imports: [SaveBar]`. */
export const SaveBar = [
  SaveBarRoot,
  SaveBarBar,
  SaveBarStatus,
  SaveBarSave,
  SaveBarDiscard,
] as const
