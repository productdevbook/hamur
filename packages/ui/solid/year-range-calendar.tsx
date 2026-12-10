import { omit } from 'solid-js'
import { YearRangeCalendar as YearRangeCalendarPrimitive } from '@hamur/ui-solid/year-range-calendar'
import type { YearRangeCalendarRootProps } from '@hamur/ui-solid/year-range-calendar'
import { yearCalendarClassName } from '../styles/year-calendar.ts'
import { cn } from '../styles/utils.ts'
import { YearCalendarContent } from './year-calendar.tsx'

type YearRangeCalendarProps = YearRangeCalendarRootProps & Parameters<typeof YearCalendarContent>[0]

// No shadcn item: the Year Calendar's markup on the range Root, Base UI's ID as slug.
function YearRangeCalendar(props: YearRangeCalendarProps) {
  const rest = omit(props, 'class', 'children', 'buttonVariant')
  return (
    <YearRangeCalendarPrimitive.Root
      data-slot="year-range-calendar"
      class={cn(yearCalendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? <YearCalendarContent buttonVariant={props.buttonVariant} />}
    </YearRangeCalendarPrimitive.Root>
  )
}

export { YearRangeCalendar }
