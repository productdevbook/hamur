'use client'
import * as React from 'react'
import { getPickerTriggerProps } from '@hamur/ui-dom/picker-primitive'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { PopoverTrigger } from '../../popover/trigger/PopoverTrigger'
import type { PopoverTriggerProps, PopoverTriggerState } from '../../popover/trigger/PopoverTrigger'
import { useSelect } from '../../internals/primitive'
import { selectPickerModel, triggerRefOf, usePickerInstance } from '../../internals/picker/picker'

/**
 * A button that opens the popup. It is named "Choose date", or "Change date, Saturday, November 7,
 * 2026" once a date is chosen. It sits inside the control.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export const DatePickerTrigger = function DatePickerTrigger(
  componentProps: DatePickerTrigger.Props,
) {
  const instance = usePickerInstance()
  const {
    disabled,
    ref: forwardedRef,
    ...elementProps
  } = componentProps as DatePickerTrigger.Props & {
    ref?: React.Ref<HTMLElement>
  }
  useSelect(instance, selectPickerModel)
  const triggerProps = getPickerTriggerProps(instance, disabled)
  const ref = useMergedRefs(forwardedRef, triggerRefOf(instance))
  return (
    <PopoverTrigger
      {...(triggerProps as any)}
      {...(elementProps as any)}
      disabled={triggerProps.disabled}
      ref={ref}
    />
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<DatePickerTrigger.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface DatePickerTriggerState extends PopoverTriggerState {}

export interface DatePickerTriggerProps extends Omit<
  PopoverTriggerProps,
  'handle' | 'payload' | 'openOnHover' | 'delay' | 'closeDelay'
> {}

export namespace DatePickerTrigger {
  export type State = DatePickerTriggerState
  export type Props = DatePickerTriggerProps
}
