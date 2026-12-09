import { omit } from 'solid-js'
import { MonthRangeCalendar as MonthRangeCalendarPrimitive } from '@hamur/ui-solid/month-range-calendar'
import type { MonthRangeCalendarRootProps } from '@hamur/ui-solid/month-range-calendar'
import { monthCalendarClassName } from '../styles/month-calendar.ts'
import { cn } from '../styles/utils.ts'
import { MonthCalendarContent } from './month-calendar.tsx'

type MonthRangeCalendarProps = MonthRangeCalendarRootProps & {
  buttonVariant?: Parameters<typeof MonthCalendarContent>[0]['buttonVariant']
}

// No shadcn item: the Month Calendar's markup on the range Root, Base UI's ID as slug.
function MonthRangeCalendar(props: MonthRangeCalendarProps) {
  const rest = omit(props, 'class', 'children', 'buttonVariant')
  return (
    <MonthRangeCalendarPrimitive.Root
      data-slot="month-range-calendar"
      class={cn(monthCalendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <MonthCalendarContent years={props.visibleYears} buttonVariant={props.buttonVariant} />
      )}
    </MonthRangeCalendarPrimitive.Root>
  )
}

export { MonthRangeCalendar }
