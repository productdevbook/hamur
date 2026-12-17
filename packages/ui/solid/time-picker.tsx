import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-solid/time-picker'
import type {
  DateRangePickerCloseProps,
  DateRangePickerPortalProps,
} from '@hamur/ui-solid/date-range-picker'
import type {
  TimePickerControlProps,
  TimePickerInputProps,
  TimePickerSegmentProps,
  TimePickerClearProps,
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
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import {
  datePickerClearClassName,
  datePickerControlClassName,
  datePickerInputClassName,
  datePickerPresetClassName,
  datePickerSegmentClassName,
  datePickerTriggerClassName,
} from '../styles/date-picker.ts'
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
const TimePicker = TimePickerPrimitive.Root

function TimePickerControl(props: TimePickerControlProps) {
  const rest = omit(props, 'class')
  return (
    <TimePickerPrimitive.Control
      data-slot="time-picker-control"
      class={cn(datePickerControlClassName, props.class)}
      {...rest}
    />
  )
}

function TimePickerInput(props: TimePickerInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimePickerPrimitive.Input
      data-slot="time-picker-input"
      class={cn(datePickerInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <TimePickerSegment segment={segment} />}</For>
        ))}
    </TimePickerPrimitive.Input>
  )
}

function TimePickerSegment(props: TimePickerSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <TimePickerPrimitive.Segment
      data-slot="time-picker-segment"
      class={cn(datePickerSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function TimePickerClear(props: TimePickerClearProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimePickerPrimitive.Clear
      data-slot="time-picker-clear"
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
    </TimePickerPrimitive.Clear>
  )
}

function TimePickerTrigger(props: TimePickerTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimePickerPrimitive.Trigger
      data-slot="time-picker-trigger"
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
    </TimePickerPrimitive.Trigger>
  )
}

function TimePickerPortal(props: DateRangePickerPortalProps) {
  return <TimePickerPrimitive.Portal {...props} />
}

function TimePickerPositioner(props: TimePickerPositionerProps) {
  const rest = omit(props, 'class', 'align', 'sideOffset')
  return (
    <TimePickerPrimitive.Positioner
      data-slot="time-picker-positioner"
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cn(popoverContentPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function TimePickerPopup(props: TimePickerPopupProps) {
  const rest = omit(props, 'class')
  return (
    <TimePickerPrimitive.Popup
      data-slot="time-picker-popup"
      class={cn(popoverContentClassName, timePickerPopupClassName, props.class)}
      {...rest}
    />
  )
}

function TimePickerList(props: TimePickerListProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimePickerPrimitive.List
      data-slot="time-picker-list"
      class={cn(timePickerListClassName, props.class)}
      {...rest}
    >
      {props.children ??
        ((list) => (
          <For each={list.options} keyed={(option) => option.key}>
            {(option) => <TimePickerOption option={option()} />}
          </For>
        ))}
    </TimePickerPrimitive.List>
  )
}

function TimePickerOption(props: TimePickerOptionProps) {
  const rest = omit(props, 'class')
  return (
    <TimePickerPrimitive.Option
      data-slot="time-picker-option"
      class={cn(timePickerOptionClassName, props.class)}
      {...rest}
    />
  )
}

function TimePickerColumns(props: TimePickerColumnsProps) {
  const rest = omit(props, 'class')
  return (
    <TimePickerPrimitive.Columns
      data-slot="time-picker-columns"
      class={cn(timePickerColumnsClassName, props.class)}
      {...rest}
    />
  )
}

function TimePickerColumn(props: TimePickerColumnProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimePickerPrimitive.Column
      data-slot="time-picker-column"
      class={cn(timePickerColumnClassName, props.class)}
      {...rest}
    >
      {props.children ??
        ((list) => (
          <For each={list.options} keyed={(option) => option.key}>
            {(option) => <TimePickerOption option={option()} />}
          </For>
        ))}
    </TimePickerPrimitive.Column>
  )
}

function TimePickerColumnLabel(props: TimePickerColumnLabelProps) {
  const rest = omit(props, 'class')
  return (
    <TimePickerPrimitive.ColumnLabel
      data-slot="time-picker-column-label"
      class={cn(timePickerColumnLabelClassName, props.class)}
      {...rest}
    />
  )
}

function TimePickerPreset(props: TimePickerPresetProps) {
  const rest = omit(props, 'class')
  return (
    <TimePickerPrimitive.Preset
      data-slot="time-picker-preset"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        datePickerPresetClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function TimePickerClose(props: DateRangePickerCloseProps) {
  const rest = omit(props, 'class')
  return (
    <TimePickerPrimitive.Close
      data-slot="time-picker-close"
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
  TimePicker,
  TimePickerClear,
  TimePickerClose,
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerControl,
  TimePickerInput,
  TimePickerList,
  TimePickerOption,
  TimePickerPopup,
  TimePickerPortal,
  TimePickerPositioner,
  TimePickerPreset,
  TimePickerSegment,
  TimePickerTrigger,
}
