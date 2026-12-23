import type { ComponentPropsWithoutRef, ReactNode } from "react"
import { createElement, useEffect, useState as useReactState } from "react"
import type { TimeInput } from "hamur/adapter"
import { timeAttributes, timeView, watchTime } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"
import { useRoute } from "./route.ts"

export type TimeProps = TimeInput & Omit<ComponentPropsWithoutRef<"time">, "dateTime" | keyof TimeInput>

export function Time(props: TimeProps): ReactNode {
  const app = useHeldApp()
  const [now, setNow] = useReactState<number | undefined>()
  const view = timeView(app, useRoute().path, props, now)
  const { interval } = view
  useEffect(() => (interval === undefined ? undefined : watchTime(interval, setNow)), [interval])
  return createElement(
    "time",
    { ...timeAttributes(props), dateTime: view.iso, "data-locale": view.locale, "data-time-zone": view.timeZone },
    view.text,
  )
}
