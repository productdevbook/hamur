import { createMemo, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import {
  cascaderPathsOf,
  cascaderValueOf,
  cascaderValueText,
  isCascaderEmpty,
} from '@hamur/ui-dom/cascader'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useCascaderInstance } from './context'

const selectValue = (state: any, options: any) => cascaderValueOf(state, options)
const selectRevision = (state: { revision: number }) => state.revision

/**
 * The text of the value: each value's path, joined by the `separator`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderValue(props: CascaderValueProps): JSX.Element {
  const instance = useCascaderInstance('Value')
  if (!instance) return null
  const value = useSelect(instance, selectValue)
  const revision = useSelect(instance, selectRevision)
  const text = useSelect(instance, cascaderValueText)
  const empty = useSelect(instance, isCascaderEmpty)
  const id = useBaseUiId(() => props.id)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return usePart(
    instance,
    'value',
    merge(props, {
      get id() {
        return id()
      },
      // A function child is called with the value and its paths, not with the state.
      get children() {
        const child = children()
        if (typeof child === 'function') {
          revision()
          return untrack(() => child(value(), cascaderPathsOf(instance.state, instance.options)))
        }
        if (child != null) return child
        return empty() ? props.placeholder : text()
      },
    }) as UsePartProps,
    'span',
  )
}

export interface CascaderValueState extends FieldRootState {
  /**
   * Whether the cascader is read-only.
   */
  readOnly: boolean
  /**
   * Whether a value is required.
   */
  required: boolean
  /**
   * Whether nothing is selected, so the placeholder shows.
   */
  placeholder: boolean
}

export interface CascaderValueProps
  extends
    Omit<PartProps<CascaderValueState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
  /**
   * What to show for the value instead of the path texts: nodes, or a function of the value and
   * its paths (one array per selected value, root first).
   */
  children?: JSX.Element | ((value: any, paths: any[][]) => JSX.Element)
  /**
   * What to show while nothing is selected.
   */
  placeholder?: JSX.Element
}

export namespace CascaderValue {
  export type State = CascaderValueState
  export type Props = CascaderValueProps
}
