import {
  DestroyRef,
  ElementRef,
  InjectionToken,
  Renderer2,
  afterRenderEffect,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Provider, Signal, Type } from '@angular/core'
import type { WeekCalendarGrid as WeekCalendarGridData, WeekCalendarModel } from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import {
  WeekCalendarFieldLink,
  getWeekCalendarDayLabel,
  getWeekCalendarGridData,
  getWeekCalendarHeadingLabel,
  getWeekCalendarWeekNumberLabel,
  getWeekCalendarWeekdayLabel,
  weekCalendarModel,
  weekCalendarPrimitive,
  weekCalendarStatus,
} from '@hamur/ui-dom/week-calendar'
import type { WeekCalendarApi } from '@hamur/ui-dom/week-calendar'
import { CALENDAR_ROOT } from '../calendar/calendarParts'
import { useContent } from '../internals/content'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import { bindSlot, evaluation, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy, toRef } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { markAdded } from '../internals/ssr'
import { FieldsetRoot } from '../fieldset/parts'
import { placeAfter } from '../tree/hiddenInputs'

type Owner = Record<string, any>

/** The Root of the week calendar the parts are placed within: the Root's, and the WeekPicker's calendar. */
export const WEEK_CALENDAR_ROOT = new InjectionToken<Root>('BaseUiWeekCalendarRoot')

/** Calendar's GridHeader, GridBody and GridRow read the Root through Calendar's token. */
export const provideWeekCalendarRoot = (primitive: Primitive): Provider[] => [
  { provide: WEEK_CALENDAR_ROOT, useFactory: () => inject(tokenOf(primitive)) },
  { provide: CALENDAR_ROOT, useFactory: () => inject(tokenOf(primitive)) },
]

/** The provider of the Root a picker's calendar part is: the part's own. */
export const provideWeekCalendarOwner = (owner: () => Type<{ fieldRoot: Root }>): Provider[] => [
  { provide: WEEK_CALENDAR_ROOT, useFactory: () => inject(owner()).fieldRoot },
  { provide: CALENDAR_ROOT, useFactory: () => inject(owner()).fieldRoot },
]

/** What a Grid gives the Rows and Cells inside it. */
export interface WeekGridHolder {
  month?: Signal<string>
}
/** What a Row gives the WeekNumber and Cells inside it. */
export interface WeekRowHolder {
  value?: Signal<string>
}
/** What a Cell gives the Day inside it. */
export interface WeekCellHolder {
  date?: Signal<string>
}

const WEEK_GRID = new InjectionToken<WeekGridHolder>('BaseUiWeekCalendarGrid')
const WEEK_ROW = new InjectionToken<WeekRowHolder>('BaseUiWeekCalendarRow')
const WEEK_CELL = new InjectionToken<WeekCellHolder>('BaseUiWeekCalendarCell')

export const WEEK_GRID_PROVIDER: Provider = { provide: WEEK_GRID, useFactory: () => ({}) }
export const WEEK_ROW_PROVIDER: Provider = { provide: WEEK_ROW, useFactory: () => ({}) }
export const WEEK_CELL_PROVIDER: Provider = { provide: WEEK_CELL, useFactory: () => ({}) }

function injectWeekCalendar() {
  const root = inject(WEEK_CALENDAR_ROOT, { optional: true })
  if (!root) {
    throw new Error(
      'Base UI: WeekCalendarRootContext is missing. WeekCalendar parts must be placed within <WeekCalendar.Root> or <WeekPicker.Calendar>.',
    )
  }
  return root
}

const models = new WeakMap<Root, Signal<WeekCalendarModel>>()

/** The model of the Root's calendar, made with the Root and shared by its parts. */
const modelOf = (root: Root) => models.get(root)!

const none = computed(() => ({}))

const PREDICATES = ['isWeekDisabled', 'isWeekUnavailable'] as const

/** What a picker's calendar reads from its picker in place of a Root's inputs. */
export interface WeekCalendarRootSettings {
  root?: Root
  /** The options the picker gives: the value, the limits, the visible month. */
  options?: () => Record<string, unknown>
  /** Attributes written before the template's own (a default name). */
  attrs?: (own: Record<string, unknown>) => Record<string, string | undefined>
  /** Whether the Root inserts the hidden input the Field validates. */
  hiddenInput?: boolean
}

/**
 * The Root is its Field's control (`WeekCalendarFieldLink`): the status region is its last child
 * and the hidden input its next sibling. A controlled value and page show the change a handler
 * made until the next pass (`injectOptimistic`).
 */
export function injectWeekCalendarRoot(
  owner: Owner,
  settings: WeekCalendarRootSettings = {},
): PartHooks {
  const root = settings.root ?? injectRoot(weekCalendarPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const model = injectModel(root, weekCalendarModel)
  models.set(
    root,
    computed(() => model().value as WeekCalendarModel),
  )
  const value = injectModel(root, (state) => (state as { value: unknown }).value)
  const optimistic = settings.options
    ? []
    : (['value', 'visibleMonth'] as const)
        .filter((key) => typeof owner[key] === 'function')
        .map((key) => injectOptimistic(root, owner, key, 'value'))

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
        id: owner.id?.() ?? root.id,
        field,
        form,
        labelable: scope,
        scope: undefined,
        legendId: fieldset?.legendId(),
      }) as unknown as GroupFieldInput,
  )
  const link = lazy(() => new WeekCalendarFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input())
    untracked(() => root.revision.update((count) => count + 1))
  })
  afterRenderEffect(() => {
    const next = input()
    void value()
    void root.options!()
    link().sync(next)
  })

  const renders = settings.hiddenInput !== false
  const hidden = renders
    ? markAdded(inject(Renderer2).createElement('input') as HTMLInputElement)
    : undefined
  if (hidden) {
    const evaluated = evaluation(root, 'hiddenInput', none)
    const written = new Map<string, string>()
    effect(() => {
      const attrs = evaluated.attrs()
      untracked(() => writeAttributes(hidden, attrs, written))
    })
    bindSlot(root, 'hiddenInput', () => hidden, none, undefined, {
      presence: false,
      evaluated: evaluated.result,
    })
    own.validation.inputRef.current = hidden
    inject(DestroyRef).onDestroy(() => {
      if (own.validation.inputRef.current === hidden) own.validation.inputRef.current = null
      hidden.remove()
    })
    effect(() => {
      const ref = toRef(owner['inputRef']?.() as never)
      untracked(() => ref?.set(hidden))
    })
    effect(() => {
      void evaluated.attrs()
      untracked(() => placeAfter(host, hidden))
    })
  }

  const status = injectSlotElement(root, 'status', 'span')
  const text = injectModel(root, (state, options) => weekCalendarStatus(state, options))
  effect(() => {
    const next = text().value
    untracked(() => {
      if (status.element.textContent !== next) status.element.textContent = next
      if (host.lastChild !== status.element) host.appendChild(status.element)
    })
  })

  return {
    root,
    ownField: true,
    late: true,
    options: () => ({
      ...Object.fromEntries(
        PREDICATES.filter((key) => typeof owner[key] === 'function').map((key) => [
          key,
          owner[key](),
        ]),
      ),
      ...Object.assign({}, ...optimistic.map((read) => read())),
      onHighlightChange: (next: unknown) => owner['highlightChange']?.emit(next),
      ...settings.options?.(),
      direction: direction(),
    }),
    attrs: settings.attrs,
  }
}

/** A part with nothing of its own to wire: its Root. */
export const injectWeekCalendarPart = (_owner?: object): PartHooks => ({
  root: injectWeekCalendar(),
})

/** The text of a Heading, HeaderCell, WeekNumber or Day the template gave no content of its own. */
function useDefaultContent(host: HTMLElement, getDefault: () => unknown) {
  let managed: boolean | undefined
  useContent(host, getDefault, () => (managed ??= host.childNodes.length === 0))
}

/** The Heading: the visible month's name unless the template gave it content. */
export function injectWeekCalendarHeading(_owner: Owner): PartHooks {
  const root = injectWeekCalendar()
  const model = modelOf(root)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  useDefaultContent(host, () => getWeekCalendarHeadingLabel(model()))
  return { root }
}

/** The HeaderCell: the short weekday name unless the template gave it content. */
export function injectWeekCalendarHeaderCell(owner: Owner): PartHooks {
  const root = injectWeekCalendar()
  const model = modelOf(root)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  useDefaultContent(host, () => getWeekCalendarWeekdayLabel(model(), owner['weekday']()))
  return { root }
}

const gridData = new WeakMap<object, Signal<WeekCalendarGridData>>()

/** The Grid: its data, what it gives its Rows and Cells, and a `children` function's result as content. */
export function injectWeekCalendarGrid(owner: Owner): PartHooks {
  const root = injectWeekCalendar()
  const model = modelOf(root)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const holder = inject(WEEK_GRID)
  const data = computed(() => getWeekCalendarGridData(model()))
  gridData.set(owner, data)
  holder.month = computed(() => data().month)
  useContent(
    host,
    () => {
      const children = owner['children']()
      return typeof children === 'function' ? children(data()) : null
    },
    () => typeof owner['children']() === 'function',
  )
  return { root, props: () => ({}) }
}

/** The data of a grid, `{ month, label, weeks, weekdays }`. */
export const injectWeekCalendarGridData = (owner: Owner): Signal<WeekCalendarGridData> =>
  gridData.get(owner)!

/** One member of a grid's data. */
export const injectWeekCalendarGridField = <K extends keyof WeekCalendarGridData>(
  owner: Owner,
  key: K,
): Signal<WeekCalendarGridData[K]> => {
  const data = injectWeekCalendarGridData(owner)
  return computed(() => data()[key])
}

/** The Row: its first day for the parts inside it, and its Grid's month. */
export function injectWeekCalendarRow(owner: Owner): PartHooks {
  const root = injectWeekCalendar()
  const grid = inject(WEEK_GRID, { optional: true })
  const holder = inject(WEEK_ROW)
  holder.value = owner['value']
  return { root, props: () => ({ gridMonth: grid?.month?.() }) }
}

/** The state of the Row's week: selected, current, disabled, unavailable, focused, its name. */
export const injectWeekCalendarRowState = (owner: Owner) => {
  const root = injectWeekCalendar()
  const model = modelOf(root)
  return computed(() => {
    model()
    return (instanceOf(root).api as unknown as WeekCalendarApi).controller.getRowState(
      owner['value'](),
    )
  })
}

/** The WeekNumber: the Row's week number unless the template gave content. */
export function injectWeekCalendarWeekNumber(_owner: Owner): PartHooks {
  const root = injectWeekCalendar()
  const model = modelOf(root)
  const row = inject(WEEK_ROW, { optional: true })
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  useDefaultContent(host, () => getWeekCalendarWeekNumberLabel(model(), row?.value?.()) ?? null)
  return { root, props: () => ({ rowValue: row?.value?.() }) }
}

/** The Cell: its date for the Day inside it, and its Grid's month and its Row's first day. */
export function injectWeekCalendarCell(owner: Owner): PartHooks {
  const root = injectWeekCalendar()
  const grid = inject(WEEK_GRID, { optional: true })
  const row = inject(WEEK_ROW, { optional: true })
  const holder = inject(WEEK_CELL)
  holder.date = owner['date']
  return {
    root,
    props: () => ({ gridMonth: grid?.month?.(), rowValue: row?.value?.() }),
  }
}

/** The Day: the day number unless the template gave content. */
export function injectWeekCalendarDay(_owner: Owner): PartHooks {
  const root = injectWeekCalendar()
  const model = modelOf(root)
  const grid = inject(WEEK_GRID, { optional: true })
  const row = inject(WEEK_ROW, { optional: true })
  const cell = inject(WEEK_CELL, { optional: true })
  if (!cell) {
    throw new Error(
      'Base UI: WeekCalendarCellContext is missing. WeekCalendar.Day must be placed within <WeekCalendar.Cell>.',
    )
  }
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  useDefaultContent(host, () => getWeekCalendarDayLabel(model(), cell.date!()))
  return {
    root,
    props: () => ({
      date: cell.date!(),
      gridMonth: grid?.month?.(),
      rowValue: row?.value?.(),
    }),
  }
}
