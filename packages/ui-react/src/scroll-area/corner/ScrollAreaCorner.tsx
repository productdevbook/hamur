'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { scrollAreaParts } from '../root/ScrollAreaRoot'

/**
 * A small rectangular area that appears at the intersection of horizontal and vertical scrollbars.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export const ScrollAreaCorner = scrollAreaParts.Corner as (
  props: ScrollAreaCorner.Props,
) => React.JSX.Element | null

export interface ScrollAreaCornerState {}

export interface ScrollAreaCornerProps extends BaseUIComponentProps<'div', ScrollAreaCornerState> {}

export namespace ScrollAreaCorner {
  export type State = ScrollAreaCornerState
  export type Props = ScrollAreaCornerProps
}
