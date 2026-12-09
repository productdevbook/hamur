import type { JSX } from '@solidjs/web'
import type {
  InfiniteScrollSide,
  InfiniteScrollTriggerState as CoreInfiniteScrollTriggerState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useInfiniteScrollSidePart } from './context'

/**
 * A button that loads its side now, and retries after an error. Rendered only while its side has
 * more; `aria-disabled` and still focusable while its side loads.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export function InfiniteScrollTrigger(props: InfiniteScrollTriggerProps): JSX.Element {
  return useInfiniteScrollSidePart('trigger', props, 'button')
}

export interface InfiniteScrollTriggerState extends CoreInfiniteScrollTriggerState {
  /**
   * The side the trigger loads.
   */
  side: InfiniteScrollSide
  /**
   * Whether its side is loading.
   */
  loading: boolean
  /**
   * Whether the infinite scroll is disabled.
   */
  disabled: boolean
}

export interface InfiniteScrollTriggerProps
  extends
    PartProps<InfiniteScrollTriggerState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The side the trigger loads. Inside a Sentinel, the Sentinel's side.
   * @default 'end'
   */
  side?: InfiniteScrollSide | undefined
  /**
   * Whether the button stays focusable while its side loads or the Root is disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace InfiniteScrollTrigger {
  export type State = InfiniteScrollTriggerState
  export type Props = InfiniteScrollTriggerProps
}
