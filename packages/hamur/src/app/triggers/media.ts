import { armTrigger } from "./arm.ts"

/** `{ media }`: `matchMedia(query).matches`, now or on change. */
export function whenMedia(query: string, { signal }: { signal?: AbortSignal } = {}): Promise<void> {
  return armTrigger((fire) => {
    const list = matchMedia(query)
    if (list.matches) {
      fire()
      return () => {}
    }
    const change = (event: MediaQueryListEvent) => {
      if (event.matches) fire()
    }
    list.addEventListener("change", change)
    return () => list.removeEventListener("change", change)
  }, signal)
}
