import { useLayoutEffect, useRef } from "preact/hooks"
import type { SnapshotOptions } from "hamur/adapter"
import { registerSnapshot } from "hamur/adapter"

export function useSnapshot<T>(key: string, options: SnapshotOptions<T>): void {
  const latest = useRef(options)
  latest.current = options
  useLayoutEffect(
    () =>
      registerSnapshot<T>(key, {
        capture: () => latest.current.capture(),
        restore: (value) => latest.current.restore(value),
      }),
    [key],
  )
}
