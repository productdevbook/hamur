import { storiesPrimitive, storiesTags } from '@hamur/ui-dom/stories'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'

const parts: Elements<typeof storiesPrimitive, typeof storiesTags> = defineParts(
  storiesPrimitive,
  storiesTags,
)

/**
 * One group of timed stories: `<hamur-stories>` and its parts. Name it with `aria-label` or
 * `aria-labelledby`.
 */
export const Stories = {
  Root: parts.Root,
  Progress: parts.Progress,
  ProgressSegment: parts.ProgressSegment,
  AutoplayControl: parts.AutoplayControl,
  MuteButton: parts.MuteButton,
  Viewport: parts.Viewport,
  Item: parts.Item,
  Previous: parts.Previous,
  Next: parts.Next,
}
