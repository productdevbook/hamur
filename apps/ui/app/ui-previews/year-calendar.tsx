import { YearCalendar } from '@hamur/ui/react/year-calendar'

export default function YearCalendarDemo() {
  return (
    <YearCalendar
      aria-label="Graduation year"
      today="2026-11-07"
      locale="en-US"
      className="rounded-lg border"
    />
  )
}
