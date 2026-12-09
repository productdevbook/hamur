'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { SchedulerAgendaDayContext, useSchedulerInstance } from '../root/SchedulerRoot'

/**
 * A day of the agenda, a group named by its AgendaHeading.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerAgendaDay = function SchedulerAgendaDay(
  componentProps: SchedulerAgendaDay.Props,
) {
  const instance = useSchedulerInstance('AgendaDay')
  const headingId = useBaseUiId()
  const partKey = React.useId()
  const { date } = componentProps
  const context = React.useMemo(() => ({ date, headingId }), [date, headingId])
  return (
    <SchedulerAgendaDayContext.Provider value={context}>
      {usePart(instance, 'agendaDay', { ...componentProps, headingId, partKey }, 'div')}
    </SchedulerAgendaDayContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerAgendaDay.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerAgendaDayState {
  today: boolean
  /** Whether the day has no events. */
  empty: boolean
}

export interface SchedulerAgendaDayProps extends BaseUIComponentProps<
  'div',
  SchedulerAgendaDayState
> {
  /**
   * The day, a `DateString`.
   */
  date: string
}

export namespace SchedulerAgendaDay {
  export type State = SchedulerAgendaDayState
  export type Props = SchedulerAgendaDayProps
}
