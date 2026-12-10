import { MonthCalendar } from '@hamur/ui/solid/month-calendar'

export default function MonthCalendarDemo() {
  return (
    <MonthCalendar
      aria-label="Billing month"
      today="2026-11-07"
      locale="en-US"
      class="rounded-lg border"
    />
  )
}
