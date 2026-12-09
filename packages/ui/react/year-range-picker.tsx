'use client'

import type * as React from 'react'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-react/year-range-picker'
import {
  yearPickerClearClassName,
  yearPickerCloseClassName,
  yearPickerControlClassName,
  yearPickerPopupClassName,
  yearPickerPresetClassName,
  yearPickerSegmentClassName,
  yearPickerTriggerClassName,
} from '../styles/year-picker.ts'
import {
  yearRangePickerControlClassName,
  yearRangePickerInputClassName,
  yearRangePickerSeparatorClassName,
} from '../styles/year-range-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import { yearCalendarClassName } from '../styles/year-calendar.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'
import { YearCalendarContent } from './year-calendar.tsx'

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

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
function YearRangePicker({ ...props }: YearRangePickerPrimitive.Root.Props) {
  return <YearRangePickerPrimitive.Root {...props} />
}

function YearRangePickerControl({ className, ...props }: YearRangePickerPrimitive.Control.Props) {
  return (
    <YearRangePickerPrimitive.Control
      data-slot="year-range-picker-control"
      className={cn(yearPickerControlClassName, yearRangePickerControlClassName, className)}
      {...props}
    />
  )
}

function YearRangePickerInput({
  className,
  children,
  ...props
}: YearRangePickerPrimitive.Input.Props) {
  return (
    <YearRangePickerPrimitive.Input
      data-slot="year-range-picker-input"
      className={cn(yearRangePickerInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => (
            <YearRangePickerSegment key={segment.index} segment={segment} />
          )))}
    </YearRangePickerPrimitive.Input>
  )
}

function YearRangePickerSegment({ className, ...props }: YearRangePickerPrimitive.Segment.Props) {
  return (
    <YearRangePickerPrimitive.Segment
      data-slot="year-range-picker-segment"
      className={cn(yearPickerSegmentClassName, className)}
      {...props}
    />
  )
}

function YearRangePickerSeparator({
  className,
  children,
  ...props
}: YearRangePickerPrimitive.Separator.Props) {
  return (
    <YearRangePickerPrimitive.Separator
      data-slot="year-range-picker-separator"
      className={cn(yearRangePickerSeparatorClassName, className)}
      {...props}
    >
      {children ?? '–'}
    </YearRangePickerPrimitive.Separator>
  )
}

function YearRangePickerClear({
  className,
  children,
  ...props
}: YearRangePickerPrimitive.Clear.Props) {
  return (
    <YearRangePickerPrimitive.Clear
      data-slot="year-range-picker-clear"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        yearPickerClearClassName,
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
    </YearRangePickerPrimitive.Clear>
  )
}

function YearRangePickerTrigger({
  className,
  children,
  ...props
}: YearRangePickerPrimitive.Trigger.Props) {
  return (
    <YearRangePickerPrimitive.Trigger
      data-slot="year-range-picker-trigger"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        yearPickerTriggerClassName,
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
    </YearRangePickerPrimitive.Trigger>
  )
}

function YearRangePickerPortal({ ...props }: YearRangePickerPrimitive.Portal.Props) {
  return <YearRangePickerPrimitive.Portal {...props} />
}

function YearRangePickerPositioner({
  className,
  align = 'start',
  sideOffset = 4,
  ...props
}: YearRangePickerPrimitive.Positioner.Props) {
  return (
    <YearRangePickerPrimitive.Positioner
      data-slot="year-range-picker-positioner"
      align={align}
      sideOffset={sideOffset}
      className={cn(popoverContentPositionerClassName, className)}
      {...props}
    />
  )
}

function YearRangePickerPopup({ className, ...props }: YearRangePickerPrimitive.Popup.Props) {
  return (
    <YearRangePickerPrimitive.Popup
      data-slot="year-range-picker-popup"
      className={cn(popoverContentClassName, yearPickerPopupClassName, className)}
      {...props}
    />
  )
}

function YearRangePickerCalendar({
  className,
  children,
  buttonVariant,
  ...props
}: YearRangePickerPrimitive.Calendar.Props & React.ComponentProps<typeof YearCalendarContent>) {
  return (
    <YearRangePickerPrimitive.Calendar
      data-slot="year-range-picker-calendar"
      className={cn(yearCalendarClassName, className)}
      {...props}
    >
      {children ?? <YearCalendarContent buttonVariant={buttonVariant} />}
    </YearRangePickerPrimitive.Calendar>
  )
}

function YearRangePickerPreset({ className, ...props }: YearRangePickerPrimitive.Preset.Props) {
  return (
    <YearRangePickerPrimitive.Preset
      data-slot="year-range-picker-preset"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        yearPickerPresetClassName,
        className,
      )}
      {...props}
    />
  )
}

function YearRangePickerClose({ className, ...props }: YearRangePickerPrimitive.Close.Props) {
  return (
    <YearRangePickerPrimitive.Close
      data-slot="year-range-picker-close"
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        yearPickerCloseClassName,
        className,
      )}
      {...props}
    />
  )
}

export {
  YearRangePicker,
  YearRangePickerCalendar,
  YearRangePickerClear,
  YearRangePickerClose,
  YearRangePickerControl,
  YearRangePickerInput,
  YearRangePickerPopup,
  YearRangePickerPortal,
  YearRangePickerPositioner,
  YearRangePickerPreset,
  YearRangePickerSegment,
  YearRangePickerSeparator,
  YearRangePickerTrigger,
}
