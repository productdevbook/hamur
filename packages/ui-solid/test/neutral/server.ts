/**
 * The server side of the neutral layer's `renderToString`, loaded as the server copy of the
 * package (`?bnssr`, see `test/ssr/serverGraph.mts`): it converts a neutral element with the
 * server copy of the tree (`./tree.ts`) and renders it with `renderToString` of the server build
 * of `@solidjs/web`.
 *
 * Loading it loads the server copy of every part (the tree's registry imports them), so the tree
 * can swap the client part in a neutral element for its server copy. The Solid neutral config
 * imports it at the top of the test files that render on the server.
 */
import { generateHydrationScript, renderToString as solidRenderToString } from '@solidjs/web'
import type { NeutralElement } from '@hamur/ui-behavior-tests/neutral'
import { converter, renderRoot } from './tree'
import { useMediaQuery } from '../../src/unstable-use-media-query'
import { useDirection } from '../../src/direction-provider'

const registry = globalThis as Record<symbol, unknown>
const RENDERING = Symbol.for('hamur/solid-ssr-rendering')

/** Called by the client adapter's `renderToString`. */
export function renderToString(element: NeutralElement) {
  registry[RENDERING] = true
  try {
    let failure: { error: unknown } | undefined
    const html = solidRenderToString(() =>
      renderRoot(
        () => converter.node(element),
        (error) => {
          failure ??= { error }
        },
      ),
    )
    if (failure) {
      // React's `renderToString` throws what a render threw.
      throw failure.error
    }
    return { html, script: generateHydrationScript() }
  } finally {
    registry[RENDERING] = false
  }
}

registry[Symbol.for('hamur/solid-ssr-render')] = renderToString
// A test file calls a hook by its client import; the shim calls the server copy while the server
// renders (`shims/use-media-query.ts`).
registry[Symbol.for('hamur/solid-ssr-use-media-query')] = useMediaQuery
registry[Symbol.for('hamur/solid-ssr-use-direction')] = useDirection
