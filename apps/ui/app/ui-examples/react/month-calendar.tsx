import { MonthCalendar } from '@/components/ui/month-calendar'

export default function MonthCalendarDemo() {
  return (
    <MonthCalendar
      aria-label="Billing month"
      today="2026-11-07"
      locale="en-US"
      className="rounded-lg border"
    />
  )
}
