import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type * as Primitive from '../src/primitive'
import type * as RollingNumber from '../src/rolling-number'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Options = Record<string, unknown>
type Slot = keyof typeof RollingNumber.rollingNumberTags

/**
 * A RollingNumber over the DOM. As a renderer does, it patches the parts, binds the new ones and
 * then tells the Root's binding of the commit. A `deferred` one patches after the step that changed
 * the state.
 */
export function renderRollingNumber(
  k: Kernel,
  module: typeof RollingNumber,
  bindPart: typeof Primitive.bindPart,
  {
    options = {} as Options,
    container = document.body as Element,
    deferred = false,
    env = 'browser' as 'browser' | 'server',
  } = {},
) {
  const instance = k.kernel.createInstance(module.rollingNumberPrimitive, {
    host: k.testHost.host(env),
    options: { locale: 'en-US', ...options } as never,
  })
  let current: Options = { locale: 'en-US', ...options }
  const elements = new Map<string, { element: HTMLElement; unbind?: ReturnType<typeof bindPart> }>()
  let isBound = false

  type Node = { id: string; slot: Slot; props?: Options; children?: Node[]; text?: string }
  const render = (tracker?: Parameters<typeof instance.view>[0]): Node => {
    const view = instance.view(tracker)
    const state = view.state as never
    const read = view.options as never
    const display = module.getRollingNumberDisplay(state, read)
    const place = (item: (typeof display.number)[number]): Node =>
      item.kind === 'text'
        ? { id: item.key, slot: 'text', props: { place: item }, text: item.text }
        : {
            id: item.key,
            slot: 'digit',
            props: { place: item },
            children: item.glyphs.map((glyph) => ({
              id: `${item.key}/${glyph.id}`,
              slot: 'glyph',
              props: { glyph },
              text: glyph.text,
            })),
          }
    return {
      id: 'root',
      slot: 'root',
      children: [
        { id: 'value', slot: 'value', text: module.getRollingNumberText(state, read) },
        {
          id: 'display',
          slot: 'display',
          children: [
            ...display.before.map((item) => ({ ...place(item), id: `before/${item.key}` })),
            { id: 'number', slot: 'number', children: display.number.map(place) },
            ...display.after.map((item) => ({ ...place(item), id: `after/${item.key}` })),
          ],
        },
        { id: 'status', slot: 'status' },
      ],
    }
  }

  const patch = (node: Node, tracker?: Parameters<typeof instance.view>[0]) => {
    const seen = new Set<string>()
    const steps: (() => void)[] = []
    const visit = ({ id, slot, props = {}, children, text }: Node): HTMLElement | null => {
      const result = instance.part(slot).evaluate(props, tracker)
      if (!result.present) return null
      seen.add(id)
      const nested = children?.map(visit).filter((child) => child !== null)
      let mounted = elements.get(id)
      if (!mounted) {
        mounted = { element: document.createElement(module.rollingNumberTags[slot]) }
        elements.set(id, mounted)
      }
      const { element } = mounted
      const entry = mounted
      steps.push(() => {
        for (const [name, value] of Object.entries(result.attrs)) {
          if (value === undefined) element.removeAttribute(name)
          else if (element.getAttribute(name) !== value) element.setAttribute(name, value)
        }
        if (text !== undefined && element.textContent !== text) element.textContent = text
        nested?.forEach((child, index) => {
          if (element.children[index] !== child) {
            element.insertBefore(child, element.children[index] ?? null)
          }
        })
        while (nested && element.children.length > nested.length) element.lastElementChild!.remove()
        if (slot === 'root' && !element.isConnected) container.append(element)
        if (isBound && !entry.unbind) entry.unbind = bindPart(instance, slot, element, props)
        else entry.unbind?.update({ ...props })
      })
      return element
    }
    visit(node)
    return () => {
      for (const [id, { unbind }] of elements) {
        if (!seen.has(id)) {
          unbind?.()
          elements.delete(id)
        }
      }
      for (const step of steps) step()
    }
  }

  let stop = () => {}
  const mount = () => {
    isBound = env === 'browser'
    stop = instance.watch((tracker) => {
      const commit = patch(render(tracker), tracker)
      if (deferred) queueMicrotask(commit)
      else commit()
    })
  }
  mount()

  const root = elements.get('root')!.element
  const unbind = () => {
    for (const entry of elements.values()) {
      entry.unbind?.()
      entry.unbind = undefined
    }
  }
  return {
    instance,
    root,
    /** The text a screen reader and a copy get. */
    get value() {
      return elements.get('value')!.element.textContent
    },
    get display() {
      return elements.get('display')!.element
    },
    get status() {
      return elements.get('status')?.element ?? null
    },
    get digits() {
      return Array.from(root.querySelectorAll<HTMLElement>('[data-slot="rolling-number-digit"]'))
    },
    get glyphs() {
      return Array.from(root.querySelectorAll<HTMLElement>('[data-slot="rolling-number-glyph"]'))
    },
    update(next: Options) {
      current = { ...current, ...next }
      instance.update(current as never)
    },
    /** Unbinds and binds again on the same instance, as StrictMode does. */
    rebind() {
      stop()
      unbind()
      instance.destroy()
      mount()
      instance.keep()
    },
    unmount() {
      stop()
      unbind()
      instance.destroy()
      root.remove()
    },
  }
}

export type RenderedRollingNumber = ReturnType<typeof renderRollingNumber>
