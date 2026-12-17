import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-solid/time-range-picker'
import type {
  TimePickerSegmentProps,
  TimePickerTriggerProps,
  TimePickerPositionerProps,
  TimePickerPopupProps,
  TimePickerListProps,
  TimePickerOptionProps,
  TimePickerColumnsProps,
  TimePickerColumnProps,
  TimePickerColumnLabelProps,
  TimePickerPresetProps,
} from '@hamur/ui-solid/time-picker'
import type {
  DateRangePickerControlProps,
  DateRangePickerInputProps,
  DateRangePickerSeparatorProps,
  DateRangePickerClearProps,
  DateRangePickerCloseProps,
  DateRangePickerPortalProps,
} from '@hamur/ui-solid/date-range-picker'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import {
  datePickerClearClassName,
  datePickerControlClassName,
  datePickerPresetClassName,
  datePickerSegmentClassName,
  datePickerTriggerClassName,
} from '../styles/date-picker.ts'
import {
  dateRangePickerControlClassName,
  dateRangePickerInputClassName,
  dateRangePickerSeparatorClassName,
} from '../styles/date-range-picker.ts'
import {
  timePickerCloseClassName,
  timePickerColumnClassName,
  timePickerColumnLabelClassName,
  timePickerColumnsClassName,
  timePickerListClassName,
  timePickerOptionClassName,
  timePickerPopupClassName,
} from '../styles/time-picker.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

// No shadcn item: one name per Base UI part (BN-331, question 10).
const TimeRangePicker = TimeRangePickerPrimitive.Root

function TimeRangePickerControl(props: DateRangePickerControlProps) {
  const rest = omit(props, 'class')
  return (
    <TimeRangePickerPrimitive.Control
      data-slot="time-range-picker-control"
      class={cn(datePickerControlClassName, dateRangePickerControlClassName, props.class)}
      {...rest}
    />
  )
}

function TimeRangePickerInput(props: DateRangePickerInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimeRangePickerPrimitive.Input
      data-slot="time-range-picker-input"
      class={cn(dateRangePickerInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <TimeRangePickerSegment segment={segment} />}</For>
        ))}
    </TimeRangePickerPrimitive.Input>
  )
}

function TimeRangePickerSegment(props: TimePickerSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <TimeRangePickerPrimitive.Segment
      data-slot="time-range-picker-segment"
      class={cn(datePickerSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function TimeRangePickerSeparator(props: DateRangePickerSeparatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimeRangePickerPrimitive.Separator
      data-slot="time-range-picker-separator"
      class={cn(dateRangePickerSeparatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? '–'}
    </TimeRangePickerPrimitive.Separator>
  )
}

function TimeRangePickerClear(props: DateRangePickerClearProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimeRangePickerPrimitive.Clear
      data-slot="time-range-picker-clear"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        datePickerClearClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </TimeRangePickerPrimitive.Clear>
  )
}

function TimeRangePickerTrigger(props: TimePickerTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimeRangePickerPrimitive.Trigger
      data-slot="time-range-picker-trigger"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        datePickerTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </SvgIcon>
      )}
    </TimeRangePickerPrimitive.Trigger>
  )
}

function TimeRangePickerPortal(props: DateRangePickerPortalProps) {
  return <TimeRangePickerPrimitive.Portal {...props} />
}

function TimeRangePickerPositioner(props: TimePickerPositionerProps) {
  const rest = omit(props, 'class', 'align', 'sideOffset')
  return (
    <TimeRangePickerPrimitive.Positioner
      data-slot="time-range-picker-positioner"
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cn(popoverContentPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function TimeRangePickerPopup(props: TimePickerPopupProps) {
  const rest = omit(props, 'class')
  return (
    <TimeRangePickerPrimitive.Popup
      data-slot="time-range-picker-popup"
      class={cn(popoverContentClassName, timePickerPopupClassName, props.class)}
      {...rest}
    />
  )
}

function TimeRangePickerList(props: TimePickerListProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimeRangePickerPrimitive.List
      data-slot="time-range-picker-list"
      class={cn(timePickerListClassName, props.class)}
      {...rest}
    >
      {props.children ??
        ((list) => (
          <For each={list.options} keyed={(option) => option.key}>
            {(option) => <TimeRangePickerOption option={option()} />}
          </For>
        ))}
    </TimeRangePickerPrimitive.List>
  )
}

function TimeRangePickerOption(props: TimePickerOptionProps) {
  const rest = omit(props, 'class')
  return (
    <TimeRangePickerPrimitive.Option
      data-slot="time-range-picker-option"
      class={cn(timePickerOptionClassName, props.class)}
      {...rest}
    />
  )
}

function TimeRangePickerColumns(props: TimePickerColumnsProps) {
  const rest = omit(props, 'class')
  return (
    <TimeRangePickerPrimitive.Columns
      data-slot="time-range-picker-columns"
      class={cn(timePickerColumnsClassName, props.class)}
      {...rest}
    />
  )
}

function TimeRangePickerColumn(props: TimePickerColumnProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimeRangePickerPrimitive.Column
      data-slot="time-range-picker-column"
      class={cn(timePickerColumnClassName, props.class)}
      {...rest}
    >
      {props.children ??
        ((list) => (
          <For each={list.options} keyed={(option) => option.key}>
            {(option) => <TimeRangePickerOption option={option()} />}
          </For>
        ))}
    </TimeRangePickerPrimitive.Column>
  )
}

function TimeRangePickerColumnLabel(props: TimePickerColumnLabelProps) {
  const rest = omit(props, 'class')
  return (
    <TimeRangePickerPrimitive.ColumnLabel
      data-slot="time-range-picker-column-label"
      class={cn(timePickerColumnLabelClassName, props.class)}
      {...rest}
    />
  )
}

function TimeRangePickerPreset(props: TimePickerPresetProps) {
  const rest = omit(props, 'class')
  return (
    <TimeRangePickerPrimitive.Preset
      data-slot="time-range-picker-preset"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        datePickerPresetClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function TimeRangePickerClose(props: DateRangePickerCloseProps) {
  const rest = omit(props, 'class')
  return (
    <TimeRangePickerPrimitive.Close
      data-slot="time-range-picker-close"
      class={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        timePickerCloseClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

export {
  TimeRangePicker,
  TimeRangePickerClear,
  TimeRangePickerClose,
  TimeRangePickerColumn,
  TimeRangePickerColumnLabel,
  TimeRangePickerColumns,
  TimeRangePickerControl,
  TimeRangePickerInput,
  TimeRangePickerList,
  TimeRangePickerOption,
  TimeRangePickerPopup,
  TimeRangePickerPortal,
  TimeRangePickerPositioner,
  TimeRangePickerPreset,
  TimeRangePickerSegment,
  TimeRangePickerSeparator,
  TimeRangePickerTrigger,
}
