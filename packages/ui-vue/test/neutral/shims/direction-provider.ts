/**
 * `@base-ui/react/direction-provider` for the neutral layer. Upstream's `useDirection()` returns
 * the direction; Vue's returns a ref (so a component follows the provider's prop), and a function
 * component of a test file renders the value, so the hook is unwrapped here. The provider is Vue's.
 */
import { useDirection as useDirectionRef } from '../../../src/direction-provider'

export { DirectionProvider } from '../../../src/direction-provider'
export type { TextDirection } from '../../../src/direction-provider'

export function useDirection() {
  return useDirectionRef().value
}
