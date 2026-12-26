import { Frame } from './timeout'

export function onFrame(view: Window | null, callback: () => void) {
  let id = view?.requestAnimationFrame(() => {
    id = undefined
    callback()
  })
  return () => {
    if (id !== undefined) view?.cancelAnimationFrame(id)
    id = undefined
  }
}

export function isFinite(animation: Animation) {
  return animation.effect?.getComputedTiming?.().iterations !== Infinity
}

/**
 * Runs `callback` once the element's animations finish. `waitForStartingStyle` waits for
 * `[data-starting-style]` to be removed first, so opening animations have started.
 */
export function afterAnimations(
  element: HTMLElement,
  waitForStartingStyle: boolean,
  callback: () => void,
  signal: AbortSignal,
) {
  if (
    typeof element.getAnimations !== 'function' ||
    (globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED
  ) {
    callback()
    return
  }

  const exec = () => {
    Promise.all(
      element
        .getAnimations()
        .filter(isFinite)
        .map((animation) => animation.finished),
    ).then(
      () => {
        if (!signal.aborted) {
          callback()
        }
      },
      () => {
        // A canceled animation may have a replacement.
        if (!signal.aborted) {
          exec()
        }
      },
    )
  }

  if (waitForStartingStyle && element.hasAttribute('data-starting-style')) {
    const observer = new MutationObserver(() => {
      if (!element.hasAttribute('data-starting-style')) {
        observer.disconnect()
        exec()
      }
    })
    observer.observe(element, { attributes: true, attributeFilter: ['data-starting-style'] })
    signal.addEventListener('abort', () => observer.disconnect(), { once: true })
    return
  }

  signal.addEventListener('abort', onFrame(element.ownerDocument.defaultView ?? window, exec), {
    once: true,
  })
}

const STARTING_STYLE_ATTRIBUTE = 'data-starting-style'

const noop = () => {}

/** Collects lookups made in the same task and serves them in a microtask. */
function createMicrotaskQueue<T>(flush: (items: T[]) => void) {
  let pending: T[] = []
  return (item: T) => {
    if (!pending.length) {
      queueMicrotask(() => {
        const items = pending
        pending = []
        flush(items)
      })
    }
    pending.push(item)
  }
}

/**
 * Passes each element's animations to its callback in a microtask. In Blink, `getAnimations()` on
 * an element without animations returns early, but otherwise sorts every animation in the tree.
 * Once an element with animations is found, the remaining elements of its tree are served by one
 * `getAnimations()` call on the tree's root.
 */
export const getAnimationsBatched: AnimationLookup = /* @__PURE__ */ createMicrotaskQueue<
  [element: Element, callback: (animations: Animation[]) => void]
>((lookups) => {
  const animationsByElement = new Map<Element, Animation[] | undefined>()
  for (const [element] of lookups) {
    animationsByElement.set(element, undefined)
  }
  let remaining = animationsByElement.size
  let animatedRoot: (Node & Partial<DocumentOrShadowRoot>) | undefined
  let animationsByTarget: Map<Element | null, Animation[]> | undefined

  for (const [element, callback] of lookups) {
    let animations = animationsByElement.get(element)
    if (!animations) {
      remaining -= 1
      const root: Node & Partial<DocumentOrShadowRoot> = element.getRootNode()
      if (root === animatedRoot && !animationsByTarget) {
        animationsByTarget = new Map()
        for (const animation of root.getAnimations!()) {
          const effect = animation.effect as KeyframeEffect
          // `element.getAnimations()` excludes animations of the element's pseudo-elements.
          if (!effect.pseudoElement) {
            animationsByTarget.set(effect.target, [
              ...(animationsByTarget.get(effect.target) ?? []),
              animation,
            ])
          }
        }
      }
      animations =
        root === animatedRoot ? (animationsByTarget!.get(element) ?? []) : element.getAnimations()
      if (remaining > 1 && animations.length && element.isConnected && root.getAnimations) {
        animatedRoot ??= root
      }
      animationsByElement.set(element, animations)
    }
    callback(animations)
  }
})

export type AnimationLookup = (
  lookup: [element: Element, callback: (animations: Animation[]) => void],
) => void

export interface AnimationsFinishedOptions {
  getElement(): HTMLElement | null | undefined
  /** Waits for `[data-starting-style]` to be removed before looking at the animations. */
  waitForStartingStyleRemoved?: boolean | undefined
  /**
   * Looks animations up together with other elements asked for in the same task: pass
   * `getAnimationsBatched`.
   */
  batch?: AnimationLookup | undefined
  /**
   * Runs the callback once the animations finished. An adapter flushes its pending updates
   * synchronously here so the browser does not paint between the animation and the unmount.
   */
  flush?: ((callback: () => void) => void) | undefined
}

/**
 * Creates a function that runs a callback once every animation on the element has finished,
 * waiting for replacements when one is canceled. Asking again cancels the earlier pending request.
 */
export function createAnimationsFinished(options: AnimationsFinishedOptions) {
  const { getElement, waitForStartingStyleRemoved = false, batch, flush } = options
  const frame = new Frame()
  let attributeObserver: MutationObserver | undefined
  let request = 0

  const cancel = () => {
    request += 1
    frame.cancel()
    attributeObserver?.disconnect()
    attributeObserver = undefined
  }

  const run = (fnToExecute: () => void, signal: AbortSignal | null = null) => {
    cancel()
    const own = request
    const whenCurrent = (step: () => void) => () => {
      if (own === request && !signal?.aborted) step()
    }

    const element = getElement()
    if (element == null) {
      return
    }

    if (
      typeof element.getAnimations !== 'function' ||
      (globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED
    ) {
      fnToExecute()
      return
    }

    const done = () => {
      if (flush) {
        flush(fnToExecute)
      } else {
        fnToExecute()
      }
    }

    const exec = () => {
      const waitForAnimations = (animations: Animation[]) => {
        // Discard fulfilled values so unfinished animations cannot retain their targets.
        Promise.all(
          animations.filter(isFinite).map((animation) => animation.finished.then(noop)),
        ).then(
          whenCurrent(done),
          // An animation can be canceled because a property it depends on changed while it
          // played. Wait for the element's current animations, which include a replacement.
          whenCurrent(exec),
        )
      }
      // The element may have been replaced since `run` (a part made again): wait on the current one.
      const current = getElement() ?? element
      if (batch) {
        batch([current, waitForAnimations])
      } else {
        waitForAnimations(current.getAnimations())
      }
    }

    if (waitForStartingStyleRemoved) {
      // Without `[data-starting-style]`, wait one more frame so opening animations register.
      if (!element.hasAttribute(STARTING_STYLE_ATTRIBUTE)) {
        frame.request(exec)
        return
      }
      const observer = new MutationObserver(() => {
        if (!element.hasAttribute(STARTING_STYLE_ATTRIBUTE)) {
          observer.disconnect()
          exec()
        }
      })
      attributeObserver = observer
      observer.observe(element, { attributes: true, attributeFilter: [STARTING_STYLE_ATTRIBUTE] })
      signal?.addEventListener('abort', () => observer.disconnect(), { once: true })
      return
    }

    frame.request(exec)
  }

  return { run, cancel }
}
