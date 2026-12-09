'use client'
import * as React from 'react'
import { getWeekPickerCloseLabel } from '@hamur/ui-dom/week-picker'
import { PopoverClose } from '../../popover/close/PopoverClose'
import type { PopoverCloseProps, PopoverCloseState } from '../../popover/close/PopoverClose'
import { useSelect } from '../../internals/primitive'
import {
  selectWeekPickerModel,
  useWeekPickerInstance,
} from '../../internals/week-picker/weekPicker'

/**
 * A button that closes the popup, named "Close" unless you name it.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export const WeekPickerClose = React.forwardRef(function WeekPickerClose(
  componentProps: WeekPickerClose.Props,
  forwardedRef: React.ForwardedRef<HTMLButtonElement>,
) {
  const model = useSelect(useWeekPickerInstance(), selectWeekPickerModel)
  return (
    <PopoverClose
      aria-label={getWeekPickerCloseLabel(model, componentProps as any)}
      {...componentProps}
      ref={forwardedRef}
    />
  )
})

export interface WeekPickerCloseState extends PopoverCloseState {}

export interface WeekPickerCloseProps extends PopoverCloseProps {}

export namespace WeekPickerClose {
  export type State = WeekPickerCloseState
  export type Props = WeekPickerCloseProps
}
