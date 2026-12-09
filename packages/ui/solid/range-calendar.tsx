import { omit } from 'solid-js'
import { RangeCalendar as RangeCalendarPrimitive } from '@hamur/ui-solid/range-calendar'
import type { RangeCalendarRootProps } from '@hamur/ui-solid/range-calendar'
import { calendarClassName } from '../styles/calendar.ts'
import { cn } from '../styles/utils.ts'
import { CalendarContent } from './calendar.tsx'

type RangeCalendarProps = RangeCalendarRootProps & {
  buttonVariant?: Parameters<typeof CalendarContent>[0]['buttonVariant']
  showOutsideDays?: boolean
}

// No shadcn item: the Calendar's markup on the range Root, Base UI's ID as slug (BN-331, question 10).
function RangeCalendar(props: RangeCalendarProps) {
  const rest = omit(props, 'class', 'children', 'buttonVariant', 'showOutsideDays')
  return (
    <RangeCalendarPrimitive.Root
      data-slot="range-calendar"
      class={cn(calendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <CalendarContent
          months={props.visibleMonths}
          buttonVariant={props.buttonVariant}
          showOutsideDays={props.showOutsideDays}
          views={props.views !== undefined}
        />
      )}
    </RangeCalendarPrimitive.Root>
  )
}

export { RangeCalendar }
