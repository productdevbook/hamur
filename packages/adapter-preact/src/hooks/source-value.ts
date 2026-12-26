import { useEffect, useState } from "preact/hooks"

/** A new source must be readable during render, before the previous subscription is replaced. */
export function useSourceValue<T>(
  source: object,
  key: string | undefined,
  read: () => T,
  subscribe: (sync: () => void) => () => void,
): T {
  const [snapshot, setSnapshot] = useState(() => ({ source, key, value: read() }))
  useEffect(() => {
    const sync = () => {
      const value = read()
      setSnapshot((previous) =>
        previous.source === source && previous.key === key && Object.is(previous.value, value)
          ? previous
          : { source, key, value },
      )
    }
    const stop = subscribe(sync)
    sync()
    return stop
  }, [source, key])
  return snapshot.source === source && snapshot.key === key ? snapshot.value : read()
}
