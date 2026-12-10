import { ApplicationRef, PLATFORM_ID, runInInjectionContext } from '@angular/core'
import { useMemo } from 'react'
import {
  DirectionProvider as DirectionProviderDirective,
  injectDirection,
} from '../../../../src/direction-provider'
import { currentHostInjector } from '../../adapter'
import type { PartDef } from '../../renderer'
import { useSignalValue } from '../../signalHook'

export type { TextDirection } from '../../../../src/direction-provider'

export const DirectionProvider = {
  kind: 'part',
  directive: DirectionProviderDirective,
  tag: 'div',
  outputs: {},
  noElement: true,
} satisfies PartDef

/**
 * `useDirection` for a function component of a test file: reads the direction in the element
 * injector the component renders in, and renders the component again when it changes.
 */
export function useDirection() {
  const injector = currentHostInjector()
  // The provider's inputs are bound by the first change detection, after its children rendered.
  if (injector.get(PLATFORM_ID) === 'server') injector.get(ApplicationRef).tick()
  const direction = useMemo(() => runInInjectionContext(injector, injectDirection), [injector])
  return useSignalValue(direction, injector)
}
