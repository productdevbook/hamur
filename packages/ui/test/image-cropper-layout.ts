const sizes = { naturalWidth: 1200, naturalHeight: 800, clientWidth: 400, clientHeight: 300 }

class ImmediateResizeObserver {
  constructor(private callback: ResizeObserverCallback) {}

  observe(target: Element) {
    const box = { inlineSize: target.clientWidth, blockSize: target.clientHeight }
    queueMicrotask(() =>
      this.callback(
        [
          {
            target,
            contentRect: { width: box.inlineSize, height: box.blockSize },
            contentBoxSize: [box],
            borderBoxSize: [box],
            devicePixelContentBoxSize: [box],
          },
        ] as unknown as ResizeObserverEntry[],
        this as unknown as ResizeObserver,
      ),
    )
  }

  unobserve() {}

  disconnect() {}
}

function patch(target: object, key: string, descriptor: PropertyDescriptor) {
  const previous = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, ...descriptor })
  return () => {
    if (previous) Object.defineProperty(target, key, previous)
    else Reflect.deleteProperty(target, key)
  }
}

/** Gives jsdom a 1,200 by 800 loaded image and a 400 by 300 Viewport; returns the undo. */
export function stubImageCropperLayout() {
  const undo = [
    patch(HTMLImageElement.prototype, 'complete', { get: () => true }),
    patch(HTMLImageElement.prototype, 'naturalWidth', { get: () => sizes.naturalWidth }),
    patch(HTMLImageElement.prototype, 'naturalHeight', { get: () => sizes.naturalHeight }),
    patch(HTMLImageElement.prototype, 'decode', { writable: true, value: () => Promise.resolve() }),
    patch(Element.prototype, 'clientWidth', { get: () => sizes.clientWidth }),
    patch(Element.prototype, 'clientHeight', { get: () => sizes.clientHeight }),
    patch(document.defaultView!, 'ResizeObserver', {
      writable: true,
      value: ImmediateResizeObserver,
    }),
  ]
  return () => undo.toReversed().forEach((restore) => restore())
}

export const IMAGE_SRC =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
