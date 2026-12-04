import { snapshotHydration } from "hamur/adapter/dev"
import { devHydration } from "./hydration.ts"

// Preact reports no mismatch; it rewrites a text that differs while it hydrates, so the DOM after shows it.
devHydration.watch = (root) => {
  const snapshot = snapshotHydration(root)
  return { done: () => void snapshot.compare() }
}
