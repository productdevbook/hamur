/**
 * `react-dom/client` and `react-dom/server` for the Solid neutral run. The real modules read React
 * internals the neutral `react` does not have, so in the browser a test file that imports them
 * would not load.
 *
 * `renderToString` renders a neutral element with the server copy of the layer (`../server.ts`),
 * `hydrateRoot` hydrates that markup, and `createRoot` mounts an element into a container of the
 * test's, as the layer's `render` does.
 */
import { converter, hydrateElement, mount, renderServerMarkup } from '../adapter'
import type { MountResult } from '../adapter'

type Pending = Promise<MountResult<object>>

function root(start: (element: unknown) => Pending) {
  let pending: Pending | undefined
  return {
    render(element: unknown) {
      pending?.then((rendered) => rendered.unmount())
      pending = start(element)
    },
    unmount() {
      void pending?.then((rendered) => rendered.unmount())
    },
  }
}

export function createRoot(container: HTMLElement) {
  return root((element) => mount(() => converter.node(element as any), {}, { container }))
}

/**
 * Hydrates the server markup in `container` (written there by this module's `renderToString`).
 * The hydration itself runs before this returns, as React's does inside the test's `act`.
 */
export function hydrateRoot(container: HTMLElement, element: unknown) {
  const hydrated = root(() => hydrateElement(element, container))
  hydrated.render(element)
  return hydrated
}

/** `vitest-browser-react` imports the default. */
export default { createRoot, hydrateRoot }

/** The server markup of `element`, which the test writes into a container itself. */
export const renderToString = (element: unknown) => renderServerMarkup(element).html

export const renderToStaticMarkup = (element: unknown) =>
  renderServerMarkup(element).html.replace(/<!--[\s\S]*?-->/g, '')
