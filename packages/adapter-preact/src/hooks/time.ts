import type { TimeHTMLAttributes } from "preact"
import { createElement } from "preact"
import { useEffect, useState as useLocalState } from "preact/hooks"
import type { TimeInput } from "hamur/adapter"
import { timeAttributes, timeView, watchTime } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"
import { useRoute } from "./route.ts"

export type TimeProps = TimeInput & Omit<TimeHTMLAttributes<HTMLTimeElement>, keyof TimeInput>

export function Time(props: TimeProps) {
  const app = useHeldApp()
  const [now, setNow] = useLocalState<number | undefined>(undefined)
  const view = timeView(app, useRoute().path, props, now)
  const { interval } = view
  useEffect(() => (interval === undefined ? undefined : watchTime(interval, setNow)), [interval])
  return createElement(
    "time",
    { ...timeAttributes(props), datetime: view.iso, "data-locale": view.locale, "data-time-zone": view.timeZone },
    view.text,
  )
}
