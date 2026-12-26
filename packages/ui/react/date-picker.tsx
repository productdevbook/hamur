'use client'

import type * as React from 'react'
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-react/date-picker'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import {
  datePickerClearClassName,
  datePickerCloseClassName,
  datePickerControlClassName,
  datePickerInputClassName,
  datePickerPopupClassName,
  datePickerPresetClassName,
  datePickerSegmentClassName,
  datePickerTriggerClassName,
} from '../styles/date-picker.ts'
import { calendarClassName } from '../styles/calendar.ts'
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
function DatePicker({ ...props }: DatePickerPrimitive.Root.Props) {
  return <DatePickerPrimitive.Root {...props} />
}

function DatePickerControl({ className, ...props }: DatePickerPrimitive.Control.Props) {
  return (
    <DatePickerPrimitive.Control
      data-slot="date-picker-control"
      className={cn(datePickerControlClassName, className)}
      {...props}
    />
  )
}

function DatePickerInput({ className, children, ...props }: DatePickerPrimitive.Input.Props) {
  return (
    <DatePickerPrimitive.Input
      data-slot="date-picker-input"
      className={cn(datePickerInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => <DatePickerSegment key={segment.index} segment={segment} />))}
    </DatePickerPrimitive.Input>
  )
}

function DatePickerSegment({ className, ...props }: DatePickerPrimitive.Segment.Props) {
  return (
    <DatePickerPrimitive.Segment
      data-slot="date-picker-segment"
      className={cn(datePickerSegmentClassName, className)}
      {...props}
    />
  )
}

function DatePickerClear({ className, children, ...props }: DatePickerPrimitive.Clear.Props) {
  return (
    <DatePickerPrimitive.Clear
      data-slot="date-picker-clear"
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
    </DatePickerPrimitive.Clear>
  )
}

function DatePickerTrigger({ className, children, ...props }: DatePickerPrimitive.Trigger.Props) {
  return (
    <DatePickerPrimitive.Trigger
      data-slot="date-picker-trigger"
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
    </DatePickerPrimitive.Trigger>
  )
}

function DatePickerPortal({ ...props }: DatePickerPrimitive.Portal.Props) {
  return <DatePickerPrimitive.Portal {...props} />
}

function DatePickerPositioner({
  className,
  align = 'start',
  sideOffset = 4,
  ...props
}: DatePickerPrimitive.Positioner.Props) {
  return (
    <DatePickerPrimitive.Positioner
      data-slot="date-picker-positioner"
      align={align}
      sideOffset={sideOffset}
      className={cn(popoverContentPositionerClassName, className)}
      {...props}
    />
  )
}

function DatePickerPopup({ className, ...props }: DatePickerPrimitive.Popup.Props) {
  return (
    <DatePickerPrimitive.Popup
      data-slot="date-picker-popup"
      className={cn(popoverContentClassName, datePickerPopupClassName, className)}
      {...props}
    />
  )
}

function DatePickerCalendar({
  className,
  children,
  months,
  buttonVariant,
  views,
  showOutsideDays,
  ...props
}: DatePickerPrimitive.Calendar.Props & React.ComponentProps<typeof CalendarContent>) {
  return (
    <DatePickerPrimitive.Calendar
      data-slot="date-picker-calendar"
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
    </DatePickerPrimitive.Calendar>
  )
}

function DatePickerPreset({ className, ...props }: DatePickerPrimitive.Preset.Props) {
  return (
    <DatePickerPrimitive.Preset
      data-slot="date-picker-preset"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        datePickerPresetClassName,
        className,
      )}
      {...props}
    />
  )
}

function DatePickerClose({ className, ...props }: DatePickerPrimitive.Close.Props) {
  return (
    <DatePickerPrimitive.Close
      data-slot="date-picker-close"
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
  DatePicker,
  DatePickerCalendar,
  DatePickerClear,
  DatePickerClose,
  DatePickerControl,
  DatePickerInput,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerSegment,
  DatePickerTrigger,
}
