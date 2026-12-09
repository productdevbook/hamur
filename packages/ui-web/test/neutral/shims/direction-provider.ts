/**
 * `@base-ui/react/direction-provider` for the neutral layer: the provider is the web element. An
 * element reads the closest `<hamur-direction-provider>` itself, and no hook stands for that, so
 * `useDirection` throws (`DirectionProvider.test.tsx` is excluded for it).
 */
export { DirectionProvider } from '../../../src/direction-provider'

export function useDirection(): never {
  throw new Error('Base UI web: an element reads its direction itself; there is no `useDirection`.')
}
