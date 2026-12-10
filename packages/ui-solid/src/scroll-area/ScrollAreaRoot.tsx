import { createComponent, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { DISABLE_SCROLLBAR_CSS } from '@hamur/ui-core'
import type {
  Coords,
  HiddenState,
  OverflowEdges,
  OverflowEdgeThresholdInput,
  ScrollAreaRootState as CoreScrollAreaRootState,
  Size,
} from '@hamur/ui-core'
import { scrollAreaPrimitive, scrollAreaTags } from '@hamur/ui-dom/scroll-area'
import { useCSPContext } from '../csp-provider'
import { useDirection } from '../internals/direction'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { createParts } from '../internals/primitive'
import { withProps } from '../internals/withProps'

export const parts = createParts(scrollAreaPrimitive, scrollAreaTags)

const LTR = { rtl: false }
const RTL = { rtl: true }

/**
 * Groups all parts of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaRoot(props: ScrollAreaRootProps): JSX.Element {
  const csp = useCSPContext()
  const direction = useDirection()
  const rootId = useBaseUiId()
  const own = withProps(props, {
    rootId: { get: rootId, enumerable: true },
    renderer: { get: () => (direction() === 'rtl' ? RTL : LTR), enumerable: true },
  })
  return (
    <>
      <Show when={!csp().disableStyleElements}>
        <style nonce={csp().nonce} innerHTML={DISABLE_SCROLLBAR_CSS} />
      </Show>
      {createComponent(parts.Root, own as never)}
    </>
  )
}

export type { Coords, HiddenState, OverflowEdges, Size }
export type ScrollAreaRootState = CoreScrollAreaRootState

export interface ScrollAreaRootProps
  extends
    PartProps<ScrollAreaRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The threshold in pixels that must be passed before the overflow edge attributes are applied.
   * Accepts a single number for all edges or an object to configure them individually.
   * @default 0
   */
  overflowEdgeThreshold?: OverflowEdgeThresholdInput
}

export namespace ScrollAreaRoot {
  export type State = ScrollAreaRootState
  export type Props = ScrollAreaRootProps
}
