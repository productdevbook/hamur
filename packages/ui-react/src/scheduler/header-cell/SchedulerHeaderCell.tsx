'use client'
import * as React from 'react'
import { getSchedulerHeaderCellText } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import { selectSchedulerModel, useSchedulerInstance } from '../root/SchedulerRoot'

/**
 * A column header: a day of the time grid (`date`), a weekday of the month grid (`weekday`), or
 * the empty corner over the row headers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerHeaderCell = function SchedulerHeaderCell(
  componentProps: SchedulerHeaderCell.Props,
) {
  const instance = useSchedulerInstance('HeaderCell')
  const model = useSelect(instance, selectSchedulerModel)
  const partKey = React.useId()
  const { date, weekday, children } = componentProps
  let content: React.ReactNode = children
  if (content === undefined) {
    const text = getSchedulerHeaderCellText(model, { date, weekday })
    content = text.datetime ? <time dateTime={text.datetime}>{text.short}</time> : text.short
  }
  return usePart(instance, 'headerCell', { ...componentProps, partKey, children: content }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerHeaderCell.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerHeaderCellState {
  today: boolean
  weekend: boolean
  outsideMonth: boolean
}

export interface SchedulerHeaderCellProps extends BaseUIComponentProps<
  'div',
  SchedulerHeaderCellState
> {
  /**
   * The day of a time grid column, a `DateString`.
   */
  date?: string | undefined
  /**
   * The weekday of a month grid column, 0 being Sunday.
   */
  weekday?: number | undefined
}

export namespace SchedulerHeaderCell {
  export type State = SchedulerHeaderCellState
  export type Props = SchedulerHeaderCellProps
}
