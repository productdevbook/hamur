/**
 * `@base-ui/react/use-render` for the neutral layer. A test file calls the hook with what React
 * takes: JSX elements for `render`, and `{ current }` objects for `ref`. Vue's takes VNodes and
 * callbacks or refs, so the arguments are converted here and the call goes to Vue's `useRender`.
 */
import { useRender as useVueRender } from '../../../src/use-render'
import { converter } from '../adapter'

export type { UseRenderParameters, UseRenderReturnValue } from '../../../src/use-render'

const refCallbacks = new WeakMap<object, (element: unknown) => void>()

function toRefCallback(target: unknown) {
  if (!target || typeof target === 'function' || !('current' in target)) {
    return target
  }
  let callback = refCallbacks.get(target)
  if (!callback) {
    callback = (element) => {
      ;(target as { current: unknown }).current = element
    }
    refCallbacks.set(target, callback)
  }
  return callback
}

function useRender(params: Record<string, any>): any {
  const { render, ref, ...rest } = params
  return useVueRender({
    ...rest,
    render:
      typeof render === 'function'
        ? (props: any, state: any) => converter.node(render(props, state))
        : render && converter.node(render),
    ref: Array.isArray(ref) ? ref.map(toRefCallback) : toRefCallback(ref),
  } as any)
}

export { useRender }
