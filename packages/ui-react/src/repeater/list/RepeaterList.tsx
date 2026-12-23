'use client'
import * as React from 'react'
import type { RepeaterListState as CoreRepeaterListState, RepeaterRow } from '@hamur/ui-core'
import { selectRepeaterRows } from '@hamur/ui-dom/repeater'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useRepeaterInstance } from '../root/RepeaterRoot'

// React makes a string of a key, and the rows 1 and '1' are two.
const reactKey = ({ key }: RepeaterRow) => `${typeof key}:${key}`

/**
 * The list of the rows. Its children are a function that renders an Item for a row.
 * Renders a `<ul>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export const RepeaterList = function RepeaterList(componentProps: RepeaterList.Props) {
  const instance = useRepeaterInstance()
  const rows = useSelect(instance, selectRepeaterRows)
  const { children } = componentProps
  const content =
    typeof children === 'function'
      ? rows.map((row) => (
          <React.Fragment key={reactKey(row)}>{children(row.item, row)}</React.Fragment>
        ))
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
