'use client'

import type * as React from 'react'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-react/date-range-picker'
import { calendarClassName } from '../styles/calendar.ts'
import {
  datePickerClearClassName,
  datePickerCloseClassName,
  datePickerControlClassName,
  datePickerPopupClassName,
  datePickerPresetClassName,
  datePickerSegmentClassName,
  datePickerTriggerClassName,
} from '../styles/date-picker.ts'
import {
  dateRangePickerControlClassName,
  dateRangePickerInputClassName,
  dateRangePickerSeparatorClassName,
} from '../styles/date-range-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'
import { CalendarContent } from './calendar.tsx'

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
function DateRangePicker({ ...props }: DateRangePickerPrimitive.Root.Props) {
  return <DateRangePickerPrimitive.Root {...props} />
}

function DateRangePickerControl({ className, ...props }: DateRangePickerPrimitive.Control.Props) {
  return (
    <DateRangePickerPrimitive.Control
      data-slot="date-range-picker-control"
      className={cn(datePickerControlClassName, dateRangePickerControlClassName, className)}
      {...props}
    />
  )
}

function DateRangePickerInput({
  className,
  children,
  ...props
}: DateRangePickerPrimitive.Input.Props) {
  return (
    <DateRangePickerPrimitive.Input
      data-slot="date-range-picker-input"
      className={cn(dateRangePickerInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => (
            <DateRangePickerSegment key={segment.index} segment={segment} />
          )))}
    </DateRangePickerPrimitive.Input>
  )
}

function DateRangePickerSegment({ className, ...props }: DateRangePickerPrimitive.Segment.Props) {
  return (
    <DateRangePickerPrimitive.Segment
      data-slot="date-range-picker-segment"
      className={cn(datePickerSegmentClassName, className)}
      {...props}
    />
  )
}

function DateRangePickerSeparator({
  className,
  children,
  ...props
}: DateRangePickerPrimitive.Separator.Props) {
  return (
    <DateRangePickerPrimitive.Separator
      data-slot="date-range-picker-separator"
      className={cn(dateRangePickerSeparatorClassName, className)}
      {...props}
    >
      {children ?? '–'}
    </DateRangePickerPrimitive.Separator>
  )
}

function DateRangePickerClear({
  className,
  children,
  ...props
}: DateRangePickerPrimitive.Clear.Props) {
  return (
    <DateRangePickerPrimitive.Clear
      data-slot="date-range-picker-clear"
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
    </DateRangePickerPrimitive.Clear>
  )
}

function DateRangePickerTrigger({
  className,
  children,
  ...props
}: DateRangePickerPrimitive.Trigger.Props) {
  return (
    <DateRangePickerPrimitive.Trigger
      data-slot="date-range-picker-trigger"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        datePickerTriggerClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M8 2v4" />
          <path d="M16 2v4" />
          <rect width="18" height="18" x="3" y="4" rx="2" />
          <path d="M3 10h18" />
        </SvgIcon>
      )}
    </DateRangePickerPrimitive.Trigger>
  )
}

function DateRangePickerPortal({ ...props }: DateRangePickerPrimitive.Portal.Props) {
  return <DateRangePickerPrimitive.Portal {...props} />
}

function DateRangePickerPositioner({
  className,
  align = 'start',
  sideOffset = 4,
  ...props
}: DateRangePickerPrimitive.Positioner.Props) {
  return (
    <DateRangePickerPrimitive.Positioner
      data-slot="date-range-picker-positioner"
      align={align}
      sideOffset={sideOffset}
      className={cn(popoverContentPositionerClassName, className)}
      {...props}
    />
  )
}

function DateRangePickerPopup({ className, ...props }: DateRangePickerPrimitive.Popup.Props) {
  return (
    <DateRangePickerPrimitive.Popup
      data-slot="date-range-picker-popup"
      className={cn(popoverContentClassName, datePickerPopupClassName, className)}
      {...props}
    />
  )
}

function DateRangePickerCalendar({
  className,
  children,
  months,
  buttonVariant,
  views,
  showOutsideDays,
  ...props
}: DateRangePickerPrimitive.Calendar.Props & React.ComponentProps<typeof CalendarContent>) {
  return (
    <DateRangePickerPrimitive.Calendar
      data-slot="date-range-picker-calendar"
      className={cn(calendarClassName, className)}
      {...props}
    >
      {children ?? (
        <CalendarContent
          views={views}
          months={months}
          buttonVariant={buttonVariant}
          showOutsideDays={showOutsideDays}
        />
      )}
    </DateRangePickerPrimitive.Calendar>
  )
}

function DateRangePickerPreset({ className, ...props }: DateRangePickerPrimitive.Preset.Props) {
  return (
    <DateRangePickerPrimitive.Preset
      data-slot="date-range-picker-preset"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        datePickerPresetClassName,
        className,
      )}
      {...props}
    />
  )
}

function DateRangePickerClose({ className, ...props }: DateRangePickerPrimitive.Close.Props) {
  return (
    <DateRangePickerPrimitive.Close
      data-slot="date-range-picker-close"
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        datePickerCloseClassName,
        className,
      )}
      {...props}
    />
  )
}

export {
  DateRangePicker,
  DateRangePickerCalendar,
  DateRangePickerClear,
  DateRangePickerClose,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerPopup,
  DateRangePickerPortal,
  DateRangePickerPositioner,
  DateRangePickerPreset,
  DateRangePickerSegment,
  DateRangePickerSeparator,
  DateRangePickerTrigger,
}
