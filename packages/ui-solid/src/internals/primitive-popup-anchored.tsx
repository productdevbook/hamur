/**
 * The parts only an anchored popup has: the Positioner and the Viewport that keeps the previous
 * content while a trigger switch moves it. A Dialog's parts never import this module; every other
 * popup's `anchoredPopupParts` does.
 */
import { createComponent, createMemo, createUniqueId, merge, onCleanup, untrack } from 'solid-js'
import { useProvidedDirection } from './direction'
import { usePart, useSelect } from './primitive'
import type { UsePartProps } from './primitive'
import { popupParts, Within } from './primitive-popup'
import type { PopupKit } from './primitive-popup'
import { triggerGuards } from './popups/FocusGuard'
import { FloatingNodeContext, useFloatingParentNodeId, useFloatingTree } from './popups/tree'

const viewportOf = (state: { viewportKey: string; viewportStarting: boolean }) =>
  `${state.viewportStarting ? '+' : ''}${state.viewportKey}`

const kit: PopupKit = {
  direction: useProvidedDirection,
  trigger: triggerGuards,
  Positioner(useInstance, tag, inTree) {
    return function Positioner(props: UsePartProps) {
      const instance = useInstance()
      const tree = useFloatingTree()
      const parentId = useFloatingParentNodeId()
      const nodeId = `base-ui-${createUniqueId()}`
      const node = { id: nodeId, parentId }
      if (inTree) {
        tree?.addNode(node as never)
        onCleanup(() => tree?.removeNode(node as never))
      }
      const within = () =>
        createComponent(Within, {
          value: 'positioner',
          get children() {
            return props.children
          },
        })
      return usePart(
        instance,
        'positioner',
        merge(props, {
          nodeId: inTree ? nodeId : undefined,
          parentId,
          get children() {
            return inTree
              ? createComponent(FloatingNodeContext, {
                  value: { id: nodeId },
                  get children() {
                    return within()
                  },
                })
              : within()
          },
        }) as UsePartProps,
        tag,
      )
    }
  },
  viewport(instance, props, tag) {
    const view = useSelect(instance, viewportOf)
    const key = createMemo(() => view().replace('+', ''))
    const current = createMemo(() => {
      key()
      return untrack(() => (
        <div data-current="" data-starting-style={view().startsWith('+') ? '' : undefined}>
          {props.children}
        </div>
      ))
    })
    return usePart(
      instance,
      'viewport',
      merge(props, {
        get children() {
          return current()
        },
      }) as UsePartProps,
      tag,
    )
  },
}

/** The parts of an anchored popup primitive, made once. */
export function anchoredPopupParts(...args: Parameters<typeof popupParts>) {
  return popupParts(args[0], args[1], args[2], args[3], args[4], args[5], kit)
}
