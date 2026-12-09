import { createUniqueId, merge, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { CascaderRowContext, useCascaderInstance } from './context'

/**
 * Shows whether the item is selected or checked. A press toggles the item with `multiple`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderItemIndicator(props: CascaderItemIndicatorProps): JSX.Element {
  const instance = useCascaderInstance('ItemIndicator')
  const row = useContext(CascaderRowContext)
  if (!instance) return null
  return usePart(
    instance,
    'itemIndicator',
    merge(props, {
      partKey: createUniqueId(),
      get row() {
        return row?.()
      },
    }) as UsePartProps,
    'span',
  )
}

export interface CascaderItemIndicatorState {
  /**
   * Whether the item is selected (without `cascade`).
   */
  selected: boolean
  /**
   * Whether the item is checked (with `cascade`).
   */
  checked: boolean
  /**
   * Whether some of the item's descendants are checked, not all (with `cascade`).
   */
  indeterminate: boolean
}

export interface CascaderItemIndicatorProps
  extends
    PartProps<CascaderItemIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to keep the indicator in the DOM while the item is neither selected nor checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace CascaderItemIndicator {
  export type State = CascaderItemIndicatorState
  export type Props = CascaderItemIndicatorProps
}
