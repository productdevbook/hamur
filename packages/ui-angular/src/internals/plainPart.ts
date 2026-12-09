import { signal } from '@angular/core'
import type { PartRef } from './primitive'

/** The part of a slot-less directive, or of one outside a Root that renders a plain element. */
export function plainPart(state?: object, attrs: Record<string, string | undefined> = {}): PartRef {
  return {
    attrs: signal(attrs),
    attr: (name: string) => attrs[name],
    id: signal(undefined),
    state: signal(state),
    inputElement: () => null,
  }
}
