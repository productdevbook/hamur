import { getSchedulerHeaderCellText } from '@hamur/ui-core'
import type { SchedulerEvent, SchedulerGridData, SchedulerSegmentLayout } from '@hamur/ui-core'
import {
  schedulerAgendaOf,
  schedulerGridOf,
  schedulerHeadingText,
  schedulerModelOf,
  schedulerPrimitive,
  schedulerRowHeaderText,
  schedulerTags,
} from '@hamur/ui-dom/scheduler-primitive'
import type { SchedulerApi } from '@hamur/ui-dom/scheduler-primitive'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { makePart, made } from '../internals/calendar'
import { addStatus } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { changeEvents } from '../internals/events'
import { ownLabels } from '../internals/picker'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'

type Props = Record<string, any>
type Ctor = { new (): HTMLElement; prototype: HTMLElement }

const ROOT = `${ELEMENT_PREFIX}-scheduler`
const tag = (part: string) => `${ROOT}-${part}`
const apiOf = (instance: AnyInstance) => instance.api as unknown as SchedulerApi
const modelOf = (view: { state: never; options: never }) =>
  schedulerModelOf(view.state, view.options)

/** The direction of a DirectionProvider or `dir` around the Root, else the locale's. */
const directionOf = (host: Element) => {
  const value =
    host.closest('[direction]')?.getAttribute('direction') ??
    host.closest('[dir]')?.getAttribute('dir')
  return value === 'rtl' || value === 'ltr' ? value : undefined
}

/** The part's key among its siblings, as a framework's `useId` gives. */
const keyed: PartHooks = { options: (host) => ({ key: keyOf(host) }) }

/** The author's name of `target`, read before the part writes one. */
const labelsOf = (target: Element) => {
  const own = ownLabels(target)
  return { 'aria-label': own['aria-label'], 'aria-labelledby': own['aria-labelledby'] }
}
/** A navigation button's options: the name and the text of the button it wraps. */
const navOptions = (host: HTMLElement) => ({
  ...labelsOf(host.firstElementChild ?? host),
  text: host.textContent ?? '',
})

/**
 * A node the part shows while the author wrote no content in it, made again when what it shows
 * changes: a HeaderCell's or an AgendaHeading's `<time>`.
 */
const fallbackNode = (
  make: (view: { state: never; options: never }, host: HTMLElement) => Node | null,
): PartHooks => ({
  bind(element, instance, { host }) {
    let shown: Node | null = null
    let key = ''
    const own = () => [...element.childNodes].some((child) => child !== shown)
    const observer = new MutationObserver(() => {
      if (own()) shown?.parentNode?.removeChild(shown)
    })
    observer.observe(element, { childList: true })
    const stop = instance.watch((tracker) => {
      const next = make(instance.view(tracker) as never, host)
      const text = next ? `${(next as HTMLElement).outerHTML ?? next.textContent}` : ''
      if (text === key && (shown?.parentNode === element || own())) return
      key = text
      shown?.parentNode?.removeChild(shown)
      shown = next
      if (shown && !own()) element.append(shown)
    })
    return () => {
      stop()
      observer.disconnect()
      shown?.parentNode?.removeChild(shown)
    }
  },
})

/** The key of an element the Grid or the Agenda rendered, among its siblings. */
const renderedKeys = new WeakMap<Element, string>()

interface Child {
  key: string
  part: string
  native?: string
  attrs?: Record<string, string | undefined>
  props?: Props
  text?: string
  children?: Child[]
}

/** The author wrote nothing in the part but an Empty, so its content is the part's own. */
const leftEmpty = (host: Element) =>
  [...host.childNodes].every((node) =>
    node.nodeType === 3
      ? !node.textContent?.trim()
      : made.has(node as Element) || (node as Element).localName === tag('empty'),
  )

/** `box`'s rendered children as `children` say, kept by key, before what the author wrote. */
function renderChildren(box: Element, children: readonly Child[]) {
  const pool = new Map<string, Element>()
  for (const child of Array.from(box.children))
    if (made.has(child)) pool.set(renderedKeys.get(child) ?? '', child)
  const elements = children.map((entry) => {
    let element = pool.get(entry.key)
    if (element) pool.delete(entry.key)
    else {
      element = makePart(box, tag(entry.part), entry.native)
      renderedKeys.set(element, entry.key)
    }
    for (const [name, value] of Object.entries(entry.attrs ?? {})) {
      if (value === undefined) element.removeAttribute(name)
      else if (element.getAttribute(name) !== value) element.setAttribute(name, value)
    }
    for (const [name, value] of Object.entries(entry.props ?? {}))
      if (JSON.stringify((element as Props)[name]) !== JSON.stringify(value))
        (element as Props)[name] = value
    if (entry.text !== undefined && element.textContent !== entry.text)
      element.textContent = entry.text
    if (entry.children) renderChildren(element, entry.children)
    return element
  })
  for (const element of pool.values()) element.remove()
  elements.forEach((element, index) => {
    if (box.children[index] !== element) box.insertBefore(element, box.children[index] ?? null)
  })
}

/** An Event and its handles, as the five's apps write them: the handles right after it. */
function segmentChildren(
  events: Map<string, SchedulerEvent>,
  segment: SchedulerSegmentLayout,
  handles: boolean,
): Child[] {
  const event = events.get(segment.id)
  if (!event) return []
  const key = `${segment.id}@${segment.date}`
  const props = { event, segment }
  const out: Child[] = [{ key, part: 'event', props, text: event.title }]
  if (!handles) return out
  out.push({ key: `move:${key}`, part: 'move-handle', native: 'button', props })
  if (!segment.allDay) {
    for (const edge of ['start', 'end'])
      out.push({
        key: `${edge}:${key}`,
        part: 'resize-handle',
        native: 'button',
        attrs: { edge },
        props,
      })
  }
  return out
}

/** The Grid's content as the five's children function writes it from `schedulerGridOf`. */
function gridChildren(grid: SchedulerGridData, events: Map<string, SchedulerEvent>): Child[] {
  const placeholder = (slot: string): Child[] =>
    grid.placeholder?.slot === slot ? [{ key: 'placeholder', part: 'placeholder' }] : []
  const segments = (list: SchedulerSegmentLayout[], handles: boolean) =>
    list.flatMap((segment) => segmentChildren(events, segment, handles))
  if (grid.view === 'month') {
    return [
      {
        key: 'header',
        part: 'grid-header',
        children: [
          {
            key: 'row',
            part: 'grid-row',
            children: grid.weekdays.map((weekday) => ({
              key: String(weekday.index),
              part: 'header-cell',
              attrs: { weekday: String(weekday.index) },
            })),
          },
        ],
      },
      {
        key: 'body',
        part: 'grid-body',
        children: grid.weeks.map((week, index) => ({
          key: String(index),
          part: 'grid-row',
          children: week.days.map((day) => ({
            key: day.date,
            part: 'slot',
            attrs: { date: day.date },
            children: [...segments(day.events, false), ...placeholder(day.date)],
          })),
        })),
      },
    ]
  }
  return [
    {
      key: 'header',
      part: 'grid-header',
      children: [
        {
          key: 'days',
          part: 'grid-row',
          children: [
            { key: 'corner', part: 'header-cell' },
            ...grid.days.map((day) => ({
              key: day.date,
              part: 'header-cell',
              attrs: { date: day.date },
            })),
          ],
        },
        {
          key: 'all-day',
          part: 'grid-row',
          children: [
            { key: 'header', part: 'row-header' },
            ...grid.allDay.map((cell) => ({
              key: cell.date,
              part: 'slot',
              attrs: { date: cell.date },
              children: [...segments(cell.events, true), ...placeholder(cell.date)],
            })),
          ],
        },
      ],
    },
    {
      key: 'body',
      part: 'grid-body',
      children: grid.rows.map((row, rowIndex) => ({
        key: String(rowIndex),
        part: 'grid-row',
        children: [
          {
            key: 'header',
            part: 'row-header',
            attrs: { time: row.hourStart ? row.time : undefined },
          },
          ...row.slots.map((slot, dayIndex) => ({
            key: String(dayIndex),
            part: 'slot',
            attrs: { start: slot.start },
            children: [
              ...segments(slot.events, true),
              ...placeholder(slot.start),
              ...(rowIndex === 0 && grid.now?.date === grid.days[dayIndex]?.date
                ? [{ key: 'now', part: 'now-indicator' }]
                : []),
            ],
          })),
        ],
      })),
    },
  ]
}

/**
 * A Grid or an Agenda the author left empty renders its content (the web spelling of the five's
 * children function) at once on each change of the model, and keeps its elements by key.
 */
const renderOwn =
  (content: (view: { state: never; options: never }) => Child[]): PartHooks['bind'] =>
  (_, instance, { host }) => {
    const update = (tracker?: unknown) => {
      const view = instance.view(tracker as never) as never
      if (instance.destroyed || !leftEmpty(host)) return
      renderChildren(host, content(view))
    }
    const stop = instance.watch((tracker) => update(tracker))
    return () => {
      stop()
      for (const child of Array.from(host.children)) if (made.has(child)) child.remove()
    }
  }

const eventsOf = (view: { state: never; options: never }) =>
  modelOf(view).eventsById as Map<string, SchedulerEvent>

const timeOf = (document: Document, datetime: string, text: string) => {
  const time = document.createElement('time')
  time.setAttribute('datetime', datetime)
  time.textContent = text
  return time
}

/** The Root's sync after the parts inside it change, once per task. */
function syncAfterUpdates(host: HTMLElement, instance: AnyInstance) {
  let queued = false
  const sync = () => {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      if (host.isConnected) apiOf(instance).sync()
    })
  }
  const observer = new MutationObserver(sync)
  observer.observe(host, { childList: true, subtree: true })
  const stop = instance.watch((tracker) => {
    void instance.view(tracker).state
    sync()
  })
  sync()
  return () => {
    stop()
    observer.disconnect()
  }
}

/** The id of an AgendaDay's AgendaHeading: the one its author (or a server template) wrote. */
const headingIdOf = (day: Element) => {
  const heading = [...day.children].find((child) => child.localName === tag('agenda-heading'))
  return (heading && ownId(heading)) || `${keyOf(day)}-heading`
}

const authorIds = new WeakMap<Element, string | undefined>()
/** The author's id of an AgendaHeading, read before the part writes the one its day gives. */
function ownId(host: Element) {
  if (!authorIds.has(host)) authorIds.set(host, host.id || undefined)
  return authorIds.get(host)
}

const parts = defineParts(schedulerPrimitive, schedulerTags, {
  parts: {
    root: {
      options: (host) => ({
        direction: directionOf(host),
        idPrefix: `base-ui-${keyOf(host)}`,
        ...changeEvents(host, ['event']),
      }),
      bind(_, instance, { host }) {
        const actionsRef = (host as Props).actionsRef as { current: unknown } | undefined
        if (actionsRef) actionsRef.current = apiOf(instance).controller.actions
        const unstatus = addStatus(host, tag('status'), 'append')
        const stop = syncAfterUpdates(host, instance)
        return () => {
          stop()
          unstatus()
        }
      },
    },
    heading: {
      attrs: (attrs) => ({ ...attrs, role: 'heading', 'aria-level': '2' }),
      options: (host) => ({ id: host.id || keyOf(host) }),
      bind: fallbackText((view) => schedulerHeadingText(modelOf(view))).bind,
    },
    prevButton: { options: navOptions },
    nextButton: { options: navOptions },
    todayButton: { options: navOptions },
    grid: {
      options: labelsOf,
      bind: renderOwn((view) =>
        gridChildren(schedulerGridOf(view.state, view.options), eventsOf(view)),
      ),
    },
    agenda: {
      bind: renderOwn((view) =>
        schedulerAgendaOf(view.state, view.options).days.map((day) => ({
          key: day.date,
          part: 'agenda-day',
          attrs: { date: day.date },
          children: [
            { key: 'heading', part: 'agenda-heading' },
            ...day.events.flatMap((segment) => segmentChildren(eventsOf(view), segment, false)),
          ],
        })),
      ),
    },
    gridRow: keyed,
    headerCell: {
      options: (host) => ({ key: keyOf(host) }),
      bind: fallbackNode((view, host) => {
        const props = host as Props
        const weekday = host.getAttribute('weekday')
        const cell = getSchedulerHeaderCellText(modelOf(view), {
          date: host.getAttribute('date') ?? (props.date as string | undefined),
          weekday: weekday === null ? (props.weekday as number | undefined) : Number(weekday),
        })
        return cell.datetime
          ? timeOf(host.ownerDocument, cell.datetime, cell.short)
          : host.ownerDocument.createTextNode(cell.short)
      }).bind,
    },
    rowHeader: {
      options: (host) => ({
        key: keyOf(host),
        section: host.closest(tag('grid-header'))
          ? 'header'
          : host.closest(tag('grid-body'))
            ? 'body'
            : undefined,
      }),
      bind: fallbackText((view, host) => {
        const section = host.closest(tag('grid-header')) ? 'header' : 'body'
        const time = host.getAttribute('time') ?? undefined
        return schedulerRowHeaderText(modelOf(view), { time, section }) ?? null
      }).bind,
    },
    slot: keyed,
    event: {
      options: (host) => ({ key: keyOf(host), inAgenda: host.closest(tag('agenda')) !== null }),
    },
    moveHandle: {
      options: (host) => ({ key: keyOf(host), id: host.firstElementChild?.id || keyOf(host) }),
    },
    resizeHandle: {
      options: (host) => ({ key: keyOf(host), id: host.firstElementChild?.id || keyOf(host) }),
    },
    nowIndicator: keyed,
    moreButton: keyed,
    agendaDay: {
      options: (host) => ({ key: keyOf(host), headingId: headingIdOf(host) }),
    },
    agendaHeading: {
      options(host) {
        const day = host.closest(tag('agenda-day'))
        return {
          key: keyOf(host),
          id: ownId(host),
          date: day?.getAttribute('date') ?? ((day as Props | null)?.date as string | undefined),
          headingId: day ? headingIdOf(day) : undefined,
        }
      },
      bind: fallbackNode((view, host) => {
        const day = host.closest(tag('agenda-day'))
        const date = day?.getAttribute('date') ?? undefined
        const label = schedulerAgendaOf(view.state, view.options).days.find(
          (entry) => entry.date === date,
        )?.label
        return date && label ? timeOf(host.ownerDocument, date, label) : null
      }).bind,
    },
  },
})

/**
 * A calendar of events by day, week, work week, month or agenda, where slots are selected and
 * events are moved and resized: `<hamur-scheduler>` around its Heading, the Previous, Next and
 * Today buttons, and the Grid or the Agenda. An element's children are markup: the app writes the
 * Grid's rows, Slots and Events (each Event's `event` and `segment` are properties) from
 * `schedulerGridOf` and `schedulerAgendaOf`. The Root fires `viewchange`, `datechange`,
 * `valuechange` and `eventchange`.
 */
export const Scheduler: Record<
  | 'Root'
  | 'Heading'
  | 'PrevButton'
  | 'NextButton'
  | 'TodayButton'
  | 'Grid'
  | 'GridHeader'
  | 'GridBody'
  | 'GridRow'
  | 'HeaderCell'
  | 'RowHeader'
  | 'Slot'
  | 'Event'
  | 'MoveHandle'
  | 'ResizeHandle'
  | 'Placeholder'
  | 'NowIndicator'
  | 'MoreButton'
  | 'Agenda'
  | 'AgendaDay'
  | 'AgendaHeading'
  | 'Empty',
  Ctor
> = parts as never
