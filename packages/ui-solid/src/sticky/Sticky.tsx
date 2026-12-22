import { createComponent, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { STICKY_CSS } from '@hamur/ui-core'
import type { StickySide } from '@hamur/ui-core'
import { stickyPrimitive, stickyTags } from '@hamur/ui-dom/sticky'
import type {
  StickyRevealTarget,
  StickyRevealedChangeDetails,
  StickyStuckChangeDetails,
} from '@hamur/ui-dom/sticky'
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

const parts = createParts(stickyPrimitive, stickyTags)

/**
 * An element that its CSS pins to an edge of its scroll container, stacked with the others there.
 * Renders a `<div>` element.
 */
export function Sticky(props: StickyProps): JSX.Element {
  const csp = useCSPContext()
  return (
    <>
      <Show when={!csp().disableStyleElements}>
        <style nonce={csp().nonce} innerHTML={STICKY_CSS} />
      </Show>
      {createComponent(parts.Root, props as never)}
    </>
  )
}

export interface StickyState {
  /**
   * The edge the element holds.
   */
  side: StickySide
  /**
   * Whether the element is shifted from its place to hold its edge.
   */
  stuck: boolean
  /**
   * Whether `revealTarget` keeps the element hidden.
   */
  hidden: boolean
  /**
   * Whether the element is taller than the space the other layers leave.
   */
  overflowing: boolean
}

export type StickyStuckChangeEventReason = StickyStuckChangeDetails['reason']
export type StickyStuckChangeEventDetails = StickyStuckChangeDetails
export type StickyRevealedChangeEventReason = StickyRevealedChangeDetails['reason']
export type StickyRevealedChangeEventDetails = StickyRevealedChangeDetails

export interface StickyProps
  extends
    PartProps<StickyState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'hidden'> {
  /**
   * The edge the element holds. It decides the order the layers stack in and the total its height
   * adds to; the CSS pins the element.
   * @default 'top'
   */
  side?: StickySide | undefined
  /**
   * Whether its height pushes the later layers of its side and counts in the scroll padding.
   * Set it to `false` for a side column, a section heading or a floating button.
   * @default true
   */
  stack?: boolean | undefined
  /**
   * Whether the scroll container gets `scroll-padding` for the stacked layers, so focus and anchors
   * are not left under them. `false` on any layer of a container leaves it to the app.
   * @default true
   */
  scrollPadding?: boolean | undefined
  /**
   * The element this one repeats, or a function returning it. When set, the element is hidden and
   * `inert` until the target has been scrolled past.
   */
  revealTarget?: StickyRevealTarget | undefined
  /**
   * Event handler called when the element starts or stops holding its edge.
   */
  onStuckChange?:
    | ((stuck: boolean, eventDetails: StickyStuckChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when `revealTarget` reveals or hides the element.
   */
  onRevealedChange?:
    | ((revealed: boolean, eventDetails: StickyRevealedChangeEventDetails) => void)
    | undefined
}

export namespace Sticky {
  export type Props = StickyProps
  export type State = StickyState
  export type StuckChangeEventReason = StickyStuckChangeEventReason
  export type StuckChangeEventDetails = StickyStuckChangeEventDetails
  export type RevealedChangeEventReason = StickyRevealedChangeEventReason
  export type RevealedChangeEventDetails = StickyRevealedChangeEventDetails
}
