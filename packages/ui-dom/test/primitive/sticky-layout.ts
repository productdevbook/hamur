/** Layout for layers in jsdom, which has none: a scroll container and elements pinned in it. */

export interface LayerBox {
  position?: 'sticky' | 'fixed' | 'static'
  side?: 'top' | 'bottom'
  /** The computed inset, from `--sticky-offset` on the element. */
  inset?: (offset: number) => number
  /** The top of its place in the flow. */
  flow?: number
  height?: number
  /** Where its containing block ends. */
  end?: number
}

/** A ResizeObserver the test calls by hand. */
export class Resizes {
  static callbacks = new Set<() => void>()
  constructor(private callback: () => void) {
    Resizes.callbacks.add(callback)
  }
  observe(_element?: Element) {}
  unobserve() {}
  disconnect() {
    Resizes.callbacks.delete(this.callback)
  }
  static fire() {
    for (const callback of Array.from(Resizes.callbacks)) callback()
  }
}

const rect = (top: number, height: number) =>
  ({ top, bottom: top + height, height, left: 0, right: 100, width: 100 }) as DOMRect

/** The px between the window's top and the container's. */
const PORT_TOP = 100

export function createLayout() {
  const win = document.defaultView!
  const boxes = new Map<Element, LayerBox>()
  const real = win.getComputedStyle.bind(win)
  const observer = Object.getOwnPropertyDescriptor(win, 'ResizeObserver')
  Object.defineProperty(win, 'ResizeObserver', { configurable: true, value: Resizes })

  const insetOf = (element: HTMLElement, box: LayerBox) =>
    (box.inset ?? (() => 0))(parseFloat(element.style.getPropertyValue('--sticky-offset')) || 0)
  const positionOf = (element: HTMLElement, box: LayerBox) =>
    element.style.position || (box.position ?? 'sticky')

  win.getComputedStyle = ((element: HTMLElement, pseudo?: string) => {
    const style = real(element, pseudo)
    const box = boxes.get(element)
    if (!box) return style
    const pinned: Record<string, string> = {
      position: positionOf(element, box),
      top: 'auto',
      bottom: 'auto',
      [box.side ?? 'top']: `${insetOf(element, box)}px`,
    }
    return new Proxy(style, {
      get(target, key) {
        if (typeof key === 'string' && key in pinned) return pinned[key]
        const value = Reflect.get(target, key, target)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
  }) as typeof win.getComputedStyle

  function container(height = 600, content = 3000) {
    const scroller = document.createElement('div')
    scroller.style.overflowY = 'auto'
    document.body.append(scroller)
    /** `scale` is a transform around the container's top edge: only what is drawn has it. */
    const size = { height, content, top: 0, scale: 1 }
    const scrollTop = (top: number) => {
      size.top = top
    }
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, get: () => size.height },
      offsetHeight: { configurable: true, get: () => size.height },
      scrollHeight: { configurable: true, get: () => size.content },
      scrollTop: { configurable: true, get: () => size.top, set: scrollTop },
    })
    scroller.scrollTo = ((options: ScrollToOptions) => (size.top = options.top!)) as never
    scroller.getBoundingClientRect = () => rect(PORT_TOP, size.height * size.scale)
    return {
      scroller,
      size,
      scrollTo(top: number) {
        size.top = top
        scroller.dispatchEvent(new Event('scroll'))
      },
      /** Gives `element`, a child of the container, a place in it. */
      place<E extends HTMLElement>(element: E, box: LayerBox): E {
        boxes.set(element, box)
        Object.defineProperty(element, 'offsetHeight', {
          configurable: true,
          get: () => Math.round(box.height ?? 40),
        })
        element.getClientRects = () => (element.isConnected ? [{}] : []) as never
        element.getBoundingClientRect = () => {
          const { side = 'top', flow = 0, height: tall = 40, end = Infinity } = box
          const position = positionOf(element, box)
          const inset = insetOf(element, box)
          const natural = flow - size.top
          let top = natural
          if (position === 'fixed') {
            return rect(side === 'top' ? inset : size.height - inset - tall, tall)
          }
          if (position === 'sticky' && side === 'top') {
            top = Math.max(natural, Math.min(inset, end - size.top - tall))
          } else if (position === 'sticky') {
            top = Math.min(natural, size.height - inset - tall)
          }
          return rect(PORT_TOP + top * size.scale, tall * size.scale)
        }
        return element
      },
    }
  }

  return {
    container,
    restore() {
      win.getComputedStyle = real
      Resizes.callbacks.clear()
      if (observer) Object.defineProperty(win, 'ResizeObserver', observer)
      else delete (win as { ResizeObserver?: unknown }).ResizeObserver
    },
  }
}

/** The microtask a changed layer is measured in. */
export const settle = () => Promise.resolve()
