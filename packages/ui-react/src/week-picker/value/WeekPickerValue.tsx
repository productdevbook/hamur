'use client'
import type * as React from 'react'
import type { Week } from '@hamur/ui-core'
import { getWeekPickerValueLabel } from '@hamur/ui-dom/week-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  selectWeekPickerModel,
  useWeekPickerInstance,
} from '../../internals/week-picker/weekPicker'

/**
 * The chosen week as text ("Week 46, Nov 8 – 14, 2026"), or the placeholder when none is chosen.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export const WeekPickerValue = function WeekPickerValue(componentProps: WeekPickerValue.Props) {
  const instance = useWeekPickerInstance()
  const model = useSelect(instance, selectWeekPickerModel)
  const { children, placeholder } = componentProps
  const content =
    typeof children === 'function'
      ? children(model.week)
      : (children ?? (getWeekPickerValueLabel(model, placeholder) as React.ReactNode))
  return usePart(instance, 'value', { ...componentProps, children: content }, 'span')
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekPickerValue.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface WeekPickerValueState {
  /**
   * Whether no week is chosen and the placeholder shows.
   */
  placeholder: boolean
}

export interface WeekPickerValueProps extends Omit<
  BaseUIComponentProps<'span', WeekPickerValueState>,
  'children'
> {
  /**
   * The text shown when no week is chosen.
   */
  placeholder?: React.ReactNode
  /**
   * The content, or a function of the chosen week (`null` when none).
   */
  children?: React.ReactNode | ((week: Week | null) => React.ReactNode) | undefined
}

export namespace WeekPickerValue {
  export type State = WeekPickerValueState
  export type Props = WeekPickerValueProps
}
