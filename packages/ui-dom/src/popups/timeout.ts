/** A restartable timeout. Starting it replaces the pending one. */
export class Timeout {
  private id: ReturnType<typeof setTimeout> | undefined

  start(delay: number, fn: () => void) {
    this.clear()
    this.id = setTimeout(() => {
      this.id = undefined
      fn()
    }, delay)
  }

  isStarted() {
    return this.id !== undefined
  }

  clear = () => {
    if (this.id !== undefined) {
      clearTimeout(this.id)
      this.id = undefined
    }
  }

  disposeEffect = () => this.clear
}

/** A frame request that replaces the pending one. */
export class Frame {
  private id: number | undefined

  request(fn: () => void) {
    this.cancel()
    this.id = requestAnimationFrame(() => {
      this.id = undefined
      fn()
    })
  }

  cancel() {
    if (this.id !== undefined) {
      cancelAnimationFrame(this.id)
      this.id = undefined
    }
  }
}

/**
 * Makes the browser resolve styles now, so the next change to the element is seen as a change.
 * An adapter that updates the DOM in a microtask would otherwise remove `[data-starting-style]`
 * before the browser ever computed a style with it, and Firefox would skip the enter transition.
 * React avoids this because its update after the frame is rendered in a later task.
 */
export function flushStyles(node: Node | null | undefined) {
  const element = node?.nodeType === 1 ? (node as Element) : node?.ownerDocument?.documentElement
  const view = element?.ownerDocument?.defaultView
  if (element && view) {
    view.getComputedStyle(element).getPropertyValue('transition-duration')
  }
}
