import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type * as Primitive from '../src/primitive'
import type { zoomableViewPrimitive as ZoomableViewPrimitive } from '../src/zoomable-view'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Options = Record<string, unknown>
type Slot = keyof typeof ZoomableViewPrimitive.slots

const DIRECTIONS = ['up', 'down', 'left', 'right'] as const

/**
 * A ZoomableView over the DOM. As a renderer does, it patches a part, then tells its binding of the
 * commit, and binds the parts children first.
 */
export function renderZoomableView(
  k: Kernel,
  primitive: typeof ZoomableViewPrimitive,
  bindPart: typeof Primitive.bindPart,
  {
    options = {} as Options,
    content = document.createElement('div') as Element,
    viewportProps = {} as Options,
    container = document.body as ParentNode & Node,
  } = {},
) {
  const instance = k.kernel.createInstance(primitive, { host: k.testHost.host(), options })
  let current = options
  const stops: (() => void)[] = []
  const binds: (() => void)[] = []
  const unbinds: (() => void)[] = []

  const part = <E extends Element>(slot: Slot, element: E, parent: Node, props: Options = {}) => {
    const handle = instance.part(slot, props)
    let unbind: ReturnType<typeof bindPart> | undefined
    stops.push(handle.register(`${slot}${props.direction ?? ''}`))
    element.id = `${slot}${props.direction ?? ''}`
    element.classList.add(slot)
    parent.appendChild(element)
    stops.push(
      handle.watch(
        () => props,
        (result) => {
          for (const [name, value] of Object.entries(result.attrs)) {
            if (value === undefined) element.removeAttribute(name)
            else element.setAttribute(name, value)
          }
          unbind?.update({ ...props })
        },
      ),
    )
    binds.unshift(() => {
      unbind = bindPart(instance, slot, element, props)
    })
    unbinds.push(() => {
      unbind?.()
      unbind = undefined
    })
    return element
  }

  const make = (tag: string) => document.createElement(tag)
  const root = part('root', make('div'), container)
  const viewport = part('viewport', make('div'), root, viewportProps)
  part('content', content, viewport)
  const zoomIn = part('zoomIn', make('button'), root)
  const zoomOut = part('zoomOut', make('button'), root)
  const reset = part('reset', make('button'), root)
  const pan = Object.fromEntries(
    DIRECTIONS.map((direction) => [direction, part('pan', make('button'), root, { direction })]),
  ) as Record<(typeof DIRECTIONS)[number], HTMLElement>
  part('instructions', make('div'), root)
  const status = part('status', make('div'), root)
  for (const bind of binds) bind()
  instance.hydrated()

  return {
    instance,
    root,
    viewport,
    content: content as HTMLElement,
    zoomIn,
    zoomOut,
    reset,
    pan,
    status,
    zoom: () => Number((content as HTMLElement).style.getPropertyValue('--zoomable-view-zoom')),
    offset: () => ({
      x: Number.parseFloat(
        (content as HTMLElement).style.getPropertyValue('--zoomable-view-pan-x'),
      ),
      y: Number.parseFloat(
        (content as HTMLElement).style.getPropertyValue('--zoomable-view-pan-y'),
      ),
    }),
    update(next: Options) {
      current = { ...current, ...next }
      instance.update(current)
    },
    /** Unbinds and binds again on the same instance, as StrictMode does. */
    rebind() {
      for (const unbind of unbinds) unbind()
      instance.destroy()
      for (const bind of binds) bind()
      instance.keep()
    },
    unmount() {
      for (const unbind of unbinds) unbind()
      for (const stop of stops) stop()
      instance.destroy()
      root.remove()
    },
  }
}
