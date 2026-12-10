'use client'
import type * as React from 'react'
import {
  cascaderPathsOf,
  cascaderValueOf,
  cascaderValueText,
  isCascaderEmpty,
} from '@hamur/ui-dom/cascader'
import type { BaseUIComponentProps } from '../../internals/types'
import type { FieldRoot } from '../../field/root/FieldRoot'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'

const selectValue = (state: any, options: any) => cascaderValueOf(state, options)
const selectRevision = (state: { revision: number }) => state.revision

/**
 * The text of the value: each value's path, joined by the `separator`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderValue = withCascaderRoot(
  'Value',
  function CascaderValue(componentProps: CascaderValue.Props) {
    const instance = useCascaderInstance()
    const value = useSelect(instance, selectValue)
    useSelect(instance, selectRevision)
    const text = useSelect(instance, cascaderValueText)
    const empty = useSelect(instance, isCascaderEmpty)
    const { children, placeholder, id: idProp } = componentProps
    const id = useBaseUiId(idProp)
    let content: React.ReactNode
    if (typeof children === 'function') {
      content = children(value, cascaderPathsOf(instance.state, instance.options))
    } else if (children != null) {
      content = children
    } else {
      content = empty ? placeholder : text
    }
    return usePart(
      instance,
      'value',
      { ...componentProps, id, children: content } as UsePartProps,
      'span',
    )
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderValue.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface CascaderValueState extends FieldRoot.State {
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

export interface CascaderValueProps extends Omit<
  BaseUIComponentProps<'span', CascaderValueState>,
  'children'
> {
  /**
   * What to show for the value instead of the path texts: a node, or a function of the value and
   * its paths (one array per selected value, root first).
   */
  children?: React.ReactNode | ((value: any, paths: any[][]) => React.ReactNode)
  /**
   * What to show while nothing is selected.
   */
  placeholder?: React.ReactNode
}

export namespace CascaderValue {
  export type State = CascaderValueState
  export type Props = CascaderValueProps
}
