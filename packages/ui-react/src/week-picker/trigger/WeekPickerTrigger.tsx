'use client'
import * as React from 'react'
import { getWeekPickerTriggerAttrs } from '@hamur/ui-dom/week-picker'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { PopoverTrigger } from '../../popover/trigger/PopoverTrigger'
import type { PopoverTriggerProps, PopoverTriggerState } from '../../popover/trigger/PopoverTrigger'
import { useSelect } from '../../internals/primitive'
import {
  selectWeekPickerModel,
  triggerRefOf,
  useWeekPickerInstance,
  weekPickerApi,
} from '../../internals/week-picker/weekPicker'

const selectField = (state: { field: unknown }) => state.field
const selectLabelledBy = (state: { labelledBy: unknown }) => state.labelledBy

/**
 * A button that shows the chosen week and opens the popup. Inside a Field it is named by the
 * Field's label and its own text.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export const WeekPickerTrigger = React.forwardRef(function WeekPickerTrigger(
  componentProps: WeekPickerTrigger.Props,
  forwardedRef: React.ForwardedRef<HTMLElement>,
) {
  const instance = useWeekPickerInstance()
  useSelect(instance, selectWeekPickerModel)
  useSelect(instance, selectField)
  useSelect(instance, selectLabelledBy)
  const { disabled: disabledProp, onBlur, onFocus, ...elementProps } = componentProps
  const ref = useMergedRefs(forwardedRef, triggerRefOf(instance))
  const attrs = getWeekPickerTriggerAttrs(instance, {
    'aria-label': (elementProps as Record<string, any>)['aria-label'],
    'aria-labelledby': (elementProps as Record<string, any>)['aria-labelledby'],
    disabled: disabledProp,
  })
  const { disabled, ...rest } = attrs

  return (
    <PopoverTrigger
      {...(rest as any)}
      {...(elementProps as any)}
      onFocus={(event: React.FocusEvent<HTMLButtonElement>) => {
        onFocus?.(event as any)
        weekPickerApi(instance).triggerFocus()
      }}
      onBlur={(event: React.FocusEvent<HTMLButtonElement>) => {
        onBlur?.(event as any)
        weekPickerApi(instance).triggerBlur(event.relatedTarget as Element | null)
      }}
      disabled={disabled as boolean | undefined}
      ref={ref}
    />
  )
})

export interface WeekPickerTriggerState extends PopoverTriggerState {}

export interface WeekPickerTriggerProps extends Omit<
  PopoverTriggerProps,
  'handle' | 'payload' | 'openOnHover' | 'delay' | 'closeDelay'
> {}

export namespace WeekPickerTrigger {
  export type State = WeekPickerTriggerState
  export type Props = WeekPickerTriggerProps
}
