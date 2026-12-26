import { RangeCalendar } from '@hamur/ui/react/range-calendar'

export default function RangeCalendarDemo() {
  return <RangeCalendar aria-label="Stay" today="2026-11-07" defaultValue={{ start: '2026-11-10', end: '2026-11-13' }} visibleMonths={2} className="rounded-lg border" />
}
