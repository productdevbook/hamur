import type { AdaptiveOriginMiddleware } from './adaptiveOriginConstants'
import { AnchoredPosition } from './anchoredPosition'
import type { AnchoredPositionProps, AnchoredPositionResult } from './anchoredPosition'
import { POPUP_COLLISION_AVOIDANCE } from './constants'
import { componentOf, topLayerFeature, warnBeneathTopLayer } from './popup-features'
import type { TopLayer } from './popup-features'
import type { Cleanup, PopupPart, PopupRuntimeBase } from './popupRuntime'

type Props = Record<string, any>

/**
 * The UA `[popover]` box, reset before the placement so its `left` and `top` win (decision 91).
 * `inset` is written as its longhands: React warns when a shorthand meets the placement's `left`.
 */
const TOP_LAYER_BOX =
  'top:auto;right:auto;bottom:auto;left:auto;margin:0;padding:0;border:0;overflow:visible;' +
  'background:transparent;color:inherit;'

/** The floating tree nodes a positioner added, by the binding that holds them. */
const boundNodes = new WeakMap<object, object>()

/**
 * The positioner and arrow bindings of an anchored popup (Popover, Tooltip, Preview Card) over
 * the shared runtime. A popup without an anchor (Dialog) never imports them, so its bundle has no
 * Floating UI. The viewport is `createPositionerViewport`'s.
 */
export function createPopupPositioner(base: PopupRuntimeBase) {
  const { kernel, store, renderer, tree, effects, elements } = base

  // Positioner: `usePopupPositioner`; `extend` adds the component's own effects.
  let position: AnchoredPosition | undefined
  let arrowElement: Element | null = null
  function bindPositioner(
    element: HTMLElement,
    part: PopupPart,
    extra: {
      /** Measure after the framework effect that follows the part's props, not in it (NavigationMenu's). */
      deferSync?: boolean | undefined
      /** Placement defaults that differ from the shared ones (Tooltip's `side: 'top'`). */
      defaults?: Partial<AnchoredPositionProps> | undefined
      /** Preview Card's `inline` middleware. */
      inline?: AdaptiveOriginMiddleware | undefined
      /** Whether the positioner stays positioned while unmounted (Select's). */
      keepMounted?: (() => boolean) | undefined
      /** Locks a flipped placement while open (`AnchoredPositionParams.lazyFlip`). */
      lazyFlip?: (() => boolean | 'placement') | undefined
      extend?: (
        add: (deps: () => unknown[], run: () => Cleanup) => void,
        anchored: AnchoredPosition,
      ) => void
    } = {},
  ) {
    const props = () => part.props as AnchoredPositionProps & Props
    const nodeId = props().nodeId as string | undefined
    elements.nodeId = nodeId
    store.set('positionerElement', element as never)
    const nodes = tree().nodesRef.current
    let node = nodes.find((candidate) => candidate.id === nodeId)
    // A positioner that binds before the one it replaces unbinds takes over the node it added.
    const ownNode = nodeId !== undefined && (!node || boundNodes.has(node))
    const binding = {}
    if (ownNode && !node) {
      node = { id: nodeId, parentId: props().parentId ?? null }
      tree().addNode(node)
    }
    if (ownNode && node) boundNodes.set(node, binding)
    // Decided once the binds of this pass are done: a Portal binds after the Positioner it holds.
    let decided = false
    let inPlace: TopLayer | undefined
    let last: AnchoredPositionResult | undefined
    const box = () => (inPlace ? TOP_LAYER_BOX + (inPlace.fixed ? 'z-index:2147483000;' : '') : '')
    const write = (result: AnchoredPositionResult) => {
      last = result
      kernel.instance.batch(() => {
        kernel.set('positionerStyle', box() + result.style)
        kernel.set('side', result.side)
        kernel.set('align', result.align)
        kernel.set('anchorHidden', result.anchorHidden)
        kernel.set('arrowStyle', result.arrowStyle)
        kernel.set('arrowUncentered', result.arrowUncentered)
      })
      effects.flush()
    }
    const placement = () => {
      const given = props()
      const defaults = extra.defaults
      if (!defaults && !inPlace?.fixed) return given
      // `given` may hold its values as non-enumerable getters (the Solid renderer's): a spread would drop them.
      const merged: Props = Object.create(given)
      if (inPlace?.fixed) Object.defineProperty(merged, 'positionMethod', { value: 'fixed' })
      for (const key in defaults) {
        if (given[key] === undefined && !Object.hasOwn(merged, key)) {
          Object.defineProperty(merged, key, { value: (defaults as Props)[key] })
        }
      }
      return merged as AnchoredPositionProps & Props
    }
    const anchored = new AnchoredPosition(
      () => ({
        props: placement(),
        collisionAvoidance: placement().collisionAvoidance ?? POPUP_COLLISION_AVOIDANCE,
        rtl: Boolean(renderer().rtl),
        mounted: store.state.mounted,
        keepMounted: extra.keepMounted?.() ?? elements.keepMounted,
        reference: store.select('anchor'),
        domReference: store.select('anchorElement'),
        floating: store.select('positionerElement'),
        adaptiveOrigin: store.state.adaptiveOrigin,
        inline: extra.inline,
        lazyFlip: extra.lazyFlip?.(),
      }),
      write,
      { nodeId, rootStore: store, open: () => store.select('open') },
    )
    position = anchored
    anchored.setArrow(arrowElement)
    store.context.positioning = anchored.context
    if (node) node.context = anchored.context
    const cleanups: (() => void)[] = []
    const add = (deps: () => unknown[], run: () => Cleanup) => {
      cleanups.push(effects.add(deps, run))
    }
    add(
      () => [store.state.mounted],
      () => {
        // Upstream's positioner effect: only a kept-mounted positioner is there to see `mounted` end.
        if (!store.state.mounted && elements.keepMounted) store.clearPositioning()
      },
    )
    add(
      () => [
        store.state.mounted,
        store.select('anchor'),
        store.select('positionerElement'),
        store.state.adaptiveOrigin,
        renderer().rtl,
      ],
      () => anchored.sync(),
    )
    let live = true
    const component = componentOf(kernel.instance.primitive.name)
    queueMicrotask(() => {
      if (!live) return
      decided = true
      if (!elements.portal) {
        inPlace = topLayerFeature(element, component)
        elements.keepMounted = true
        kernel.set('topLayerBox', box())
        if (last) write(last)
        anchored.sync()
      }
      effects.flush()
    })
    add(
      () => [decided, store.state.mounted],
      () => {
        if (inPlace) inPlace.sync(store.state.mounted)
        else if (decided && store.state.mounted) warnBeneathTopLayer(element, component)
      },
    )
    const stopProps = part.watchProps?.(
      extra.deferSync ? () => queueMicrotask(() => live && anchored.sync()) : () => anchored.sync(),
    )
    extra.extend?.(add, anchored)
    return () => {
      live = false
      if (inPlace) {
        inPlace.release()
        elements.keepMounted = false
      }
      stopProps?.()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      anchored.dispose()
      if (position === anchored) position = undefined
      if (store.context.positioning === anchored.context) store.context.positioning = undefined
      if (ownNode && node && boundNodes.get(node) === binding) {
        boundNodes.delete(node)
        tree().removeNode(node)
      }
      if (store.state.positionerElement === element) store.set('positionerElement', null as never)
    }
  }

  function bindArrow(element: Element) {
    arrowElement = element
    position?.setArrow(element)
    return () => {
      if (arrowElement === element) arrowElement = null
      position?.setArrow(arrowElement)
    }
  }

  return { bindPositioner, bindArrow }
}
