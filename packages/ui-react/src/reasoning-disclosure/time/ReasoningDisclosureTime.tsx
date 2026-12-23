'use client'
import type * as React from 'react'
import type { ReasoningDisclosureRunStatus } from '@hamur/ui-core'
import { reasoningDisclosureTimeText } from '@hamur/ui-dom/reasoning-disclosure'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useReasoningDisclosureInstance } from '../root/ReasoningDisclosureRoot'

/**
 * How long the work has taken, in words; empty when it is not known. Place it inside the trigger.
 * Renders a `<span>` element.
 */
export const ReasoningDisclosureTime = function ReasoningDisclosureTime(
  componentProps: ReasoningDisclosureTime.Props,
) {
  const instance = useReasoningDisclosureInstance()
  const text = useSelect(instance, reasoningDisclosureTimeText)
  const children = componentProps.children ?? text
  return usePart(instance, 'time', { ...componentProps, children } as UsePartProps, 'span')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ReasoningDisclosureTime.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface ReasoningDisclosureTimeState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
}

export interface ReasoningDisclosureTimeProps extends BaseUIComponentProps<
  'span',
  ReasoningDisclosureTimeState
> {}

export namespace ReasoningDisclosureTime {
  export type State = ReasoningDisclosureTimeState
  export type Props = ReasoningDisclosureTimeProps
}
