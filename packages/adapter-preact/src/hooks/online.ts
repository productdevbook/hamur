import { useEffect, useState as useLocalState } from "preact/hooks"
import { isOnline, subscribeOnline } from "hamur/adapter"

export function useOnline(): boolean {
  const [online, setOnline] = useLocalState(true)
  useEffect(() => {
    setOnline(isOnline())
    return subscribeOnline(setOnline)
  }, [])
  return online
}
