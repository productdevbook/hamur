import {
  REASONS,
  canMoveSchedulerEvent,
  formatSchedulerTime,
  getSchedulerAgendaData,
  getSchedulerEventElementId,
  getSchedulerEventLabel,
  getSchedulerEventState,
  getSchedulerGridData,
  getSchedulerHandleState,
  getSchedulerHeaderCellText,
  getSchedulerHeading,
  getSchedulerLabels,
  getSchedulerMoreLabel,
  getSchedulerNavigationLabel,
  getSchedulerRootProps,
  getSchedulerRootState,
  getSchedulerSegmentSlot,
  getSchedulerSegmentStyle,
  getSchedulerSlotProps,
  getSchedulerSlotState,
  getSchedulerTabStop,
  isLocaleRtl,
  isSchedulerEmpty,
  resolveSchedulerModel,
  styleToString,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  DateString,
  DateTimeString,
  SchedulerAgendaData,
  SchedulerDateChangeReason,
  SchedulerEvent,
  SchedulerEventActionReason,
  SchedulerEventChange,
  SchedulerEventChangeReason,
  SchedulerGridData,
  SchedulerHandleKind,
  SchedulerLabels,
  SchedulerModel,
  SchedulerRange,
  SchedulerRootState,
  SchedulerSegment,
  SchedulerValueChangeReason,
  SchedulerView,
  SchedulerViewChangeReason,
  TimeString,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  names,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type { Context, PartContext } from '@hamur/ui-core/primitive/index'
import { observeTriggerText } from './clipboard'
import { eventsAfterParts } from './keys-after-rows'
import { LiveStatus } from './live-status'
import { HELD } from './primitive/bind'
import { SchedulerController } from './scheduler'
import type {
  SchedulerControllerParams,
  SchedulerEventEntry,
  SchedulerHandleEntry,
} from './scheduler'

/**
 * Scheduler as a primitive (01 · The primitive): `SchedulerController` stays the runtime (the
 * delegated keys and gestures, the grab, the status region, the focus moves, today and now after
 * mount); each instance keeps one in its state's `box`, with the model (`resolveSchedulerModel`)
 * made from the state and the options, so the server renders the range, the segments and the tab
 * stop from the options alone. The grid's sections are the calendar primitive's slot names
 * (`gridHeader`, `gridBody`, `gridRow`), as WeekCalendar's, and today is the calendar layer's
 * `getTodayDate`, read by the controller after mount.
 */

/** The buttons that move the range, named by their kind. */
export type SchedulerNavigationKind = 'previous' | 'next' | 'today'

/** What an instance keeps across a rebuilt api: the controller, its params and the memos. */
export interface SchedulerBox {
  controller?: SchedulerController | undefined
  params?: SchedulerControllerParams | undefined
  key?: unknown[] | undefined
  model?: SchedulerModel | undefined
  labels?: { input: unknown; value: SchedulerLabels } | undefined
  root?: { model: SchedulerModel; interaction: unknown; value: SchedulerRootState } | undefined
  tabStop?: { model: SchedulerModel; active: string | null; value: string | null } | undefined
  grid?: { model: SchedulerModel; preview: unknown; value: SchedulerGridData } | undefined
  agenda?: { model: SchedulerModel; value: SchedulerAgendaData } | undefined
  /** The current state and options, for the controller's params outside an evaluation. */
  view?: (() => { state: SchedulerState; options: SchedulerOptions }) | undefined
  change?: ((key: string, value: unknown, details: ChangeEventDetails<string>) => void) | undefined
  onEventChange?:
    | ((
        change: SchedulerEventChange,
        details: ChangeEventDetails<SchedulerEventChangeReason>,
      ) => void)
    | undefined
}

/** The state as the attributes read it. */
export interface SchedulerState {
  readonly view: SchedulerView
  readonly date: DateString | undefined
  readonly value: SchedulerRange | null
  /** Raised each time the controller's snapshot changes. */
  readonly revision: number
  /** The rendered text of each navigation button, read once it is bound. */
  readonly navText: Readonly<Record<SchedulerNavigationKind, string | null>>
  /** The ids an AgendaHeading's `id` gives its AgendaDay, by date. */
  readonly agendaHeadings: Readonly<Record<string, string>>
  readonly box: SchedulerBox
}

/** The resolved options. */
export interface SchedulerOptions {
  readonly view?: SchedulerView | undefined
  readonly date?: DateString | undefined
  readonly value?: SchedulerRange | null | undefined
  readonly events: readonly SchedulerEvent[]
  readonly onEventChange?:
    | ((
        change: SchedulerEventChange,
        details: ChangeEventDetails<SchedulerEventChangeReason>,
      ) => void)
    | undefined
  readonly slotDuration: number
  readonly snapDuration: number
  readonly largeStep: number
  readonly defaultEventDuration: number
  readonly minTime: TimeString
  readonly maxTime: TimeString
  readonly scrollToTime?: TimeString | undefined
  readonly agendaDays: number
  readonly fixedWeeks: boolean
  readonly locale: string
  readonly firstDayOfWeek?: number | undefined
  readonly isSlotUnavailable?: ((start: string, end: string) => boolean) | undefined
  readonly readOnly: boolean
  readonly disabled: boolean
  readonly longPressDelay: number
  readonly today?: DateString | undefined
  readonly now?: DateTimeString | undefined
  readonly timeZone?: string | undefined
  readonly labels?: Partial<SchedulerLabels> | undefined
  readonly direction?: 'ltr' | 'rtl' | undefined
  readonly idPrefix: string
}

/** The api of an instance. */
export interface SchedulerApi {
  readonly controller: SchedulerController
  /** After each update of the parts: the focus moves waiting for a render, the scroll, the checks. */
  sync(): void
  /** @internal A navigation button's rendered text. */
  setNavText(kind: SchedulerNavigationKind, text: string): void
  /** @internal An AgendaHeading's `id`, which names its AgendaDay. */
  setAgendaHeadingId(date: string, id: string | undefined): void
}

const EMPTY_EVENTS: readonly SchedulerEvent[] = []
type S = SchedulerState
type O = SchedulerOptions

const flag = (value: unknown) => (value ? '' : undefined)

const controllerOf = (box: SchedulerBox) =>
  (box.controller ??= new SchedulerController(() => {
    const view = box.view?.()
    if (view) schedulerModelOf(view.state, view.options)
    return box.params!
  }))

function labelsOf(box: SchedulerBox, input: Partial<SchedulerLabels> | undefined) {
  if (!box.labels || box.labels.input !== input) {
    box.labels = { input, value: getSchedulerLabels(input) }
  }
  return box.labels.value
}

/** The model of the scheduler (`resolveSchedulerModel`) for the state and the options. */
export function schedulerModelOf(state: unknown, options: unknown): SchedulerModel {
  const view = state as S
  const opts = options as O
  const { box } = view
  // Read so an evaluation follows the controller's snapshot.
  void view.revision
  const snapshot = controllerOf(box).getSnapshot()
  const today = opts.today ?? snapshot.today
  const now = opts.now ?? snapshot.now
  const date = view.date ?? today ?? null
  const rtl = opts.direction ? opts.direction === 'rtl' : isLocaleRtl(opts.locale)
  const labels = labelsOf(box, opts.labels)
  const key = [
    view.view,
    date,
    opts.events,
    view.value,
    opts.slotDuration,
    opts.snapDuration,
    opts.largeStep,
    opts.defaultEventDuration,
    opts.minTime,
    opts.maxTime,
    opts.agendaDays,
    opts.fixedWeeks,
    opts.locale,
    opts.firstDayOfWeek,
    rtl,
    today,
    now,
    opts.readOnly,
    opts.disabled,
    opts.isSlotUnavailable,
    labels,
  ]
  if (!box.model || !box.key?.every((part, index) => Object.is(part, key[index]))) {
    box.key = key
    box.model = resolveSchedulerModel({
      view: view.view,
      date,
      events: opts.events,
      value: view.value,
      slotDuration: opts.slotDuration,
      snapDuration: opts.snapDuration,
      largeStep: opts.largeStep,
      defaultEventDuration: opts.defaultEventDuration,
      minTime: opts.minTime,
      maxTime: opts.maxTime,
      agendaDays: opts.agendaDays,
      fixedWeeks: opts.fixedWeeks,
      locale: opts.locale,
      firstDayOfWeek: opts.firstDayOfWeek,
      rtl,
      today,
      now,
      readOnly: opts.readOnly,
      disabled: opts.disabled,
      isSlotUnavailable: opts.isSlotUnavailable,
      labels,
    })
  }
  box.params = {
    model: box.model,
    todayProp: opts.today !== undefined,
    nowProp: opts.now !== undefined,
    timeZone: opts.timeZone,
    scrollToTime: opts.scrollToTime,
    longPressDelay: opts.longPressDelay,
    setDate: (next, details) => box.change?.('date', next, details),
    setView: (next, details) => box.change?.('view', next, details),
    setValue: (next, details) => box.change?.('value', next, details),
    onEventChange: (change, details) => box.onEventChange?.(change, details),
  }
  return box.model
}

const interactionOf = (state: S) => {
  void state.revision
  return controllerOf(state.box).getSnapshot().interaction
}

/** The Heading's id while one is rendered: it names the Root and the Grid. */
const headingIdOf = (state: S) => {
  void state.revision
  return controllerOf(state.box).getSnapshot().headingId
}

/** The state of the Root, shared by the parts that carry the Root's data attributes. */
export function schedulerRootStateOf(state: unknown, options: unknown): SchedulerRootState {
  const model = schedulerModelOf(state, options)
  const view = state as S
  const interaction = interactionOf(view)
  const { box } = view
  if (!box.root || box.root.model !== model || box.root.interaction !== interaction) {
    box.root = { model, interaction, value: getSchedulerRootState(model, interaction) }
  }
  return box.root.value
}

/** The slot that holds the tab stop. */
export function schedulerTabStopOf(state: unknown, options: unknown): string | null {
  const model = schedulerModelOf(state, options)
  const view = state as S
  const active = interactionOf(view).activeSlot
  const { box } = view
  if (!box.tabStop || box.tabStop.model !== model || box.tabStop.active !== active) {
    box.tabStop = { model, active, value: getSchedulerTabStop(model, active) }
  }
  return box.tabStop.value
}

/** The Grid's data (a Grid's function child), with the preview of a gesture. */
export function schedulerGridOf(state: unknown, options: unknown): SchedulerGridData {
  const model = schedulerModelOf(state, options)
  const view = state as S
  const preview = interactionOf(view).preview
  const { box } = view
  if (!box.grid || box.grid.model !== model || box.grid.preview !== preview) {
    box.grid = { model, preview, value: getSchedulerGridData(model, { preview }) }
  }
  return box.grid.value
}

/** The Agenda's data (an Agenda's function child). */
export function schedulerAgendaOf(state: unknown, options: unknown): SchedulerAgendaData {
  const model = schedulerModelOf(state, options)
  const { box } = state as S
  if (!box.agenda || box.agenda.model !== model) {
    box.agenda = { model, value: getSchedulerAgendaData(model) }
  }
  return box.agenda.value
}

/** An AgendaDay's day, `undefined` for a date the agenda does not list. */
export const schedulerAgendaDayOf = (
  state: unknown,
  options: unknown,
  date: string | undefined,
): SchedulerAgendaData['days'][number] | undefined =>
  schedulerAgendaOf(state, options).days.find((entry) => entry.date === date)

/** The text of a Heading without children: the range shown. */
export const schedulerHeadingText = (model: SchedulerModel) =>
  getSchedulerHeading(model.view, model.range, model.locale)

/** A RowHeader's content without children: its time, or the all-day label in the header. */
export function schedulerRowHeaderText(
  model: SchedulerModel,
  props: { time?: string | undefined; section?: string | undefined },
) {
  if (props.time != null) return formatSchedulerTime(model.locale, props.time)
  return props.section === 'header' ? model.labels.allDay : undefined
}

/** The id of an Event's element, which its handles name. */
export const schedulerEventElementId = (
  options: unknown,
  event: SchedulerEvent,
  segment: SchedulerSegment | undefined,
) =>
  getSchedulerEventElementId(
    (options as O).idPrefix,
    event.id,
    segment?.date ?? event.start.slice(0, 10),
  )

const apiOf = (part: { api: unknown }) => part.api as SchedulerApi

/** Core's props as attributes: `true` and `false` as text, `undefined` left out. */
function ariaOf(props: Record<string, unknown>) {
  const out: Record<string, string | undefined> = {}
  for (const [name, value] of Object.entries(props)) {
    out[name === 'tabIndex' ? 'tabindex' : name] = value == null ? undefined : String(value)
  }
  return out
}

type DataEntries = readonly (readonly [string, string])[]

/** The data attributes of a part's state, as `useRenderElement` maps them. */
function dataOf(state: object, entries: DataEntries) {
  const out: Record<string, string | undefined> = {}
  for (const [key, name] of entries) {
    const value = (state as Record<string, unknown>)[key]
    out[name] = value === true ? '' : value ? String(value) : undefined
  }
  return out
}

const dataAttrs = <A extends unknown[]>(
  entries: DataEntries,
  stateOf: (state: S, options: O, ...rest: A) => object,
) =>
  names(
    entries.map((entry) => entry[1]),
    ((state: S, options: O, ...rest: A) =>
      dataOf(stateOf(state, options, ...rest), entries)) as never,
  )

const ROOT_DATA = [
  ['view', 'data-view'],
  ['selecting', 'data-selecting'],
  ['moving', 'data-moving'],
  ['resizing', 'data-resizing'],
  ['readOnly', 'data-read-only'],
  ['disabled', 'data-disabled'],
] as const
const SLOT_DATA = [
  ['today', 'data-today'],
  ['weekend', 'data-weekend'],
  ['unavailable', 'data-unavailable'],
  ['outsideMonth', 'data-outside-month'],
  ['selected', 'data-selected'],
  ['preview', 'data-preview'],
  ['highlighted', 'data-highlighted'],
] as const
const EVENT_DATA = [
  ['moving', 'data-moving'],
  ['resizing', 'data-resizing'],
  ['grabbed', 'data-grabbed'],
  ['hovered', 'data-hovered'],
  ['focused', 'data-focused'],
  ['disabled', 'data-disabled'],
  ['readOnly', 'data-read-only'],
  ['allDay', 'data-all-day'],
  ['clippedStart', 'data-clipped-start'],
  ['clippedEnd', 'data-clipped-end'],
  ['past', 'data-past'],
] as const
const HANDLE_DATA = [
  ['grabbed', 'data-grabbed'],
  ['hovered', 'data-hovered'],
  ['focused', 'data-focused'],
  ['disabled', 'data-disabled'],
  ['edge', 'data-edge'],
] as const

const rootData = () => dataAttrs(ROOT_DATA, schedulerRootStateOf)

const STATUS_ATTRS = /* @__PURE__ */ (() => {
  const props = new LiveStatus().getStatusProps()
  return {
    role: String(props.role),
    'aria-live': String(props['aria-live']),
    'aria-atomic': String(props['aria-atomic']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

const keyProp = () => /* @__PURE__ */ opt.value<unknown>({ internal: true })

/** The Grid's and the Agenda's events, which the controller reads from their targets. */
const delegated = {
  keydown(event: Event, part: PartContext) {
    apiOf(part).controller.handleKeyDown(event as KeyboardEvent)
  },
  pointerdown(event: Event, part: PartContext) {
    apiOf(part).controller.handlePointerDown(event as PointerEvent)
  },
  mousedown(event: Event, part: PartContext) {
    apiOf(part).controller.handleMouseDown(event as MouseEvent)
  },
  click(event: Event, part: PartContext) {
    apiOf(part).controller.handleClick(event as MouseEvent)
  },
  focusin(event: Event, part: PartContext) {
    apiOf(part).controller.handleFocusIn(event as FocusEvent)
  },
  focusout(event: Event, part: PartContext) {
    apiOf(part).controller.handleFocusOut(event as FocusEvent)
  },
  pointerover(event: Event, part: PartContext) {
    apiOf(part).controller.handlePointerOver(event as PointerEvent)
  },
  pointerout(event: Event, part: PartContext) {
    apiOf(part).controller.handlePointerOut(event as PointerEvent)
  },
}

interface EventProps {
  event: SchedulerEvent
  segment?: SchedulerSegment | undefined
  disabled?: boolean | undefined
  onAction?: ((details: ChangeEventDetails<SchedulerEventActionReason>) => void) | undefined
  inAgenda?: boolean | undefined
}

interface HandleProps {
  event: SchedulerEvent
  segment?: SchedulerSegment | undefined
  id?: string | undefined
  edge?: 'start' | 'end' | undefined
}

interface NavProps {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  text?: string | undefined
}

const eventStateOf = (state: S, options: O, props: EventProps) =>
  getSchedulerEventState(
    schedulerModelOf(state, options),
    interactionOf(state),
    props.event,
    props.segment,
    props.disabled ?? false,
  )

const handleKindOf = (
  slot: 'moveHandle' | 'resizeHandle',
  props: HandleProps,
): SchedulerHandleKind =>
  slot === 'moveHandle' ? 'move' : props.edge === 'start' ? 'resize-start' : 'resize-end'

const handleStateOf =
  (slot: 'moveHandle' | 'resizeHandle') => (state: S, options: O, props: HandleProps) =>
    getSchedulerHandleState(
      schedulerModelOf(state, options),
      interactionOf(state),
      props.event,
      handleKindOf(slot, props),
    )

const segmentStyle = (segment: SchedulerSegment | Parameters<typeof getSchedulerSegmentStyle>[0]) =>
  styleToString(getSchedulerSegmentStyle(segment))

/** The handle's slot: a button that grabs, moves and resizes its event (rows 30 to 39). */
function handleSlot(slot: 'moveHandle' | 'resizeHandle') {
  const stateOf = handleStateOf(slot)
  return {
    props: {
      key: keyProp(),
      event: /* @__PURE__ */ opt.value<SchedulerEvent>({ doc: 'The event whose handle this is.' }),
      segment: /* @__PURE__ */ opt.value<SchedulerSegment | undefined>({
        doc: 'The segment of the event drawn by the Event this handle follows.',
      }),
      nativeButton: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
      }),
      /** The handle's id (the author's, else generated): it names the handle with its event. */
      id: /* @__PURE__ */ opt.string({ internal: true }),
      ...(slot === 'resizeHandle' && {
        edge: /* @__PURE__ */ opt.enum(['start', 'end'] as const, {
          doc: 'The edge of the event the handle resizes.',
        }),
      }),
    },
    attrs: {
      id: (_: S, __: O, props: HandleProps) => props.id,
      handle: names(
        ['aria-label', 'aria-labelledby', 'aria-pressed'],
        (state: S, options: O, props: HandleProps) => {
          const model = schedulerModelOf(state, options)
          const kind = handleKindOf(slot, props)
          const labels = model.labels
          return {
            'aria-label':
              kind === 'move'
                ? labels.moveHandle
                : kind === 'resize-start'
                  ? labels.resizeStartHandle
                  : labels.resizeEndHandle,
            'aria-labelledby': `${props.id} ${schedulerEventElementId(options, props.event, props.segment)}`,
            'aria-pressed': stateOf(state, options, props).grabbed ? 'true' : 'false',
          }
        },
      ),
      // The slot's own tab stop: the handle of the segment in the tab stop's slot holds it.
      tabindex: (state: S, options: O, props: HandleProps) => {
        const slotOf = props.segment
          ? getSchedulerSegmentSlot(schedulerModelOf(state, options), props.segment)
          : null
        return slotOf !== null && slotOf === schedulerTabStopOf(state, options) ? '0' : '-1'
      },
      style: (_: S, __: O, props: HandleProps) =>
        `touch-action: none; ${segmentStyle(props.segment)}`,
      data: dataAttrs(HANDLE_DATA, stateOf as never),
    },
    bind: (el: Element, part: PartContext) =>
      apiOf(part).controller.registerHandle(el as HTMLElement, (): SchedulerHandleEntry => {
        const props = part.props as HandleProps
        return { event: props.event, segment: props.segment, handle: handleKindOf(slot, props) }
      }),
    state: stateOf,
  }
}

/** A navigation button: named by its text, else by the label of where it goes. */
function navSlot(kind: SchedulerNavigationKind) {
  const isNamed = (state: S, props: NavProps) =>
    props['aria-label'] != null ||
    props['aria-labelledby'] != null ||
    (state.navText[kind] ?? props.text ?? '').trim() !== ''
  return {
    props: {
      nativeButton: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
      }),
      focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the button stays focusable while disabled.',
      }),
      'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
      'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      /** The text of the author's children, which names the button until it is bound. */
      text: /* @__PURE__ */ opt.string({ internal: true }),
    },
    attrs: {
      'aria-label': (state: S, options: O, props: NavProps) => {
        if (props['aria-label'] != null) return props['aria-label']
        if (isNamed(state, props)) return undefined
        const model = schedulerModelOf(state, options)
        const name =
          kind === 'today'
            ? model.labels.today
            : getSchedulerNavigationLabel(
                model.view,
                kind === 'previous' ? -1 : 1,
                model.labels,
                model.agendaDays,
              )
        return name || undefined
      },
      'aria-labelledby': (_: S, __: O, props: NavProps) => props['aria-labelledby'],
      data: rootData(),
    },
    press(part: PartContext, event: Event) {
      const { controller } = apiOf(part)
      if (kind === 'today') controller.goToToday(event)
      else controller.navigate(kind === 'previous' ? -1 : 1, event)
    },
    bind: (el: Element, part: PartContext) =>
      observeTriggerText(el, (text) => apiOf(part).setNavText(kind, text)),
    state: schedulerRootStateOf,
  }
}

const navPressable = (slot: SchedulerNavigationKind) =>
  pressable({
    slot: slot === 'previous' ? 'prevButton' : slot === 'next' ? 'nextButton' : 'todayButton',
    disabled: (state: S, options: O) => schedulerModelOf(state, options).disabled,
    native: (_: O, props: { nativeButton?: boolean }) => props.nativeButton !== false,
    focusableWhenDisabled: (_: O, props: { focusableWhenDisabled?: boolean }) =>
      props.focusableWhenDisabled !== false,
  })

const handlePressable = (slot: 'moveHandle' | 'resizeHandle') =>
  pressable({
    slot,
    disabled: (state: S, options: O, props: HandleProps) =>
      !canMoveSchedulerEvent(
        schedulerModelOf(state, options),
        props.event,
        interactionOf(state).disabledEvents,
      ),
    native: (_: O, props: { nativeButton?: boolean }) => props.nativeButton !== false,
    focusableWhenDisabled: () => true,
  })

function schedulerApi(context: Context<any, any>): SchedulerApi {
  const state = () => context.state as unknown as S
  const options = () => context.options as unknown as O
  const box = state().box
  box.view = () => ({ state: state(), options: options() })
  box.change = (key, value, details) => {
    ;(context.change as (key: string, value: unknown, init: object) => boolean)(key, value, {
      reason: details.reason,
      event: details.event,
      shared: details,
    })
  }
  box.onEventChange = (change, details) => options().onEventChange?.(change, details)
  schedulerModelOf(state(), options())
  const controller = controllerOf(box)
  context.own(
    controller.subscribe(() => context.set('revision' as never, (state().revision + 1) as never)),
  )
  return {
    controller,
    sync: () => controller.sync(),
    setNavText(kind, text) {
      if (state().navText[kind] !== text) {
        context.set('navText' as never, { ...state().navText, [kind]: text } as never)
      }
    },
    setAgendaHeadingId(date, id) {
      const headings = state().agendaHeadings
      if (headings[date] === id) return
      const next = { ...headings }
      if (id === undefined) delete next[date]
      else next[date] = id
      context.set('agendaHeadings' as never, next as never)
    },
  }
}

/** The tags of the parts a renderer renders (`scripts/ui/gen-parts.ts`). */
export const schedulerTags = {
  root: 'div',
  status: 'div',
  heading: 'h2',
  prevButton: 'button',
  nextButton: 'button',
  todayButton: 'button',
  grid: 'div',
  gridHeader: 'div',
  gridBody: 'div',
  gridRow: 'div',
  headerCell: 'div',
  rowHeader: 'div',
  slot: 'div',
  event: 'div',
  moveHandle: 'button',
  resizeHandle: 'button',
  placeholder: 'div',
  nowIndicator: 'div',
  moreButton: 'button',
  agenda: 'div',
  agendaDay: 'div',
  agendaHeading: 'h3',
  empty: 'div',
} as const

/**
 * Scheduler: a calendar of events by day, week, work week, month or agenda, as a primitive. The
 * renderer renders `status` as the Root's last child and calls `api.sync()` after each update of
 * the parts. A Grid's and an Agenda's function child gets `schedulerGridOf(...)` and
 * `schedulerAgendaOf(...)`; the GridHeader and GridBody tell the RowHeaders inside them their
 * `section`, an Agenda the Events inside it `inAgenda`, and an AgendaDay its AgendaHeading its
 * `date` and `headingId`.
 */
/**
 * The Grid's and the Agenda's delegated events, which follow the handlers of the parts inside them:
 * a part's handler that prevents one stops the controller.
 */
const HELD_EVENTS = ['keydown', 'pointerdown', 'mousedown', 'click'] as const

export const schedulerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'scheduler',
  options: /* @__PURE__ */ defineOptions({
    view: /* @__PURE__ */ opt.value<SchedulerView, SchedulerViewChangeReason>({
      controlled: true,
      default: 'week',
      reasons: [REASONS.imperativeAction],
      doc: 'The view.',
    }),
    date: /* @__PURE__ */ opt.value<DateString | undefined, SchedulerDateChangeReason>({
      controlled: true,
      reasons: [
        REASONS.previousPress,
        REASONS.nextPress,
        REASONS.todayPress,
        REASONS.keyboard,
        REASONS.imperativeAction,
      ],
      doc: 'The anchor of the range shown (`YYYY-MM-DD`).',
    }),
    value: /* @__PURE__ */ opt.value<SchedulerRange | null, SchedulerValueChangeReason>({
      controlled: true,
      default: null,
      reasons: [REASONS.pointer, REASONS.drag, REASONS.keyboard, REASONS.imperativeAction],
      doc: 'The selected range, `null` for none.',
    }),
    events: /* @__PURE__ */ opt.value<readonly SchedulerEvent[]>({
      default: EMPTY_EVENTS,
      doc: 'The events, never written: a move or a resize is a request through `onEventChange`.',
    }),
    onEventChange: /* @__PURE__ */ opt.callback<
      (
        change: SchedulerEventChange,
        details: ChangeEventDetails<SchedulerEventChangeReason>,
      ) => void
    >({ doc: 'Event handler called once per gesture, at the drop.' }),
    slotDuration: /* @__PURE__ */ opt.number({
      default: 30,
      doc: 'The minutes of a slot.',
    }),
    snapDuration: /* @__PURE__ */ opt.number({
      default: 15,
      doc: 'The minutes a drag snaps to.',
    }),
    largeStep: /* @__PURE__ */ opt.number({
      default: 60,
      doc: 'The minutes of a large keyboard step.',
    }),
    defaultEventDuration: /* @__PURE__ */ opt.number({
      default: 60,
      doc: 'The minutes of an event placed by a click.',
    }),
    minTime: /* @__PURE__ */ opt.string({
      default: '00:00',
      doc: 'The first time of the day shown.',
    }),
    maxTime: /* @__PURE__ */ opt.string({
      default: '24:00',
      doc: 'The last time of the day shown.',
    }),
    scrollToTime: /* @__PURE__ */ opt.string({ doc: 'The time scrolled into view on mount.' }),
    agendaDays: /* @__PURE__ */ opt.number({
      default: 7,
      doc: 'The days of the agenda.',
    }),
    fixedWeeks: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether every month shows six weeks.',
    }),
    locale: /* @__PURE__ */ opt.string({ default: 'en-US', doc: 'The BCP 47 locale.' }),
    firstDayOfWeek: /* @__PURE__ */ opt.number({
      doc: 'The first day of the week, 0 (Sunday) to 6.',
    }),
    isSlotUnavailable: /* @__PURE__ */ opt.callback<(start: string, end: string) => boolean>({
      doc: 'Whether a range cannot be selected or dropped on.',
    }),
    readOnly: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether the events cannot be moved.',
    }),
    disabled: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether the component should ignore user interaction.',
    }),
    longPressDelay: /* @__PURE__ */ opt.number({
      default: 250,
      doc: 'The touch hold before a drag.',
    }),
    today: /* @__PURE__ */ opt.string({ doc: 'The date of today.' }),
    now: /* @__PURE__ */ opt.string({ doc: 'The date and time of now.' }),
    timeZone: /* @__PURE__ */ opt.string({ doc: 'The time zone of today and now.' }),
    labels: /* @__PURE__ */ opt.value<Partial<SchedulerLabels> | undefined>({
      doc: 'The texts the scheduler adds.',
    }),
    /** The renderer's text direction; the locale's without one. */
    direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { internal: true }),
    /** The prefix of the Events' ids (the renderer's id for the Root). */
    idPrefix: /* @__PURE__ */ opt.string({ default: 'base-ui-scheduler', internal: true }),
  }),
  uses: [
    /* @__PURE__ */ navPressable('previous'),
    /* @__PURE__ */ navPressable('next'),
    /* @__PURE__ */ navPressable('today'),
    /* @__PURE__ */ handlePressable('moveHandle'),
    /* @__PURE__ */ handlePressable('resizeHandle'),
    /* @__PURE__ */ pressable({
      slot: 'moreButton',
      disabled: (state: S, options: O) => schedulerModelOf(state, options).disabled,
      native: (_: O, props: { nativeButton?: boolean }) => props.nativeButton !== false,
      focusableWhenDisabled: () => true,
    }),
    /* @__PURE__ */ eventsAfterParts({ grid: HELD_EVENTS, agenda: HELD_EVENTS }),
  ],
  state: () => ({
    revision: 0,
    navText: { previous: null, next: null, today: null } as Record<
      SchedulerNavigationKind,
      string | null
    >,
    agendaHeadings: {} as Record<string, string>,
    box: {} as SchedulerBox,
  }),
  api: schedulerApi as never,
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        'aria-labelledby': (state) => headingIdOf(state as unknown as S) ?? undefined,
        'aria-disabled': (state, options) =>
          schedulerModelOf(state, options).disabled ? 'true' : undefined,
        style: (state, options) =>
          styleToString(
            getSchedulerRootProps(schedulerModelOf(state, options), null).style as Record<
              string,
              unknown
            >,
          ),
        data: rootData(),
      },
      bind(el, part) {
        const { controller } = apiOf(part)
        controller.mount(el as HTMLElement)
        return () => controller.dispose()
      },
      state: schedulerRootStateOf,
    }),
    status: slot({
      attrs: STATUS_ATTRS,
      bind(el, part) {
        const { controller } = apiOf(part)
        controller.setStatusElement(el as HTMLElement)
        return () => controller.setStatusElement(null)
      },
    }),
    heading: slot({
      props: {
        /** The Heading's id (the author's, else generated): it names the Root and the Grid. */
        id: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        id: (_, __, props) => (props as { id?: string }).id,
        'aria-live': 'polite',
        'aria-atomic': 'true',
        data: rootData(),
      },
      bind(_, part) {
        const { controller } = apiOf(part)
        const sync = () => controller.setHeadingId((part.props as { id?: string }).id ?? null)
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          controller.setHeadingId(null)
        }
      },
      state: schedulerRootStateOf,
    }),
    prevButton: slot(navSlot('previous') as never),
    nextButton: slot(navSlot('next') as never),
    todayButton: slot(navSlot('today') as never),
    grid: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'grid',
        'aria-label': (_, __, props) => (props as NavProps)['aria-label'],
        'aria-labelledby': (state, _, props) => {
          const { 'aria-label': label, 'aria-labelledby': labelledBy } = props as NavProps
          if (labelledBy != null) return labelledBy
          return label != null ? undefined : (headingIdOf(state as unknown as S) ?? undefined)
        },
        'aria-readonly': (state, options) =>
          schedulerModelOf(state, options).readOnly ? 'true' : undefined,
        'aria-disabled': (state, options) =>
          schedulerModelOf(state, options).disabled ? 'true' : undefined,
        data: rootData(),
      },
      on: delegated,
      bind: (el, part) => apiOf(part).controller.registerGrid(el as HTMLElement),
      state: schedulerRootStateOf,
    }),
    gridHeader: slot({
      attrs: { role: 'rowgroup', data: rootData() },
      state: schedulerRootStateOf,
    }),
    gridBody: slot({ attrs: { role: 'rowgroup', data: rootData() }, state: schedulerRootStateOf }),
    gridRow: slot({
      props: { key: keyProp() },
      attrs: { role: 'row', data: rootData() },
      state: schedulerRootStateOf,
    }),
    headerCell: slot({
      props: {
        key: keyProp(),
        date: /* @__PURE__ */ opt.string({ doc: 'The date of the column, in the time grid.' }),
        weekday: /* @__PURE__ */ opt.number({
          doc: 'The weekday of the column, in the month grid.',
        }),
      },
      attrs: {
        role: 'columnheader',
        scope: 'col',
        text: names(['abbr', 'aria-label'], (state, options, props) => {
          const text = getSchedulerHeaderCellText(schedulerModelOf(state, options), props as never)
          return { abbr: text.abbr, 'aria-label': text.label }
        }),
        data: names(
          ['aria-current', 'data-today', 'data-weekend', 'data-outside-month'],
          (state, options, props) => {
            const cell = headerCellStateOf(state as unknown as S, options as O, props as never)
            return {
              'aria-current': cell.today ? 'date' : undefined,
              'data-today': flag(cell.today),
              'data-weekend': flag(cell.weekend),
              'data-outside-month': flag(cell.outsideMonth),
            }
          },
        ),
      },
      state: (state, options, props) =>
        headerCellStateOf(state as unknown as S, options as O, props as never),
    }),
    rowHeader: slot({
      props: {
        key: keyProp(),
        time: /* @__PURE__ */ opt.string({ doc: 'The time of the row, on the hour’s first row.' }),
        /** The section the RowHeader is placed in. */
        section: /* @__PURE__ */ opt.enum(['header', 'body'] as const, { internal: true }),
      },
      attrs: {
        role: 'rowheader',
        'aria-hidden': (_, __, props) => {
          const { time, section } = props as { time?: string; section?: string }
          return time == null && section !== 'header' ? 'true' : undefined
        },
        'data-hour': (_, __, props) => flag((props as { time?: string }).time != null),
      },
      state: (_, __, props) => {
        const { time, section } = props as { time?: string; section?: string }
        return { hour: time != null, allDay: time == null && section === 'header' }
      },
    }),
    slot: slot({
      props: {
        key: keyProp(),
        start: /* @__PURE__ */ opt.string({ doc: 'The start of a timed slot.' }),
        date: /* @__PURE__ */ opt.string({ doc: 'The date of an all-day or month slot.' }),
      },
      attrs: {
        cell: names(
          ['role', 'tabindex', 'aria-label', 'aria-selected', 'aria-disabled', 'aria-current'],
          (state, options, props) => {
            const id = slotIdOf(props as never)
            const slotState = slotStateOf(state as unknown as S, options as O, id)
            return ariaOf(getSchedulerSlotProps(schedulerModelOf(state, options), id, slotState))
          },
        ),
        data: dataAttrs(SLOT_DATA, (state, options, props: unknown) =>
          slotStateOf(state, options, slotIdOf(props as never)),
        ),
      },
      bind(el, part) {
        const { controller } = apiOf(part)
        let id: string | undefined
        let release: (() => void) | undefined
        const sync = () => {
          const next = slotIdOf(part.props as never)
          if (next === id) return
          release?.()
          id = next
          release = id ? controller.registerSlot(id, el as HTMLElement) : undefined
        }
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          release?.()
        }
      },
      state: (state, options, props) =>
        slotStateOf(state as unknown as S, options as O, slotIdOf(props as never)),
    }),
    event: slot({
      props: {
        key: keyProp(),
        event: /* @__PURE__ */ opt.value<SchedulerEvent>({ doc: 'The event to draw.' }),
        segment: /* @__PURE__ */ opt.value<SchedulerSegment | undefined>({
          doc: 'The segment of the event this part draws.',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the event cannot be moved.',
        }),
        onAction: /* @__PURE__ */ opt.callback<
          (details: ChangeEventDetails<SchedulerEventActionReason>) => void
        >({ doc: 'Event handler called when the event is activated.' }),
        /** Whether the Event is placed in an Agenda. */
        inAgenda: /* @__PURE__ */ opt.boolean({ internal: true }),
      },
      attrs: {
        event: names(
          ['role', 'id', 'tabindex', 'aria-label', 'aria-disabled'],
          (state, options, props) => {
            const view = state as unknown as S
            const eventProps = props as EventProps
            const model = schedulerModelOf(state, options)
            const inAgenda = eventProps.inAgenda ?? false
            const slotOf =
              eventProps.segment && !inAgenda
                ? getSchedulerSegmentSlot(model, eventProps.segment)
                : null
            const tabStop = schedulerTabStopOf(state, options)
            return {
              role: 'button',
              id: schedulerEventElementId(options, eventProps.event, eventProps.segment),
              tabindex: inAgenda || (slotOf !== null && slotOf === tabStop) ? '0' : '-1',
              'aria-label': getSchedulerEventLabel(eventProps.event, model.locale, model.labels),
              'aria-disabled': eventStateOf(view, options as O, eventProps).disabled
                ? 'true'
                : undefined,
            }
          },
        ),
        style: (_, __, props) => segmentStyle((props as EventProps).segment),
        data: dataAttrs(EVENT_DATA, eventStateOf as never),
      },
      bind(el, part) {
        const { controller } = apiOf(part)
        const props = () => part.props as EventProps
        const unregister = controller.registerEvent(el as HTMLElement, (): SchedulerEventEntry => ({
          event: props().event,
          segment: props().segment,
          disabled: props().disabled ?? false,
          inAgenda: props().inAgenda ?? false,
          onAction: props().onAction,
        }))
        let key: string | undefined
        let release: (() => void) | undefined
        const sync = () => {
          const { event, disabled = false } = props()
          const next = `${event.id}\u0000${disabled}`
          if (next === key) return
          release?.()
          key = next
          release = controller.setEventDisabled(event.id, disabled)
        }
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          release?.()
          unregister()
        }
      },
      state: (state, options, props) =>
        eventStateOf(state as unknown as S, options as O, props as never),
    }),
    moveHandle: slot(handleSlot('moveHandle') as never),
    resizeHandle: slot(handleSlot('resizeHandle') as never),
    placeholder: slot({
      attrs: {
        'aria-hidden': 'true',
        style: (state, options) => {
          const placeholder = schedulerGridOf(state, options).placeholder
          return segmentStyle(
            placeholder ? { offset: placeholder.offset, span: placeholder.span } : undefined,
          )
        },
        data: names(['data-kind', 'data-invalid'], (state, options) => {
          const placeholder = schedulerGridOf(state, options).placeholder
          return { 'data-kind': placeholder?.kind, 'data-invalid': flag(placeholder?.invalid) }
        }),
      },
      state: (state, options) => {
        const placeholder = schedulerGridOf(state, options).placeholder
        return { kind: placeholder?.kind, invalid: placeholder?.invalid ?? false }
      },
    }),
    nowIndicator: slot({
      props: { key: keyProp() },
      attrs: {
        'aria-hidden': 'true',
        style: (state, options) =>
          `--scheduler-now-offset: ${String(Math.round((schedulerGridOf(state, options).now?.offset ?? 0) * 10000) / 10000)};`,
      },
    }),
    moreButton: slot({
      props: {
        key: keyProp(),
        date: /* @__PURE__ */ opt.string({
          doc: 'The day whose hidden events the button stands for.',
        }),
        count: /* @__PURE__ */ opt.number({ doc: 'The number of hidden events.' }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
      },
      attrs: {
        'aria-label': (state, options, props) => {
          const model = schedulerModelOf(state, options)
          const { date, count } = props as { date: string; count: number }
          return getSchedulerMoreLabel(model.locale, model.labels, date, count)
        },
        'data-count': (_, __, props) => {
          const { count } = props as { count?: number }
          return count ? String(count) : undefined
        },
      },
      state: (state, options, props) => {
        const part = { count: (props as { count: number }).count }
        return Object.assign(part, {
          [HELD]: schedulerModelOf(state, options).disabled,
        }) as typeof part
      },
    }),
    agenda: slot({
      attrs: { data: rootData() },
      on: delegated,
      state: schedulerRootStateOf,
    }),
    agendaDay: slot({
      props: {
        key: keyProp(),
        date: /* @__PURE__ */ opt.string({ doc: 'The date of the day.' }),
        /** The id of its AgendaHeading, unless that heading gives its own. */
        headingId: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'group',
        'aria-labelledby': (state, _, props) => {
          const { date, headingId } = props as { date: string; headingId?: string }
          return (state as unknown as S).agendaHeadings[date] ?? headingId
        },
        data: names(['data-today', 'data-empty'], (state, options, props) => {
          const day = agendaDayStateOf(state, options, props as never)
          return { 'data-today': flag(day.today), 'data-empty': flag(day.empty) }
        }),
      },
      state: (state, options, props) => agendaDayStateOf(state, options, props as never),
    }),
    agendaHeading: slot({
      props: {
        key: keyProp(),
        /** The author's id, which names its AgendaDay. */
        id: /* @__PURE__ */ opt.string({ internal: true }),
        /** The date of the AgendaDay it is placed in. */
        date: /* @__PURE__ */ opt.string({ internal: true }),
        /** The AgendaDay's id for its heading. */
        headingId: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        id: (_, __, props) => {
          const { id, headingId } = props as { id?: string; headingId?: string }
          return id ?? headingId
        },
      },
      bind(_, part) {
        const api = apiOf(part)
        let last: { date: string; id: string } | undefined
        const sync = () => {
          const { id, date } = part.props as { id?: string; date?: string }
          const next = id != null && date != null ? { date, id } : undefined
          if (last?.date === next?.date && last?.id === next?.id) return
          if (last) api.setAgendaHeadingId(last.date, undefined)
          last = next
          if (next) api.setAgendaHeadingId(next.date, next.id)
        }
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          if (last) api.setAgendaHeadingId(last.date, undefined)
        }
      },
    }),
    empty: slot({
      present: (state, options) => isSchedulerEmpty(schedulerModelOf(state, options)),
      attrs: { 'data-view': (state, options) => schedulerModelOf(state, options).view },
      state: (state, options) => ({ view: schedulerModelOf(state, options).view }),
    }),
  }),
})

const slotIdOf = (props: { start?: string; date?: string }) => props.start ?? props.date ?? ''

function slotStateOf(state: S, options: O, slot: string) {
  return getSchedulerSlotState(
    schedulerModelOf(state, options),
    interactionOf(state),
    slot,
    schedulerTabStopOf(state, options),
  )
}

function headerCellStateOf(state: S, options: O, props: { date?: string; weekday?: number }) {
  const model = schedulerModelOf(state, options)
  const { date, weekday } = props
  const day = date ? model.days[model.dayIndex.get(date) ?? -1] : undefined
  return {
    today: day?.today ?? false,
    weekend:
      day?.weekend ?? (weekday != null && (model.weekend as readonly number[]).includes(weekday)),
    outsideMonth: day?.outsideMonth ?? false,
  }
}

function agendaDayStateOf(state: unknown, options: unknown, props: { date?: string }) {
  const day = schedulerAgendaDayOf(state, options, props.date)
  return { today: day?.today ?? false, empty: (day?.events.length ?? 0) === 0 }
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const schedulerSamples = {
  view: ['week', 'day', 'workWeek', 'month', 'agenda'],
  defaultView: [undefined, 'month'],
  locale: [undefined, 'de-DE'],
}
