'use client'
import * as React from 'react'
import type { RepeaterListState as CoreRepeaterListState, RepeaterRow } from '@hamur/ui-core'
import { selectRepeaterRows } from '@hamur/ui-dom/repeater'
import type { RepeaterOptions, RepeaterView } from '@hamur/ui-dom/repeater'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useRepeaterInstance } from '../root/RepeaterRoot'

const selectValue = (state: RepeaterView) => state.value
const selectRemoval = (state: RepeaterView) => state.removal
const selectName = (_: unknown, options: RepeaterOptions) => options.name
const selectGetItemKey = (_: unknown, options: RepeaterOptions) => options.getItemKey

/**
 * The list of the rows. Its children are a function that renders an Item for a row.
 * Renders a `<ul>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export const RepeaterList = function RepeaterList(componentProps: RepeaterList.Props) {
  const instance = useRepeaterInstance()
  const value = useSelect(instance, selectValue)
  const removal = useSelect(instance, selectRemoval)
  const name = useSelect(instance, selectName)
  const getItemKey = useSelect(instance, selectGetItemKey)
  // Not `useSelect`: two items with one key would give a new list on every read.
  const rows = React.useMemo(
    () => selectRepeaterRows(instance.state as RepeaterView, instance.options as RepeaterOptions),
    [instance, value, removal, name, getItemKey],
  )
  const { children } = componentProps
  const content =
    typeof children === 'function'
      ? rows.map((row) => <React.Fragment key={row.key}>{children(row.item, row)}</React.Fragment>)
      : children
  return usePart(instance, 'list', { ...(componentProps as UsePartProps), children: content }, 'ul')
} as unknown as React.ForwardRefExoticComponent<
  Omit<RepeaterList.Props, 'ref'> & React.RefAttributes<HTMLUListElement>
>

export interface RepeaterListState extends CoreRepeaterListState {}

export interface RepeaterListProps extends Omit<
  BaseUIComponentProps<'ul', RepeaterListState>,
  'children'
> {
  /**
   * A function that renders an Item for each row, the removed one included while its removal can
   * be undone.
   */
  children?: React.ReactNode | ((item: any, row: RepeaterRow) => React.ReactNode)
}

export namespace RepeaterList {
  export type State = RepeaterListState
  export type Props = RepeaterListProps
}
