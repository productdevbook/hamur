/**
 * The parts only an anchored popup has: the Positioner and the Viewport that keeps the previous
 * content while a trigger switch moves it (`current` and `starting` markers). A Dialog's parts
 * never import this module; every other popup's `anchoredPopupParts` does.
 */
import { defineComponent, h, nextTick, onMounted, onScopeDispose, onUpdated, provide } from 'vue'
import type { VNode } from 'vue'
import { awakeApi as runtime } from '@hamur/ui-core/primitive/index'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { boundedSlot } from './listbox/lives'
import { popupParts, popupRoot, WithinKey } from './primitive-popup'
import type { PopupKit, PopupParts, PopupPartsOptions, RootExtra, Tracker } from './primitive-popup'
import { createParts, useSelect, usePart } from './primitive'
import type { PartLife, RootCapability, Tags, UsePartProps } from './primitive'
import { isHydrating, isServerRendering } from './server'
import { FloatingNode, useFloatingNodeId, useFloatingParentNodeId, useFloatingTree } from './tree'
import { resolveElementTarget } from './useRender'

type Children = ((slot: any) => VNode[]) | undefined

const flag = (value: unknown) => (value === '' ? true : value)
const viewportOf = (state: { viewportKey: string; viewportStarting: boolean }) =>
  `${state.viewportStarting ? '+' : ''}${state.viewportKey}`

/** `own`, the popup's root, and `extra`, the component's, as one root. */
const mergeCapability = (own: RootCapability, extra: RootCapability): RootCapability => ({
  props: { ...own.props, ...extra.props },
  deferred: extra.deferred,
  outside: extra.outside,
  triggerOutside: extra.triggerOutside,
  tag: extra.tag,
  before(props, attrs, changes) {
    const first = own.before!(props, attrs, changes)
    const second = extra.before?.(props, attrs, changes)
    return second ? () => ({ ...first(), ...second() }) : first
  },
  setup(instance, props, attrs, expose, sync) {
    const first = own.setup(instance, props, attrs, expose, sync)
    const second = extra.setup(instance, props, attrs, expose, sync)
    return {
      ...first,
      ...(second.wrap && { wrap: second.wrap }),
      ...(second.slot && { slot: second.slot }),
      ...(second.end && { end: second.end }),
      ...(second.element && { element: second.element }),
      attrs: (value) => second.attrs(first.attrs(value)),
      after: () => [...first.after(), ...second.after()],
    }
  },
})

const tracker = (afterBinds: boolean | undefined): Tracker => {
  let active = false
  let settle: (() => void) | undefined
  return {
    rendering: (server) => active || (Boolean(afterBinds) && server),
    // The options are read in a `pre` watcher too, which the root's `updated` may not follow.
    begin() {
      if (!active && !isServerRendering()) {
        active = true
        void nextTick(() => active && settle?.())
      }
    },
    setup(instance) {
      // A part with a life binds in a microtask while hydrating: the commit waits for it.
      let waiting = Boolean(afterBinds) && isHydrating()
      const commit = () => {
        if (waiting) return
        active = false
        runtime(instance)?.commit?.()
      }
      onMounted(
        waiting
          ? () =>
              void Promise.resolve().then(() => {
                waiting = false
                commit()
              })
          : commit,
      )
      settle = commit
      onUpdated(commit)
    },
  }
}

const kit: PopupKit = {
  use: usePart,
  parts: createParts,
  bound: boundedSlot,
  capability(primitive, root: RootExtra | undefined, extra: RootCapability | undefined, commits) {
    const own = popupRoot(primitive, root, commits ? () => tracker(extra?.afterBinds) : undefined)
    return extra ? mergeCapability(own, extra) : own
  },
  Positioner(base, tags, component, lives, bound, inTree, rootNode, useInstance, withSlotState) {
    return defineComponent({
      name: `${component}Positioner`,
      inheritAttrs: false,
      props: base.Positioner.props,
      setup(props: UsePartProps, { attrs, slots, expose }) {
        const instance = useInstance()
        const children = bound ? bound() : (slot: Children) => slot
        const tree = useFloatingTree()
        const parentId = useFloatingParentNodeId()
        const ownNode = inTree && !rootNode
        const nodeId = ownNode
          ? useFloatingNodeId(() => tree)
          : rootNode
            ? (parentId ?? undefined)
            : undefined
        provide(WithinKey, 'positioner')
        // The node it wraps the element in would make `$el` the fragment's anchor.
        let element: Element | undefined
        expose({
          get $el() {
            return element ?? null
          },
        })
        let life: ReturnType<PartLife>
        const part = usePart(
          instance,
          'positioner',
          tags.positioner,
          (value) => {
            element = value
            life?.style?.reset()
          },
          true,
          () => life?.style,
        )
        life = lives.positioner?.(instance, props, attrs, () => element)
        const render = () =>
          part(
            {
              ...props,
              anchor: resolveElementTarget(props.anchor),
              sticky: flag(props.sticky),
              disableAnchorTracking: flag(props.disableAnchorTracking),
              nodeId,
              parentId: rootNode ? undefined : parentId,
            },
            attrs,
            children(withSlotState(slots.default as Children)),
          )
        // The part renders in this component, not in the node's slot: the subscription it renews
        // in `onUpdated` belongs to the component whose render read the state.
        return () => {
          const node = render()
          return ownNode ? h(FloatingNode, { id: nodeId }, () => node) : node
        }
      },
    })
  },
  viewport(instance, tags, props, attrs, slots) {
    const view = useSelect(instance, viewportOf)
    let element: Element | undefined
    // The runtime ends the starting styles inside `flushSync` and reads the animations that
    // follow; Vue has no synchronous commit, so the attribute is removed as the state changes.
    const stop = instance.watch((tracker) => {
      if (!instance.view(tracker).state.viewportStarting) {
        element?.querySelector(':scope > [data-current]')?.removeAttribute('data-starting-style')
      }
    })
    onScopeDispose(stop)
    const part = usePart(
      instance,
      'viewport',
      tags.viewport,
      (value) => {
        element = value
      },
      true,
    )
    return () => {
      const starting = view.value.startsWith('+')
      return part({ ...props }, attrs, (slot) => [
        h(
          'div',
          {
            key: view.value.replace('+', ''),
            'data-current': '',
            'data-starting-style': starting ? '' : undefined,
          },
          slots.default?.(slot),
        ),
      ])
    }
  },
}

/** The parts of an anchored popup primitive, made once. */
export function anchoredPopupParts<
  P extends Primitive,
  const T extends Tags<P>,
  X = {},
  S = {},
  L extends Record<string, PartLife<any, any>> = {},
>(
  primitive: P,
  tags: T,
  component: string,
  provided: Record<string, Primitive> = {},
  options?: PopupPartsOptions<X, S, L>,
): PopupParts<P, T, X, S, L> {
  return popupParts(
    primitive as Primitive,
    tags as never,
    component,
    provided,
    options as never,
    kit,
  ) as never
}
