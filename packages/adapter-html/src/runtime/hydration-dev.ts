import { snapshotHydration } from "hamur/adapter/dev"
import { devHydration } from "./hydration.ts"

devHydration.devClient = true

/** The server's markup as the client renders it: each `ClientOnly` fallback already swapped for its children, on a copy. */
devHydration.watch = (root, swapClientOnly) => {
  const copy = root.cloneNode(true) as Element
  swapClientOnly(copy)
  const snapshot = snapshotHydration(root, copy.innerHTML)
  return { done: (client) => void snapshot.compare(undefined, client) }
}
