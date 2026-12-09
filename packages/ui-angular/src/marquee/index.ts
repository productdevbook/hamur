import type {
  MarqueeLabels,
  MarqueeOrientation,
  MarqueePlayingChangeEventDetails,
  MarqueePlayingChangeReason,
  MarqueeRootActions,
} from '@hamur/ui-core'
import { MarqueeContentElement, MarqueePlayControl, MarqueeRoot, MarqueeViewport } from './parts'
import type { MarqueeContentElementState } from './parts'
import { MarqueeContent } from './marqueeParts'

export { MarqueeContent, MarqueeContentElement, MarqueePlayControl, MarqueeRoot, MarqueeViewport }
export type { MarqueePlayControlState, MarqueeRootState, MarqueeViewportState } from './parts'
export type { MarqueeContentContext, MarqueeContentProps } from './marqueeParts'

export type { MarqueeLabels, MarqueeOrientation, MarqueeRootActions }
export type MarqueeContentState = MarqueeContentElementState
export type MarqueeRootPlayingChangeEventReason = MarqueePlayingChangeReason
export type MarqueeRootPlayingChangeEventDetails = MarqueePlayingChangeEventDetails

/** `playingChange`: the motion starts or stops. */
export interface MarqueePlayingChangeEvent {
  playing: boolean
  details: MarqueeRootPlayingChangeEventDetails
}

/** Every part of the marquee, for `imports: [Marquee]`. */
export const Marquee = [
  MarqueeRoot,
  MarqueePlayControl,
  MarqueeViewport,
  MarqueeContent,
  MarqueeContentElement,
] as const
