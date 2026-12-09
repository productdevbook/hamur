'use client'
import type * as React from 'react'
import type {
  InfiniteScrollSide,
  InfiniteScrollTriggerState as CoreInfiniteScrollTriggerState,
} from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useInfiniteScrollSidePart } from '../utils/side'

/**
 * A button that loads its side now, and retries after an error. Rendered only while its side has
 * more; `aria-disabled` and still focusable while its side loads.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export const InfiniteScrollTrigger = function InfiniteScrollTrigger(
  componentProps: InfiniteScrollTrigger.Props,
) {
  return useInfiniteScrollSidePart('trigger', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<InfiniteScrollTrigger.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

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
  extends NativeButtonProps, BaseUIComponentProps<'button', InfiniteScrollTriggerState> {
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
}

export namespace InfiniteScrollTrigger {
  export type State = InfiniteScrollTriggerState
  export type Props = InfiniteScrollTriggerProps
}
