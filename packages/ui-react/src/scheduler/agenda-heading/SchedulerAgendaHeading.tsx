'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  SchedulerAgendaDayContext,
  selectSchedulerAgenda,
  useSchedulerInstance,
} from '../root/SchedulerRoot'

/**
 * The full date of an AgendaDay, which names it.
 * Renders an `<h3>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerAgendaHeading = function SchedulerAgendaHeading(
  componentProps: SchedulerAgendaHeading.Props,
) {
  const instance = useSchedulerInstance('AgendaHeading')
  const day = React.useContext(SchedulerAgendaDayContext)
  const agenda = useSelect(instance, selectSchedulerAgenda)
  const partKey = React.useId()
  const label = agenda.days.find((entry) => entry.date === day?.date)?.label
  const { children } = componentProps
  return usePart(
    instance,
    'agendaHeading',
    {
      ...componentProps,
      date: day?.date,
      headingId: day?.headingId,
      partKey,
      children: children ?? (day && label ? <time dateTime={day.date}>{label}</time> : undefined),
    },
    'h3',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerAgendaHeading.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface SchedulerAgendaHeadingState {}

export interface SchedulerAgendaHeadingProps extends BaseUIComponentProps<
  'h3',
  SchedulerAgendaHeadingState
> {}

export namespace SchedulerAgendaHeading {
  export type State = SchedulerAgendaHeadingState
  export type Props = SchedulerAgendaHeadingProps
}
