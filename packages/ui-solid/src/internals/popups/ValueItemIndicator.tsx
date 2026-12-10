import { createMemo, merge, omit } from 'solid-js'
import { transitionStatusMapping } from '../transition'
import { ATTRS, Element } from '../Element'
import type { PartProps } from '../Element'
import { createState } from '../state'
import { useMountTransition } from './valuePopup'

export interface ValueItemIndicatorState {
  /** Whether the item is selected. */
  selected: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface ValueItemIndicatorProps extends PartProps<ValueItemIndicatorState> {
  [attribute: string]: any
}

/**
 * The indicator of a selected Select or Combobox item (upstream's `ItemIndicator`), rendered while
 * the item is selected or `keepMounted` is set (see the parts that render it). Renders a `<span>`.
 */
export function ValueItemIndicator(
  props: ValueItemIndicatorProps,
  selected: () => boolean,
  consumed: readonly string[],
) {
  const indicatorRef = { current: null as HTMLElement | null }
  const transition = useMountTransition(selected, indicatorRef)
  const state = createState<ValueItemIndicatorState>(() => ({
    selected: selected(),
    transitionStatus: transition.transitionStatus(),
  }))

  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      const value = children()
      return value === undefined ? '✔️' : value
    },
  }) as PartProps<ValueItemIndicatorState> & Record<string, any>

  return (
    <Element
      tag="span"
      state={state}
      part={part}
      consumed={consumed}
      mapping={transitionStatusMapping as any}
      refs={[(element) => (indicatorRef.current = element)]}
      props={() => [{ 'aria-hidden': true }, ATTRS]}
    />
  )
}
