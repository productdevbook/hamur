import type { AvailabilityDay, AvailabilityGridLayout } from '@hamur/ui-core'
import {
  AvailabilityGridFieldLink,
  availabilityGridPrimitive,
  availabilityGridTags,
  getAvailabilityGridActiveText,
  getAvailabilityGridData,
  getAvailabilityGridDayText,
  getAvailabilityGridLevelText,
  getAvailabilityGridTimeText,
} from '@hamur/ui-dom/availability-grid'
import { inner, made, makePart } from '../internals/calendar'
import { addStatus } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { groupRoot, isRtl } from '../internals/field'
import { listForm } from '../internals/list-form'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'

export {
  addAvailabilityRanges,
  getAvailabilityFormValue,
  isAvailabilityDay,
  isSameAvailability,
  normalizeAvailabilityRanges,
  removeAvailabilityRanges,
} from '@hamur/ui-core'

const ROOT = `${ELEMENT_PREFIX}-availability-grid`
const tag = (part: string) => `${ROOT}-${part}`

const group = groupRoot(AvailabilityGridFieldLink, { scoped: false, groupField: true })

/** A day as the property has it, else the `day` attribute: a weekday's number or a date. */
function dayOf(host: HTMLElement) {
  const own = (host as HTMLElement & { day?: AvailabilityDay }).day
  if (own !== undefined) return own
  const written = host.getAttribute('day')
  if (written === null) return undefined
  return /^\d$/.test(written) ? Number(written) : written
}

const timeOf = (host: HTMLElement) =>
  (host as HTMLElement & { time?: string }).time ?? host.getAttribute('time') ?? undefined

const position = (read: (host: HTMLElement) => Record<string, unknown>): PartHooks => ({
  options: read,
  rebind: true,
})

/** A header's button, which takes what the author wrote in the header, else shows its text. */
function header(
  slot: 'dayButton' | 'timeButton',
  read: (host: HTMLElement) => Record<string, unknown>,
  text: (view: { state: never; options: never }, host: HTMLElement) => string,
): PartHooks {
  const fallback = fallbackText(text)
  return {
    ...position(read),
    bind(element, instance, part) {
      const written = element.querySelector<HTMLElement>(':scope > button')
      const button = written ?? element.ownerDocument.createElement('button')
      if (!written) {
        const content = [...element.childNodes]
        if (content.some((node) => node.nodeType !== 3 || node.textContent?.trim()))
          button.append(...content)
        element.append(button)
      }
      const binding = part.bindPart(slot, button, read(part.host))
      const stop = fallback.bind!(button, instance, part)
      return () => {
        stop?.()
        binding()
        if (!written) button.replaceWith(...button.childNodes)
      }
    },
  }
}

/** Whether the author left the grid's `<table>` empty but for a Caption. */
const ownContent = (table: Element) =>
  [...table.childNodes].every((node) =>
    node.nodeType === 3
      ? !node.textContent?.trim()
      : made.has(node as Element) || (node as Element).localName === tag('caption'),
  )

/** The Grid's own header and body from the layout, rendered again when the layout changes. */
function render(table: Element, layout: AvailabilityGridLayout) {
  for (const child of Array.from(table.children)) if (made.has(child)) child.remove()
  const head = makePart(table, tag('grid-header'), 'thead')
  const line = makePart(head, tag('grid-row'), 'tr')
  inner(head).append(line)
  inner(line).append(table.ownerDocument.createElement('td'))
  for (const day of layout.days)
    inner(line).append(makePart(line, tag('day-header'), 'th', { day: String(day.day) }))
  const body = makePart(table, tag('grid-body'), 'tbody')
  for (const row of layout.rows) {
    const tr = makePart(body, tag('grid-row'), 'tr')
    inner(tr).append(makePart(tr, tag('time-header'), 'th', { time: row.time }))
    for (const day of layout.days)
      inner(tr).append(makePart(tr, tag('cell'), 'td', { day: String(day.day), time: row.time }))
    inner(body).append(tr)
  }
  table.append(head, body)
}

/** The Grid renders its own header and body when the author wrote none. */
const grid: PartHooks = {
  bind(_, instance, { host }) {
    let last: AvailabilityGridLayout | undefined
    return instance.watch((tracker) => {
      const view = instance.view(tracker)
      const layout = getAvailabilityGridData(view.state, view.options)
      const table = host.firstElementChild
      if (instance.destroyed || !table || !ownContent(table)) return
      if (layout !== last || !table.querySelector(`:scope > ${tag('grid-body')}`))
        render(table, layout)
      last = layout
    })
  },
}

const parts: Elements<typeof availabilityGridPrimitive, typeof availabilityGridTags> = defineParts(
  availabilityGridPrimitive,
  availabilityGridTags,
  {
    form: listForm({ slots: ['hiddenInput'], main: 'hiddenInput' }),
    formAssociated: true,
    native: ['dayButton', 'timeButton'],
    parts: {
      // The Root is its Field's control through its link; the status region is its last child.
      root: {
        ...group,
        options: (host) => ({
          direction: isRtl(host) ? 'rtl' : 'ltr',
          ...changeEvents(host, ['value']),
        }),
        bind(element, instance, part) {
          const stop = group.bind!(element, instance, part)
          const unstatus = addStatus(part.host, tag('status'), 'append')
          return () => {
            unstatus()
            stop?.()
          }
        },
      },
      grid,
      dayHeader: header(
        'dayButton',
        (host) => ({ day: dayOf(host) }),
        ({ state, options }, host) => getAvailabilityGridDayText(state, options, dayOf(host)),
      ),
      timeHeader: header(
        'timeButton',
        (host) => ({ time: timeOf(host) }),
        ({ state, options }, host) => getAvailabilityGridTimeText(state, options, timeOf(host)),
      ),
      cell: position((host) => ({ day: dayOf(host), time: timeOf(host) })),
      activeCell: fallbackText(({ state, options }) =>
        getAvailabilityGridActiveText(state, options),
      ),
      legendItem: fallbackText(({ state, options }, host) => {
        const level = host.getAttribute('level')
        return getAvailabilityGridLevelText(
          state,
          options,
          level === null ? undefined : Number(level),
        )
      }),
    },
  },
)

/**
 * A week, or a list of dates, on which a person paints the times they are free:
 * `<hamur-availability-grid>` around its Grid, Legend and ActiveCell. A Grid with no content
 * renders its own header and body. Form-associated: the form gets the free times under its
 * `name`.
 */
export const AvailabilityGrid: Pick<
  typeof parts,
  | 'Root'
  | 'Caption'
  | 'Grid'
  | 'GridHeader'
  | 'GridBody'
  | 'GridRow'
  | 'DayHeader'
  | 'TimeHeader'
  | 'Cell'
  | 'ActiveCell'
  | 'Legend'
  | 'LegendItem'
> = {
  Root: parts.Root,
  Caption: parts.Caption,
  Grid: parts.Grid,
  GridHeader: parts.GridHeader,
  GridBody: parts.GridBody,
  GridRow: parts.GridRow,
  DayHeader: parts.DayHeader,
  TimeHeader: parts.TimeHeader,
  Cell: parts.Cell,
  ActiveCell: parts.ActiveCell,
  Legend: parts.Legend,
  LegendItem: parts.LegendItem,
}
