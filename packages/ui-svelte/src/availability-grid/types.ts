import type { Snippet } from 'svelte'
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
import type {
  AvailabilityGridCellState,
  AvailabilityGridChangeReason,
  AvailabilityGridState,
} from '@hamur/ui-dom/availability-grid'
import type { PartProps } from '../internals/primitive.svelte'

export type { AvailabilityGridCellState }
export type {
  AvailabilityActiveCell,
  AvailabilityDay,
  AvailabilityGridDay,
  AvailabilityGridLabels,
  AvailabilityGridLayout,
  AvailabilityGridRow as AvailabilityGridRowData,
  AvailabilityLegendLevel,
  AvailabilityPaint,
  AvailabilityPaintMode,
  AvailabilityRange,
  AvailabilityResponse,
  AvailabilityTouchMode,
} from '@hamur/ui-core'

export interface AvailabilityGridRootState
  extends AvailabilityGridState, Omit<FieldRootState, keyof AvailabilityGridState> {}
export type AvailabilityGridRootChangeEventReason = AvailabilityGridChangeReason
export type AvailabilityGridRootChangeEventDetails =
  ChangeEventDetails<AvailabilityGridRootChangeEventReason>

export interface AvailabilityGridRootProps extends PartProps<AvailabilityGridRootState> {
  /** The free times: ranges of a `day` with a `start` and an exclusive `end`. Bindable. */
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
}

export interface AvailabilityGridCaptionProps extends PartProps<{}> {}
export interface AvailabilityGridGridProps extends Omit<PartProps<{}>, 'children'> {
  /** The content, a snippet of the layout: `days` and `rows`. */
  children?: Snippet<[layout: AvailabilityGridLayout]> | undefined
}
export interface AvailabilityGridGridHeaderProps extends PartProps<{}> {}
export interface AvailabilityGridGridBodyProps extends PartProps<{}> {}
export interface AvailabilityGridGridRowProps extends PartProps<{}> {}
export interface AvailabilityGridLegendProps extends PartProps<{}> {}

export interface AvailabilityGridDayHeaderState {
  /** The day of the header. */
  day: AvailabilityDay
}
export interface AvailabilityGridDayHeaderProps extends PartProps<AvailabilityGridDayHeaderState> {
  /** The day: one of the layout's `days`. */
  day: AvailabilityDay
}

export interface AvailabilityGridTimeHeaderState {
  /** The start of the slot, `HH:mm`. */
  time: string
}
export interface AvailabilityGridTimeHeaderProps extends PartProps<AvailabilityGridTimeHeaderState> {
  /** The start of the slot, `HH:mm`: the `time` of one of the layout's `rows`. */
  time: string
}

export interface AvailabilityGridCellProps extends PartProps<AvailabilityGridCellState> {
  /** The day: one of the layout's `days`. */
  day: AvailabilityDay
  /** The start of the slot, `HH:mm`: the `time` of one of the layout's `rows`. */
  time: string
}

export interface AvailabilityGridActiveCellState {
  /** The slot shown, `null` while no slot is hovered or focused. */
  cell: AvailabilityActiveCell | null
}
export interface AvailabilityGridActiveCellProps extends Omit<
  PartProps<AvailabilityGridActiveCellState>,
  'children'
> {
  /** The content, a snippet of the slot, or `null` for none. */
  children?: Snippet<[cell: AvailabilityActiveCell | null]> | undefined
}

export interface AvailabilityGridLegendItemState {
  /** The level of the item. */
  level: number
}
export interface AvailabilityGridLegendItemProps extends PartProps<AvailabilityGridLegendItemState> {
  /** The level of the item, 0 to `levels - 1`. */
  level: number
}
