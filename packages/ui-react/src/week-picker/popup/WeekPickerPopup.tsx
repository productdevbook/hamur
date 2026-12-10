'use client'
import * as React from 'react'
import { getWeekPickerPopupAttrs } from '@hamur/ui-dom/week-picker'
import { PopoverPopup } from '../../popover/popup/PopoverPopup'
import type { PopoverPopupProps, PopoverPopupState } from '../../popover/popup/PopoverPopup'
import { useSelect } from '../../internals/primitive'
import {
  selectWeekPickerModel,
  useWeekPickerInstance,
  weekPickerApi,
} from '../../internals/week-picker/weekPicker'

/**
 * The dialog that holds the week calendar, named "Choose week" unless you name it. Focus moves to
 * the calendar's tab stop week when it opens and returns to the trigger when it closes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export const WeekPickerPopup = React.forwardRef(function WeekPickerPopup(
  componentProps: WeekPickerPopup.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const instance = useWeekPickerInstance()
  useSelect(instance, selectWeekPickerModel)
  const { initialFocus, finalFocus, onBlur, ...elementProps } = componentProps as any
  const attrs = getWeekPickerPopupAttrs(instance, {
    'aria-label': elementProps['aria-label'],
    'aria-labelledby': elementProps['aria-labelledby'],
    initialFocus,
    finalFocus,
  })

  return (
    <PopoverPopup
      aria-label={attrs['aria-label'] as string | undefined}
      {...elementProps}
      initialFocus={attrs.initialFocus as any}
      finalFocus={attrs.finalFocus as any}
      onBlur={(event: React.FocusEvent<HTMLDivElement>) => {
        onBlur?.(event)
        weekPickerApi(instance).popupBlur(
          event.currentTarget,
          event.relatedTarget as Element | null,
        )
      }}
      ref={forwardedRef}
    />
  )
})

export interface WeekPickerPopupState extends PopoverPopupState {}

export interface WeekPickerPopupProps extends PopoverPopupProps {}

export namespace WeekPickerPopup {
  export type State = WeekPickerPopupState
  export type Props = WeekPickerPopupProps
}
