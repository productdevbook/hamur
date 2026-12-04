import { armTrigger } from "./arm.ts"

/** `{ time }`: `setTimeout(…, time)`. */
export function whenTime(time: number, { signal }: { signal?: AbortSignal } = {}): Promise<void> {
  return armTrigger((fire) => {
    const id = setTimeout(fire, time)
    return () => clearTimeout(id)
  }, signal)
}
