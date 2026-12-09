/**
 * `@base-ui/react/unstable-use-media-query` for the neutral layer. Upstream's hook returns the
 * boolean while a function component of a test file renders; Solid's returns an accessor and
 * subscribes in an effect. The test's function component is a memo of the layer's host, so the
 * hook runs in a root that lives as long as the component (disposed by its cleanup), is made
 * again when the query or an option of a render differs, and the accessor is read in the render,
 * which tracks it.
 */
import { createRoot } from 'solid-js'
// The neutral layer's `react` (aliased): the hooks that host a function component.
import { useEffect, useRef } from 'react'
import { useMediaQuery as useSolidMediaQuery } from '../../../src/unstable-use-media-query'
import type { UseMediaQueryOptions } from '../../../src/unstable-use-media-query'

interface Hosted {
  inputs: unknown[]
  matches: () => boolean
  dispose: () => void
}

function create(query: string, options: UseMediaQueryOptions): Hosted {
  return createRoot((dispose) => ({
    inputs: [
      query,
      options.defaultMatches,
      options.matchMedia,
      options.ssrMatchMedia,
      options.noSsr,
    ],
    matches: useSolidMediaQuery(query, options),
    dispose,
  }))
}

const registry = globalThis as Record<symbol, any>

export function useMediaQuery(query: string, options: UseMediaQueryOptions): boolean {
  if (registry[Symbol.for('hamur/solid-ssr-rendering')]) {
    // The server copy renders this component (`../server.ts`): its owner is a server one, so the
    // server copy of the hook runs, and no effect will ever run to dispose a root.
    return registry[Symbol.for('hamur/solid-ssr-use-media-query')](query, options)()
  }
  const hosted = useRef<Hosted | null>(null)
  const inputs = [
    query,
    options.defaultMatches,
    options.matchMedia,
    options.ssrMatchMedia,
    options.noSsr,
  ]
  if (!hosted.current || hosted.current.inputs.some((value, i) => value !== inputs[i])) {
    hosted.current?.dispose()
    hosted.current = create(query, options)
  }
  useEffect(() => () => hosted.current?.dispose(), [])
  return hosted.current.matches()
}

export namespace useMediaQuery {
  export type Options = UseMediaQueryOptions
}
