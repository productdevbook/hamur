'use client'

import type * as React from 'react'
import { RangeCalendar as RangeCalendarPrimitive } from '@hamur/ui-react/range-calendar'
import { calendarClassName } from '../styles/calendar.ts'
import { cn } from '../styles/utils.ts'
import { CalendarContent } from './calendar.tsx'

type RangeCalendarProps = RangeCalendarPrimitive.Root.Props &
  Pick<React.ComponentProps<typeof CalendarContent>, 'buttonVariant' | 'showOutsideDays'>

// No shadcn item: the Calendar's markup on the range Root, Base UI's ID as slug (BN-331, question 10).
function RangeCalendar({
  className,
  children,
  buttonVariant,
  showOutsideDays,
  ...props
}: RangeCalendarProps) {
  return (
    <RangeCalendarPrimitive.Root
      data-slot="range-calendar"
      className={cn(calendarClassName, className)}
      {...props}
    >
      {children ?? (
        <CalendarContent
          months={props.visibleMonths}
          buttonVariant={buttonVariant}
          showOutsideDays={showOutsideDays}
          views={props.views !== undefined}
        />
      )}
    </RangeCalendarPrimitive.Root>
  )
}

export { RangeCalendar }
