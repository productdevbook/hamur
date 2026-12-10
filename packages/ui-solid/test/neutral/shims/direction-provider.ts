/**
 * `@base-ui/react/direction-provider` for the neutral layer. Upstream's `useDirection()` returns
 * the direction; Solid's returns an accessor (so a part follows the provider's prop), and a
 * function component of a test file renders the value, so the hook is unwrapped here. It runs in
 * the test component's memo, which tracks the accessor. The provider is Solid's.
 */
import { useDirection as useDirectionAccessor } from '../../../src/direction-provider'

export { DirectionProvider } from '../../../src/direction-provider'
export type { TextDirection } from '../../../src/direction-provider'

const registry = globalThis as Record<symbol, any>

export function useDirection() {
  // The server copy renders the component (`../server.ts`), so its copy of the hook runs.
  const hook = registry[Symbol.for('hamur/solid-ssr-rendering')]
    ? registry[Symbol.for('hamur/solid-ssr-use-direction')]
    : useDirectionAccessor
  return hook()()
}
