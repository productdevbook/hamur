import {
  getReasoningDisclosurePanelAnimationOverride,
  reasoningDisclosurePrimitive,
  reasoningDisclosureTags,
  reasoningDisclosureTimeText,
} from '@hamur/ui-dom/reasoning-disclosure'
import { changeEvents } from '../internals/events'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { fallbackText } from '../internals/text'

const parts: Elements<typeof reasoningDisclosurePrimitive, typeof reasoningDisclosureTags> =
  defineParts(reasoningDisclosurePrimitive, reasoningDisclosureTags, {
    parts: {
      root: { options: (host) => changeEvents(host, ['duration']) },
      time: fallbackText((view) => reasoningDisclosureTimeText(view.state, view.options)),
      // `animation-name: none` after the author's style while an open must not replay its keyframes.
      panel: {
        attrs: (attrs, instance) =>
          getReasoningDisclosurePanelAnimationOverride(instance)
            ? { ...attrs, style: `${attrs.style ?? ''};animation-name:none` }
            : attrs,
      },
    },
  })

/**
 * A block that opens while output streams in and closes when it is done:
 * `<hamur-reasoning-disclosure>` and its parts.
 */
export const ReasoningDisclosure = {
  Root: parts.Root,
  Trigger: parts.Trigger,
  Time: parts.Time,
  Panel: parts.Panel,
  Viewport: parts.Viewport,
  Status: parts.Status,
}
