import { LogContent, LogItem, LogJumpToEnd, LogRoot, LogStatus, LogViewport } from './parts'

export { LogContent, LogItem, LogJumpToEnd, LogRoot, LogStatus, LogViewport }
export type {
  LogContentState,
  LogItemState,
  LogJumpToEndState,
  LogRootState,
  LogStatusState,
  LogViewportState,
} from './parts'
export type { LogAnnounce, LogLabels } from '@hamur/ui-core'
export type { LogActions as LogRootActions } from '@hamur/ui-dom/log'

/** Every part of the log, for `imports: [Log]`. */
export const Log = [LogRoot, LogViewport, LogContent, LogItem, LogJumpToEnd, LogStatus] as const
