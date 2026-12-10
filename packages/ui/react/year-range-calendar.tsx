'use client'

import type * as React from 'react'
import { YearRangeCalendar as YearRangeCalendarPrimitive } from '@hamur/ui-react/year-range-calendar'
import { yearCalendarClassName } from '../styles/year-calendar.ts'
import { cn } from '../styles/utils.ts'
import { YearCalendarContent } from './year-calendar.tsx'

type YearRangeCalendarProps = YearRangeCalendarPrimitive.Root.Props &
  React.ComponentProps<typeof YearCalendarContent>

// No shadcn item: the Year Calendar's markup on the range Root, Base UI's ID as slug.
function YearRangeCalendar({
  className,
  children,
  buttonVariant,
  ...props
}: YearRangeCalendarProps) {
  return (
    <YearRangeCalendarPrimitive.Root
      data-slot="year-range-calendar"
      className={cn(yearCalendarClassName, className)}
      {...props}
    >
      {children ?? <YearCalendarContent buttonVariant={buttonVariant} />}
    </YearRangeCalendarPrimitive.Root>
  )
}

export { YearRangeCalendar }
