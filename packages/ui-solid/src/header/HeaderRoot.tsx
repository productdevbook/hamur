import { createComponent, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { HEADER_CSS } from '@hamur/ui-core'
import { headerPrimitive, headerTags } from '@hamur/ui-dom/header'
import type { HeaderStuckChangeDetails } from '@hamur/ui-dom/header'
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

const parts = createParts(headerPrimitive, headerTags)

/**
 * The banner of the page, pinned to the top by its CSS and stacked with the other sticky layers.
 * Renders a `<header>` element.
 */
export function HeaderRoot(props: HeaderRootProps): JSX.Element {
  const csp = useCSPContext()
  return (
    <>
      <Show when={!csp().disableStyleElements}>
        <style nonce={csp().nonce} innerHTML={HEADER_CSS} />
      </Show>
      {createComponent(parts.Root, props as never)}
    </>
  )
}

export interface HeaderRootState {
  /**
   * Whether the header is shifted from its place to hold the top edge.
   */
  stuck: boolean
}

export type HeaderStuckChangeEventReason = HeaderStuckChangeDetails['reason']
export type HeaderStuckChangeEventDetails = HeaderStuckChangeDetails

export interface HeaderRootProps
  extends
    PartProps<HeaderRootState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the scroll container gets `scroll-padding` for the header, hidden Rows included, so focus
   * and anchors are not left under it. `false` leaves it to the app.
   * @default true
   */
  scrollPadding?: boolean | undefined
  /** Event handler called when the header starts or stops holding the top edge. */
  onStuckChange?:
    | ((stuck: boolean, eventDetails: HeaderStuckChangeEventDetails) => void)
    | undefined
}

export namespace HeaderRoot {
  export type State = HeaderRootState
  export type Props = HeaderRootProps
  export type StuckChangeEventReason = HeaderStuckChangeEventReason
  export type StuckChangeEventDetails = HeaderStuckChangeEventDetails
}
