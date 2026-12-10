import { h } from 'vue'
import type { VNode } from 'vue'
import type { LiveAnnouncerState } from '@hamur/ui-core'
import { liveAnnouncerPrimitive, liveAnnouncerTags } from '@hamur/ui-dom/live-announcer'
import { createBareParts } from '../primitive'
import type { Parts } from '../primitive'

export type { LiveAnnouncerState }

export { announce } from '@hamur/ui-dom'

export type { AnnounceOptions, LiveAnnouncerPoliteness } from '@hamur/ui-core'

const parts: Parts<typeof liveAnnouncerPrimitive, typeof liveAnnouncerTags> =
  /* @__PURE__ */ createBareParts(liveAnnouncerPrimitive, liveAnnouncerTags, {
    props: {},
    setup: () => ({
      attrs: (attrs) => attrs,
      after: () => [],
      wrap: () => () => [],
      end: (): VNode[] => [h(parts.Polite), h(parts.Assertive)],
    }),
  })

/**
 * A visually hidden element holding a polite and an assertive live region, which `announce()`
 * writes its messages into.
 * Renders a `<div>` element.
 */
export const LiveAnnouncer = parts.Root
