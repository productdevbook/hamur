'use client'

import type * as React from 'react'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-react/time-range-picker'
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
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

// No shadcn item: one name per Base UI part (BN-331, question 10).
function TimeRangePicker({ ...props }: TimeRangePickerPrimitive.Root.Props) {
  return <TimeRangePickerPrimitive.Root {...props} />
}

function TimeRangePickerControl({ className, ...props }: TimeRangePickerPrimitive.Control.Props) {
  return (
    <TimeRangePickerPrimitive.Control
      data-slot="time-range-picker-control"
      className={cn(datePickerControlClassName, dateRangePickerControlClassName, className)}
      {...props}
    />
  )
}

function TimeRangePickerInput({
  className,
  children,
  ...props
}: TimeRangePickerPrimitive.Input.Props) {
  return (
    <TimeRangePickerPrimitive.Input
      data-slot="time-range-picker-input"
      className={cn(dateRangePickerInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => (
            <TimeRangePickerSegment key={segment.index} segment={segment} />
          )))}
    </TimeRangePickerPrimitive.Input>
  )
}

function TimeRangePickerSegment({ className, ...props }: TimeRangePickerPrimitive.Segment.Props) {
  return (
    <TimeRangePickerPrimitive.Segment
      data-slot="time-range-picker-segment"
      className={cn(datePickerSegmentClassName, className)}
      {...props}
    />
  )
}

function TimeRangePickerSeparator({
  className,
  children,
  ...props
}: TimeRangePickerPrimitive.Separator.Props) {
  return (
    <TimeRangePickerPrimitive.Separator
      data-slot="time-range-picker-separator"
      className={cn(dateRangePickerSeparatorClassName, className)}
      {...props}
    >
      {children ?? '–'}
    </TimeRangePickerPrimitive.Separator>
  )
}

function TimeRangePickerClear({
  className,
  children,
  ...props
}: TimeRangePickerPrimitive.Clear.Props) {
  return (
    <TimeRangePickerPrimitive.Clear
      data-slot="time-range-picker-clear"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        datePickerClearClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </TimeRangePickerPrimitive.Clear>
  )
}

function TimeRangePickerTrigger({
  className,
  children,
  ...props
}: TimeRangePickerPrimitive.Trigger.Props) {
  return (
    <TimeRangePickerPrimitive.Trigger
      data-slot="time-range-picker-trigger"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        datePickerTriggerClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </SvgIcon>
      )}
    </TimeRangePickerPrimitive.Trigger>
  )
}

function TimeRangePickerPortal({ ...props }: TimeRangePickerPrimitive.Portal.Props) {
  return <TimeRangePickerPrimitive.Portal {...props} />
}

function TimeRangePickerPositioner({
  className,
  align = 'start',
  sideOffset = 4,
  ...props
}: TimeRangePickerPrimitive.Positioner.Props) {
  return (
    <TimeRangePickerPrimitive.Positioner
      data-slot="time-range-picker-positioner"
      align={align}
      sideOffset={sideOffset}
      className={cn(popoverContentPositionerClassName, className)}
      {...props}
    />
  )
}

function TimeRangePickerPopup({ className, ...props }: TimeRangePickerPrimitive.Popup.Props) {
  return (
    <TimeRangePickerPrimitive.Popup
      data-slot="time-range-picker-popup"
      className={cn(popoverContentClassName, timePickerPopupClassName, className)}
      {...props}
    />
  )
}

function TimeRangePickerList({
  className,
  children,
  ...props
}: TimeRangePickerPrimitive.List.Props) {
  return (
    <TimeRangePickerPrimitive.List
      data-slot="time-range-picker-list"
      className={cn(timePickerListClassName, className)}
      {...props}
    >
      {children ??
        (({ options }) =>
          options.map((option) => <TimeRangePickerOption key={option.key} option={option} />))}
    </TimeRangePickerPrimitive.List>
  )
}

function TimeRangePickerOption({ className, ...props }: TimeRangePickerPrimitive.Option.Props) {
  return (
    <TimeRangePickerPrimitive.Option
      data-slot="time-range-picker-option"
      className={cn(timePickerOptionClassName, className)}
      {...props}
    />
  )
}

function TimeRangePickerColumns({ className, ...props }: TimeRangePickerPrimitive.Columns.Props) {
  return (
    <TimeRangePickerPrimitive.Columns
      data-slot="time-range-picker-columns"
      className={cn(timePickerColumnsClassName, className)}
      {...props}
    />
  )
}

function TimeRangePickerColumn({
  className,
  children,
  ...props
}: TimeRangePickerPrimitive.Column.Props) {
  return (
    <TimeRangePickerPrimitive.Column
      data-slot="time-range-picker-column"
      className={cn(timePickerColumnClassName, className)}
      {...props}
    >
      {children ??
        (({ options }) =>
          options.map((option) => <TimeRangePickerOption key={option.key} option={option} />))}
    </TimeRangePickerPrimitive.Column>
  )
}

function TimeRangePickerColumnLabel({
  className,
  ...props
}: TimeRangePickerPrimitive.ColumnLabel.Props) {
  return (
    <TimeRangePickerPrimitive.ColumnLabel
      data-slot="time-range-picker-column-label"
      className={cn(timePickerColumnLabelClassName, className)}
      {...props}
    />
  )
}

function TimeRangePickerPreset({ className, ...props }: TimeRangePickerPrimitive.Preset.Props) {
  return (
    <TimeRangePickerPrimitive.Preset
      data-slot="time-range-picker-preset"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        datePickerPresetClassName,
        className,
      )}
      {...props}
    />
  )
}

function TimeRangePickerClose({ className, ...props }: TimeRangePickerPrimitive.Close.Props) {
  return (
    <TimeRangePickerPrimitive.Close
      data-slot="time-range-picker-close"
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        timePickerCloseClassName,
        className,
      )}
      {...props}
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
