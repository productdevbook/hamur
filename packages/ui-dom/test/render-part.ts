import type { AnyInstance } from '@hamur/ui-core'
import type * as Primitive from '../src/primitive'

type Props = Record<string, unknown>

/**
 * Renders a part into `element` as a renderer does: it patches the attributes that changed, then
 * tells the binding of the commit. An input's `value` is written as its property. Returns the
 * unmount.
 */
export function renderPart(
  bindPart: typeof Primitive.bindPart,
  instance: AnyInstance,
  slot: string,
  element: HTMLElement,
  props: Props = {},
) {
  const handle = instance.part(slot as never, props)
  const written: Record<string, string | undefined> = {}
  let unbind: ReturnType<typeof bindPart> | undefined
  const stop = handle.watch(
    () => props,
    ({ attrs }) => {
      for (const [name, value] of Object.entries(attrs)) {
        if (name === 'value' && element.localName === 'input') {
          const input = element as HTMLInputElement
          if (input.value !== (value ?? '')) input.value = value ?? ''
          continue
        }
        if (name in written && written[name] === value) continue
        written[name] = value
        if (value === undefined) element.removeAttribute(name)
        else element.setAttribute(name, value)
      }
      unbind?.update({ ...props })
    },
  )
  unbind = bindPart(instance, slot, element, props)
  return () => {
    unbind?.()
    unbind = undefined
    stop()
  }
}
