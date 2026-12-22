import { h } from 'vue'
import { STICKY_CSS } from '@hamur/ui-core'
import type { StickySide } from '@hamur/ui-core'
import { stickyPrimitive, stickyTags } from '@hamur/ui-dom/sticky'
import type {
  StickyRevealTarget,
  StickyRevealedChangeDetails,
  StickyStuckChangeDetails,
} from '@hamur/ui-dom/sticky'
import { useCSPContext } from '../csp-provider'
import { createBareParts } from '../primitive'

export interface StickyState {
  /** The edge the element holds. */
  side: StickySide
  /** Whether the element is shifted from its place to hold its edge. */
  stuck: boolean
  /** Whether `revealTarget` keeps the element hidden. */
  hidden: boolean
  /** Whether the element is taller than the space the other layers leave. */
  overflowing: boolean
}

export type StickyStuckChangeEventReason = StickyStuckChangeDetails['reason']
export type StickyStuckChangeEventDetails = StickyStuckChangeDetails
export type StickyRevealedChangeEventReason = StickyRevealedChangeDetails['reason']
export type StickyRevealedChangeEventDetails = StickyRevealedChangeDetails
export type { StickyRevealTarget, StickySide }

export const StickyDataAttributes = {
  /** The edge the element holds: `top` or `bottom`. */
  side: 'data-side',
  /** Present while the element is shifted from its place to hold its edge. */
  stuck: 'data-stuck',
  /** Present while `revealTarget` keeps the element hidden and `inert`. */
  hidden: 'data-hidden',
  /** Present when the element is taller than the space the other layers leave. */
  overflowing: 'data-overflowing',
} as const
export const StickyCssVars = {
  /** The height the earlier layers of its side cover, in pixels. */
  offset: '--sticky-offset',
  /** The scroll container's height without the other layers, in pixels. */
  availableHeight: '--sticky-available-height',
} as const

/**
 * An element that its CSS pins to an edge of its scroll container, stacked with the others there.
 * Renders a `<div>` element.
 */
export const Sticky = /* @__PURE__ */ createBareParts(stickyPrimitive, stickyTags, {
  props: {},
  setup() {
    const csp = useCSPContext()
    return {
      attrs: (rest) => rest,
      after: () => [],
      start: () => {
        const { nonce, disableStyleElements } = csp.value
        // As `innerHTML`: the server renderer escapes a text child, and a `<style>` is raw text.
        return disableStyleElements ? [] : [h('style', { '^nonce': nonce, innerHTML: STICKY_CSS })]
      },
    }
  },
}).Root
