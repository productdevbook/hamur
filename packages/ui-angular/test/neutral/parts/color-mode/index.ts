import {
  EnvironmentInjector,
  createEnvironmentInjector,
  runInInjectionContext,
} from '@angular/core'
import { useEffect, useMemo } from 'react'
import { useColorMode } from '../../../../src/color-mode'
import type { ColorMode } from '../../../../src/color-mode'
import { currentHostInjector } from '../../adapter'
import { useSignalValue } from '../../signalHook'

export { createColorMode } from '../../../../src/color-mode'

/**
 * `useColorMode` for the neutral layer: called once per component, in an injector of its own that
 * ends with the component, which renders again when a signal changes.
 */
export function ColorModeHost({
  colorMode,
  serverPreference,
  view,
}: {
  colorMode: ColorMode
  serverPreference?: 'light' | 'dark' | 'system' | null
  view: (state: object) => unknown
}) {
  const injector = currentHostInjector()
  const scope = useMemo(() => {
    const environment = createEnvironmentInjector([], injector.get(EnvironmentInjector))
    const color = runInInjectionContext(environment, () =>
      useColorMode(colorMode, { serverPreference }),
    )
    return { environment, color }
  }, [])
  useEffect(() => () => scope.environment.destroy(), [scope])
  return view({
    preference: useSignalValue(scope.color.preference, injector),
    mode: useSignalValue(scope.color.mode, injector),
    systemMode: useSignalValue(scope.color.systemMode, injector),
    forced: useSignalValue(scope.color.forced, injector),
    setPreference: scope.color.setPreference,
  })
}
