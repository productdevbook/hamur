'use client'
import type * as React from 'react'
import { getWeekCalendarHeadingLabel } from '@hamur/ui-dom/week-calendar'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  selectWeekCalendarModel,
  useWeekCalendarInstance,
} from '../../internals/week-calendar/weekCalendar'

/**
 * The name of the visible month, for example "November 2026", and the label of the grid. It is a
 * polite live region, so a screen reader announces a new month.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarHeading = function WeekCalendarHeading(
  componentProps: WeekCalendarHeading.Props,
) {
  const instance = useWeekCalendarInstance()
  const model = useSelect(instance, selectWeekCalendarModel)
  const { children } = componentProps
  return usePart(
    instance,
    'heading',
    { ...componentProps, children: children ?? getWeekCalendarHeadingLabel(model) },
    'h2',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarHeading.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface WeekCalendarHeadingState {}

export interface WeekCalendarHeadingProps extends BaseUIComponentProps<
  'h2',
  WeekCalendarHeadingState
> {}

export namespace WeekCalendarHeading {
  export type State = WeekCalendarHeadingState
  export type Props = WeekCalendarHeadingProps
}
