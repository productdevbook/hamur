'use client'
import type * as React from 'react'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import { useInitialLiveRegionTextMutation } from '../../internals/useInitialLiveRegionTextMutation'
import { useSpotlightCommand } from '../popup/spotlightCommandPart'

const settledOf = (state: { settled: boolean }) => state.settled

/**
 * Announces the result count politely to screen readers once the query has settled.
 * Renders its children only while the query is not empty, at least one command matches, and the
 * query has not changed for `delay` milliseconds.
 * Keep it mounted and outside `Spotlight.List`.
 * Renders a `<div>` element.
 */
export function SpotlightStatus(
  props: SpotlightStatus.Props & React.RefAttributes<HTMLDivElement>,
): React.JSX.Element | null {
  const instance = useSpotlightCommand()
  const settled = useSelect(instance, settledOf)
  const ref = useMergedRefs(props.ref, useInitialLiveRegionTextMutation<HTMLDivElement>())
  return usePart(
    instance,
    'status',
    { ...props, ref, children: settled ? props.children : null },
    'div',
  )
}

export interface SpotlightStatusState {
  /**
   * The number of commands that match the query.
   */
  count: number
  /**
   * Whether the query has settled, so the children are rendered.
   */
  settled: boolean
}

export interface SpotlightStatusProps extends BaseUIComponentProps<'div', SpotlightStatusState> {
  /**
   * How long the query must stay unchanged before the children are rendered, in milliseconds.
   * @default 1000
   */
  delay?: number | undefined
}

export namespace SpotlightStatus {
  export type State = SpotlightStatusState
  export type Props = SpotlightStatusProps
}
