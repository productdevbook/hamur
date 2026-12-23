import { onDestroy, onMount } from "svelte"
import type { WebVitalMetric } from "hamur/app"
import { reportWebVitals } from "hamur/app"
import { whenAppReady, prehydrate } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void {
  onDestroy(reportWebVitals(useHeldApp(), fn))
}

export function onAppReady(fn: () => void | Promise<unknown>): void {
  const app = useHeldApp()
  onMount(() => whenAppReady(app, fn))
}

export function onPrehydrate(fn: (el: Element) => void): string | undefined {
  return prehydrate(useHeldApp(), fn)
}
