import { snapshotHydration } from "hamur/adapter/dev"
import { devHydration } from "./hydration.ts"

// The link every hydration mismatch message of react-dom 19 ends its text with.
const MISMATCH = "https://react.dev/link/hydration-mismatch"

function isMismatch(error: unknown): boolean {
  let current = error
  for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
    if (current.message.includes(MISMATCH)) return true
    current = current.cause
  }
  return false
}

/** The innermost component of React's component stack (`at Clock (…)`); host elements are lower case. */
const innermost = (stack: string | undefined) => stack?.match(/\bat ([A-Z][\w$]*)/)?.[1]

/**
 * react-dom 19.3 calls `onRecoverableError` in the commit that rendered the failed tree again on the client, after its DOM
 * changes and before its `useEffect`s, so the DOM then is the client's render and no effect has painted on it yet.
 */
devHydration.watch = (root) => {
  const snapshot = snapshotHydration(root)
  return {
    failed(error, componentStack) {
      if (!snapshot.active || !isMismatch(error)) return false
      snapshot.compare(innermost(componentStack), undefined, true)
      return true
    },
  }
}
