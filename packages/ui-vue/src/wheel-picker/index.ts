import { Fragment, h, useId } from 'vue'
import type { VNode } from 'vue'
import { stringifyAsValue } from '@hamur/ui-core'
import type { ChangeEventDetails, WheelPickerChangeReason } from '@hamur/ui-core'
import {
  wheelPickerColumnPrimitive,
  wheelPickerColumnTags,
  wheelPickerPrimitive,
  wheelPickerTags,
} from '@hamur/ui-dom/wheel-picker'
import type { WheelPickerActions } from '@hamur/ui-dom/wheel-picker'
import { wheelPickerPrehydrationScript } from '@hamur/ui-dom/wheel-picker-prehydration'
import { withProps } from '../listbox/lives'
import { usePrehydrationScript } from '../prehydration'
import { createParts, injectInstance, usePart } from '../primitive'
import type { PartLife, Parts, RootCapability } from '../primitive'

export interface WheelPickerRootState {
  /** Whether the wheel picker is disabled. */
  disabled: boolean
  /** Whether the wheel picker is read-only. */
  readOnly: boolean
  /** Whether a column is scrolling. */
  scrolling: boolean
}
export interface WheelPickerColumnLabelState {}
export interface WheelPickerIndicatorState {}
export interface WheelPickerColumnState {
  /** Whether the column is disabled. */
  disabled: boolean
  /** Whether the column is read-only. */
  readOnly: boolean
  /** Whether the column is scrolling. */
  scrolling: boolean
  /** Whether the column is dragged with the mouse. */
  dragging: boolean
}
export interface WheelPickerItemState {
  /** Whether the item is selected. */
  selected: boolean
  /** Whether the item is disabled. */
  disabled: boolean
}

export type WheelPickerRootActions = WheelPickerActions
export type WheelPickerColumnChangeEventReason = WheelPickerChangeReason
export type WheelPickerColumnChangeEventDetails = ChangeEventDetails<WheelPickerChangeReason>

type ColumnSlots = { default?: (slot: { item: any }) => VNode[] }

const columnCapability: RootCapability<{}, ColumnSlots> = {
  props: {},
  late: true,
  outside:
    'Base UI: WheelPickerColumnContext is missing. <WheelPicker.Item> must be placed within <WheelPicker.Column>.',
  before() {
    const root = injectInstance(wheelPickerPrimitive)
    if (!root) {
      throw new Error(
        'Base UI: WheelPickerRootContext is missing. WheelPicker parts must be placed within <WheelPicker.Root>.',
      )
    }
    return () => ({ root })
  },
  setup(instance, props) {
    const script = usePrehydrationScript(wheelPickerPrehydrationScript)
    const input = usePart(instance, 'hiddenInput', 'input')
    return {
      attrs: (rest) => rest,
      wrap: (children) => () =>
        (props.items as readonly unknown[]).map((item) =>
          h(
            Fragment,
            {
              key: stringifyAsValue(
                item,
                props.itemToStringValue as ((each: unknown) => string) | undefined,
              ),
            },
            children?.({ item }),
          ),
        ),
      after: () => [props.renderBeforeHydration ? script() : null, input({}, {})],
    }
  },
}

const keyedLife: PartLife = (_instance, props) => {
  const key = useId()
  return { props: withProps(props, { partKey: () => key }) }
}
const rootLives = { columnLabel: keyedLife }
const columnLives = { item: keyedLife }

/** The parts of the picker, written out so that a declaration file names them. */
export type WheelPickerParts = Parts<
  typeof wheelPickerPrimitive,
  typeof wheelPickerTags,
  {},
  typeof rootLives
>
export type WheelPickerColumnParts = Parts<
  typeof wheelPickerColumnPrimitive,
  Pick<typeof wheelPickerColumnTags, 'root' | 'item'>,
  {},
  typeof columnLives,
  ColumnSlots
>

const rootParts: WheelPickerParts = createParts(
  wheelPickerPrimitive,
  wheelPickerTags,
  undefined,
  rootLives,
)
const columnParts: WheelPickerColumnParts = createParts(
  wheelPickerColumnPrimitive,
  { root: wheelPickerColumnTags.root, item: wheelPickerColumnTags.item },
  columnCapability,
  columnLives,
)

/**
 * Groups the columns of the picker. Name it with `aria-label` or `aria-labelledby`.
 * Renders a `<div>` element.
 */
export const WheelPickerRoot = rootParts.Root
/**
 * The visible name of a column. It names the first column after it that has no name of its own.
 * Renders a `<div>` element.
 */
export const WheelPickerColumnLabel = rootParts.ColumnLabel
/**
 * The band behind the selected row, hidden from assistive technology. Place it with your CSS.
 * Renders a `<div>` element.
 */
export const WheelPickerIndicator = rootParts.Indicator
/**
 * A list of options that scrolls; the one at its centre is the value. Its default slot is rendered
 * once for each of `items`, given `{ item }`.
 * Renders a `<div>` element, and a hidden input beside it when it has a `name`.
 */
export const WheelPickerColumn = columnParts.Root
/** One option of a column. Renders a `<div>` element. */
export const WheelPickerItem = columnParts.Item

export const WheelPicker = {
  Root: WheelPickerRoot,
  ColumnLabel: WheelPickerColumnLabel,
  Column: WheelPickerColumn,
  Item: WheelPickerItem,
  Indicator: WheelPickerIndicator,
}
