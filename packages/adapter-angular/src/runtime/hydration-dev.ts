import { reportHydrationMismatch, snapshotHydration } from "hamur/adapter/dev"
import { angularMismatch } from "../hydration.ts"
import { devHydration } from "./hydration.ts"

devHydration.watch = (root, route) => {
  const handled = new WeakSet<object>()
  return {
    failed(error) {
      if (error instanceof Error && handled.has(error)) return true
      if (!snapshotHydration(root).active) return false
      const report = angularMismatch(error, route(), root)
      if (!report) return false
      handled.add(error as Error)
      reportHydrationMismatch(report)
      return true
    },
  }
}
