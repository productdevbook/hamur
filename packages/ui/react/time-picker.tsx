'use client'

import type * as React from 'react'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-react/time-picker'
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
function TimePicker({ ...props }: TimePickerPrimitive.Root.Props) {
  return <TimePickerPrimitive.Root {...props} />
}

function TimePickerControl({ className, ...props }: TimePickerPrimitive.Control.Props) {
  return (
    <TimePickerPrimitive.Control
      data-slot="time-picker-control"
      className={cn(datePickerControlClassName, className)}
      {...props}
    />
  )
}

function TimePickerInput({ className, children, ...props }: TimePickerPrimitive.Input.Props) {
  return (
    <TimePickerPrimitive.Input
      data-slot="time-picker-input"
      className={cn(datePickerInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => <TimePickerSegment key={segment.index} segment={segment} />))}
    </TimePickerPrimitive.Input>
  )
}

function TimePickerSegment({ className, ...props }: TimePickerPrimitive.Segment.Props) {
  return (
    <TimePickerPrimitive.Segment
      data-slot="time-picker-segment"
      className={cn(datePickerSegmentClassName, className)}
      {...props}
    />
  )
}

function TimePickerClear({ className, children, ...props }: TimePickerPrimitive.Clear.Props) {
  return (
    <TimePickerPrimitive.Clear
      data-slot="time-picker-clear"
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
    </TimePickerPrimitive.Clear>
  )
}

function TimePickerTrigger({ className, children, ...props }: TimePickerPrimitive.Trigger.Props) {
  return (
    <TimePickerPrimitive.Trigger
      data-slot="time-picker-trigger"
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
    </TimePickerPrimitive.Trigger>
  )
}

function TimePickerPortal({ ...props }: TimePickerPrimitive.Portal.Props) {
  return <TimePickerPrimitive.Portal {...props} />
}

function TimePickerPositioner({
  className,
  align = 'start',
  sideOffset = 4,
  ...props
}: TimePickerPrimitive.Positioner.Props) {
  return (
    <TimePickerPrimitive.Positioner
      data-slot="time-picker-positioner"
      align={align}
      sideOffset={sideOffset}
      className={cn(popoverContentPositionerClassName, className)}
      {...props}
    />
  )
}

function TimePickerPopup({ className, ...props }: TimePickerPrimitive.Popup.Props) {
  return (
    <TimePickerPrimitive.Popup
      data-slot="time-picker-popup"
      className={cn(popoverContentClassName, timePickerPopupClassName, className)}
      {...props}
    />
  )
}

function TimePickerList({ className, children, ...props }: TimePickerPrimitive.List.Props) {
  return (
    <TimePickerPrimitive.List
      data-slot="time-picker-list"
      className={cn(timePickerListClassName, className)}
      {...props}
    >
      {children ??
        (({ options }) =>
          options.map((option) => <TimePickerOption key={option.key} option={option} />))}
    </TimePickerPrimitive.List>
  )
}

function TimePickerOption({ className, ...props }: TimePickerPrimitive.Option.Props) {
  return (
    <TimePickerPrimitive.Option
      data-slot="time-picker-option"
      className={cn(timePickerOptionClassName, className)}
      {...props}
    />
  )
}

function TimePickerColumns({ className, ...props }: TimePickerPrimitive.Columns.Props) {
  return (
    <TimePickerPrimitive.Columns
      data-slot="time-picker-columns"
      className={cn(timePickerColumnsClassName, className)}
      {...props}
    />
  )
}

function TimePickerColumn({ className, children, ...props }: TimePickerPrimitive.Column.Props) {
  return (
    <TimePickerPrimitive.Column
      data-slot="time-picker-column"
      className={cn(timePickerColumnClassName, className)}
      {...props}
    >
      {children ??
        (({ options }) =>
          options.map((option) => <TimePickerOption key={option.key} option={option} />))}
    </TimePickerPrimitive.Column>
  )
}

function TimePickerColumnLabel({ className, ...props }: TimePickerPrimitive.ColumnLabel.Props) {
  return (
    <TimePickerPrimitive.ColumnLabel
      data-slot="time-picker-column-label"
      className={cn(timePickerColumnLabelClassName, className)}
      {...props}
    />
  )
}

function TimePickerPreset({ className, ...props }: TimePickerPrimitive.Preset.Props) {
  return (
    <TimePickerPrimitive.Preset
      data-slot="time-picker-preset"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        datePickerPresetClassName,
        className,
      )}
      {...props}
    />
  )
}

function TimePickerClose({ className, ...props }: TimePickerPrimitive.Close.Props) {
  return (
    <TimePickerPrimitive.Close
      data-slot="time-picker-close"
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
