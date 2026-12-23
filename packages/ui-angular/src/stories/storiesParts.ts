import { booleanAttribute, numberAttribute } from '@angular/core'
import type { StoriesStartReachedEventDetails } from '@hamur/ui-core'
import type { PartHooks } from '../internals/primitive'

export const toOptionalNumber = (value: unknown) =>
  value === undefined || value === null || value === '' ? undefined : numberAttribute(value)
export const toOptionalBoolean = (value: unknown) =>
  value === undefined || value === null ? undefined : booleanAttribute(value)

export const toNumber = (value: unknown) => numberAttribute(value)

interface Owner {
  startReached: { emit(details: StoriesStartReachedEventDetails): void }
}

/** The renderer emits a callback that does not end in `Complete` as `{ value, details }`. */
export function injectStoriesRoot(owner: Owner): PartHooks {
  return {
    options: () => ({
      onStartReached: (details: StoriesStartReachedEventDetails) =>
        owner.startReached.emit(details),
    }),
  }
}
