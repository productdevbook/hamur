import { vi } from 'vitest'
import { act } from '@mui/internal-test-utils'
import { realWait } from './timing'

/** Two tasks: a component decides a reset one task after the event, and its write-back can take one more. */
export async function afterReset() {
  await realWait(0)
  await realWait(0)
}

/**
 * Runs `reset` while the document cancels every form's reset, which it does after the listeners on
 * the form itself have run, then waits. Resolves to the number of resets it cancelled.
 */
export async function cancelledReset(reset: () => unknown) {
  const cancel = vi.fn((event: Event) => event.preventDefault())
  document.addEventListener('reset', cancel)
  try {
    await reset()
    await afterReset()
  } finally {
    document.removeEventListener('reset', cancel)
  }
  return cancel.mock.calls.length
}

/** A press by the browser itself (Chromium only): microtasks run between the listeners of its events. */
export async function realClick(element: Element) {
  const { userEvent: browserUser } = await import('vitest/browser')
  await act(async () => browserUser.click(element))
}
