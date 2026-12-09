import { getContext, setContext, untrack } from 'svelte'
import type { SchedulerActions } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { warnSchedulerPartOutsideRoot } from '@hamur/ui-dom/scheduler'
import { schedulerModelOf, schedulerPrimitive } from '@hamur/ui-dom/scheduler-primitive'
import type { SchedulerApi, SchedulerState } from '@hamur/ui-dom/scheduler-primitive'
import { eventsAfterPartsOf } from '@hamur/ui-dom/keys-after-rows'
import { useProvidedDirection } from '../internals/direction.svelte'
import { heldProps } from '../internals/elementProps.svelte'
import { useBaseUiId, useIdScope } from '../internals/internals.svelte'
import { useInstance, useSelect } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

/** The delegated handlers that call the Grid's and the Agenda's held listeners. */
export const DELEGATED = heldProps(eventsAfterPartsOf(schedulerPrimitive, 'grid'))

export const schedulerApi = (instance: AnyInstance) => instance.api as unknown as SchedulerApi

/** The instance of the Scheduler the part is placed in; outside a Root it warns and throws. */
export function useSchedulerInstance(part: string): AnyInstance {
  const instance = useInstance('scheduler')
  if (!instance) {
    warnSchedulerPartOutsideRoot(part)
    throw new Error(
      `Base UI: Scheduler.${part} is rendered outside Scheduler.Root, so it has no model to ` +
        `render from. Render Scheduler.${part} inside Scheduler.Root.`,
    )
  }
  return instance
}

const sectionKey = Symbol('SchedulerGridSection')
const agendaKey = Symbol('SchedulerAgenda')
const dayKey = Symbol('SchedulerAgendaDay')

/** Whether a part is in the GridHeader (`header`) or the GridBody (`body`). */
export const useSchedulerSection = () => getContext<'header' | 'body' | undefined>(sectionKey)

/** The AgendaDay around an AgendaHeading: its date and the id it gives that heading. */
export const useSchedulerDay = () =>
  getContext<{ readonly date: string; readonly headingId: string | undefined } | undefined>(dayKey)

/** The options the Root fills from its contexts: the text direction and the prefix of the Events' ids. */
export function useSchedulerRootOptions(uid: string, _rest: () => Props) {
  useIdScope(uid)
  const direction = useProvidedDirection()
  const idPrefix = useBaseUiId().value
  return () => ({ direction: direction?.value, idPrefix })
}

const selectRevision = (state: SchedulerState) => state.revision

/**
 * The Root hands its `actionsRef` the controller's actions, and syncs the controller after each
 * update of the parts: the focus moves, the scroll and the registered parts follow what rendered.
 */
export function useSchedulerRoot(
  instance: AnyInstance,
  _uid: string,
  _options: () => Props,
  rest: () => Props,
) {
  const api = schedulerApi(instance)
  const revision = useSelect(instance, selectRevision)
  const model = useSelect(instance, schedulerModelOf)
  $effect(() => {
    void [revision.value, model.value]
    untrack(() => api.sync())
  })
  $effect(() => {
    const target = rest().actionsRef as { current: SchedulerActions | null } | undefined
    if (!target) return undefined
    target.current = api.controller.actions
    return () => {
      if (target.current === api.controller.actions) target.current = null
    }
  })
  return () => {
    const { actionsRef: _actionsRef, ...own } = rest()
    return own
  }
}

const part =
  (
    name: string,
    build: (
      instance: AnyInstance,
      slot: () => Props,
      rest: () => Props,
      uid: string,
    ) => Hooked | void = () => {},
  ) =>
  (slot: () => Props, rest: () => Props, uid?: string): Hooked => {
    const instance = useSchedulerInstance(name)
    return build(instance, slot, rest, uid as string) ?? { slot, rest }
  }

const keyed = (name: string) =>
  part(name, (_, slot, rest, uid) => ({ slot: () => ({ ...slot(), key: uid }), rest }))

const navigation = (name: string) =>
  part(name, (_, slot, rest) => ({
    slot: () => ({
      ...slot(),
      'aria-label': rest()['aria-label'],
      'aria-labelledby': rest()['aria-labelledby'],
    }),
    rest,
  }))

const section = (name: string, value: 'header' | 'body') =>
  part(name, () => void setContext(sectionKey, value))

const handle = (name: string) =>
  part(name, (_, slot, rest, uid) => {
    useIdScope(uid)
    const id = useBaseUiId(() => rest().id as string | undefined)
    return { slot: () => ({ ...slot(), key: uid, id: id.value }), rest }
  })

export const useSchedulerHeading = part('Heading', (_, slot, rest, uid) => {
  useIdScope(uid)
  const id = useBaseUiId(() => rest().id as string | undefined)
  return { slot: () => ({ ...slot(), id: id.value }), rest }
})
export const useSchedulerPrevButton = navigation('PrevButton')
export const useSchedulerNextButton = navigation('NextButton')
export const useSchedulerTodayButton = navigation('TodayButton')
export const useSchedulerGrid = navigation('Grid')
export const useSchedulerGridHeader = section('GridHeader', 'header')
export const useSchedulerGridBody = section('GridBody', 'body')
export const useSchedulerGridRow = keyed('GridRow')
export const useSchedulerHeaderCell = keyed('HeaderCell')
export const useSchedulerRowHeader = part('RowHeader', (_, slot, rest, uid) => {
  const inSection = getContext<'header' | 'body' | undefined>(sectionKey)
  return { slot: () => ({ ...slot(), key: uid, section: inSection }), rest }
})
export const useSchedulerSlot = keyed('Slot')
export const useSchedulerEvent = part('Event', (_, slot, rest, uid) => {
  const inAgenda = Boolean(getContext<boolean | undefined>(agendaKey))
  return { slot: () => ({ ...slot(), key: uid, inAgenda }), rest }
})
export const useSchedulerMoveHandle = handle('MoveHandle')
export const useSchedulerResizeHandle = handle('ResizeHandle')
export const useSchedulerPlaceholder = part('Placeholder')
export const useSchedulerNowIndicator = keyed('NowIndicator')
export const useSchedulerMoreButton = keyed('MoreButton')
export const useSchedulerAgenda = part('Agenda', () => void setContext(agendaKey, true))
export const useSchedulerAgendaDay = part('AgendaDay', (_, slot, rest, uid) => {
  useIdScope(uid)
  const headingId = useBaseUiId().value
  setContext(dayKey, {
    get date() {
      return slot().date as string
    },
    headingId,
  })
  return { slot: () => ({ ...slot(), key: uid, headingId }), rest }
})
export const useSchedulerAgendaHeading = part('AgendaHeading', (_, slot, rest, uid) => {
  const day = getContext<
    { readonly date: string; readonly headingId: string | undefined } | undefined
  >(dayKey)
  return {
    slot: () => ({
      ...slot(),
      key: uid,
      id: rest().id,
      date: day?.date,
      headingId: day?.headingId,
    }),
    rest,
  }
})
export const useSchedulerEmpty = part('Empty')
