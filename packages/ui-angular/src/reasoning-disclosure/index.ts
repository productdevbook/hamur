import {
  ReasoningDisclosureRoot,
  ReasoningDisclosureTrigger,
  ReasoningDisclosureTime,
  ReasoningDisclosurePanel,
  ReasoningDisclosureViewport,
  ReasoningDisclosureStatus,
} from './parts'

export {
  ReasoningDisclosureRoot,
  ReasoningDisclosureTrigger,
  ReasoningDisclosureTime,
  ReasoningDisclosurePanel,
  ReasoningDisclosureViewport,
  ReasoningDisclosureStatus,
}
export type {
  ReasoningDisclosureRootState,
  ReasoningDisclosureTriggerState,
  ReasoningDisclosureTimeState,
  ReasoningDisclosurePanelState,
  ReasoningDisclosureViewportState,
  ReasoningDisclosureStatusState,
} from './parts'
export type {
  ReasoningDisclosureDurationChangeEventDetails,
  ReasoningDisclosureLabels,
  ReasoningDisclosureOpenChangeEventDetails,
  ReasoningDisclosureRunStatus,
} from '@hamur/ui-core'

/** Every part of the block, for `imports: [ReasoningDisclosure]`. */
export const ReasoningDisclosure = [
  ReasoningDisclosureRoot,
  ReasoningDisclosureTrigger,
  ReasoningDisclosureTime,
  ReasoningDisclosurePanel,
  ReasoningDisclosureViewport,
  ReasoningDisclosureStatus,
] as const
