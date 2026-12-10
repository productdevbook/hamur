import {
  EnvironmentInjector,
  createEnvironmentInjector,
  runInInjectionContext,
} from '@angular/core'
import { useEffect, useMemo } from 'react'
import { useMediaQuery as useMediaQuerySignal } from '../../../../src/unstable-use-media-query'
import type { UseMediaQueryOptions } from '../../../../src/unstable-use-media-query'
import { currentHostInjector } from '../../adapter'
import { useSignalValue } from '../../signalHook'

export type { UseMediaQueryOptions }

/**
 * `useMediaQuery` for a function component of a test file. The signal lives in an injector of its
 * own, destroyed when the component unmounts or the query changes (the subscription ends with it),
 * and the component renders again when the signal changes.
 */
export function useMediaQuery(query: string, options: UseMediaQueryOptions): boolean {
  const injector = currentHostInjector()
  const { defaultMatches, matchMedia, ssrMatchMedia, noSsr } = options
  const scope = useMemo(() => {
    const environment = createEnvironmentInjector([], injector.get(EnvironmentInjector))
    const matches = runInInjectionContext(environment, () =>
      useMediaQuerySignal(query, { defaultMatches, matchMedia, ssrMatchMedia, noSsr }),
    )
    return { environment, matches }
  }, [injector, query, defaultMatches, matchMedia, ssrMatchMedia, noSsr])
  useEffect(() => () => scope.environment.destroy(), [scope])
  return useSignalValue(scope.matches, injector)
}
