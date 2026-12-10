'use client'

import type * as React from 'react'
import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-react/month-picker'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import {
  monthPickerClearClassName,
  monthPickerCloseClassName,
  monthPickerControlClassName,
  monthPickerInputClassName,
  monthPickerPopupClassName,
  monthPickerPresetClassName,
  monthPickerSegmentClassName,
  monthPickerTriggerClassName,
} from '../styles/month-picker.ts'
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
function MonthPicker({ ...props }: MonthPickerPrimitive.Root.Props) {
  return <MonthPickerPrimitive.Root {...props} />
}

function MonthPickerControl({ className, ...props }: MonthPickerPrimitive.Control.Props) {
  return (
    <MonthPickerPrimitive.Control
      data-slot="month-picker-control"
      className={cn(monthPickerControlClassName, className)}
      {...props}
    />
  )
}

function MonthPickerInput({ className, children, ...props }: MonthPickerPrimitive.Input.Props) {
  return (
    <MonthPickerPrimitive.Input
      data-slot="month-picker-input"
      className={cn(monthPickerInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => <MonthPickerSegment key={segment.index} segment={segment} />))}
    </MonthPickerPrimitive.Input>
  )
}

function MonthPickerSegment({ className, ...props }: MonthPickerPrimitive.Segment.Props) {
  return (
    <MonthPickerPrimitive.Segment
      data-slot="month-picker-segment"
      className={cn(monthPickerSegmentClassName, className)}
      {...props}
    />
  )
}

function MonthPickerClear({ className, children, ...props }: MonthPickerPrimitive.Clear.Props) {
  return (
    <MonthPickerPrimitive.Clear
      data-slot="month-picker-clear"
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
    </MonthPickerPrimitive.Clear>
  )
}

function MonthPickerTrigger({ className, children, ...props }: MonthPickerPrimitive.Trigger.Props) {
  return (
    <MonthPickerPrimitive.Trigger
      data-slot="month-picker-trigger"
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
    </MonthPickerPrimitive.Trigger>
  )
}

function MonthPickerPortal({ ...props }: MonthPickerPrimitive.Portal.Props) {
  return <MonthPickerPrimitive.Portal {...props} />
}

function MonthPickerPositioner({
  className,
  align = 'start',
  sideOffset = 4,
  ...props
}: MonthPickerPrimitive.Positioner.Props) {
  return (
    <MonthPickerPrimitive.Positioner
      data-slot="month-picker-positioner"
      align={align}
      sideOffset={sideOffset}
      className={cn(popoverContentPositionerClassName, className)}
      {...props}
    />
  )
}

function MonthPickerPopup({ className, ...props }: MonthPickerPrimitive.Popup.Props) {
  return (
    <MonthPickerPrimitive.Popup
      data-slot="month-picker-popup"
      className={cn(popoverContentClassName, monthPickerPopupClassName, className)}
      {...props}
    />
  )
}

function MonthPickerCalendar({
  className,
  children,
  years,
  buttonVariant,
  ...props
}: MonthPickerPrimitive.Calendar.Props & React.ComponentProps<typeof MonthCalendarContent>) {
  return (
    <MonthPickerPrimitive.Calendar
      data-slot="month-picker-calendar"
      className={cn(monthCalendarClassName, className)}
      {...props}
    >
      {children ?? <MonthCalendarContent years={years} buttonVariant={buttonVariant} />}
    </MonthPickerPrimitive.Calendar>
  )
}

function MonthPickerPreset({ className, ...props }: MonthPickerPrimitive.Preset.Props) {
  return (
    <MonthPickerPrimitive.Preset
      data-slot="month-picker-preset"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        monthPickerPresetClassName,
        className,
      )}
      {...props}
    />
  )
}

function MonthPickerClose({ className, ...props }: MonthPickerPrimitive.Close.Props) {
  return (
    <MonthPickerPrimitive.Close
      data-slot="month-picker-close"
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
  MonthPicker,
  MonthPickerCalendar,
  MonthPickerClear,
  MonthPickerClose,
  MonthPickerControl,
  MonthPickerInput,
  MonthPickerPopup,
  MonthPickerPortal,
  MonthPickerPositioner,
  MonthPickerPreset,
  MonthPickerSegment,
  MonthPickerTrigger,
}
