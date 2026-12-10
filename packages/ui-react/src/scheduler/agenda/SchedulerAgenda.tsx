'use client'
import * as React from 'react'
import type { SchedulerAgendaData } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  SchedulerAgendaContext,
  selectSchedulerAgenda,
  useSchedulerInstance,
} from '../root/SchedulerRoot'
import type { SchedulerRootState } from '../root/SchedulerRoot'

/**
 * The `agenda` view: the range's days, each a group of its events. Its children are a function
 * of the agenda's model.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerAgenda = function SchedulerAgenda(componentProps: SchedulerAgenda.Props) {
  const instance = useSchedulerInstance('Agenda')
  const agenda = useSelect(instance, selectSchedulerAgenda)
  const { children } = componentProps
  return (
    <SchedulerAgendaContext.Provider value>
      {usePart(
        instance,
        'agenda',
        {
          ...componentProps,
          children: typeof children === 'function' ? children(agenda) : children,
        },
        'div',
      )}
    </SchedulerAgendaContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerAgenda.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SchedulerAgendaState extends SchedulerRootState {}

export interface SchedulerAgendaProps extends Omit<
  BaseUIComponentProps<'div', SchedulerAgendaState>,
  'children'
> {
  /**
   * The days of the agenda, a function of its model (`SchedulerAgendaData`).
   */
  children?: ((agenda: SchedulerAgendaData) => React.ReactNode) | React.ReactNode
}

export namespace SchedulerAgenda {
  export type State = SchedulerAgendaState
  export type Props = SchedulerAgendaProps
  export type Data = SchedulerAgendaData
}
