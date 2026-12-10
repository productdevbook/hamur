import { flush } from 'solid-js'
import { render as mount, type JSX } from '@solidjs/web'

// A small render helper for the styled Solid parts: the ui package does not depend on Testing
// Library, so the tests mount with `@solidjs/web`'s `render`, flush Solid's batched updates and
// fire native events.

const disposers: Array<() => void> = []

/** Flushes Solid's queue, then lets queued timers and frames (focus, transitions) settle. */
export async function settle() {
  flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  flush()
}

export async function render(code: () => JSX.Element) {
  const container = document.body.appendChild(document.createElement('div'))
  disposers.push(mount(code, container))
  await settle()
  return container
}

export async function cleanup() {
  for (const dispose of disposers.splice(0)) {
    dispose()
  }
  flush()
  document.body.replaceChildren()
}

/** Runs `action`, then lets Solid's updates and queued timers and frames settle. */
export async function interact(action: () => void) {
  action()
  await settle()
}
