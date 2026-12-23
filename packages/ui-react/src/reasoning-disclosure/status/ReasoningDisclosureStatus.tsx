'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { reasoningDisclosureParts } from '../root/ReasoningDisclosureRoot'

/**
 * The visually hidden live region that says once that the work has ended. Place it outside the
 * trigger and the panel, and leave it out inside a log.
 * Renders a `<div>` element.
 */
export const ReasoningDisclosureStatus =
  reasoningDisclosureParts.Status as unknown as React.ForwardRefExoticComponent<
    Omit<ReasoningDisclosureStatus.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface ReasoningDisclosureStatusState {}

export interface ReasoningDisclosureStatusProps extends BaseUIComponentProps<
  'div',
  ReasoningDisclosureStatusState
> {}

export namespace ReasoningDisclosureStatus {
  export type State = ReasoningDisclosureStatusState
  export type Props = ReasoningDisclosureStatusProps
}
