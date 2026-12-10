/**
 * The kernel's share of the floor (BN-433): the floor's primitive through the calls every renderer
 * makes (`createInstance`, `keep`, `hydrated`, a part's `watch` and `register`, `bindPart`,
 * `update`, `destroy`), with no framework, so the kernel and the binding runtime are measured alone.
 */
import { createInstance } from '../../../../packages/ui-core/src/primitive/index'
import { bindPart } from '../../../../packages/ui-dom/src/primitive/index'
import { primitive } from './separator'

type Target = Parameters<typeof bindPart>[2] & {
  id: string
  setAttribute(name: string, value: string): void
}

export function mount(element: Target, orientation?: 'horizontal' | 'vertical') {
  const instance = createInstance(primitive, { host: { env: 'browser' }, options: { orientation } })
  instance.keep()
  instance.hydrated()
  const part = instance.part('root')
  const stop = part.watch(
    () => undefined,
    ({ attrs }) => {
      for (const name in attrs) element.setAttribute(name, attrs[name]!)
    },
  )
  const unregister = part.register(element.id || undefined)
  const unbind = bindPart(instance, 'root', element)
  return {
    update: (next: 'horizontal' | 'vertical') => instance.update({ orientation: next }),
    destroy() {
      unbind()
      unregister()
      stop()
      instance.destroy()
    },
  }
}
