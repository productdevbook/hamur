import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type { loadingOverlayPrimitive as LoadingOverlayPrimitive } from '../src/loading-overlay'
import type * as Primitive from '../src/primitive'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Options = Record<string, unknown>

export const CONTENT = '<input name="street"><input name="city"><button>Save</button>'

/**
 * A LoadingOverlay over the DOM. As a renderer does, it patches a part, then tells its binding of
 * the commit, and binds the parts children first (`rootFirst`: as custom elements connect). A
 * `deferred` one patches after the step that changed the state.
 */
export function renderLoadingOverlay(
  k: Kernel,
  primitive: typeof LoadingOverlayPrimitive,
  bindPart: typeof Primitive.bindPart,
  {
    options = {} as Options,
    container = document.body as ParentNode & Node,
    content = CONTENT,
    overlay = 'Saving' as string | null,
    overlayProps = {} as Options,
    rootFirst = false,
    deferred = false,
  } = {},
) {
  const instance = k.kernel.createInstance(primitive, { host: k.testHost.host(), options })
  let current = options
  const stops: (() => void)[] = []

  const make = (html = '') => {
    const element = document.createElement('div')
    element.innerHTML = html
    return element
  }
  const parts = {
    root: make(),
    content: make(content),
    overlay: make(overlay ?? ''),
    status: make(),
  }

  const part = (slot: keyof typeof parts, parent: Node, props: Options = {}) => {
    const element = parts[slot]
    const handle = instance.part(slot, props)
    let unbind: ReturnType<typeof bindPart> | undefined
    let bound = false
    const place = (present: boolean) => {
      if (!bound || present === Boolean(unbind)) return
      if (present) {
        if (slot === 'overlay') parent.insertBefore(element, parts.status)
        unbind = bindPart(instance, slot, element, props)
      } else {
        unbind!()
        unbind = undefined
        element.remove()
      }
    }
    stops.push(
      handle.watch(
        () => props,
        (result) => {
          const commit = () => {
            for (const [name, value] of Object.entries(result.attrs)) {
              if (value === undefined) element.removeAttribute(name)
              else element.setAttribute(name, value)
            }
            place(result.present)
            unbind?.update({ ...props })
          }
          if (deferred) queueMicrotask(commit)
          else commit()
        },
      ),
    )
    return {
      bind() {
        bound = true
        place(handle.evaluate(props).present)
      },
      unbind() {
        unbind?.()
        unbind = undefined
        bound = false
      },
    }
  }

  parts.root.append(parts.content, parts.status)
  container.append(parts.root)
  const rendered = [
    part('content', parts.root),
    ...(overlay === null ? [] : [part('overlay', parts.root, overlayProps)]),
    part('status', parts.root),
    part('root', container),
  ]
  const order = rootFirst ? rendered.toReversed() : rendered
  for (const each of order) each.bind()

  return {
    instance,
    ...parts,
    first: parts.content.querySelector('input') as HTMLInputElement,
    update(next: Options) {
      current = { ...current, ...next }
      instance.update(current)
    },
    /** Unbinds and binds again on the same instance, as StrictMode does. */
    rebind() {
      for (const each of order) each.unbind()
      instance.destroy()
      for (const each of order) each.bind()
      instance.keep()
    },
    unmount() {
      for (const each of order) each.unbind()
      for (const stop of stops) stop()
      instance.destroy()
      parts.root.remove()
    },
  }
}

export type RenderedLoadingOverlay = ReturnType<typeof renderLoadingOverlay>
