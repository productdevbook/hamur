'use client'

import type * as React from 'react'
import { WeekPicker as WeekPickerPrimitive } from '@hamur/ui-react/week-picker'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import { weekCalendarClassName } from '../styles/week-calendar.ts'
import {
  weekPickerCloseClassName,
  weekPickerPopupClassName,
  weekPickerTriggerClassName,
  weekPickerValueClassName,
} from '../styles/week-picker.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'
import { WeekCalendarContent } from './week-calendar.tsx'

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

function WeekPicker({ ...props }: WeekPickerPrimitive.Root.Props) {
  return <WeekPickerPrimitive.Root {...props} />
}

function WeekPickerTrigger({ className, children, ...props }: WeekPickerPrimitive.Trigger.Props) {
  return (
    <WeekPickerPrimitive.Trigger
      data-slot="week-picker-trigger"
      className={cn(buttonVariants({ variant: 'outline' }), weekPickerTriggerClassName, className)}
      {...props}
    >
      <SvgIcon>
        <path d="M8 2v4" />
        <path d="M16 2v4" />
        <rect width="18" height="18" x="3" y="4" rx="2" />
        <path d="M3 10h18" />
        <path d="M8 14h.01" />
        <path d="M12 14h.01" />
        <path d="M16 14h.01" />
        <path d="M8 18h.01" />
        <path d="M12 18h.01" />
        <path d="M16 18h.01" />
      </SvgIcon>
      {children ?? <WeekPickerValue />}
    </WeekPickerPrimitive.Trigger>
  )
}

function WeekPickerValue({ className, ...props }: WeekPickerPrimitive.Value.Props) {
  return (
    <WeekPickerPrimitive.Value
      data-slot="week-picker-value"
      className={cn(weekPickerValueClassName, className)}
      {...props}
    />
  )
}

function WeekPickerPortal({ ...props }: WeekPickerPrimitive.Portal.Props) {
  return <WeekPickerPrimitive.Portal {...props} />
}

function WeekPickerPositioner({
  className,
  align = 'start',
  sideOffset = 4,
  ...props
}: WeekPickerPrimitive.Positioner.Props) {
  return (
    <WeekPickerPrimitive.Positioner
      data-slot="week-picker-positioner"
      align={align}
      sideOffset={sideOffset}
      className={cn(popoverContentPositionerClassName, className)}
      {...props}
    />
  )
}

function WeekPickerPopup({ className, ...props }: WeekPickerPrimitive.Popup.Props) {
  return (
    <WeekPickerPrimitive.Popup
      data-slot="week-picker-popup"
      className={cn(popoverContentClassName, weekPickerPopupClassName, className)}
      {...props}
    />
  )
}

function WeekPickerCalendar({ className, children, ...props }: WeekPickerPrimitive.Calendar.Props) {
  return (
    <WeekPickerPrimitive.Calendar
      data-slot="week-picker-calendar"
      className={cn(weekCalendarClassName, className)}
      {...props}
    >
      {children ?? <WeekCalendarContent />}
    </WeekPickerPrimitive.Calendar>
  )
}

function WeekPickerClose({ className, ...props }: WeekPickerPrimitive.Close.Props) {
  return (
    <WeekPickerPrimitive.Close
      data-slot="week-picker-close"
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        weekPickerCloseClassName,
        className,
      )}
      {...props}
    />
  )
}

export {
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerClose,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
  WeekPickerValue,
}
