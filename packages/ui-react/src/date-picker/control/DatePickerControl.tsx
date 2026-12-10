'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getPickerFieldProps } from '@hamur/ui-dom/picker-primitive'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { DateFieldRootImpl } from '../../date-field/root/DateFieldRootImpl'
import type { DateFieldRootState } from '../../date-field/root/DateFieldRootImpl'
import type { BaseUIComponentProps } from '../../internals/types'
import { memo, useSelect } from '../../internals/primitive'
import { controlRefOf, pickerApi, usePickerInstance } from '../../internals/picker/picker'

const selectFieldOf = memo(
  (instance: AnyInstance) => (state: unknown, options: unknown) =>
    getPickerFieldProps(instance, undefined, [state, options]) as Record<string, any>,
)

/**
 * The group that holds the field and the trigger, and the element the popup is anchored to. It is
 * the field's root: it is named by the Field label, shows the Field's validity, and counts the popup
 * as inside it, so moving focus into the calendar neither touches nor validates the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export const DatePickerControl = function DatePickerControl(
  componentProps: DatePickerControl.Props,
) {
  const instance = usePickerInstance()
  const {
    onKeyDown,
    ref: forwardedRef,
    ...rest
  } = componentProps as DatePickerControl.Props & {
    onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>
    ref?: React.Ref<HTMLDivElement>
  }
  const fieldProps = useSelect(instance, selectFieldOf(instance))
  const ref = useMergedRefs(forwardedRef, controlRefOf(instance))
  return (
    <DateFieldRootImpl
      {...(rest as any)}
      {...fieldProps}
      kind={fieldProps.kind}
      ref={ref}
      onKeyDown={(event: React.KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(event)
        pickerApi(instance).controlKeyDown(event.nativeEvent)
      }}
    />
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<DatePickerControl.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DatePickerControlState extends DateFieldRootState {
  /**
   * Whether the popup is open.
   */
  open: boolean
}

export interface DatePickerControlProps extends Omit<
  BaseUIComponentProps<'div', DateFieldRootState>,
  'value' | 'defaultValue'
> {}

export namespace DatePickerControl {
  export type State = DateFieldRootState
  export type Props = DatePickerControlProps
}
