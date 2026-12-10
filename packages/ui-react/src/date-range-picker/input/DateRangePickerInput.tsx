'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { DateFieldController } from '@hamur/ui-dom'
import { getPickerFieldProps } from '@hamur/ui-dom/picker-primitive'
import type { SegmentFieldApi } from '@hamur/ui-dom/segment-field'
import { DateFieldRootImpl } from '../../date-field/root/DateFieldRootImpl'
import { DateFieldInput } from '../../date-field/input/DateFieldInput'
import type { DateFieldInputProps } from '../../date-field/input/DateFieldInput'
import { useSegmentFieldInstance } from '../../internals/segment-field/segmentField'
import {
  DEFAULT_FIELD_ROOT_CONTEXT,
  FieldRootContext,
  useFieldRootContext,
} from '../../internals/field-root-context/FieldRootContext'
import {
  DEFAULT_LABELABLE_CONTEXT,
  LabelableContext,
} from '../../internals/labelable-provider/LabelableContext'
import { memo, useSelect } from '../../internals/primitive'
import { pickerApi, usePickerInstance } from '../../internals/picker/picker'

const selectsOf = memo((instance: AnyInstance) => ({
  start: (state: unknown, options: unknown) =>
    getPickerFieldProps(instance, 'start', [state, options]) as Record<string, any>,
  end: (state: unknown, options: unknown) =>
    getPickerFieldProps(instance, 'end', [state, options]) as Record<string, any>,
}))

/**
 * One of the two inputs of the range: a group named "Start date" or "End date" that holds the
 * segments. An end typed before the start is not swapped: the end input is invalid and the Field
 * shows "End date is before start date".
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Range Picker](https://base-ui.com/react/components/date-range-picker)
 */
export const DateRangePickerInput = function DateRangePickerInput(
  componentProps: DateRangePickerInput.Props,
) {
  const { type = 'start', children, ...elementProps } = componentProps
  const instance = usePickerInstance()
  const real = useFieldRootContext()
  const {
    'aria-label': ariaLabel,
    'data-type': dataType,
    ...fieldProps
  } = useSelect(instance, selectsOf(instance)[type])
  // The inputs take the Field's state, but register nothing: the Control does the Field's work.
  const muted = React.useMemo(
    () => ({ ...DEFAULT_FIELD_ROOT_CONTEXT, state: real.state, disabled: real.disabled }),
    [real.state, real.disabled],
  )

  return (
    <FieldRootContext.Provider value={muted}>
      <LabelableContext.Provider value={DEFAULT_LABELABLE_CONTEXT}>
        <DateFieldRootImpl
          aria-label={ariaLabel}
          data-type={dataType}
          {...(elementProps as any)}
          {...(fieldProps as any)}
        >
          <RegisterController instance={instance} type={type} />
          <DateFieldInput>{children as any}</DateFieldInput>
        </DateFieldRootImpl>
      </LabelableContext.Provider>
    </FieldRootContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<DateRangePickerInput.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

/** Hands the input's controller to the picker, which Clear clears. */
function RegisterController(props: { instance: AnyInstance; type: 'start' | 'end' }) {
  const { controller } = useSegmentFieldInstance().api as unknown as SegmentFieldApi
  const { instance, type } = props
  React.useEffect(
    () => pickerApi(instance).registerInput(type, controller),
    [instance, type, controller],
  )
  return null
}

export interface DateRangePickerInputProps extends DateFieldInputProps {
  /**
   * Which end of the range the input edits.
   * @default 'start'
   */
  type?: 'start' | 'end' | undefined
}

export namespace DateRangePickerInput {
  export type Props = DateRangePickerInputProps
}

export type { DateFieldController }
