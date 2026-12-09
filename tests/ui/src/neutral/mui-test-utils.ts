/**
 * Stands in for `@mui/internal-test-utils` (which wraps `@testing-library/react`). The adapter
 * (alias `@hamur/ui-behavior-tests/adapter`) supplies the framework-specific `act`,
 * `fireEvent` and `waitFor`, which flush the framework after the call.
 */
export {
  fireEvent,
  flush,
  randomStringValue,
  screen,
  waitFor,
} from '@hamur/ui-behavior-tests/adapter'

import { describe, vi } from 'vitest'
import { act as adapterAct, flush } from '@hamur/ui-behavior-tests/adapter'

/**
 * React's `act` ends with a macrotask: the timers and frames queued with a 0 delay (a scrub's
 * synthetic click, a popup that opens on the next frame) have run when it resolves. Fake timers
 * stay as they are, a test that fakes them advances them itself.
 */
async function macrotask() {
  if (!vi.isFakeTimers()) {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
  }
}

export async function act(callback: () => unknown) {
  await adapterAct(callback)
  await macrotask()
}

/** MUI's `createDescribe(message, fn)`: a function that registers `fn` inside a `describe`. */
export function createDescribe<Args extends unknown[]>(
  message: string,
  fn: (...args: Args) => void,
) {
  const describeFn = (...args: Args) => {
    describe(message, () => {
      fn(...args)
    })
  }
  return Object.assign(describeFn, {
    skip: (...args: Args) => {
      describe.skip(message, () => {
        fn(...args)
      })
    },
  })
}

/** Lets pending promise callbacks run (and the framework flush). */
export async function flushMicrotasks() {
  await flush()
  await macrotask()
}

/** React `act` warnings do not exist here. */
export function ignoreActWarnings() {}

// Not adapter specific. A browser (unlike jsdom's module runner) fails on a missing named export.
export { createEvent, within } from '@testing-library/dom'

/** The React major the upstream tests were written for; the version-gated tests run. */
export const reactMajor = 19
