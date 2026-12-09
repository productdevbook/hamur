import { createUniqueId, merge, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { CASCADER_ITEM_ICON } from '@hamur/ui-dom/cascader'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { CascaderRowContext, useCascaderInstance } from './context'

/**
 * A parent's chevron, rendered for parents only. Hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderItemIcon(props: CascaderItemIconProps): JSX.Element {
  const instance = useCascaderInstance('ItemIcon')
  const row = useContext(CascaderRowContext)
  if (!instance) return null
  return usePart(
    instance,
    'itemIcon',
    merge(props, {
      partKey: createUniqueId(),
      get row() {
        return row?.()
      },
      get children() {
        return props.children ?? CASCADER_ITEM_ICON
      },
    }) as UsePartProps,
    'span',
  )
}

export interface CascaderItemIconState {
  /**
   * Whether the item's column is shown.
   */
  expanded: boolean
  /**
   * Whether the item's children are loading.
   */
  loading: boolean
  /**
   * Whether loading the item's children failed.
   */
  loadError: boolean
}

export interface CascaderItemIconProps
  extends
    PartProps<CascaderItemIconState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CascaderItemIcon {
  export type State = CascaderItemIconState
  export type Props = CascaderItemIconProps
}
