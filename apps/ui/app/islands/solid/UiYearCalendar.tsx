import { YearCalendar } from '@hamur/ui/solid/year-calendar'

export default function YearCalendarDemo() {
  return (
    <YearCalendar
      aria-label="Graduation year"
      today="2026-11-07"
      locale="en-US"
      class="rounded-lg border"
    />
  )
}
