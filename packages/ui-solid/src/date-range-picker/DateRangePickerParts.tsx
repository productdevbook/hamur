import { createEffect, merge, omit, onCleanup, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldSegment } from '@hamur/ui-core'
import { getPickerFieldKind, getPickerFieldProps } from '@hamur/ui-dom/picker-primitive'
import type { SegmentFieldApi } from '@hamur/ui-dom/segment-field'
import type { PartProps } from '../internals/Element'
import {
  FieldRootContext,
  LabelableRootContext,
  createMutedFieldContext,
  useFieldContext,
} from '../internals/field'
import { follow, pickerApi, usePickerInstance } from '../internals/picker'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { DateFieldRootImpl } from '../date-field/DateFieldRoot'
import type { DateFieldRootImplProps, DateFieldRootState } from '../date-field/DateFieldRoot'
import { DateFieldInput } from '../date-field/DateFieldParts'
import { useSegmentFieldInstance } from '../date-field/segmentField'

// ---------------------------------------------------------------------------------------------
// Control
// ---------------------------------------------------------------------------------------------

export type DateRangePickerControlState = DateFieldRootState

export interface DateRangePickerControlProps extends PartProps<DateFieldRootState> {
  id?: string | undefined
  [attribute: string]: any
}

/** The input the Field validates: the range's form value, and an end typed before the start. */
function ValidityInput(host: { instance: ReturnType<typeof usePickerInstance> }) {
  const { validation } = useFieldContext()
  onCleanup(() => {
    validation.inputRef.current = null
  })
  return usePart(
    host.instance,
    'hiddenInput',
    {
      get ref() {
        return validation.inputRef as never
      },
    },
    'input',
  )
}

/**
 * The group that holds the two inputs, the separator and the trigger, and the element the popup
 * is anchored to. It does the Field's work for the range: it registers the value, marks the Field
 * filled and dirty, validates on blur, and counts the popup as inside, so moving focus into the
 * calendar neither touches nor validates the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Range Picker](https://base-ui.com/react/components/date-range-picker)
 */
export function DateRangePickerControl(props: DateRangePickerControlProps) {
  const instance = usePickerInstance()
  return (
    <>
      {usePart(instance, 'control', props as UsePartProps, 'div')}
      <ValidityInput instance={instance} />
    </>
  )
}

// ---------------------------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------------------------

export interface DateRangePickerInputProps extends Omit<PartProps<DateFieldRootState>, 'children'> {
  /**
   * The segments, or a function of them, as `DateField.Input` takes: `({ segments }) => ...`.
   * Without it, every segment renders in order.
   */
  children?: JSX.Element | ((context: { segments: FieldSegment[] }) => JSX.Element) | undefined
  /**
   * Which end of the range the input edits.
   * @default 'start'
   */
  type?: 'start' | 'end' | undefined
  [attribute: string]: any
}

/**
 * One of the two inputs of the range: a group named "Start date" or "End date" that holds the
 * segments. An end typed before the start is not swapped: the end input is invalid and the Field
 * shows "End date is before start date".
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Range Picker](https://base-ui.com/react/components/date-range-picker)
 */
export function DateRangePickerInput(props: DateRangePickerInputProps) {
  const instance = usePickerInstance()
  const real = useFieldContext()
  // The inputs take the Field's state, but register nothing: the Control does the Field's work.
  const muted = createMutedFieldContext(real)
  const type = () => props.type ?? 'start'
  const select = (which: 'start' | 'end') =>
    useSelect(
      instance,
      (state, options) =>
        getPickerFieldProps(instance, which, [state, options]) as Record<string, unknown>,
    )
  const starts = select('start')
  const ends = select('end')
  const field = follow(() => (type() === 'start' ? starts() : ends()))

  const fieldProps = merge(
    {
      get 'aria-label'() {
        return field['aria-label']
      },
      get 'data-type'() {
        return field['data-type']
      },
    },
    omit(props, 'type', 'children'),
    omit(field, 'aria-label', 'data-type', 'kind'),
    {
      get children() {
        return (
          <>
            <RegisterController type={type()} />
            <DateFieldInput>{props.children}</DateFieldInput>
          </>
        )
      },
    },
  ) as unknown as DateFieldRootImplProps

  return (
    <FieldRootContext value={muted}>
      <LabelableRootContext value={null}>
        <RangeInputField props={fieldProps} kind={getPickerFieldKind(instance)} />
      </LabelableRootContext>
    </FieldRootContext>
  )
}

function RangeInputField(host: {
  props: DateFieldRootImplProps
  kind: 'date' | 'month' | 'year' | 'time'
}) {
  return untrack(() => DateFieldRootImpl(host.props, host.kind))
}

/** Hands the input's controller to the picker, which Clear clears. */
function RegisterController(props: { type: 'start' | 'end' }) {
  const instance = usePickerInstance()
  const segment = useSegmentFieldInstance()
  createEffect(
    () => props.type,
    (which) =>
      pickerApi(instance).registerInput(
        which,
        (segment.api as unknown as SegmentFieldApi).controller,
      ),
  )
  return null
}

// ---------------------------------------------------------------------------------------------
// Separator
// ---------------------------------------------------------------------------------------------

export interface DateRangePickerSeparatorState {}

export interface DateRangePickerSeparatorProps extends PartProps<DateRangePickerSeparatorState> {
  [attribute: string]: any
}

/**
 * The mark between the two inputs ("–"). It is hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Date Range Picker](https://base-ui.com/react/components/date-range-picker)
 */
export function DateRangePickerSeparator(props: DateRangePickerSeparatorProps) {
  return usePart(usePickerInstance(), 'separator', props as UsePartProps, 'span')
}

// ---------------------------------------------------------------------------------------------
// Clear
// ---------------------------------------------------------------------------------------------

export interface DateRangePickerClearState {
  /** Whether no segment has a value. */
  empty: boolean
  /** Whether the picker is disabled. */
  disabled: boolean
}

export interface DateRangePickerClearProps extends PartProps<DateRangePickerClearState> {
  [attribute: string]: any
}

/**
 * Clears both inputs, including a partly typed one. It is out of the tab order: Backspace clears
 * a segment from the keyboard.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Date Range Picker](https://base-ui.com/react/components/date-range-picker)
 */
export function DateRangePickerClear(props: DateRangePickerClearProps) {
  return usePart(usePickerInstance(), 'clear', props as UsePartProps, 'button')
}
