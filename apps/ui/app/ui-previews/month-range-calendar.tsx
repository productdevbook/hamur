import { MonthRangeCalendar } from '@hamur/ui/react/month-range-calendar'

export default function MonthRangeCalendarDemo() {
  return (
    <MonthRangeCalendar
      aria-label="Reporting period"
      today="2026-11-07"
      locale="en-US"
      defaultValue={{ start: '2026-04', end: '2026-06' }}
      className="rounded-lg border"
    />
  )
}
