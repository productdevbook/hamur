import { ElementRef, computed, effect, inject, untracked } from '@angular/core'
import type { Signal } from '@angular/core'
import type { CalendarHeatmapActiveDay, CalendarHeatmapLayout } from '@hamur/ui-core'
import {
  calendarHeatmapPrimitive,
  calendarHeatmapStatus,
  getCalendarHeatmapActiveDayData,
  getCalendarHeatmapGridData,
  getCalendarHeatmapLevelLabel,
  getCalendarHeatmapMonthLabel,
  getCalendarHeatmapWeekdayLabel,
} from '@hamur/ui-dom/calendar-heatmap'
import { useContent } from '../internals/content'
import { injectDirection } from '../internals/direction'
import { newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'

interface Owner {
  [member: string]: any
}

/**
 * The Root: the text direction, the callbacks that are not events, and the status region as its
 * last child while `selectionMode` is `'range'`.
 */
export function injectCalendarHeatmapRoot(owner: Owner): PartHooks {
  const root = injectRoot(calendarHeatmapPrimitive, true)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const status = injectSlotElement(root, 'status', 'span')
  const text = injectModel(root, calendarHeatmapStatus)
  effect(() => {
    const next = text().value
    const present = status.present()
    untracked(() => {
      if (status.element.textContent !== next) status.element.textContent = next
      if (!present) status.element.remove()
      else if (host.lastChild !== status.element) host.appendChild(status.element)
    })
  })
  return {
    root,
    options: () => ({
      getLevel: owner['getLevel']?.(),
      getAriaValueText: owner['getAriaValueText']?.(),
      onHighlightChange: (next: unknown) => owner['highlightChange']?.emit(next),
      direction: direction(),
    }),
  }
}

/** A part rendered once per element: a key of its own. */
export function injectCalendarHeatmapKeyed(_owner?: Owner): PartHooks {
  const key = newKey()
  return { props: () => ({ key }) }
}

/** The text of a part the template gave no content of its own. */
function useDefaultText(getText: () => string) {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  let managed: boolean | undefined
  useContent(host, getText, () => (managed ??= host.childNodes.length === 0))
}

/** A MonthHeader: its key, and the short month name unless the template gave it content. */
export function injectCalendarHeatmapMonthHeader(owner: Owner): PartHooks {
  const text = injectModel(injectRoot(calendarHeatmapPrimitive), (state, options) =>
    getCalendarHeatmapMonthLabel(state, options, owner['month']()),
  )
  useDefaultText(() => text().value)
  return injectCalendarHeatmapKeyed()
}

/** A WeekdayHeader: its key, and the short weekday name unless the template gave it content. */
export function injectCalendarHeatmapWeekdayHeader(owner: Owner): PartHooks {
  const text = injectModel(injectRoot(calendarHeatmapPrimitive), (state, options) =>
    getCalendarHeatmapWeekdayLabel(state, options, owner['weekday']()),
  )
  useDefaultText(() => text().value)
  return injectCalendarHeatmapKeyed()
}

/** A LegendItem: its key, and the values its level covers unless the template gave it content. */
export function injectCalendarHeatmapLegendItem(owner: Owner): PartHooks {
  const text = injectModel(injectRoot(calendarHeatmapPrimitive), (state, options) =>
    getCalendarHeatmapLevelLabel(state, options, owner['level']()),
  )
  useDefaultText(() => text().value)
  return injectCalendarHeatmapKeyed()
}

const layouts = new WeakMap<object, Signal<CalendarHeatmapLayout>>()

/** The Grid: its layout, and a `children` function's result as its content. */
export function injectCalendarHeatmapGrid(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(injectRoot(calendarHeatmapPrimitive), getCalendarHeatmapGridData)
  const layout = computed(() => model().value)
  layouts.set(owner, layout)
  useContent(
    host,
    () => {
      const children = owner['children']()
      return typeof children === 'function' ? children(layout()) : null
    },
    () => typeof owner['children']() === 'function',
  )
  return {}
}

/** The layout of a Grid: `weeks`, `months`, `weekdays` and `rows`. */
export const injectCalendarHeatmapLayout = (owner: Owner): Signal<CalendarHeatmapLayout> =>
  layouts.get(owner)!

const days = new WeakMap<object, Signal<CalendarHeatmapActiveDay | null>>()

/** ActiveDay: the day's text unless the template gave it content, or a `children` function's result. */
export function injectCalendarHeatmapActiveDay(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(injectRoot(calendarHeatmapPrimitive), getCalendarHeatmapActiveDayData)
  const day = computed(() => model().value)
  days.set(owner, day)
  let managed: boolean | undefined
  useContent(
    host,
    () => {
      const children = owner['children']()
      return typeof children === 'function' ? children(day()) : (day()?.text ?? '')
    },
    () => (managed ??= host.childNodes.length === 0 || typeof owner['children']() === 'function'),
  )
  return {}
}

/** The day ActiveDay shows, `null` while no day is hovered or focused. */
export const injectCalendarHeatmapActiveDayData = (
  owner: Owner,
): Signal<CalendarHeatmapActiveDay | null> => days.get(owner)!
