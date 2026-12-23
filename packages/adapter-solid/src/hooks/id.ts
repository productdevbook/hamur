import { createUniqueId } from "solid-js"

export function useId(): string {
  return createUniqueId()
}
