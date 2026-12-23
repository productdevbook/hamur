import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type { cameraCapturePrimitive as CameraCapturePrimitive } from '../src/camera-capture'
import type * as Primitive from '../src/primitive'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Options = Record<string, unknown>

const TAGS = {
  video: 'video',
  preview: 'img',
  errorMessage: 'div',
  startTrigger: 'button',
  captureTrigger: 'button',
  retakeTrigger: 'button',
  confirmTrigger: 'button',
  stopTrigger: 'button',
  deviceSelect: 'select',
  status: 'div',
  root: 'div',
} as const

type Slot = keyof typeof TAGS

/**
 * A CameraCapture over the DOM. As a renderer does, it patches a part, then tells its binding of
 * the commit, renders a new element each time a part comes back, and binds the parts children first.
 */
export function renderCameraCapture(
  k: Kernel,
  primitive: typeof CameraCapturePrimitive,
  bindPart: typeof Primitive.bindPart,
  {
    options = {} as Options,
    container = document.body as ParentNode & Node,
    props = {} as Partial<Record<Slot, Options>>,
    without = [] as Slot[],
    attach = (_slot: Slot, _element: HTMLElement) => {},
  } = {},
) {
  const instance = k.kernel.createInstance(primitive, { host: k.testHost.host(), options })
  let current = options
  const root = document.createElement('div')
  container.append(root)
  const elements = new Map<Slot, HTMLElement>([['root', root]])
  const slots = (Object.keys(TAGS) as Slot[]).filter((slot) => !without.includes(slot))
  const stops: (() => void)[] = []

  const part = (slot: Slot) => {
    const given = props[slot] ?? {}
    const handle = instance.part(slot, given)
    let unbind: ReturnType<typeof bindPart> | undefined
    let bound = false
    const patch = (attrs: Record<string, string | undefined>) => {
      const element = elements.get(slot)!
      for (const [name, value] of Object.entries(attrs)) {
        if (value === undefined) element.removeAttribute(name)
        else element.setAttribute(name, value)
      }
      if (slot === 'deviceSelect') {
        element.replaceChildren(
          ...instance.state.devices.map(({ deviceId, label }) => new Option(label, deviceId)),
        )
        ;(element as HTMLSelectElement).value = attrs.value ?? ''
      }
    }
    const place = (result: { present: boolean; attrs: Record<string, string | undefined> }) => {
      if (!result.present) {
        unbind?.()
        unbind = undefined
        if (slot !== 'root') {
          elements.get(slot)?.remove()
          elements.delete(slot)
        }
        return
      }
      if (!elements.has(slot)) {
        const element = document.createElement(TAGS[slot])
        attach(slot, element)
        elements.set(slot, element)
        root.append(element)
      }
      patch(result.attrs)
      if (bound && !unbind) unbind = bindPart(instance, slot, elements.get(slot)!, given)
      else unbind?.update({ ...given })
    }
    stops.push(handle.watch(() => given, place))
    return {
      bind() {
        bound = true
        place(handle.evaluate(given))
      },
      unbind() {
        unbind?.()
        unbind = undefined
        bound = false
      },
    }
  }

  const rendered = slots.map(part)
  for (const each of rendered) each.bind()

  return {
    instance,
    root,
    get: (slot: Slot) => elements.get(slot) ?? null,
    press: (slot: Slot) => elements.get(slot)!.click(),
    update(next: Options) {
      current = { ...current, ...next }
      instance.update(current)
    },
    /** Unbinds and binds again on the same instance, as StrictMode does. */
    rebind() {
      for (const each of rendered) each.unbind()
      instance.destroy()
      for (const each of rendered) each.bind()
      instance.keep()
    },
    unmount() {
      for (const each of rendered) each.unbind()
      for (const stop of stops) stop()
      instance.destroy()
      root.remove()
    },
  }
}

export type RenderedCameraCapture = ReturnType<typeof renderCameraCapture>

/** Puts `value` at `target[key]`; returns the undo. */
export function stub(target: object, key: string, value: unknown) {
  const own = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, writable: true, value })
  return () => {
    if (own) Object.defineProperty(target, key, own)
    else delete (target as Record<string, unknown>)[key]
  }
}
