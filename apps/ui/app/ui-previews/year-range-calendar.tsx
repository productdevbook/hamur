import { YearRangeCalendar } from '@hamur/ui/react/year-range-calendar'

export default function YearRangeCalendarDemo() {
  return (
    <YearRangeCalendar
      aria-label="Seasons"
      today="2026-11-07"
      locale="en-US"
      defaultValue={{ start: '2022', end: '2025' }}
      className="rounded-lg border"
    />
  )
}
