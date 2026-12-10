import * as React from 'react'
import * as WeekPickerModule from '@base-ui/react/week-picker'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { screen } from '@mui/internal-test-utils'
import {
  LABEL,
  TODAY,
  WeekCalendar,
  WeekGrid,
  ported as calendarPorted,
  weekRange,
} from '../week-calendar/fixtures'

export const WeekPicker = (WeekPickerModule as Record<string, any>).WeekPicker
export const ported = calendarPorted && WeekPicker != null

export function valueText(start: string, end: string, number: number, locale = 'en-US') {
  return `Week ${number}, ${weekRange(start, end, { locale, month: 'short' })}`
}

export interface PickerProps {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  valueProps?: Record<string, any>
  popupProps?: Record<string, any>
  fieldProps?: Record<string, any>
  valueChildren?: (week: any) => any
  field?: boolean
}

export function Picker(props: PickerProps) {
  const {
    rootProps = {},
    triggerProps = {},
    valueProps = {},
    popupProps = {},
    fieldProps = {},
    valueChildren,
    field = true,
  } = props
  const picker = (
    <WeekPicker.Root locale="en-US" today={TODAY} {...rootProps}>
      <WeekPicker.Trigger data-testid="trigger" {...triggerProps}>
        {valueChildren ? (
          <WeekPicker.Value data-testid="value" {...valueProps}>
            {valueChildren}
          </WeekPicker.Value>
        ) : (
          <WeekPicker.Value data-testid="value" {...valueProps} />
        )}
      </WeekPicker.Trigger>
      <WeekPicker.Portal>
        <WeekPicker.Positioner>
          <WeekPicker.Popup data-testid="popup" {...popupProps}>
            <WeekPicker.Calendar>
              <WeekCalendar.PrevButton />
              <WeekCalendar.Heading data-testid="heading" />
              <WeekCalendar.NextButton />
              <WeekGrid />
            </WeekPicker.Calendar>
            <WeekPicker.Close data-testid="close">Close</WeekPicker.Close>
          </WeekPicker.Popup>
        </WeekPicker.Positioner>
      </WeekPicker.Portal>
    </WeekPicker.Root>
  )
  return (
    <div>
      {field ? (
        <Field.Root data-testid="field" {...fieldProps}>
          <Field.Label data-testid="label">{LABEL}</Field.Label>
          {picker}
          <Field.Error match="valueMissing" data-testid="error">
            Choose a week
          </Field.Error>
        </Field.Root>
      ) : (
        picker
      )}
      <button type="button" data-testid="outside">
        outside
      </button>
    </div>
  )
}

export function PickerForm(props: PickerProps) {
  return (
    <Form data-testid="form" onSubmit={(event) => event.preventDefault()}>
      <Picker {...props} />
      <button type="submit" data-testid="submit">
        Submit
      </button>
      <button type="reset" data-testid="reset">
        Reset
      </button>
    </Form>
  )
}

export const trigger = () => screen.getByTestId('trigger')
export const value = () => screen.getByTestId('value')
export const dialog = () => screen.queryByRole('dialog')
export const field = () => screen.getByTestId('field')
