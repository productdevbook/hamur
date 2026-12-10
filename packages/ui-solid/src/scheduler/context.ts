import { createContext, useContext } from 'solid-js'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { warnSchedulerPartOutsideRoot } from '@hamur/ui-dom/scheduler'
import { schedulerPrimitive } from '@hamur/ui-dom/scheduler-primitive'
import type { SchedulerApi } from '@hamur/ui-dom/scheduler-primitive'
import { instanceContext } from '../internals/primitive'

const InstanceContext = instanceContext(schedulerPrimitive)

/** The instance of the Scheduler the part is placed in; outside a Root it warns and throws. */
export function useSchedulerInstance(part: string): AnyInstance {
  const instance = useContext(InstanceContext)
  if (!instance) {
    warnSchedulerPartOutsideRoot(part)
    throw new Error(
      `Base UI: Scheduler.${part} is rendered outside Scheduler.Root, so it has no model to ` +
        `render from. Render Scheduler.${part} inside Scheduler.Root.`,
    )
  }
  return instance
}

export const schedulerApi = (instance: AnyInstance) => instance.api as unknown as SchedulerApi

/** Whether a part is in the GridHeader (`header`) or the GridBody (`body`). */
export const SchedulerGridSectionContext = createContext<'header' | 'body' | null>(null)

/** Whether a part is inside the Agenda, where each Event is a tab stop. */
export const SchedulerAgendaContext = createContext(false)

/** The AgendaDay an AgendaHeading is in: its date and the id it gives its heading. */
export interface SchedulerAgendaDayView {
  readonly date: string
  readonly headingId: string
}

export const SchedulerAgendaDayContext = createContext<SchedulerAgendaDayView | null>(null)
