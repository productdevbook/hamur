'use client'
import * as React from 'react'
import { wheelPickerPrimitive, wheelPickerTags } from '@hamur/ui-dom/wheel-picker'
import type { WheelPickerActions } from '@hamur/ui-dom/wheel-picker'
import { createParts, instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

const parts = createParts(wheelPickerPrimitive, wheelPickerTags)

/**
 * Groups the columns of the picker. Name it with `aria-label` or `aria-labelledby`.
 * Renders a `<div>` element.
 */
export const WheelPickerRoot = parts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<WheelPickerRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export interface WheelPickerRootProps extends BaseUIComponentProps<'div', WheelPickerRootState> {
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
  actionsRef?: React.RefObject<WheelPickerRootActions | null> | undefined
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
export const WheelPickerColumnLabel = function WheelPickerColumnLabel(
  componentProps: WheelPickerColumnLabel.Props,
) {
  const instance = useRootInstance(instanceContext(wheelPickerPrimitive), 'WheelPicker')
  const partKey = React.useId()
  return usePart(instance, 'columnLabel', { ...(componentProps as UsePartProps), partKey }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<WheelPickerColumnLabel.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface WheelPickerColumnLabelState {}

export interface WheelPickerColumnLabelProps extends BaseUIComponentProps<
  'div',
  WheelPickerColumnLabelState
> {}

export namespace WheelPickerColumnLabel {
  export type State = WheelPickerColumnLabelState
  export type Props = WheelPickerColumnLabelProps
}

/**
 * The band behind the selected row, as high as a row and hidden from assistive technology.
 * Place it with your CSS.
 * Renders a `<div>` element.
 */
export const WheelPickerIndicator = parts.Indicator as unknown as React.ForwardRefExoticComponent<
  Omit<WheelPickerIndicator.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface WheelPickerIndicatorState {}

export interface WheelPickerIndicatorProps extends BaseUIComponentProps<
  'div',
  WheelPickerIndicatorState
> {}

export namespace WheelPickerIndicator {
  export type State = WheelPickerIndicatorState
  export type Props = WheelPickerIndicatorProps
}
