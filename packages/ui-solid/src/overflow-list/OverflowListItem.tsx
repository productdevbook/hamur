import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { OverflowListItemState as CoreOverflowListItemState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useOverflowListInstance } from './OverflowListRoot'

/**
 * One Item of the row. Hidden with the `hidden` attribute while it does not fit.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Overflow List](https://base-ui.com/react/components/overflow-list)
 */
export function OverflowListItem(props: OverflowListItemProps): JSX.Element {
  const own = merge(props, { key: {} })
  return usePart(useOverflowListInstance(), 'item', own as UsePartProps, 'div')
}

export interface OverflowListItemState extends CoreOverflowListItemState {
  /**
   * Whether the Item is hidden.
   */
  hidden: boolean
  /**
   * Whether the Item is never hidden.
   */
  pinned: boolean
}

export interface OverflowListItemProps
  extends
    PartProps<OverflowListItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The Item's value, given to `OverflowList.HiddenItems` while it is hidden.
   */
  value?: string | undefined
  /**
   * Whether the Item is never hidden.
   * @default false
   */
  pinned?: boolean | undefined
  /**
   * The Item's priority: lower values hide first.
   * @default 0
   */
  priority?: number | undefined
}

export namespace OverflowListItem {
  export type State = OverflowListItemState
  export type Props = OverflowListItemProps
}
