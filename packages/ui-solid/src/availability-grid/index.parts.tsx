import {
  createComponent,
  createEffect,
  createMemo,
  createRenderEffect,
  createUniqueId,
  merge,
  omit,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type {
  AvailabilityActiveCell,
  AvailabilityDay,
  AvailabilityGridLabels,
  AvailabilityGridLayout,
  AvailabilityPaintMode,
  AvailabilityRange,
  AvailabilityResponse,
  AvailabilityTouchMode,
  ChangeEventDetails,
  FieldRootState,
} from '@hamur/ui-core'
import {
  AvailabilityGridFieldLink,
  availabilityGridPrimitive,
  availabilityGridTags,
  getAvailabilityGridActiveCell,
  getAvailabilityGridData,
  getAvailabilityGridDayText,
  getAvailabilityGridLevelText,
  getAvailabilityGridTimeText,
} from '@hamur/ui-dom/availability-grid'
import type {
  AvailabilityGridCellState,
  AvailabilityGridChangeReason,
  AvailabilityGridState,
} from '@hamur/ui-dom/availability-grid'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { useDirection } from '../direction-provider'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { RootCapability, UsePartProps } from '../internals/primitive'

const useInstance = () => useRootInstance(availabilityGridPrimitive, 'AvailabilityGrid')

const selectValue = (state: { value: unknown }) => state.value

/** The input the Field validates and the form submits: its ref is the Field's `validation.inputRef`. */
function HiddenInput(props: { instance: AnyInstance }) {
  const { validation } = useFieldContext()
  return usePart(props.instance, 'hiddenInput', { ref: validation.inputRef }, 'input')
}

/** The controller writes the status text. */
function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

/** The Root's Field side, its hidden input and its status region as its last children. */
const capability: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const link = new AvailabilityGridFieldLink(instance)
  const id = useBaseUiId()
  const input = {
    get id() {
      return id()
    },
    field,
    form,
    labelable,
    scope: undefined,
  } as unknown as GroupFieldInput
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () => [fieldStateOf(field, input.id, undefined), labelable.labelId, describedBy()] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        value(),
        options.disabled,
        options.name,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  let last: JSX.Element[] | undefined
  return {
    props: merge(props, {
      get children() {
        const children = props.children
        return (state: unknown) => [
          untrack(() =>
            typeof children === 'function' && children.length
              ? (children as (state: unknown) => JSX.Element)(state)
              : children,
          ),
          ...(last ??= [
            createComponent(HiddenInput, { instance }),
            createComponent(Status, { instance }),
          ]),
        ]
      },
    }),
  }
}

const parts = createParts(availabilityGridPrimitive, availabilityGridTags, capability, () => {
  const direction = useDirection()
  return () => ({ direction: direction() })
}) as unknown as Record<string, (props: Record<string, unknown>) => JSX.Element>

const keyedPart = (slot: string, tag: string) => (props: Record<string, unknown>) =>
  usePart(useInstance(), slot, merge(props, { partKey: createUniqueId() }) as UsePartProps, tag)

/** The button of a header, around the header's children. */
function HeaderButton(props: {
  slot: 'dayButton' | 'timeButton'
  day?: AvailabilityDay | undefined
  time?: string | undefined
  children?: unknown
}): JSX.Element {
  return keyedPart(props.slot, 'button')(omit(props, 'slot') as Record<string, unknown>)
}

/**
 * The header's props with its button as `children`, around the author's children or `fallback()`.
 * The children are read once, in a memo: a JSX children getter creates its nodes on every read.
 */
function withButton<P extends { children?: unknown }>(
  props: P,
  button: Record<string, unknown>,
  fallback: () => unknown,
) {
  const children = createMemo(() => props.children)
  let made: JSX.Element | undefined
  return merge(omit(props as any, 'children'), {
    partKey: createUniqueId(),
    get children() {
      return (made ??= createComponent(
        HeaderButton,
        merge(button, {
          get children() {
            const value = children()
            return value === undefined ? fallback() : value
          },
        }) as never,
      ))
    },
  }) as Record<string, unknown>
}

/**
 * Groups all parts of the availability grid: a week, or a list of dates, on which a person paints
 * the times they are free, and on which the answers of several people are read.
 * Renders a `<div>` element.
 */
export function Root(props: AvailabilityGridRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

/** The visible name of the grid; while rendered it names the grid. Renders a `<caption>` element. */
export function Caption(props: AvailabilityGridPlainProps): JSX.Element {
  return createComponent(parts.Caption, props as never)
}

/**
 * The grid of slots. Its children may be a function of the layout, called once with a live object:
 * `days` and `rows`.
 * Renders a `<table>` element.
 */
export function Grid(props: AvailabilityGridGridProps): JSX.Element {
  const instance = useInstance()
  const layout = useSelect(instance, getAvailabilityGridData)
  const view: AvailabilityGridLayout = {
    get days() {
      return layout().days
    },
    get rows() {
      return layout().rows
    },
  }
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      const child = children()
      // A function without parameters is an accessor of JSX, not a function of the layout.
      if (typeof child === 'function' && child.length > 0) {
        return untrack(() => (child as (layout: AvailabilityGridLayout) => JSX.Element)(view))
      }
      return child
    },
  })
  return usePart(instance, 'grid', part as UsePartProps, 'table')
}

/** The header row of the grid. Renders a `<thead>` element. */
export const GridHeader: (props: AvailabilityGridPlainProps) => JSX.Element = keyedPart(
  'gridHeader',
  'thead',
) as never
/** The body of the grid. Renders a `<tbody>` element. */
export const GridBody: (props: AvailabilityGridPlainProps) => JSX.Element = keyedPart(
  'gridBody',
  'tbody',
) as never
/** A row of the grid. Renders a `<tr>` element. */
export const GridRow: (props: AvailabilityGridPlainProps) => JSX.Element = keyedPart(
  'gridRow',
  'tr',
) as never
/** A slot, named by its day and times. Renders a `<td>` element. */
export const Cell: (props: AvailabilityGridCellProps) => JSX.Element = keyedPart(
  'cell',
  'td',
) as never

/** The header of a day, with a button that toggles the whole day. Renders a `<th>` element. */
export function DayHeader(props: AvailabilityGridDayHeaderProps): JSX.Element {
  const instance = useInstance()
  const text = useSelect(instance, (state, options) =>
    getAvailabilityGridDayText(
      state,
      options,
      untrack(() => props.day),
    ),
  )
  const button = {
    slot: 'dayButton',
    get day() {
      return props.day
    },
  }
  return usePart(instance, 'dayHeader', withButton(props, button, text) as UsePartProps, 'th')
}

/** The header of a time, with a button that toggles it on every day. Renders a `<th>` element. */
export function TimeHeader(props: AvailabilityGridTimeHeaderProps): JSX.Element {
  const instance = useInstance()
  const text = useSelect(instance, (state, options) =>
    getAvailabilityGridTimeText(
      state,
      options,
      untrack(() => props.time),
    ),
  )
  const button = {
    slot: 'timeButton',
    get time() {
      return props.time
    },
  }
  return usePart(instance, 'timeHeader', withButton(props, button, text) as UsePartProps, 'th')
}

/**
 * The hovered slot, else the focused one, with who is free; hidden from assistive technology.
 * Renders a `<div>` element.
 */
export function ActiveCell(props: AvailabilityGridActiveCellProps): JSX.Element {
  const instance = useInstance()
  const cell = useSelect(instance, getAvailabilityGridActiveCell)
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      const child = children()
      if (typeof child === 'function' && child.length > 0) {
        return (child as (cell: AvailabilityActiveCell | null) => JSX.Element)(cell())
      }
      return child === undefined ? (cell()?.text ?? '') : child
    },
  })
  return usePart(instance, 'activeCell', part as UsePartProps, 'div')
}

/** The legend of the levels. Renders a `<div>` element. */
export function Legend(props: AvailabilityGridPlainProps): JSX.Element {
  return createComponent(parts.Legend, props as never)
}

/** A level of the legend, the counts it covers shown. Renders a `<span>` element. */
export function LegendItem(props: AvailabilityGridLegendItemProps): JSX.Element {
  const instance = useInstance()
  const text = useSelect(instance, (state, options) =>
    getAvailabilityGridLevelText(
      state,
      options,
      untrack(() => props.level),
    ),
  )
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    partKey: createUniqueId(),
    get children() {
      const value = children()
      return value === undefined ? text() : value
    },
  })
  return usePart(instance, 'legendItem', part as UsePartProps, 'span')
}

export interface AvailabilityGridRootState
  extends AvailabilityGridState, Omit<FieldRootState, keyof AvailabilityGridState> {}
export type AvailabilityGridRootChangeEventReason = AvailabilityGridChangeReason
export type AvailabilityGridRootChangeEventDetails =
  ChangeEventDetails<AvailabilityGridRootChangeEventReason>

export interface AvailabilityGridRootProps extends PartProps<AvailabilityGridRootState> {
  /** The free times: ranges of a `day` with a `start` and an exclusive `end`. Use when controlled. */
  value?: readonly AvailabilityRange[] | undefined
  /**
   * The free times when the component is initially rendered. Use when uncontrolled.
   * @default []
   */
  defaultValue?: readonly AvailabilityRange[] | undefined
  /** Event handler called when the free times change. `details.cancel()` refuses the change. */
  onValueChange?:
    | ((value: AvailabilityRange[], details: AvailabilityGridRootChangeEventDetails) => void)
    | undefined
  /** The columns in order: weekdays from 0 (Sunday) to 6, or dates. The seven weekdays when not given. */
  days?: readonly AvailabilityDay[] | undefined
  /**
   * The BCP 47 locale of the days, the times and the first day of the week.
   * @default 'en-US'
   */
  locale?: string | undefined
  /** The first of the seven weekdays, 0 (Sunday) to 6 (Saturday). The locale's when not given. */
  firstDayOfWeek?: number | undefined
  /**
   * The first time shown, `HH:mm`.
   * @default '00:00'
   */
  minTime?: string | undefined
  /**
   * The time the last slot ends, `HH:mm` or `24:00`.
   * @default '24:00'
   */
  maxTime?: string | undefined
  /**
   * The minutes of a slot.
   * @default 30
   */
  slotDuration?: number | undefined
  /** Whether the slot of a day that starts at a time cannot be painted. */
  isSlotUnavailable?: ((day: AvailabilityDay, time: string) => boolean) | undefined
  /**
   * Whether painting adds or removes. With `auto`, the first slot decides.
   * @default 'auto'
   */
  paintMode?: AvailabilityPaintMode | undefined
  /**
   * With `hold`, a swipe scrolls and a drag after a hold paints. With `drag`, a finger paints at once.
   * @default 'hold'
   */
  touchMode?: AvailabilityTouchMode | undefined
  /**
   * The touch hold before painting, in milliseconds.
   * @default 250
   */
  longPressDelay?: number | undefined
  /** Each person's answer: shows how many are free in each slot. */
  responses?: readonly AvailabilityResponse[] | undefined
  /**
   * The number of levels the counts of `responses` map to, level 0 included. At least 2.
   * @default 5
   */
  levels?: number | undefined
  /** Maps how many are free to a level, replacing the linear mapping. */
  getLevel?: ((count: number, scale: { max: number; levels: number }) => number) | undefined
  /**
   * Whether the user should be unable to change the value.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether a time is required before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. */
  form?: string | undefined
  /** The texts the grid adds, with `{placeholders}`. */
  labels?: Partial<AvailabilityGridLabels> | undefined
  [attribute: string]: any
}

export interface AvailabilityGridPlainProps extends PartProps<{}> {
  [attribute: string]: any
}
export interface AvailabilityGridGridProps extends Omit<PartProps<{}>, 'children'> {
  /** The content, or a function of the layout: `days` and `rows`. */
  children?: JSX.Element | ((layout: AvailabilityGridLayout) => JSX.Element) | undefined
  [attribute: string]: any
}
export interface AvailabilityGridDayHeaderState {
  /** The day of the header. */
  day: AvailabilityDay
}
export interface AvailabilityGridDayHeaderProps extends PartProps<AvailabilityGridDayHeaderState> {
  /** The day: one of the layout's `days`. */
  day: AvailabilityDay
  [attribute: string]: any
}
export interface AvailabilityGridTimeHeaderState {
  /** The start of the slot, `HH:mm`. */
  time: string
}
export interface AvailabilityGridTimeHeaderProps extends PartProps<AvailabilityGridTimeHeaderState> {
  /** The start of the slot, `HH:mm`: the `time` of one of the layout's `rows`. */
  time: string
  [attribute: string]: any
}
export interface AvailabilityGridCellProps extends PartProps<AvailabilityGridCellState> {
  /** The day: one of the layout's `days`. */
  day: AvailabilityDay
  /** The start of the slot, `HH:mm`: the `time` of one of the layout's `rows`. */
  time: string
  [attribute: string]: any
}
export interface AvailabilityGridActiveCellState {
  /** The slot shown, `null` while no slot is hovered or focused. */
  cell: AvailabilityActiveCell | null
}
export interface AvailabilityGridActiveCellProps extends Omit<
  PartProps<AvailabilityGridActiveCellState>,
  'children'
> {
  /** The content, or a function of the slot, or `null` for none. */
  children?: JSX.Element | ((cell: AvailabilityActiveCell | null) => JSX.Element) | undefined
  [attribute: string]: any
}
export interface AvailabilityGridLegendItemState {
  /** The level of the item. */
  level: number
}
export interface AvailabilityGridLegendItemProps extends PartProps<AvailabilityGridLegendItemState> {
  /** The level of the item, 0 to `levels - 1`. */
  level: number
  [attribute: string]: any
}
