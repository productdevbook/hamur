import { WeekCalendar } from '@hamur/ui/solid/week-calendar'

export default function WeekCalendarDemo() {
  return (
    <WeekCalendar
      aria-label="Reporting week"
      locale="en-US"
      today="2026-11-11"
      defaultValue="2026-11-11"
      class="rounded-lg border"
    />
  )
}
