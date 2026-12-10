import type { JSX } from '@solidjs/web'
import { useRender } from '../../../src/use-render'

/**
 * A component that calls `useRender` with the props it receives. A neutral test calls the hook in
 * its own function component and places the result in its tree; the shim of `use-render` returns
 * this component as a neutral element with the hook's parameters as props, so the layer converts
 * them as it does for a part (an element `render` becomes a function, `ref` objects callbacks).
 */
export function UseRenderHost(props: Record<string, any>): JSX.Element {
  return useRender(props)
}
