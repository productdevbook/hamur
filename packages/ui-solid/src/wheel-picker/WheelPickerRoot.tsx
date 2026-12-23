import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { wheelPickerPrimitive, wheelPickerTags } from '@hamur/ui-dom/wheel-picker'
import type { WheelPickerActions } from '@hamur/ui-dom/wheel-picker'
import type { PartProps } from '../internals/Element'
import { createParts, usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

const parts = createParts(wheelPickerPrimitive, wheelPickerTags)

export type WheelPickerRootActions = WheelPickerActions

export interface WheelPickerRootState {
  /**
   * Whether the wheel picker is disabled.
   */
  disabled: boolean
  /**
   * Whether the wheel picker is read-only.
   */
  readOnly: boolean
  /**
   * Whether a column is scrolling.
   */
  scrolling: boolean
}

/**
 * Groups the columns of the picker. Name it with `aria-label` or `aria-labelledby`.
 * Renders a `<div>` element.
 */
export function WheelPickerRoot(props: WheelPickerRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface WheelPickerRootProps
  extends
    PartProps<WheelPickerRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether every column should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value of any column.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * A ref to imperative actions: `settle()` ends the scroll of every moving column and selects
   * the item at its centre at once.
   */
  actionsRef?: { current: WheelPickerRootActions | null } | undefined
}

export namespace WheelPickerRoot {
  export type State = WheelPickerRootState
  export type Props = WheelPickerRootProps
  export type Actions = WheelPickerRootActions
}

/**
 * The visible name of a column. It names the first column after it that has no name of its own.
 * Renders a `<div>` element.
 */
export function WheelPickerColumnLabel(props: WheelPickerColumnLabelProps): JSX.Element {
  const instance = useRootInstance(wheelPickerPrimitive, 'WheelPicker')
  const key = createUniqueId()
  return usePart(
    instance,
    'columnLabel',
    merge(props, { key, partKey: key }) as UsePartProps,
    'div',
  )
}

export interface WheelPickerColumnLabelState {}

export interface WheelPickerColumnLabelProps
  extends
    PartProps<WheelPickerColumnLabelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace WheelPickerColumnLabel {
  export type State = WheelPickerColumnLabelState
  export type Props = WheelPickerColumnLabelProps
}

/**
 * The band behind the selected row, as high as a row and hidden from assistive technology.
 * Place it with your CSS.
 * Renders a `<div>` element.
 */
export function WheelPickerIndicator(props: WheelPickerIndicatorProps): JSX.Element {
  return createComponent(parts.Indicator, props as never)
}

export interface WheelPickerIndicatorState {}

export interface WheelPickerIndicatorProps
  extends
    PartProps<WheelPickerIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace WheelPickerIndicator {
  export type State = WheelPickerIndicatorState
  export type Props = WheelPickerIndicatorProps
}
