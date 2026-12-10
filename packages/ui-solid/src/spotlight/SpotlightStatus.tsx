import { createComponent, createMemo, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ComboboxStatus } from '../combobox/ComboboxStatus'
import { useSpotlightCommand } from './useSpotlightCommand'
import { useSelect } from '../internals/primitive'
import type { PartProps } from '../internals/primitive-popup'

export interface SpotlightStatusState {
  /** The number of commands that match the query. */
  count: number
  /** Whether the query has settled, so the children are rendered. */
  settled: boolean
}

export interface SpotlightStatusProps extends PartProps<SpotlightStatusState> {
  /**
   * How long the query must stay unchanged before the children are rendered, in milliseconds.
   * @default 1000
   */
  delay?: number | undefined
  [attribute: string]: any
}

const settledOf = (state: { settled: boolean }) => state.settled

/**
 * Announces the result count politely to screen readers once the query has settled.
 * Renders its children only while the query is not empty, at least one command matches, and the
 * query has not changed for `delay` milliseconds.
 * Keep it mounted and outside `Spotlight.List`.
 * Renders a `<div>` element.
 */
export function SpotlightStatus(props: SpotlightStatusProps): JSX.Element {
  const settled = useSelect(useSpotlightCommand(), settledOf)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => (settled() ? props.children : null))
  return createComponent(
    ComboboxStatus,
    merge(omit(props, 'children'), {
      get children() {
        return children()
      },
    }) as never,
  )
}
