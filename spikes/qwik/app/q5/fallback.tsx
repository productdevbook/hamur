import { $ } from "@qwik.dev/core"

export const fallback = $((error: Error & { digest?: string }) => (
  <p id="fallback" data-digest={error.digest}>
    Caught: {error.message}
  </p>
))
