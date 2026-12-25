'use client'
import * as React from 'react'
import { getTimePickerColumns } from '@hamur/ui-dom/time-picker-primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import { usePickerInstance } from '../../internals/picker/picker'
import { TimePickerColumn } from '../column/TimePickerColumn'

const selectColumns = (state: unknown, options: unknown) =>
  getTimePickerColumns(state, options).join(' ')

/**
 * By default, shows hours, minutes, seconds and the day period as needed in field order. Completing the columns fills empty milliseconds with zero or the earliest allowed fraction of that second.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerColumns(
  props: TimePickerColumns.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { children, ...rest } = props
  const instance = usePickerInstance()
  const types = useSelect(instance, selectColumns)
  const content =
    children ??
    types
      .split(' ')
      .map((type) => <TimePickerColumn key={type} type={type as TimePickerColumn.Type} />)
  return usePart(instance, 'columns', { ...rest, children: content } as never, 'div')
}

export interface TimePickerColumnsState {}

export interface TimePickerColumnsProps extends BaseUIComponentProps<
  'div',
  TimePickerColumnsState
> {}

export namespace TimePickerColumns {
  export type State = TimePickerColumnsState
  export type Props = TimePickerColumnsProps
}
