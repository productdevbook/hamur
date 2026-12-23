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
} from '../../../../src/stories'
import type { PartDef } from '../../renderer'

export const Stories = {
  Root: {
    kind: 'part',
    directive: StoriesRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onPlayingChange: ['playingChange', (event) => [event.playing, event.details]],
      onMutedChange: ['mutedChange', (event) => [event.muted, event.details]],
      onItemSeen: ['itemSeen', (event) => [event.value, event.details]],
      onComplete: ['complete', (details) => [details]],
      onStartReached: ['startReached', (details) => [details]],
    },
  } satisfies PartDef,
  Progress: {
    kind: 'part',
    directive: StoriesProgress,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  ProgressSegment: {
    kind: 'part',
    directive: StoriesProgressSegment,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  AutoplayControl: {
    kind: 'part',
    directive: StoriesAutoplayControl,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  MuteButton: {
    kind: 'part',
    directive: StoriesMuteButton,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: StoriesViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Item: {
    kind: 'part',
    directive: StoriesItem,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Previous: {
    kind: 'part',
    directive: StoriesPrevious,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Next: {
    kind: 'part',
    directive: StoriesNext,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
}
