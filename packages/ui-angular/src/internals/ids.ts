import { APP_ID, InjectionToken, inject } from '@angular/core'
import { SSR_STATE } from './ssr'

/** The next id of an application, so the server and the hydrating client count from the same start. */
export const ID_COUNTER = new InjectionToken<{ prefix: string; count: number }>('BaseUiIdCounter', {
  providedIn: 'root',
  factory: () => {
    const appId = inject(APP_ID)
    // Several applications on one page each have their own `APP_ID` (Angular requires it).
    return { prefix: appId === 'ng' ? 'base-ui-angular-' : `base-ui-angular-${appId}-`, count: 0 }
  },
})

let fallbackCounter = 0

/**
 * An id unique in the application. Ids are counted per application in creation order, which is
 * the same on the server and in the hydrating client (upstream uses `useId` for the same reason).
 * Outside an injection context the id comes from a page-wide counter.
 */
export function createBaseUiId() {
  let counter: { prefix: string; count: number } | null = null
  try {
    counter = inject(ID_COUNTER)
    // The first part of an application created while hydrating restores the server DOM.
    inject(SSR_STATE)
  } catch {
    counter = null
  }
  if (!counter) {
    fallbackCounter += 1
    return `base-ui-angular-x${fallbackCounter}`
  }
  counter.count += 1
  return `${counter.prefix}${counter.count}`
}

/** The id of a primitive's root: none is counted for a primitive with no slot, so the ids below it stay. */
export const createRootId = (primitive: { slots: object }) =>
  Object.keys(primitive.slots).length ? createBaseUiId() : ''

/** A part's own key: its id is `base-ui-<key>`, as the id counter's ids were. */
export const newKey = () => createBaseUiId().replace(/^base-ui-/, '')
