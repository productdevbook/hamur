import { createComponent, createMemo, createUniqueId, merge, untrack, useContext } from 'solid-js'
import { schedulerAgendaOf, schedulerModelOf } from '@hamur/ui-dom/scheduler-primitive'
import { useBaseUiId } from '../internals/ids'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { SchedulerAgendaContext, SchedulerAgendaDayContext, useSchedulerInstance } from './context'
import type { JSX } from '@solidjs/web'
import type { SchedulerAgendaData } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import type { SchedulerRootState } from './SchedulerRoot'

/**
 * The list of the agenda view. Its children are a function of the agenda's data (`days`, each
 * with its segments), called once with a live object that follows the model.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerAgenda(props: SchedulerAgendaProps): JSX.Element {
  const instance = useSchedulerInstance('Agenda')
  const model = useSelect(instance, schedulerModelOf)
  const days = createMemo(() => {
    model()
    return untrack(() => schedulerAgendaOf(instance.state, instance.options)).days
  })
  const agenda: SchedulerAgendaData = {
    get days() {
      return days()
    },
  }
  return createComponent(SchedulerAgendaContext, {
    value: true,
    get children() {
      // Read once, under the provider so the Events inside read it: a JSX children getter creates
      // its nodes on every read.
      const children = createMemo(() => props.children)
      return usePart(
        instance,
        'agenda',
        merge(props, {
          get children() {
            const child = children()
            // A function without parameters is an accessor of JSX, not a function of the agenda.
            if (typeof child === 'function' && child.length > 0) {
              return untrack(() => (child as (agenda: SchedulerAgendaData) => JSX.Element)(agenda))
            }
            return child
          },
        }) as UsePartProps,
        'div',
      )
    },
  })
}

/**
 * A day of the agenda, named by its AgendaHeading. Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerAgendaDay(props: SchedulerAgendaDayProps): JSX.Element {
  const instance = useSchedulerInstance('AgendaDay')
  const headingId = useBaseUiId()
  return createComponent(SchedulerAgendaDayContext, {
    value: {
      get date() {
        return props.date
      },
      get headingId() {
        return headingId()
      },
    },
    get children() {
      return usePart(
        instance,
        'agendaDay',
        merge(props, {
          partKey: createUniqueId(),
          get headingId() {
            return headingId()
          },
        }) as UsePartProps,
        'div',
      )
    },
  })
}

/**
 * The date of an AgendaDay, which names it. Renders an `<h3>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerAgendaHeading(props: SchedulerAgendaHeadingProps): JSX.Element {
  const instance = useSchedulerInstance('AgendaHeading')
  const day = useContext(SchedulerAgendaDayContext)
  const model = useSelect(instance, schedulerModelOf)
  const label = createMemo(() => {
    model()
    return untrack(() => schedulerAgendaOf(instance.state, instance.options)).days.find(
      (entry) => entry.date === day?.date,
    )?.label
  })
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return usePart(
    instance,
    'agendaHeading',
    merge(props, {
      partKey: createUniqueId(),
      get date() {
        return day?.date
      },
      get headingId() {
        return day?.headingId
      },
      get children() {
        const child = children()
        if (child !== undefined) return child
        const text = label()
        return day && text ? <time datetime={day.date}>{text}</time> : undefined
      },
    }) as UsePartProps,
    'h3',
  )
}

/**
 * Shown only while the range has no events. Renders a `<div>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerEmpty(props: SchedulerEmptyProps): JSX.Element {
  return usePart(useSchedulerInstance('Empty'), 'empty', props as UsePartProps, 'div')
}

type DivAttributes = Omit<
  JSX.HTMLAttributes<HTMLDivElement>,
  'class' | 'style' | 'ref' | 'children'
>

export interface SchedulerAgendaState extends SchedulerRootState {}

export interface SchedulerAgendaProps
  extends Omit<PartProps<SchedulerAgendaState>, 'children'>, DivAttributes {
  /**
   * The content, or a function of the agenda's data, called once with a live object whose
   * `days` follow the model.
   */
  children?: JSX.Element | ((agenda: SchedulerAgendaData) => JSX.Element) | undefined
}

export namespace SchedulerAgenda {
  export type State = SchedulerAgendaState
  export type Props = SchedulerAgendaProps
  export type Data = SchedulerAgendaData
}

export interface SchedulerAgendaDayState {
  /** Whether the day is today. */
  today: boolean
  /** Whether the day has no events. */
  empty: boolean
}

export interface SchedulerAgendaDayProps extends PartProps<SchedulerAgendaDayState>, DivAttributes {
  /**
   * The day (`YYYY-MM-DD`).
   */
  date: string
}

export namespace SchedulerAgendaDay {
  export type State = SchedulerAgendaDayState
  export type Props = SchedulerAgendaDayProps
}

export interface SchedulerAgendaHeadingState {}

export interface SchedulerAgendaHeadingProps
  extends
    PartProps<SchedulerAgendaHeadingState>,
    Omit<JSX.HTMLAttributes<HTMLHeadingElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SchedulerAgendaHeading {
  export type State = SchedulerAgendaHeadingState
  export type Props = SchedulerAgendaHeadingProps
}

export interface SchedulerEmptyState {
  /** The view shown. */
  view: string
}

export interface SchedulerEmptyProps extends PartProps<SchedulerEmptyState>, DivAttributes {}

export namespace SchedulerEmpty {
  export type State = SchedulerEmptyState
  export type Props = SchedulerEmptyProps
}
