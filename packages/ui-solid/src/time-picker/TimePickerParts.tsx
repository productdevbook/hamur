import { For, createComponent, createMemo, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TimePickerColumnType } from '@hamur/ui-core'
import {
  getTimePickerColumnLabel,
  getTimePickerColumnView,
  getTimePickerColumns,
  getTimePickerListView,
} from '@hamur/ui-dom/time-picker-primitive'
import type {
  TimePickerListboxView,
  TimePickerOptionView,
} from '@hamur/ui-dom/time-picker-primitive'
import type { PartProps } from '../internals/Element'
import { usePickerInstance } from '../internals/picker'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

const listSignal = (state: unknown, options: unknown) => getTimePickerListView(state, options)
const columnSignal = {
  hour: (state: unknown, options: unknown) => getTimePickerColumnView(state, options, 'hour'),
  minute: (state: unknown, options: unknown) => getTimePickerColumnView(state, options, 'minute'),
  second: (state: unknown, options: unknown) => getTimePickerColumnView(state, options, 'second'),
  dayPeriod: (state: unknown, options: unknown) =>
    getTimePickerColumnView(state, options, 'dayPeriod'),
}
const columnsSignal = (state: unknown, options: unknown) =>
  getTimePickerColumns(state, options).join(' ')

function options(view: () => TimePickerListboxView) {
  return createComponent(For, {
    get each() {
      return view().options
    },
    keyed: (option: TimePickerOptionView) => option.key,
    children: (option: () => TimePickerOptionView) =>
      createComponent(TimePickerOption, {
        get option() {
          return option()
        },
      }),
  })
}

function content(children: unknown, view: () => TimePickerListboxView): JSX.Element {
  if (typeof children === 'function') {
    return (children as (list: TimePickerListboxView) => JSX.Element)({
      get options() {
        return view().options
      },
      get empty() {
        return view().empty
      },
    })
  }
  return (children as JSX.Element) ?? options(view)
}

// ---------------------------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------------------------

export interface TimePickerListState {
  /** Whether no time can be chosen. */
  empty: boolean
}

export type TimePickerListData = TimePickerListboxView

export interface TimePickerListProps
  extends
    Omit<PartProps<TimePickerListState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
  /** The options to render. A function is called with the options and whether the list is empty. */
  children?: JSX.Element | ((list: TimePickerListData) => JSX.Element)
}

/**
 * The times to choose from: a `listbox` named "Times" that holds the roving tab stop. Renders an
 * Option per time when it has no children, and calls a function child with the options.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerList(props: TimePickerListProps): JSX.Element {
  const instance = usePickerInstance()
  const signal = useSelect(instance, listSignal)
  const view = createMemo(() => {
    signal()
    return getTimePickerListView(instance.state, instance.options, {
      step: props.step,
      hideUnavailable: props.hideUnavailable,
    })
  })
  return usePart(
    instance,
    'list',
    merge(omit(props, 'children'), {
      get children() {
        return content(props.children, view)
      },
    }) as UsePartProps,
    'div',
  )
}

// ---------------------------------------------------------------------------------------------
// Option
// ---------------------------------------------------------------------------------------------

export interface TimePickerOptionState {
  /** Whether the option is the value, or the field's part. */
  selected: boolean
  /** Whether the option holds the tab stop. */
  highlighted: boolean
  /** Whether the option cannot be chosen. */
  unavailable: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface TimePickerOptionProps
  extends
    PartProps<TimePickerOptionState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /** The option to render, from the `List` or `Column` children function. */
  option: TimePickerOptionView
}

/**
 * One choice of the List or of a Column: an `option`, selected when it is the value (the List) or
 * the field's part (a Column). Renders the option's label when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerOption(props: TimePickerOptionProps): JSX.Element {
  return usePart(
    usePickerInstance(),
    'option',
    merge(omit(props, 'children'), {
      get key() {
        return props.option.key
      },
      get children() {
        return props.children ?? props.option.label
      },
    }) as UsePartProps,
    'div',
  )
}

// ---------------------------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------------------------

export interface TimePickerColumnsState {}

export interface TimePickerColumnsProps
  extends
    PartProps<TimePickerColumnsState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

/**
 * The group of Columns, one per segment of the field, named like the popup. Renders a Column for
 * each segment the field shows, in its order, when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerColumns(props: TimePickerColumnsProps): JSX.Element {
  const instance = usePickerInstance()
  const types = useSelect(instance, columnsSignal)
  return usePart(
    instance,
    'columns',
    merge(omit(props, 'children'), {
      get children() {
        return (
          props.children ??
          createComponent(For, {
            get each() {
              return types().split(' ').filter(Boolean)
            },
            keyed: (type: string) => type,
            children: (type: () => string) =>
              createComponent(TimePickerColumn, {
                get type() {
                  return type() as TimePickerColumnType
                },
              }),
          })
        )
      },
    }) as UsePartProps,
    'div',
  )
}

// ---------------------------------------------------------------------------------------------
// Column
// ---------------------------------------------------------------------------------------------

export interface TimePickerColumnState {
  /** The segment the column lists. */
  type: TimePickerColumnType
}

export interface TimePickerColumnProps
  extends
    Omit<PartProps<TimePickerColumnState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /** The segment the column lists. */
  type: TimePickerColumnType
  /** The step between values. The segment's arrow-key increment by default (from the Root's `step`). */
  step?: number | undefined
  /**
   * Whether values that cannot be chosen are left out instead of shown unavailable.
   * @default false
   */
  hideUnavailable?: boolean | undefined
  /** The options to render. A function is called with the options. */
  children?: JSX.Element | ((column: TimePickerListData) => JSX.Element)
}

/**
 * The choices of one segment: a `listbox` named by its unit ("Hours"), with a roving tab stop.
 * Picking an option sets that segment and moves focus to the next Column. Renders only while the
 * field shows the segment, and an Option per value when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerColumn(props: TimePickerColumnProps): JSX.Element {
  const instance = usePickerInstance()
  const signal = useSelect(
    instance,
    untrack(() => columnSignal[props.type]),
  )
  const view = createMemo(() => {
    signal()
    return getTimePickerColumnView(instance.state, instance.options, props.type, {
      step: props.step,
      hideUnavailable: props.hideUnavailable,
    })
  })
  return usePart(
    instance,
    'column',
    merge(omit(props, 'children'), {
      get children() {
        return content(props.children, view)
      },
    }) as UsePartProps,
    'div',
  )
}

// ---------------------------------------------------------------------------------------------
// ColumnLabel
// ---------------------------------------------------------------------------------------------

export interface TimePickerColumnLabelState {
  /** The column the label names. */
  type: TimePickerColumnType
}

export interface TimePickerColumnLabelProps
  extends
    PartProps<TimePickerColumnLabelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /** The column the label names. */
  type: TimePickerColumnType
  children?: JSX.Element
}

/**
 * The visible heading of a Column. It is hidden from assistive technology, which hears the
 * Column's own name. Renders the column's name ("Hours") when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerColumnLabel(props: TimePickerColumnLabelProps): JSX.Element {
  const instance = usePickerInstance()
  const signal = useSelect(instance, listSignal)
  const label = createMemo(() => {
    signal()
    return getTimePickerColumnLabel(instance.state, instance.options, props.type)
  })
  return usePart(
    instance,
    'columnLabel',
    merge(omit(props, 'children'), {
      get children() {
        return props.children ?? label()
      },
    }) as UsePartProps,
    'div',
  )
}
