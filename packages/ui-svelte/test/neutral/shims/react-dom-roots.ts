/**
 * `react-dom/client` and `react-dom/server` for the Svelte neutral run. `renderToString` renders a
 * neutral element with the server copy of the adapter (`../server.ts`), and `hydrateRoot` hydrates
 * that markup; `createRoot` mounts React nodes into a React root, which Svelte cannot do, so the
 * tests that call it are listed in `../divergences.ts`. The real modules read React internals the
 * neutral `react` does not have, so in the browser the whole test file failed to load.
 */
import { converter, mount, renderServerMarkup } from '../adapter.svelte'

function notReachable(name: string): never {
  throw new Error(`Not reachable in Svelte: \`${name}\` renders React nodes.`)
}

export const createRoot = () => notReachable('createRoot')

/**
 * Hydrates the server markup in `container`. The hydration itself runs before this returns, as
 * React's does inside the test's `act`; the flush after it is what the `act` awaits.
 */
export function hydrateRoot(container: HTMLElement, element: unknown) {
  const pending = mount(() => converter.node(element), {}, { container, hydrate: true })
  return {
    render: () => notReachable('root.render'),
    unmount() {
      void pending.then((rendered) => rendered.unmount())
    },
  }
}

export const renderToString = (element: unknown) => renderServerMarkup(element)
export const renderToStaticMarkup = (element: unknown) =>
  renderServerMarkup(element).replace(/<!--[\s\S]*?-->/g, '')
