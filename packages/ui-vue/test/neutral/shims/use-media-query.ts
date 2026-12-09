/**
 * `@base-ui/react/unstable-use-media-query` for the neutral layer. Upstream's hook returns the
 * boolean while a function component of a test file renders; Vue's returns a ref and subscribes in
 * a mount effect. The test's function component has no Vue setup, so the hook runs in an effect
 * scope that lives as long as the component (stopped by its cleanup), is fed the query and options
 * of each render, and the ref is read in the render.
 */
import { effectScope, shallowRef } from 'vue'
import type { EffectScope, ShallowRef } from 'vue'
// The neutral layer's `react` (aliased): the hooks that host a function component.
import { useEffect, useRef } from 'react'
import { useMediaQuery as useVueMediaQuery } from '../../../src/unstable-use-media-query'
import type { UseMediaQueryOptions } from '../../../src/unstable-use-media-query'

interface Hosted {
  scope: EffectScope
  inputs: ShallowRef<{ query: string; options: UseMediaQueryOptions }>
  matches: ReturnType<typeof useVueMediaQuery>
}

export function useMediaQuery(query: string, options: UseMediaQueryOptions): boolean {
  const hosted = useRef<Hosted | null>(null)
  if (!hosted.current) {
    const inputs = shallowRef({ query, options })
    const scope = effectScope(true)
    const matches = scope.run(() =>
      useVueMediaQuery(
        () => inputs.value.query,
        () => inputs.value.options,
      ),
    )!
    hosted.current = { scope, inputs, matches }
  }
  const current = hosted.current
  if (current.inputs.value.query !== query || current.inputs.value.options !== options) {
    current.inputs.value = { query, options }
  }
  useEffect(() => () => current.scope.stop(), [])
  return current.matches.value
}

export namespace useMediaQuery {
  export type Options = UseMediaQueryOptions
}
