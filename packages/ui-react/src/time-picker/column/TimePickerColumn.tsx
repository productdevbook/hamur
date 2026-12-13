'use client'
import * as React from 'react'
import type { TimePickerColumnType } from '@hamur/ui-core'
import { getTimePickerColumnView } from '@hamur/ui-dom/time-picker-primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import { usePickerInstance } from '../../internals/picker/picker'
import { TimePickerOption } from '../option/TimePickerOption'
import type { TimePickerListData } from '../list/TimePickerList'

/**
 * The choices of one segment: a `listbox` named by its unit ("Hours"), with a roving tab stop.
 * Picking an option sets that segment and moves focus to the next Column. Renders only while the
 * field shows the segment, and an Option per value when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerColumn(
  props: TimePickerColumn.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { children, type, step, hideUnavailable, ...rest } = props
  const instance = usePickerInstance()
  const select = React.useMemo(
    () => (state: unknown, options: unknown) =>
      getTimePickerColumnView(state, options, type, { step, hideUnavailable }),
    [type, step, hideUnavailable],
  )
  const view = useSelect(instance, select)
  const content =
    typeof children === 'function'
      ? children(view)
      : (children ??
        view.options.map((option) => <TimePickerOption key={option.key} option={option} />))
  return usePart(
    instance,
    'column',
    { ...rest, type, step, hideUnavailable, children: content } as never,
    'div',
  )
}

export interface TimePickerColumnState {
  /**
   * The segment the column lists.
   */
  type: TimePickerColumnType
}

export interface TimePickerColumnProps extends Omit<
  BaseUIComponentProps<'div', TimePickerColumnState>,
  'children'
> {
  /**
   * The segment the column lists.
   */
  type: TimePickerColumnType
  /**
   * The step between values. The segment's arrow-key increment by default (from the Root's `step`).
   */
  step?: number | undefined
  /**
   * Whether values that cannot be chosen are left out instead of shown unavailable.
   * @default false
   */
  hideUnavailable?: boolean | undefined
  /**
   * The options to render. A function is called with the options.
   */
  children?: React.ReactNode | ((column: TimePickerListData) => React.ReactNode)
}

export namespace TimePickerColumn {
  export type State = TimePickerColumnState
  export type Props = TimePickerColumnProps
  export type Type = TimePickerColumnType
}
