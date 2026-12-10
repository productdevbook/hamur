/**
 * `@base-ui/react/unstable-use-media-query` for the neutral run.
 *
 * Two things differ from React's hook. Svelte's `useMediaQuery` returns a `{ value }` reading (a
 * boolean would be read once at setup), so the shim reads `.value`. And it creates `$state` and
 * `$effect`, which belong to a component's setup: a test-file function component re-runs inside a
 * derived, where state created by the run is not tracked by it. The shim creates the hook once per
 * component in an effect root, as setup would, hands it the latest arguments through a `$state`
 * and reads its value on every render.
 *
 * While the server copy renders (`../server.ts`), the shim calls the server copy of the hook, as
 * the test's import would resolve in a server build.
 */
import { untrack } from 'svelte'
import { useEffect, useMemo } from 'react'
import { useMediaQuery as useMediaQueryValue } from '../../../src/unstable-use-media-query'
import type { UseMediaQueryOptions as Options } from '../../../src/unstable-use-media-query'

const registry = globalThis as Record<symbol, unknown>

export function useMediaQuery(query: string, options: Options) {
  if (registry[Symbol.for('hamur/ssr-rendering')]) {
    const serverHook = registry[
      Symbol.for('hamur/ssr-use-media-query')
    ] as typeof useMediaQueryValue
    return serverHook(query, options).value
  }
  const hook = useMemo(() => {
    let latest = $state.raw({ query, options })
    let reading!: { readonly value: boolean }
    const dispose = $effect.root(() => {
      reading = useMediaQueryValue(
        () => latest.query,
        () => latest.options,
      )
    })
    return {
      update(nextQuery: string, nextOptions: Options) {
        if (latest.query !== nextQuery || latest.options !== nextOptions) {
          untrack(() => {
            latest = { query: nextQuery, options: nextOptions }
          })
        }
      },
      get value() {
        return reading.value
      },
      dispose,
    }
  }, [])
  useEffect(() => hook.dispose, [hook])
  hook.update(query, options)
  return hook.value
}
