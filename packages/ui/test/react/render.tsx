import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

// A small render helper for the styled React parts: the ui package does not depend on Testing
// Library, so the tests drive React with `act` and native events.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

export async function render(element: React.ReactElement) {
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  roots.push(root)
  await act(async () => root.render(element))
  return container
}

export async function cleanup() {
  for (const root of roots.splice(0)) {
    await act(async () => root.unmount())
  }
  document.body.replaceChildren()
}

/** Runs `action` inside `act` and lets queued timers and frames settle. */
export async function interact(action: () => void) {
  await act(async () => {
    action()
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
}
