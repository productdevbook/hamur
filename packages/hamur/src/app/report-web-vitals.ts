import type { AppContext } from "./app.ts"
import type { WebVitalMetric } from "./web-vitals.ts"

/** Adds `fn` to the client app hook `app:vital` and loads the vitals collector; returns the function that removes it. */
export function reportWebVitals(app: AppContext, fn: (metric: WebVitalMetric) => void | Promise<void>): () => void {
  const off = app.hooks.hook("app:vital", fn)
  if (typeof document !== "undefined" && typeof PerformanceObserver !== "undefined")
    void import("./web-vitals.ts").then(
      ({ collectVitals }) => void collectVitals(app),
      () => {},
    )
  return off
}
