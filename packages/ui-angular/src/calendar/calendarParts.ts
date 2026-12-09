import {
  DestroyRef,
  ElementRef,
  InjectionToken,
  Renderer2,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal, Type } from '@angular/core'
import type {
  CalendarGrid as CalendarGridData,
  CalendarModel,
  CalendarMonthGridData,
  CalendarUnit,
  CalendarYearGridData,
} from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { resolveCalendarCellUnit } from '@hamur/ui-dom/calendar'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import { calendarPrimitive } from '@hamur/ui-dom/calendar-primitive'
import {
  CalendarFieldLink,
  calendarHiddenInputs,
  calendarModel,
  calendarStatus,
  getCalendarDayLabel,
  getCalendarGridData,
  getCalendarHeadingLabel,
  getCalendarMonthGridData,
  getCalendarPeriodLabel,
  getCalendarWeekdayLabel,
  getCalendarYearGridData,
  isCalendarViewShown,
} from '@hamur/ui-dom/calendar-primitive'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { monthCalendarPrimitive } from '@hamur/ui-dom/month-calendar'
import { monthRangeCalendarPrimitive } from '@hamur/ui-dom/month-range-calendar'
import { rangeCalendarPrimitive } from '@hamur/ui-dom/range-calendar'
import { yearCalendarPrimitive } from '@hamur/ui-dom/year-calendar'
import { yearRangeCalendarPrimitive } from '@hamur/ui-dom/year-range-calendar'
import { useContent } from '../internals/content'
import { ATTRS, useHostProps } from '../internals/hostProps'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { hiddenInputType } from '../internals/hiddenInputs'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import {
  bindSlot,
  derived,
  evaluation,
  injectRoot,
  instanceOf,
  tokenOf,
} from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy, toRef } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { markAdded } from '../internals/ssr'
import { FieldsetRoot } from '../fieldset/parts'
import { hasListeners } from '../segment-group/segmentGroupParts'
import { placeAfter } from '../tree/hiddenInputs'

type Owner = Record<string, any>

/** The Root of the calendar the parts are placed within: one token for the six Roots and the pickers' calendar. */
export const CALENDAR_ROOT = new InjectionToken<Root>('BaseUiCalendarRoot')

export const provideCalendarRoot = (primitive: Primitive): Provider[] => [
  { provide: CALENDAR_ROOT, useFactory: () => inject(tokenOf(primitive)) },
]

/** The provider of the Root a picker's calendar part is: the part's own. */
export const provideCalendarOwner = (owner: () => Type<{ fieldRoot: Root }>): Provider[] => [
  { provide: CALENDAR_ROOT, useFactory: () => inject(owner()).fieldRoot },
]

/** What a Grid, MonthGrid and YearGrid give the Cells inside it. */
export interface CalendarGridHolder {
  unit?: CalendarUnit
  /** The month of a day grid, `YYYY-MM`; empty in a month or year grid. */
  month?: Signal<string>
}

/** What a Cell gives the Day, Month and Year inside it. */
export interface CalendarCellHolder {
  /** The cell's value: a date, a month or a year; empty for a cell without one. */
  date?: Signal<string>
  /** The unit of the cell's value; `null` for a cell without one. */
  unit?: Signal<CalendarUnit | null>
}

const CALENDAR_GRID = new InjectionToken<CalendarGridHolder>('BaseUiCalendarGrid')
const CALENDAR_CELL = new InjectionToken<CalendarCellHolder>('BaseUiCalendarCell')

export const CALENDAR_GRID_PROVIDER: Provider = { provide: CALENDAR_GRID, useFactory: () => ({}) }
export const CALENDAR_CELL_PROVIDER: Provider = { provide: CALENDAR_CELL, useFactory: () => ({}) }

function injectCalendar() {
  const root = inject(CALENDAR_ROOT, { optional: true })
  if (!root) {
    throw new Error(
      'Base UI: CalendarRootContext is missing. Calendar parts must be placed within <Calendar.Root>, <RangeCalendar.Root>, <MonthCalendar.Root>, <MonthRangeCalendar.Root>, <YearCalendar.Root> or <YearRangeCalendar.Root>.',
    )
  }
  return root
}

function injectGridHolder() {
  const holder = inject(CALENDAR_GRID, { optional: true })
  if (!holder) {
    throw new Error(
      'Base UI: CalendarGridContext is missing. Cell, Day, Month and Year must be placed within <Calendar.Grid>, <Calendar.MonthGrid> or <Calendar.YearGrid>.',
    )
  }
  return holder
}

const models = new WeakMap<Root, Signal<CalendarModel>>()

/** The model of the Root's calendar, made with the Root and shared by its parts. */
const modelOf = (root: Root) => models.get(root)!

function provideModel(root: Root) {
  const model = injectModel(root, calendarModel)
  const shared = computed(() => model().value)
  models.set(root, shared)
  return shared
}

/**
 * The Root's Field side: what its render read (`GroupFieldInput`), and its link, which writes the
 * Field's state and the ids that name the group into the instance.
 */
function injectCalendarFieldLink(root: Root, id: () => string | undefined) {
  const own = plain(injectFieldContext())
  // A name a control registered is not the Field's own.
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const fieldset = inject(FieldsetRoot, { optional: true })
  const input = computed(
    () =>
      ({
        id: id() ?? root.id,
        field,
        form,
        labelable: scope,
        scope: undefined,
        legendId: fieldset?.legendId(),
      }) as unknown as GroupFieldInput,
  )
  const link = lazy(() => new CalendarFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input())
    untracked(() => root.revision.update((count) => count + 1))
  })
  return { own, input, link }
}

const none = computed(() => ({}))

/**
 * The native input that carries the value and its validity, bound with its evaluation: the slot
 * flushes the controller after each change. Without a name, a Field or `required` it is
 * `type="hidden"` for a `multiple` calendar, which has no type of its own.
 */
function injectHiddenInput(root: Root, fallbackType: () => string | undefined) {
  const element = markAdded(inject(Renderer2).createElement('input') as HTMLInputElement)
  const evaluated = evaluation(root, 'hiddenInput', none)
  const written = new Map<string, string>()
  effect(() => {
    const attrs = { ...evaluated.attrs() }
    attrs['type'] ??= fallbackType()
    untracked(() => writeAttributes(element, attrs, written))
  })
  bindSlot(root, 'hiddenInput', () => element, none, undefined, {
    presence: false,
    evaluated: evaluated.result,
  })
  inject(DestroyRef).onDestroy(() => element.remove())
  return element
}

/** One `type="hidden"` input per value of a `multiple` calendar, keyed by the entry's `key`. */
function injectEntries(root: Root) {
  const renderer = inject(Renderer2)
  const entries = derived(root, (instance, tracker) => {
    const { state, options } = instance.view(tracker) as { state: unknown; options: unknown }
    return calendarHiddenInputs(state, options).entries.map((entry) => ({
      key: entry.key,
      attrs: instance
        .part('entry' as never, { key: entry.key })
        .evaluate({ key: entry.key }, tracker).attrs,
    }))
  })
  const elements = new Map<string, { element: HTMLInputElement; written: Map<string, string> }>()
  const nodes = signal<HTMLInputElement[]>([])
  effect(() => {
    const wanted = entries().value
    untracked(() => {
      const keys = new Set(wanted.map((entry) => entry.key))
      for (const [key, item] of elements) {
        if (!keys.has(key)) {
          item.element.remove()
          elements.delete(key)
        }
      }
      for (const entry of wanted) {
        let item = elements.get(entry.key)
        if (!item) {
          item = {
            element: markAdded(renderer.createElement('input') as HTMLInputElement),
            written: new Map(),
          }
          elements.set(entry.key, item)
        }
        writeAttributes(
          item.element,
          entry.attrs as Record<string, string | undefined>,
          item.written,
        )
      }
      nodes.set(wanted.map((entry) => elements.get(entry.key)!.element))
    })
  })
  inject(DestroyRef).onDestroy(() => {
    for (const { element } of elements.values()) element.remove()
    elements.clear()
  })
  return nodes
}

/** The text of a Heading, HeaderCell, Day, Month or Year the template gave no content of its own. */
function useDefaultContent(host: HTMLElement, getDefault: () => unknown) {
  let managed: boolean | undefined
  useContent(host, getDefault, () => (managed ??= host.childNodes.length === 0))
}

/** The primitive of each calendar: its unit, and `-range` for the range calendars. */
export const CALENDAR_PRIMITIVES: Record<
  'day' | 'day-range' | 'month' | 'month-range' | 'year' | 'year-range',
  Primitive
> = {
  day: calendarPrimitive,
  'day-range': rangeCalendarPrimitive,
  month: monthCalendarPrimitive,
  'month-range': monthRangeCalendarPrimitive,
  year: yearCalendarPrimitive,
  'year-range': yearRangeCalendarPrimitive,
}

/** What a picker's calendar reads from its picker in place of a Root's inputs. */
export interface CalendarRootSettings {
  root?: Root
  /** The options the picker gives: the value, the limits, the visible month, the view. */
  options?: () => Record<string, unknown>
  /** Attributes written before the template's own (a default name). */
  attrs?: (own: Record<string, unknown>) => Record<string, string | undefined>
}

const CONTROLLED = ['value', 'view', 'visibleMonth', 'visibleYear'] as const
const PREDICATES = [
  'isDateUnavailable',
  'isDateDisabled',
  'isMonthUnavailable',
  'isMonthDisabled',
  'isYearUnavailable',
  'isYearDisabled',
] as const

/**
 * The Root is its Field's control (`CalendarFieldLink`): the hidden inputs and the status region
 * are its next siblings, in that order. A controlled value, view and page show the change a
 * handler made until the next pass (`injectOptimistic`).
 */
export function injectCalendarRoot(
  primitive: Primitive,
  owner: Owner,
  settings: CalendarRootSettings = {},
): PartHooks {
  const root = settings.root ?? injectRoot(primitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  provideModel(root)
  const value = injectModel(root, (state) => (state as { value: unknown }).value)
  const optimistic = settings.options
    ? []
    : CONTROLLED.filter((key) => typeof owner[key] === 'function').map((key) =>
        injectOptimistic(root, owner, key, 'value'),
      )
  const predicates = PREDICATES.filter((key) => typeof owner[key] === 'function')
  const { own, input, link } = injectCalendarFieldLink(root, owner.id)
  afterRenderEffect(() => {
    const next = input()
    void value()
    void root.options!()
    link().sync(next)
  })

  const hidden = injectHiddenInput(root, () =>
    hiddenInputType(
      own.provided,
      own.name ?? owner.name?.(),
      undefined,
      Boolean(owner.required?.()),
      owner.inputRef?.(),
    ),
  )
  own.validation.inputRef.current = hidden
  inject(DestroyRef).onDestroy(() => {
    if (own.validation.inputRef.current === hidden) own.validation.inputRef.current = null
  })
  effect(() => {
    const ref = toRef(owner.inputRef?.() as never)
    untracked(() => ref?.set(hidden))
  })

  const end = injectSlotElement<HTMLInputElement>(root, 'endInput', 'input')
  const entries = injectEntries(root)
  const status = injectSlotElement(root, 'status', 'span')
  const text = injectModel(root, (state, options) => calendarStatus(state, options))
  effect(() => {
    const present = end.present()
    const next = text().value
    const siblings = entries()
    untracked(() => {
      if (status.element.textContent !== next) status.element.textContent = next
      const nodes: Node[] = [hidden]
      if (present) nodes.push(end.element)
      else end.element.remove()
      nodes.push(...siblings, status.element)
      let previous: Node | null = null
      for (const node of nodes) {
        if (!placeAfter(host, node, previous)) return
        previous = node
      }
    })
  })

  return {
    root,
    ownField: true,
    late: true,
    options: () => ({
      ...Object.fromEntries(predicates.map((key) => [key, owner[key]()])),
      ...Object.assign({}, ...optimistic.map((read) => read())),
      ...settings.options?.(),
      direction: direction(),
      valueWithoutHandler: settings.options
        ? false
        : owner.value() !== undefined && !hasListeners(owner.valueChange),
      onHighlightChange: (next: unknown) => owner.highlightChange?.emit(next),
    }),
    attrs: settings.attrs,
  }
}

export const injectCalendarKindRoot = (owner: Owner) =>
  injectCalendarRoot(CALENDAR_PRIMITIVES.day, owner)
export const injectRangeCalendarRoot = (owner: Owner) =>
  injectCalendarRoot(CALENDAR_PRIMITIVES['day-range'], owner)
export const injectMonthCalendarRoot = (owner: Owner) =>
  injectCalendarRoot(CALENDAR_PRIMITIVES.month, owner)
export const injectMonthRangeCalendarRoot = (owner: Owner) =>
  injectCalendarRoot(CALENDAR_PRIMITIVES['month-range'], owner)
export const injectYearCalendarRoot = (owner: Owner) =>
  injectCalendarRoot(CALENDAR_PRIMITIVES.year, owner)
export const injectYearRangeCalendarRoot = (owner: Owner) =>
  injectCalendarRoot(CALENDAR_PRIMITIVES['year-range'], owner)

/** A part with nothing of its own to wire: its Root. */
export const injectCalendarPart = (_owner?: object): PartHooks => ({ root: injectCalendar() })

interface SectionOwner {
  readonly className: () => ClassNameInput<Record<string, never>>
  readonly styleFn: () => StyleInput<Record<string, never>>
}

/** GridHeader, GridBody and GridRow: the slot of the calendar they are in, a plain element outside one. */
export function injectCalendarSection(owner: SectionOwner): PartHooks {
  const root = inject(CALENDAR_ROOT, { optional: true })
  if (root) return { root }
  useHostProps({
    owner,
    selector:
      (owner.constructor as { ɵdir?: { selectors?: string[][] } }).ɵdir?.selectors?.map(
        (selector) => selector[1]!.toLowerCase(),
      ) ?? [],
    element: inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    state: () => ({}),
    className: owner.className,
    style: owner.styleFn,
    props: () => [ATTRS],
  })
  return { root: null }
}

/** The Heading: the page's name unless the template gave it content. */
export function injectCalendarHeading(owner: Owner): PartHooks {
  const root = injectCalendar()
  const model = modelOf(root)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  useDefaultContent(host, () => getCalendarHeadingLabel(model(), owner.offset()))
  return { root }
}

/** The HeaderCell: the short weekday name unless the template gave it content. */
export function injectCalendarHeaderCell(owner: Owner): PartHooks {
  const root = injectCalendar()
  const model = modelOf(root)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  useDefaultContent(host, () => getCalendarWeekdayLabel(model(), owner.weekday()))
  return { root }
}

const gridData = new WeakMap<object, Signal<any>>()

type GridUnit = 'day' | 'month' | 'year'

/**
 * A grid: its data (`getCalendar*GridData`, `null` while another view is shown), what it gives
 * its Cells, and the result of a `children` function as its content.
 */
function injectGrid(unit: GridUnit, owner: Owner): PartHooks {
  const root = injectCalendar()
  const model = modelOf(root)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const holder = inject(CALENDAR_GRID)
  const data = computed<any>(() => {
    const current = model()
    if (unit === 'day') return getCalendarGridData(current, owner.offset())
    if (!isCalendarViewShown(current, unit)) return null
    return unit === 'month'
      ? getCalendarMonthGridData(current, owner.offset())
      : getCalendarYearGridData(current, owner.offset())
  })
  gridData.set(owner, data)
  holder.unit = unit
  holder.month = computed(() => (unit === 'day' ? (data() as CalendarGridData).month : ''))
  useContent(
    host,
    () => {
      const children = owner.children()
      const grid = data()
      return typeof children === 'function' && grid ? children(grid) : null
    },
    () => typeof owner.children() === 'function',
  )
  return { root }
}

export const injectCalendarGrid = (owner: Owner) => injectGrid('day', owner)
export const injectCalendarMonthGrid = (owner: Owner) => injectGrid('month', owner)
export const injectCalendarYearGrid = (owner: Owner) => injectGrid('year', owner)

/** The data of a grid, `{ month, label, weeks, weekdays }`. */
export const injectCalendarGridData = (owner: Owner): Signal<CalendarGridData> =>
  gridData.get(owner)!
/** The data of a month grid, `{ year, label, rows }`; `null` while the grid is not shown. */
export const injectCalendarMonthGridData = (owner: Owner): Signal<CalendarMonthGridData | null> =>
  gridData.get(owner)!
/** The data of a year grid, `{ first, last, label, rows }`; `null` while the grid is not shown. */
export const injectCalendarYearGridData = (owner: Owner): Signal<CalendarYearGridData | null> =>
  gridData.get(owner)!

/** One member of a day grid's data. */
export const injectCalendarGridField = <K extends keyof CalendarGridData>(
  owner: Owner,
  key: K,
): Signal<CalendarGridData[K]> => {
  const data = injectCalendarGridData(owner)
  return computed(() => data()[key])
}

const MONTH_GRID_EMPTY = { year: '', label: '', rows: [] }
const YEAR_GRID_EMPTY = { first: '', last: '', label: '', rows: [] }

/** One member of a month grid's data, empty while the grid is not shown. */
export const injectCalendarMonthGridField = <K extends keyof CalendarMonthGridData>(
  owner: Owner,
  key: K,
): Signal<CalendarMonthGridData[K]> => {
  const data = injectCalendarMonthGridData(owner)
  return computed(() => (data() ?? (MONTH_GRID_EMPTY as unknown as CalendarMonthGridData))[key])
}

/** One member of a year grid's data, empty while the grid is not shown. */
export const injectCalendarYearGridField = <K extends keyof CalendarYearGridData>(
  owner: Owner,
  key: K,
): Signal<CalendarYearGridData[K]> => {
  const data = injectCalendarYearGridData(owner)
  return computed(() => (data() ?? (YEAR_GRID_EMPTY as unknown as CalendarYearGridData))[key])
}

/** Whether a month or year grid is shown: its view is the one shown. */
export const injectCalendarGridShown = (owner: Owner): Signal<boolean> => {
  const data = gridData.get(owner)!
  return computed(() => data() !== null)
}

/** The Cell: its value and unit for the parts inside it, and its grid's unit and month. */
export function injectCalendarCell(owner: Owner): PartHooks {
  const root = injectCalendar()
  const grid = injectGridHolder()
  const holder = inject(CALENDAR_CELL)
  const resolved = computed(
    () =>
      resolveCalendarCellUnit(
        { date: owner.date(), month: owner.month(), year: owner.year() },
        grid.unit,
        undefined,
        false,
      ),
    { equal: (a, b) => a?.unit === b?.unit && a?.value === b?.value },
  )
  holder.date = computed(() => resolved()?.value ?? '')
  holder.unit = computed<CalendarUnit | null>(() => resolved()?.unit ?? null)
  return { root, props: () => ({ gridUnit: grid.unit, gridMonth: grid.month?.() }) }
}

/** The Day: the day number unless the template gave it content. */
export function injectCalendarDay(_owner: Owner): PartHooks {
  const root = injectCalendar()
  const model = modelOf(root)
  const grid = injectGridHolder()
  const cell = inject(CALENDAR_CELL, { optional: true })
  if (!cell) {
    throw new Error(
      'Base UI: CalendarCellContext is missing. Calendar.Day must be placed within <Calendar.Cell>.',
    )
  }
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  useDefaultContent(host, () => getCalendarDayLabel(model(), cell.date!()))
  return { root, props: () => ({ date: cell.date!(), gridMonth: grid.month?.() }) }
}

function injectPeriod(unit: 'month' | 'year'): PartHooks {
  const root = injectCalendar()
  const model = modelOf(root)
  const cell = inject(CALENDAR_CELL, { optional: true })
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  useDefaultContent(host, () =>
    getCalendarPeriodLabel(
      model(),
      cell?.unit ? { unit: cell.unit()!, value: cell.date!() } : undefined,
      unit,
    ),
  )
  return {
    root,
    props: () => ({ cellUnit: cell?.unit?.() ?? undefined, cellValue: cell?.date?.() }),
  }
}

/** The Month: the short month name unless the template gave it content. */
export const injectCalendarMonth = (_owner: Owner) => injectPeriod('month')
/** The Year: the year unless the template gave it content. */
export const injectCalendarYear = (_owner: Owner) => injectPeriod('year')
