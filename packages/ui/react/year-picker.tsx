'use client'

import type * as React from 'react'
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-react/year-picker'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import {
  yearPickerClearClassName,
  yearPickerCloseClassName,
  yearPickerControlClassName,
  yearPickerInputClassName,
  yearPickerPopupClassName,
  yearPickerPresetClassName,
  yearPickerSegmentClassName,
  yearPickerTriggerClassName,
} from '../styles/year-picker.ts'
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
function YearPicker({ ...props }: YearPickerPrimitive.Root.Props) {
  return <YearPickerPrimitive.Root {...props} />
}

function YearPickerControl({ className, ...props }: YearPickerPrimitive.Control.Props) {
  return (
    <YearPickerPrimitive.Control
      data-slot="year-picker-control"
      className={cn(yearPickerControlClassName, className)}
      {...props}
    />
  )
}

function YearPickerInput({ className, children, ...props }: YearPickerPrimitive.Input.Props) {
  return (
    <YearPickerPrimitive.Input
      data-slot="year-picker-input"
      className={cn(yearPickerInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => <YearPickerSegment key={segment.index} segment={segment} />))}
    </YearPickerPrimitive.Input>
  )
}

function YearPickerSegment({ className, ...props }: YearPickerPrimitive.Segment.Props) {
  return (
    <YearPickerPrimitive.Segment
      data-slot="year-picker-segment"
      className={cn(yearPickerSegmentClassName, className)}
      {...props}
    />
  )
}

function YearPickerClear({ className, children, ...props }: YearPickerPrimitive.Clear.Props) {
  return (
    <YearPickerPrimitive.Clear
      data-slot="year-picker-clear"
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
    </YearPickerPrimitive.Clear>
  )
}

function YearPickerTrigger({ className, children, ...props }: YearPickerPrimitive.Trigger.Props) {
  return (
    <YearPickerPrimitive.Trigger
      data-slot="year-picker-trigger"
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
    </YearPickerPrimitive.Trigger>
  )
}

function YearPickerPortal({ ...props }: YearPickerPrimitive.Portal.Props) {
  return <YearPickerPrimitive.Portal {...props} />
}

function YearPickerPositioner({
  className,
  align = 'start',
  sideOffset = 4,
  ...props
}: YearPickerPrimitive.Positioner.Props) {
  return (
    <YearPickerPrimitive.Positioner
      data-slot="year-picker-positioner"
      align={align}
      sideOffset={sideOffset}
      className={cn(popoverContentPositionerClassName, className)}
      {...props}
    />
  )
}

function YearPickerPopup({ className, ...props }: YearPickerPrimitive.Popup.Props) {
  return (
    <YearPickerPrimitive.Popup
      data-slot="year-picker-popup"
      className={cn(popoverContentClassName, yearPickerPopupClassName, className)}
      {...props}
    />
  )
}

function YearPickerCalendar({
  className,
  children,
  buttonVariant,
  ...props
}: YearPickerPrimitive.Calendar.Props & React.ComponentProps<typeof YearCalendarContent>) {
  return (
    <YearPickerPrimitive.Calendar
      data-slot="year-picker-calendar"
      className={cn(yearCalendarClassName, className)}
      {...props}
    >
      {children ?? <YearCalendarContent buttonVariant={buttonVariant} />}
    </YearPickerPrimitive.Calendar>
  )
}

function YearPickerPreset({ className, ...props }: YearPickerPrimitive.Preset.Props) {
  return (
    <YearPickerPrimitive.Preset
      data-slot="year-picker-preset"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        yearPickerPresetClassName,
        className,
      )}
      {...props}
    />
  )
}

function YearPickerClose({ className, ...props }: YearPickerPrimitive.Close.Props) {
  return (
    <YearPickerPrimitive.Close
      data-slot="year-picker-close"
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
  YearPicker,
  YearPickerCalendar,
  YearPickerClear,
  YearPickerClose,
  YearPickerControl,
  YearPickerInput,
  YearPickerPopup,
  YearPickerPortal,
  YearPickerPositioner,
  YearPickerPreset,
  YearPickerSegment,
  YearPickerTrigger,
}
