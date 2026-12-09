'use client'
import * as React from 'react'
import type { Coords, HiddenState, OverflowEdges, Size } from '@hamur/ui-core'
import { scrollAreaPrimitive, scrollAreaTags } from '@hamur/ui-dom/scroll-area'
import type { BaseUIComponentProps } from '../../internals/types'
import { createParts } from '../../internals/primitive'
import { styleDisableScrollbar } from '../../utils/styles'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useCSPContext } from '../../internals/csp-context/CSPContext'
import { useDirection } from '../../internals/direction-context/DirectionContext'

export type { HiddenState, OverflowEdges, Size, Coords }

export const scrollAreaParts = createParts(scrollAreaPrimitive, scrollAreaTags)
const Root = scrollAreaParts.Root as unknown as React.FC<
  ScrollAreaRoot.Props & { rootId: string | undefined; renderer: object }
>
const LTR = { rtl: false }
const RTL = { rtl: true }

/**
 * Groups all parts of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaRoot(componentProps: ScrollAreaRoot.Props): React.JSX.Element {
  const { nonce, disableStyleElements } = useCSPContext()
  const renderer = useDirection() === 'rtl' ? RTL : LTR
  return (
    <React.Fragment>
      {!disableStyleElements && styleDisableScrollbar.getElement(nonce)}
      <Root {...componentProps} rootId={useBaseUiId()} renderer={renderer} />
    </React.Fragment>
  )
}

export interface ScrollAreaRootState {
  /**
   * Whether the scroll area is being scrolled.
   */
  scrolling: boolean
  /**
   * Whether horizontal overflow is present.
   */
  hasOverflowX: boolean
  /**
   * Whether vertical overflow is present.
   */
  hasOverflowY: boolean
  /**
   * Whether there is overflow on the inline start side for the horizontal axis.
   */
  overflowXStart: boolean
  /**
   * Whether there is overflow on the inline end side for the horizontal axis.
   */
  overflowXEnd: boolean
  /**
   * Whether there is overflow on the block start side.
   */
  overflowYStart: boolean
  /**
   * Whether there is overflow on the block end side.
   */
  overflowYEnd: boolean
  /**
   * Whether the scrollbar corner is hidden.
   */
  cornerHidden: boolean
}

export interface ScrollAreaRootProps extends BaseUIComponentProps<'div', ScrollAreaRootState> {
  /**
   * The threshold in pixels that must be passed before the overflow edge attributes are applied.
   * Accepts a single number for all edges or an object to configure them individually.
   * @default 0
   */
  overflowEdgeThreshold?:
    | number
    | Partial<{
        xStart: number
        xEnd: number
        yStart: number
        yEnd: number
      }>
    | undefined
}

export namespace ScrollAreaRoot {
  export type State = ScrollAreaRootState
  export type Props = ScrollAreaRootProps
}
