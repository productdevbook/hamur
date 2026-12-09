import {
  ElementRef,
  InjectionToken,
  afterEveryRender,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { getSchedulerHeaderCellText } from '@hamur/ui-core'
import type { SchedulerAgendaData, SchedulerGridData } from '@hamur/ui-core'
import { warnSchedulerPartOutsideRoot } from '@hamur/ui-dom/scheduler'
import {
  schedulerAgendaDayOf,
  schedulerAgendaOf,
  schedulerGridOf,
  schedulerHeadingText,
  schedulerModelOf,
  schedulerPrimitive,
  schedulerRowHeaderText,
} from '@hamur/ui-dom/scheduler-primitive'
import type { SchedulerApi } from '@hamur/ui-dom/scheduler-primitive'
import type { SchedulerController } from '@hamur/ui-dom'
import { useContent } from '../internals/content'
import { injectProvidedDirection } from '../internals/direction'
import { appendNodes } from '../internals/dom'
import { createBaseUiId, newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { useBaseUiId } from '../internals/labelableHooks'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { markAdded } from '../internals/ssr'
import { useTriggerText } from '../internals/triggerText'

interface Owner {
  [member: string]: any
}

/** Whether a part is in the GridHeader (`header`) or the GridBody (`body`). */
const SCHEDULER_GRID_SECTION = new InjectionToken<'header' | 'body'>('BaseUiSchedulerGridSection')
export const provideSchedulerGridHeader: Provider = {
  provide: SCHEDULER_GRID_SECTION,
  useValue: 'header',
}
export const provideSchedulerGridBody: Provider = {
  provide: SCHEDULER_GRID_SECTION,
  useValue: 'body',
}

/** Whether the Events inside an Agenda are in it, where each one is a Tab stop. */
const SCHEDULER_AGENDA = new InjectionToken<boolean>('BaseUiSchedulerAgenda')
export const provideSchedulerAgenda: Provider = { provide: SCHEDULER_AGENDA, useValue: true }

/** The date of the AgendaDay around an AgendaHeading, and the id it gives that heading. */
interface AgendaDayContext {
  date: Signal<string>
  headingId: string
}
const SCHEDULER_AGENDA_DAY = new InjectionToken<AgendaDayContext>('BaseUiSchedulerAgendaDay')
export const provideSchedulerAgendaDay: Provider = {
  provide: SCHEDULER_AGENDA_DAY,
  useFactory: () => ({}) as AgendaDayContext,
}

export const toOptionalNumber = (value: number | string | null | undefined) =>
  value === null || value === undefined || value === '' ? undefined : Number(value)
export const toNumber = (value: number | string) => Number(value)

/** The Root a part is placed in; outside one, a development warning naming `part` and an error. */
function rootOf(part: string): Root {
  const root = inject(tokenOf(schedulerPrimitive), { optional: true })
  if (!root) {
    warnSchedulerPartOutsideRoot(part)
    throw new Error(
      `Base UI: Scheduler.${part} is rendered outside Scheduler.Root, so it has no model to ` +
        `render from. Place the ${part} part within hamurSchedulerRoot.`,
    )
  }
  return root
}

const apiOf = (root: Root) => instanceOf(root).api as unknown as SchedulerApi

const statuses = new WeakMap<HTMLElement, HTMLElement>()

/**
 * The Root: the status region is its last child, the controller syncs after every render and
 * `actionsRef` receives the controller's actions.
 */
export function injectSchedulerRoot(owner: Owner): PartHooks {
  const root = injectRoot(schedulerPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const provided = injectProvidedDirection()
  const idPrefix = createBaseUiId()
  const optimistic = [
    injectOptimistic(root, owner, 'value'),
    injectOptimistic(root, owner, 'date', 'value'),
    injectOptimistic(root, owner, 'view', 'value'),
  ]
  statuses.set(host, injectSlotElement(root, 'status', 'div').element)
  effect(() => {
    const actionsRef = owner['actionsRef']() as { current: unknown } | undefined
    if (actionsRef) untracked(() => (actionsRef.current = apiOf(root).controller.actions))
  })
  // After every render, as React's commit: focus waiting for a part, the initial scroll and the warnings.
  afterEveryRender(() => apiOf(root).sync())
  return {
    root,
    options: () => ({
      ...Object.assign({}, ...optimistic.map((read) => read())),
      isSlotUnavailable: owner['isSlotUnavailable'](),
      direction: provided?.(),
      idPrefix,
    }),
  }
}

/** Appends the status region as the Root's last child, once its content is in place. */
export function appendSchedulerStatus(host: HTMLElement) {
  const status = statuses.get(host)
  if (status) appendNodes(host, status)
}

/** The controller of the Root, made from the options when first read. */
export function injectSchedulerController() {
  const root = inject(tokenOf(schedulerPrimitive))
  return () => apiOf(root).controller as SchedulerController
}

const plain =
  (part: string) =>
  (_owner: Owner): PartHooks => ({ root: rootOf(part) })

const keyed =
  (part: string) =>
  (_owner: Owner): PartHooks => {
    const root = rootOf(part)
    const key = newKey()
    return { root, props: () => ({ key }) }
  }

export const injectSchedulerGridHeader = plain('GridHeader')
export const injectSchedulerGridBody = plain('GridBody')
export const injectSchedulerGridRow = keyed('GridRow')
export const injectSchedulerSlot = keyed('Slot')
export const injectSchedulerPlaceholder = plain('Placeholder')
export const injectSchedulerNowIndicator = keyed('NowIndicator')
export const injectSchedulerEmpty = plain('Empty')

/** Whether the template gave the host content of its own, read once on the first call. */
function ownContent(host: HTMLElement) {
  let own: boolean | undefined
  return () => (own ??= host.childNodes.length > 0)
}

/** A `<time>` element with `datetime` and its text, the default content of the date parts. */
function createTime(host: HTMLElement, datetime: string, text: string) {
  const time = markAdded(host.ownerDocument.createElement('time'))
  time.setAttribute('datetime', datetime)
  time.textContent = text
  return time
}

/** The Heading: the range shown unless the template gave content. */
export function injectSchedulerHeading(owner: Owner): PartHooks {
  const root = rootOf('Heading')
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const id = useBaseUiId(() => owner['id']())
  const model = injectModel(root, schedulerModelOf)
  const own = ownContent(host)
  useContent(
    host,
    () => schedulerHeadingText(model().value),
    () => !own(),
  )
  return { root, props: () => ({ id: id() }) }
}

/**
 * A navigation button: named by its text, else by the label of where it goes. Its text before it
 * is bound is the template's; the primitive follows it once bound.
 */
function navigation(part: string) {
  return (_owner: Owner): PartHooks => {
    const root = rootOf(part)
    const text = useTriggerText(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement)
    return {
      root,
      props: (authored = {}) => ({
        text: text(),
        'aria-label': authored['aria-label'],
        'aria-labelledby': authored['aria-labelledby'],
      }),
    }
  }
}

export const injectSchedulerPrevButton = navigation('PrevButton')
export const injectSchedulerNextButton = navigation('NextButton')
export const injectSchedulerTodayButton = navigation('TodayButton')

/** The Grid: named by the Heading unless the template names it; a `children` function is its content. */
export function injectSchedulerGrid(owner: Owner): PartHooks {
  const root = rootOf('Grid')
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(root, schedulerGridOf)
  useContent(
    host,
    () => {
      const children = owner['children']()
      return typeof children === 'function' ? children(model().value) : null
    },
    () => typeof owner['children']() === 'function',
  )
  return {
    root,
    props: (authored = {}) => ({
      'aria-label': authored['aria-label'],
      'aria-labelledby': authored['aria-labelledby'],
    }),
  }
}

/** The grid's model: its days, rows, all-day cells, weeks, placeholder and now. */
export function injectSchedulerGridData(): Signal<SchedulerGridData> {
  const model = injectModel(rootOf('Grid'), schedulerGridOf)
  return computed(() => model().value)
}

/** The HeaderCell: the short weekday name unless the template gave content. */
export function injectSchedulerHeaderCell(owner: Owner): PartHooks {
  const root = rootOf('HeaderCell')
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(root, schedulerModelOf)
  const key = newKey()
  const own = ownContent(host)
  useContent(
    host,
    () => {
      const { datetime, short } = getSchedulerHeaderCellText(model().value, {
        date: owner['date'](),
        weekday: owner['weekday'](),
      })
      return datetime ? createTime(host, datetime, short) : short
    },
    () => !own(),
  )
  return { root, props: () => ({ key }) }
}

/** The RowHeader: the time, or the all-day label in the GridHeader, unless the template gave content. */
export function injectSchedulerRowHeader(owner: Owner): PartHooks {
  const root = rootOf('RowHeader')
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const section = inject(SCHEDULER_GRID_SECTION, { optional: true }) ?? undefined
  const model = injectModel(root, schedulerModelOf)
  const key = newKey()
  const own = ownContent(host)
  useContent(
    host,
    () => schedulerRowHeaderText(model().value, { time: owner['time'](), section }) ?? null,
    () => !own(),
  )
  return { root, props: () => ({ key, section }) }
}

export function injectSchedulerEvent(owner: Owner): PartHooks {
  const root = rootOf('Event')
  const key = newKey()
  const inAgenda = inject(SCHEDULER_AGENDA, { optional: true }) ?? false
  const onAction = (details: unknown) => owner['action'].emit(details)
  return { root, props: () => ({ key, inAgenda, onAction }) }
}

function handle(part: string) {
  return (owner: Owner): PartHooks => {
    const root = rootOf(part)
    const key = newKey()
    const id = useBaseUiId(() => owner['id']())
    return { root, props: () => ({ key, id: id() }) }
  }
}

export const injectSchedulerMoveHandle = handle('MoveHandle')
export const injectSchedulerResizeHandle = handle('ResizeHandle')
export const injectSchedulerMoreButton = keyed('MoreButton')

/** The Agenda: a `children` function is its content; the Events inside it are Tab stops. */
export function injectSchedulerAgenda(owner: Owner): PartHooks {
  const root = rootOf('Agenda')
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(root, schedulerAgendaOf)
  useContent(
    host,
    () => {
      const children = owner['children']()
      return typeof children === 'function' ? children(model().value) : null
    },
    () => typeof owner['children']() === 'function',
  )
  return { root }
}

/** The agenda's model: its days, each with its label and events. */
export function injectSchedulerAgendaData(): Signal<SchedulerAgendaData> {
  const model = injectModel(rootOf('Agenda'), schedulerAgendaOf)
  return computed(() => model().value)
}

export function injectSchedulerAgendaDay(owner: Owner): PartHooks {
  const root = rootOf('AgendaDay')
  const key = newKey()
  const headingId = createBaseUiId()
  Object.assign(inject(SCHEDULER_AGENDA_DAY), {
    date: computed(() => owner['date']() as string),
    headingId,
  } satisfies AgendaDayContext)
  return { root, props: () => ({ key, headingId }) }
}

/** The AgendaHeading: the full date of its AgendaDay unless the template gave content. */
export function injectSchedulerAgendaHeading(owner: Owner): PartHooks {
  const root = rootOf('AgendaHeading')
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const day = inject(SCHEDULER_AGENDA_DAY, { optional: true })
  const key = newKey()
  const model = injectModel(root, (state, options) =>
    schedulerAgendaDayOf(state, options, day?.date()),
  )
  const own = ownContent(host)
  useContent(
    host,
    () => {
      const entry = model().value
      return entry && entry.label ? createTime(host, entry.date, entry.label) : null
    },
    () => !own(),
  )
  return {
    root,
    props: () => ({ key, id: owner['id'](), date: day?.date(), headingId: day?.headingId }),
  }
}
