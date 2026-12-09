/**
 * `@base-ui/react/use-render` for the neutral layer. A test file calls the hook with what React
 * takes (neutral elements for `render`, `{ current }` objects for `ref`) in a function component
 * and returns the result. The result here is a neutral element of `UseRenderHost`, which calls
 * Solid's `useRender` with the converted parameters.
 */
import { jsx } from '@hamur/ui-behavior-tests/jsx-runtime'
import { UseRenderHost } from '../fixtures/UseRenderHost'

export type { UseRenderParameters, UseRenderReturnValue } from '../../../src/use-render'

export function useRender(params: Record<string, any>): any {
  if (params.enabled === false) {
    return null
  }
  return jsx(UseRenderHost as any, params, undefined)
}
