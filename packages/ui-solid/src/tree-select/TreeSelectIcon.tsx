import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { TREE_SELECT_ICON } from '@hamur/ui-dom/tree-select'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTreeSelectInstance } from './context'

/**
 * An icon that shows the trigger opens a popup. Hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectIcon(props: TreeSelectIconProps): JSX.Element {
  return usePart(
    useTreeSelectInstance(),
    'icon',
    merge(props, {
      get children() {
        return 'children' in props ? props.children : TREE_SELECT_ICON
      },
    }) as UsePartProps,
    'span',
  )
}

export interface TreeSelectIconState {
  /**
   * Whether the popup is open.
   */
  open: boolean
}

export interface TreeSelectIconProps
  extends
    PartProps<TreeSelectIconState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreeSelectIcon {
  export type State = TreeSelectIconState
  export type Props = TreeSelectIconProps
}
