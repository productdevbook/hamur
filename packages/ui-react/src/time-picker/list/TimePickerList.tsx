'use client'
import * as React from 'react'
import { getTimePickerListView } from '@hamur/ui-dom/time-picker-primitive'
import type { TimePickerOptionView } from '@hamur/ui-dom/time-picker-primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import { usePickerInstance } from '../../internals/picker/picker'
import { TimePickerOption } from '../option/TimePickerOption'

/**
 * The times to choose from: a `listbox` named "Times" that holds the roving tab stop. Renders an
 * Option per time when it has no children, and calls a function child with the options.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerList(props: TimePickerList.Props & React.RefAttributes<HTMLDivElement>) {
  const { children, step, hideUnavailable, ...rest } = props
  const instance = usePickerInstance()
  const select = React.useMemo(
    () => (state: unknown, options: unknown) =>
      getTimePickerListView(state, options, { step, hideUnavailable }),
    [step, hideUnavailable],
  )
  const view = useSelect(instance, select)
  const content =
    typeof children === 'function'
      ? children(view)
      : (children ??
        view.options.map((option) => <TimePickerOption key={option.key} option={option} />))
  return usePart(
    instance,
    'list',
    { ...rest, step, hideUnavailable, children: content } as never,
    'div',
  )
}

export interface TimePickerListState {
  /**
   * Whether no time can be chosen.
   */
  empty: boolean
}

export interface TimePickerListData {
  /**
   * The options to render.
   */
  options: TimePickerOptionView[]
  /**
   * Whether no time can be chosen.
   */
  empty: boolean
}

export interface TimePickerListProps extends Omit<
  BaseUIComponentProps<'div', TimePickerListState>,
  'children'
> {
  /**
   * The step between times, in seconds, counted from `min` (else midnight).
   * @default 1800
   */
  step?: number | undefined
  /**
   * Whether times that cannot be chosen are left out instead of shown unavailable.
   * @default false
   */
  hideUnavailable?: boolean | undefined
  /**
   * The options to render. A function is called with the options and whether the list is empty.
   */
  children?: React.ReactNode | ((list: TimePickerListData) => React.ReactNode)
}

export namespace TimePickerList {
  export type State = TimePickerListState
  export type Props = TimePickerListProps
  export type Data = TimePickerListData
}
