import { useEffect, useRef } from "preact/hooks"
import type { WebVitalMetric } from "hamur/app"
import { reportWebVitals } from "hamur/app"
import { whenAppReady, prehydrate } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void {
  const app = useHeldApp()
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => reportWebVitals(app, (metric) => latest.current(metric)), [app])
}

export function onAppReady(fn: () => void | Promise<unknown>): void {
  const app = useHeldApp()
  const latest = useRef(fn)
  latest.current = fn
  const scheduled = useRef(false)
  useEffect(() => {
    if (scheduled.current) return
    scheduled.current = true
    whenAppReady(app, () => latest.current())
  }, [app])
}

export function onPrehydrate(fn: (el: Element) => void): string | undefined {
  return prehydrate(useHeldApp(), fn)
}
