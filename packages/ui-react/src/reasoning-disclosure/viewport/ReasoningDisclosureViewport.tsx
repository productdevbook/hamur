'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { reasoningDisclosureParts } from '../root/ReasoningDisclosureRoot'

/**
 * A scroll container inside the panel that stays at its end while the work runs, until the reader
 * scrolls back. Without it the panel grows.
 * Renders a `<div>` element.
 */
export const ReasoningDisclosureViewport =
  reasoningDisclosureParts.Viewport as unknown as React.ForwardRefExoticComponent<
    Omit<ReasoningDisclosureViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface ReasoningDisclosureViewportState {
  /** Whether the viewport stays at its end. */
  following: boolean
  /** Whether the viewport is scrolled to its start. */
  atStart: boolean
}

export interface ReasoningDisclosureViewportProps extends BaseUIComponentProps<
  'div',
  ReasoningDisclosureViewportState
> {
  /**
   * How close to the end counts as at the end, in px.
   * @default 16
   */
  endThreshold?: number | undefined
}

export namespace ReasoningDisclosureViewport {
  export type State = ReasoningDisclosureViewportState
  export type Props = ReasoningDisclosureViewportProps
}
