'use client'

import type * as React from 'react'
import { MonthRangeCalendar as MonthRangeCalendarPrimitive } from '@hamur/ui-react/month-range-calendar'
import { monthCalendarClassName } from '../styles/month-calendar.ts'
import { cn } from '../styles/utils.ts'
import { MonthCalendarContent } from './month-calendar.tsx'

type MonthRangeCalendarProps = MonthRangeCalendarPrimitive.Root.Props &
  Pick<React.ComponentProps<typeof MonthCalendarContent>, 'buttonVariant'>

// No shadcn item: the Month Calendar's markup on the range Root, Base UI's ID as slug.
function MonthRangeCalendar({
  className,
  children,
  buttonVariant,
  ...props
}: MonthRangeCalendarProps) {
  return (
    <MonthRangeCalendarPrimitive.Root
      data-slot="month-range-calendar"
      className={cn(monthCalendarClassName, className)}
      {...props}
    >
      {children ?? (
        <MonthCalendarContent years={props.visibleYears} buttonVariant={buttonVariant} />
      )}
    </MonthRangeCalendarPrimitive.Root>
  )
}

export { MonthRangeCalendar }
