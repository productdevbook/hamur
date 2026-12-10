'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { getCalendarHeadingLabel } from '@hamur/ui-dom/calendar-primitive'
import { usePart, useSelect } from '../../internals/primitive'
import { selectCalendarModel, useCalendarInstance } from '../../internals/calendar/calendar'

/**
 * The name of a visible month, for example "November 2026", and the label of its grid. The first
 * one is a polite live region, so a screen reader announces a new month.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarHeading = function CalendarHeading(componentProps: CalendarHeading.Props) {
  const instance = useCalendarInstance()
  const model = useSelect(instance, selectCalendarModel)
  const partKey = React.useId()
  const { children, offset = 0 } = componentProps
  return usePart(
    instance,
    'heading',
    { ...componentProps, partKey, children: children ?? getCalendarHeadingLabel(model, offset) },
    'h2',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarHeading.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface CalendarHeadingState {}

export interface CalendarHeadingProps extends BaseUIComponentProps<'h2', CalendarHeadingState> {
  /**
   * Which of the visible months this heading names: 0 is the first. The grid of the same `offset`
   * is labelled by it.
   * @default 0
   */
  offset?: number | undefined
}

export namespace CalendarHeading {
  export type State = CalendarHeadingState
  export type Props = CalendarHeadingProps
}
