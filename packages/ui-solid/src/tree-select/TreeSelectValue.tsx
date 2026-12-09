import { createMemo, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isTreeSelectEmpty, treeSelectValueText } from '@hamur/ui-dom/tree-select'
import { treeValueOf } from '@hamur/ui-dom/tree'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTreeSelectInstance } from './context'

const selectValue = (state: any, options: any) => treeValueOf(state, options)

/**
 * The text of the selected value: the item's label, or the labels joined in `multiple`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectValue(props: TreeSelectValueProps): JSX.Element {
  const instance = useTreeSelectInstance()
  const value = useSelect(instance, selectValue)
  const text = useSelect(instance, treeSelectValueText)
  const empty = useSelect(instance, isTreeSelectEmpty)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return usePart(
    instance,
    'value',
    merge(props, {
      // A function child is called with the value, not with the state.
      get children() {
        const child = children()
        if (typeof child === 'function') return untrack(() => child(value()))
        if (child != null) return child
        return empty() ? props.placeholder : text()
      },
    }) as UsePartProps,
    'span',
  )
}

export interface TreeSelectValueState {
  /**
   * Whether the placeholder is shown.
   */
  placeholder: boolean
}

export interface TreeSelectValueProps
  extends
    Omit<PartProps<TreeSelectValueState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The content: nodes, or a function of the value.
   */
  children?: JSX.Element | ((value: any) => JSX.Element)
  /**
   * What is shown while nothing is selected.
   */
  placeholder?: JSX.Element
}

export namespace TreeSelectValue {
  export type State = TreeSelectValueState
  export type Props = TreeSelectValueProps
}
