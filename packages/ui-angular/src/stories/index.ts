import {
  StoriesRoot,
  StoriesProgress,
  StoriesProgressSegment,
  StoriesAutoplayControl,
  StoriesMuteButton,
  StoriesViewport,
  StoriesItem,
  StoriesPrevious,
  StoriesNext,
} from './parts'

export {
  StoriesRoot,
  StoriesProgress,
  StoriesProgressSegment,
  StoriesAutoplayControl,
  StoriesMuteButton,
  StoriesViewport,
  StoriesItem,
  StoriesPrevious,
  StoriesNext,
}
export type {
  StoriesRootState,
  StoriesProgressState,
  StoriesProgressSegmentState,
  StoriesAutoplayControlState,
  StoriesMuteButtonState,
  StoriesViewportState,
  StoriesItemState,
  StoriesPreviousState,
  StoriesNextState,
} from './parts'
export type {
  StoriesChangeEventDetails,
  StoriesChangeReason,
  StoriesCompleteEventDetails,
  StoriesCompleteReason,
  StoriesItemSeenEventDetails,
  StoriesLabels,
  StoriesMutedChangeEventDetails,
  StoriesMutedChangeReason,
  StoriesPlayingChangeEventDetails,
  StoriesPlayingChangeReason,
  StoriesStartReachedEventDetails,
  StoriesStartReachedReason,
} from '@hamur/ui-core'
export type {
  StoriesChangeEventDetails as StoriesRootChangeEventDetails,
  StoriesPlayingChangeEventDetails as StoriesRootPlayingChangeEventDetails,
  StoriesMutedChangeEventDetails as StoriesRootMutedChangeEventDetails,
  StoriesItemSeenEventDetails as StoriesRootItemSeenEventDetails,
  StoriesCompleteEventDetails as StoriesRootCompleteEventDetails,
  StoriesStartReachedEventDetails as StoriesRootStartReachedEventDetails,
} from '@hamur/ui-core'
export type { StoriesActions as StoriesRootActions } from '@hamur/ui-dom/stories'

/** Every part of the stories, for `imports: [Stories]`. */
export const Stories = [
  StoriesRoot,
  StoriesProgress,
  StoriesProgressSegment,
  StoriesAutoplayControl,
  StoriesMuteButton,
  StoriesViewport,
  StoriesItem,
  StoriesPrevious,
  StoriesNext,
] as const
