'use client'
import * as React from 'react'
import { getPickerPopupProps } from '@hamur/ui-dom/picker-primitive'
import { PopoverPopup } from '../../popover/popup/PopoverPopup'
import type { PopoverPopupProps, PopoverPopupState } from '../../popover/popup/PopoverPopup'
import { useSelect } from '../../internals/primitive'
import { pickerApi, selectPickerModel, usePickerInstance } from '../../internals/picker/picker'

/**
 * The dialog that holds the calendar and the presets. It is named "Choose date" unless you name it.
 * Focus moves to the highlighted day when it opens, and returns to the trigger (or to the segment
 * Alt+Down was pressed on) when it closes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export const DatePickerPopup = function DatePickerPopup(componentProps: DatePickerPopup.Props) {
  const instance = usePickerInstance()
  const { initialFocus, finalFocus, onKeyDown, ...elementProps } = componentProps as any
  useSelect(instance, selectPickerModel)
  const popupProps = getPickerPopupProps(instance, {
    'aria-label': elementProps['aria-label'],
    'aria-labelledby': elementProps['aria-labelledby'],
    initialFocus,
    finalFocus,
  })
  return (
    <PopoverPopup
      aria-label={popupProps['aria-label'] as string | undefined}
      {...elementProps}
      initialFocus={popupProps.initialFocus as PopoverPopupProps['initialFocus']}
      finalFocus={popupProps.finalFocus as PopoverPopupProps['finalFocus']}
      onKeyDown={(event: React.KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(event)
        pickerApi(instance).popupKeyDown(event.nativeEvent)
      }}
    />
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<DatePickerPopup.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DatePickerPopupState extends PopoverPopupState {}

export interface DatePickerPopupProps extends PopoverPopupProps {}

export namespace DatePickerPopup {
  export type State = DatePickerPopupState
  export type Props = DatePickerPopupProps
}
