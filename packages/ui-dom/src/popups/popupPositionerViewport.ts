import { adaptiveOrigin } from './adaptiveOriginMiddleware'
import { createAnimationsFinished } from './animations'
import { PopupAutoResize } from './popupAutoResize'
import type { Cleanup, PopupRuntimeBase } from './popupRuntime'
import {
  calculateRelativePosition,
  captureViewportContent,
  endViewportMeasure,
  getActivationDirection,
  getPreviousContainerStyle,
  PopupContentKey,
  shouldStartViewportTransition,
  startViewportMeasure,
} from './popupViewport'
import { Frame } from './timeout'

/**
 * The viewport binding of an anchored popup with a Viewport part (`usePopupViewport` and
 * `usePopupAutoResize`): Popover, Tooltip, Menu and Preview Card. Select, Combobox and Tour have
 * no Viewport, so their bundles leave it out.
 */
export function createPositionerViewport(base: PopupRuntimeBase) {
  const { kernel, store, renderer, effects, elements, flushSync } = base

  function bindViewport(element: HTMLElement) {
    elements.viewport = element
    const cleanups: (() => void)[] = []
    const add = (deps: () => unknown[], run: () => Cleanup) => cleanups.push(effects.add(deps, run))
    const current = () => element.querySelector<HTMLElement>(':scope > [data-current]')
    let previousNode: HTMLElement | null = null
    let previousContainer: HTMLElement | null = null
    let captured: HTMLElement | null = null

    let lastHandled: Element | null = null
    let previousTrigger: Element | null = null
    let dimensions: { width: number; height: number } | null = null
    const contentKey = new PopupContentKey(store.state.activeTriggerId, store.state.payload)
    let counter = 0
    const cleanupFrame = new Frame()
    let cleanupController: AbortController | null = null
    const capture = () => {
      const source = current()
      if (source) captured = captureViewportContent(source)
    }
    const writeView = (offset: ReturnType<typeof calculateRelativePosition> | null) =>
      kernel.instance.batch(() => {
        kernel.set('transitioning', previousNode != null)
        if (offset !== undefined) kernel.set('activationDirection', getActivationDirection(offset))
      })
    const removePrevious = () => {
      previousContainer?.remove()
      previousContainer = null
      previousNode = null
      dimensions = null
      captured = null
      writeView(null)
      kernel.set('activationDirection', undefined)
    }
    add(
      () => [store.select('open'), store.state.mounted],
      () => {
        if (!store.select('open') || !store.state.mounted) lastHandled = null
      },
    )
    add(
      () => [store.select('open'), store.state.activeTriggerElement],
      () => {
        const open = store.select('open') as boolean
        const trigger = store.state.activeTriggerElement
        const before = previousTrigger
        previousTrigger = open ? trigger : null
        // The parts have not rendered the new trigger's content yet: this is the previous one.
        if (open && trigger !== before) capture()
        if (
          shouldStartViewportTransition({
            open,
            activeTrigger: trigger,
            previousActiveTrigger: before,
            lastHandledTrigger: lastHandled,
            hasCapturedContent: captured != null,
          }) &&
          trigger &&
          before
        ) {
          previousNode = captured
          lastHandled = trigger
          cleanupController?.abort()
          const container = element.ownerDocument.createElement('div')
          container.setAttribute('data-previous', '')
          container.setAttribute('inert', '')
          const style = getPreviousContainerStyle(dimensions)
          for (const key in style) container.style.setProperty(key, style[key])
          if (previousNode) container.replaceChildren(...Array.from(previousNode.childNodes))
          previousContainer?.remove()
          previousContainer = container
          element.prepend(container)
          writeView(calculateRelativePosition(before, trigger))
          kernel.set('viewportStarting', true)
          cleanupFrame.request(() => {
            flushSync(() => {
              kernel.set('viewportStarting', false)
              container.setAttribute('data-ending-style', '')
            })
            const controller = new AbortController()
            cleanupController = controller
            createAnimationsFinished({
              getElement: current,
              waitForStartingStyleRemoved: true,
              flush: flushSync,
            }).run(removePrevious, controller.signal)
          })
        }
      },
    )
    let keyTrigger = store.state.activeTriggerId
    const rearmFrame = new Frame()
    add(
      () => [store.state.activeTriggerId, store.state.payload],
      () => {
        const changed = contentKey.update(store.state.activeTriggerId, store.state.payload)
        if (changed) counter += 1
        const lagging = changed && keyTrigger === store.state.activeTriggerId
        keyTrigger = store.state.activeTriggerId
        // A payload that arrives after the switch remounts the current container mid-morph: it
        // starts again from its starting style, and the watcher that removes the previous one
        // waits for its animations.
        const restarting = lagging && previousNode != null
        kernel.instance.batch(() => {
          kernel.set('viewportKey', PopupContentKey.getKey(store.state.activeTriggerId, counter))
          if (restarting) kernel.set('viewportStarting', true)
        })
        if (restarting) {
          cleanupController?.abort()
          rearmFrame.request(() => {
            flushSync(() => kernel.set('viewportStarting', false))
            const controller = new AbortController()
            cleanupController = controller
            createAnimationsFinished({
              getElement: current,
              waitForStartingStyleRemoved: true,
              flush: flushSync,
            }).run(removePrevious, controller.signal)
          })
        }
      },
    )
    store.set('adaptiveOrigin', adaptiveOrigin as never)
    const autoResize = new PopupAutoResize(
      () => ({
        popupElement: store.state.popupElement,
        positionerElement: store.state.positionerElement,
        mounted: store.state.mounted,
        side: kernel.instance.state.side,
        direction: renderer().rtl ? 'rtl' : 'ltr',
        onMeasureLayout: () => startViewportMeasure(current(), previousContainer),
        onMeasureLayoutComplete: (previous) => {
          endViewportMeasure(current(), previousContainer)
          if (previous) {
            dimensions = previous
            const style = getPreviousContainerStyle(previous)
            for (const key in style) previousContainer?.style.setProperty(key, style[key])
          }
        },
      }),
      (fn, signal) =>
        createAnimationsFinished({
          getElement: () => store.state.popupElement,
          waitForStartingStyleRemoved: true,
          flush: flushSync,
        }).run(fn, signal),
    )
    add(
      () => [
        store.state.payload,
        store.state.popupElement,
        store.state.positionerElement,
        store.state.mounted,
        kernel.instance.state.side,
        renderer().rtl,
      ],
      () => autoResize.sync(),
    )
    return () => {
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      cleanupFrame.cancel()
      rearmFrame.cancel()
      cleanupController?.abort()
      autoResize.dispose()
      removePrevious()
      store.set('adaptiveOrigin', undefined as never)
      if (elements.viewport === element) elements.viewport = null
    }
  }

  return bindViewport
}
