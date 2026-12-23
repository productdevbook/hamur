import type { AnyInstance } from '@hamur/ui-core'
import { bindPart } from '../../src/primitive'
import type { Unbind } from '../../src/primitive'

/**
 * A renderer in a few lines, over the DOM: renders a part's `attrs` into an element, registers its
 * id (the author's from props, else a generated one), mounts it while present, and binds it.
 */
export function mount(
  instance: AnyInstance,
  slot: string,
  {
    tag = 'span',
    props = {} as Record<string, unknown>,
    container = undefined as (() => Element | null | undefined) | undefined,
    /** Calls `update` after each evaluation, as a renderer does for a part with `watchProps`. */
    commits = false,
  } = {},
) {
  const handle = instance.part(slot as never, props)
  const element = document.createElement(tag)
  const id = (props.id as string | undefined) ?? `${slot}-generated`
  element.id = id
  const rendered = { renders: 0, unbind: undefined as Unbind | undefined }
  const unregister = handle.register(id)
  const stop = handle.watch(
    () => props,
    (result) => {
      rendered.renders += 1
      for (const [name, value] of Object.entries(result.attrs)) {
        if (value === undefined) element.removeAttribute(name)
        else element.setAttribute(name, value)
      }
      if (result.present && !element.isConnected) {
        ;(container?.() ?? document.body).append(element)
        rendered.unbind = bindPart(instance, slot, element, props)
      } else if (commits && result.present && rendered.unbind?.watching) {
        rendered.unbind.update({ ...props })
      } else if (!result.present && element.isConnected) {
        rendered.unbind?.()
        element.remove()
      }
    },
  )
  return {
    element,
    get renders() {
      return rendered.renders
    },
    unmount() {
      stop()
      unregister()
      rendered.unbind?.()
      element.remove()
    },
  }
}
