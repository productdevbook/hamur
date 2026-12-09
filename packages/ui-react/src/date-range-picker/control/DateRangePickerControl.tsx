'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { NOOP } from '../../internals/noop'
import type { DateFieldRootState } from '../../date-field/root/DateFieldRootImpl'
import { usePickerInstance } from '../../internals/picker/picker'

/**
 * The group that holds the two inputs, the separator and the trigger, and the element the popup is
 * anchored to. It does the Field's work for the range: it registers the value, marks the Field
 * filled and dirty, validates on blur, and counts the popup as inside, so moving focus into the
 * calendar neither touches nor validates the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Range Picker](https://base-ui.com/react/components/date-range-picker)
 */
export const DateRangePickerControl = function DateRangePickerControl(
  componentProps: DateRangePickerControl.Props,
) {
  const instance = usePickerInstance()
  return (
    <React.Fragment>
      {usePart(instance, 'control', componentProps as never, 'div')}
      <ValidityInput instance={instance} />
    </React.Fragment>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<DateRangePickerControl.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

/** The input the Field validates: the range's form value, and an end typed before the start. */
function ValidityInput(props: { instance: AnyInstance }) {
  const { validation } = useFieldRootContext()
  return usePart(
    props.instance,
    'hiddenInput',
    { ref: validation.inputRef, onChange: NOOP, suppressHydrationWarning: true },
    'input',
  )
}

export interface DateRangePickerControlProps extends Omit<
  BaseUIComponentProps<'div', DateFieldRootState>,
  'value' | 'defaultValue'
> {}

export namespace DateRangePickerControl {
  export type State = DateFieldRootState
  export type Props = DateRangePickerControlProps
}
