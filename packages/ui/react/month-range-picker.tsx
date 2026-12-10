'use client'

import type * as React from 'react'
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-react/month-range-picker'
import {
  monthPickerClearClassName,
  monthPickerCloseClassName,
  monthPickerControlClassName,
  monthPickerPopupClassName,
  monthPickerPresetClassName,
  monthPickerSegmentClassName,
  monthPickerTriggerClassName,
} from '../styles/month-picker.ts'
import {
  monthRangePickerControlClassName,
  monthRangePickerInputClassName,
  monthRangePickerSeparatorClassName,
} from '../styles/month-range-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import { monthCalendarClassName } from '../styles/month-calendar.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'
import { MonthCalendarContent } from './month-calendar.tsx'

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
function MonthRangePicker({ ...props }: MonthRangePickerPrimitive.Root.Props) {
  return <MonthRangePickerPrimitive.Root {...props} />
}

function MonthRangePickerControl({ className, ...props }: MonthRangePickerPrimitive.Control.Props) {
  return (
    <MonthRangePickerPrimitive.Control
      data-slot="month-range-picker-control"
      className={cn(monthPickerControlClassName, monthRangePickerControlClassName, className)}
      {...props}
    />
  )
}

function MonthRangePickerInput({
  className,
  children,
  ...props
}: MonthRangePickerPrimitive.Input.Props) {
  return (
    <MonthRangePickerPrimitive.Input
      data-slot="month-range-picker-input"
      className={cn(monthRangePickerInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => (
            <MonthRangePickerSegment key={segment.index} segment={segment} />
          )))}
    </MonthRangePickerPrimitive.Input>
  )
}

function MonthRangePickerSegment({ className, ...props }: MonthRangePickerPrimitive.Segment.Props) {
  return (
    <MonthRangePickerPrimitive.Segment
      data-slot="month-range-picker-segment"
      className={cn(monthPickerSegmentClassName, className)}
      {...props}
    />
  )
}

function MonthRangePickerSeparator({
  className,
  children,
  ...props
}: MonthRangePickerPrimitive.Separator.Props) {
  return (
    <MonthRangePickerPrimitive.Separator
      data-slot="month-range-picker-separator"
      className={cn(monthRangePickerSeparatorClassName, className)}
      {...props}
    >
      {children ?? '–'}
    </MonthRangePickerPrimitive.Separator>
  )
}

function MonthRangePickerClear({
  className,
  children,
  ...props
}: MonthRangePickerPrimitive.Clear.Props) {
  return (
    <MonthRangePickerPrimitive.Clear
      data-slot="month-range-picker-clear"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        monthPickerClearClassName,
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
    </MonthRangePickerPrimitive.Clear>
  )
}

function MonthRangePickerTrigger({
  className,
  children,
  ...props
}: MonthRangePickerPrimitive.Trigger.Props) {
  return (
    <MonthRangePickerPrimitive.Trigger
      data-slot="month-range-picker-trigger"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        monthPickerTriggerClassName,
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
    </MonthRangePickerPrimitive.Trigger>
  )
}

function MonthRangePickerPortal({ ...props }: MonthRangePickerPrimitive.Portal.Props) {
  return <MonthRangePickerPrimitive.Portal {...props} />
}

function MonthRangePickerPositioner({
  className,
  align = 'start',
  sideOffset = 4,
  ...props
}: MonthRangePickerPrimitive.Positioner.Props) {
  return (
    <MonthRangePickerPrimitive.Positioner
      data-slot="month-range-picker-positioner"
      align={align}
      sideOffset={sideOffset}
      className={cn(popoverContentPositionerClassName, className)}
      {...props}
    />
  )
}

function MonthRangePickerPopup({ className, ...props }: MonthRangePickerPrimitive.Popup.Props) {
  return (
    <MonthRangePickerPrimitive.Popup
      data-slot="month-range-picker-popup"
      className={cn(popoverContentClassName, monthPickerPopupClassName, className)}
      {...props}
    />
  )
}

function MonthRangePickerCalendar({
  className,
  children,
  years,
  buttonVariant,
  ...props
}: MonthRangePickerPrimitive.Calendar.Props & React.ComponentProps<typeof MonthCalendarContent>) {
  return (
    <MonthRangePickerPrimitive.Calendar
      data-slot="month-range-picker-calendar"
      className={cn(monthCalendarClassName, className)}
      {...props}
    >
      {children ?? <MonthCalendarContent years={years} buttonVariant={buttonVariant} />}
    </MonthRangePickerPrimitive.Calendar>
  )
}

function MonthRangePickerPreset({ className, ...props }: MonthRangePickerPrimitive.Preset.Props) {
  return (
    <MonthRangePickerPrimitive.Preset
      data-slot="month-range-picker-preset"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        monthPickerPresetClassName,
        className,
      )}
      {...props}
    />
  )
}

function MonthRangePickerClose({ className, ...props }: MonthRangePickerPrimitive.Close.Props) {
  return (
    <MonthRangePickerPrimitive.Close
      data-slot="month-range-picker-close"
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        monthPickerCloseClassName,
        className,
      )}
      {...props}
    />
  )
}

export {
  MonthRangePicker,
  MonthRangePickerCalendar,
  MonthRangePickerClear,
  MonthRangePickerClose,
  MonthRangePickerControl,
  MonthRangePickerInput,
  MonthRangePickerPopup,
  MonthRangePickerPortal,
  MonthRangePickerPositioner,
  MonthRangePickerPreset,
  MonthRangePickerSegment,
  MonthRangePickerSeparator,
  MonthRangePickerTrigger,
}
