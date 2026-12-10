/** What a renderer implements once for every popup primitive: the `popup` capability. */
import {
  createComponent,
  createContext,
  createMemo,
  createEffect,
  createSignal,
  createUniqueId,
  flush,
  merge,
  Show,
  untrack,
  useContext,
} from 'solid-js'
import type { Component } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer, Portal as MountPortal } from '@solidjs/web'
import { awakeApi as runtime, optionKeys } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { DISMISS_CAPTURE_KEYS } from '@hamur/ui-dom/popups/dismiss'
import type { useProvidedDirection } from './direction'
import { useIsHydrating } from './hydration'
import {
  slotParts,
  detachedInstance,
  instanceContext,
  invoke,
  pick,
  usePart,
  usePrimitive,
  useRootInstance,
  useSelect,
} from './primitive'
import type { RootCapability, UsePartProps } from './primitive'
import { OutsideGuards, placePopupPortal } from './popups/FocusGuard'
import type { triggerGuards } from './popups/FocusGuard'
import { nodePortalContext, PortalContext, usePortalContext } from './popups/FloatingPortal'
import { watchPre } from './popups/effects'
import { releasedAtPartEnd } from './release'
import { createRootUpdate } from './rootUpdate'
import { refsWith, usePortalTarget, useTriggerInstance } from './popups/popupParts'
import { createPopupBubbling, PopupBubblingContext, usePortalBubbling } from './popups/bubbling'
import { FloatingTreeContext, FloatingTreeStore, useFloatingTree } from './popups/tree'

export type { PartProps } from './Element'
export type { AnchorPositioningProps } from './popups/positionerProps'

type Props = Record<string, any>
interface Handle {
  readonly instance: AnyInstance | null
  subscribeStore(listener: () => void): () => void
  attach(instance: AnyInstance): () => void
}

export const Within = createContext<'portal' | 'positioner' | null>(null)
const payloadOf = (state: { payload: unknown }) => state.payload
const guardsOf = (state: { guards: boolean }) => state.guards

/** A portal part: the slot's element in the container (`document.body`), its subtree inside it. */
export function usePortalPart(instance: AnyInstance, props: Props, tag: string, kit?: PopupKit) {
  const parent = usePortalContext()
  const [node, setNode] = createSignal<HTMLElement | null>(null, { ownedWrite: true })
  const target = usePortalTarget(
    () => props.container,
    () => parent?.portalNode,
  )
  usePortalBubbling(node)
  // A nested portal, old glue or primitive, mounts inside this one, as upstream's portals nest.
  const legacyPortal = nodePortalContext(node)
  const generated = `base-ui-${createUniqueId()}`
  const element = () =>
    untrack(() => {
      const setPortalNode = releasedAtPartEnd(setNode)
      return usePart(
        instance,
        'portal',
        merge(props, {
          get id() {
            return props.id ?? generated
          },
          get ref() {
            return refsWith(setPortalNode, props.ref)
          },
          get children() {
            return createComponent(PortalContext, {
              value: legacyPortal,
              get children() {
                return createComponent(Within, {
                  value: 'portal',
                  get children() {
                    return createMemo(() =>
                      node() ? untrack(() => props.children) : undefined,
                    ) as never
                  },
                })
              },
            })
          },
        }) as UsePartProps,
        tag,
      )
    })
  const guards = useSelect(instance, guardsOf)
  const track = placePopupPortal(() => runtime(instance), node, target, guards, kit?.trigger)
  return [
    createComponent(Show, {
      get when() {
        return target()
      },
      children: (mount) =>
        track(
          createComponent(MountPortal, {
            get mount() {
              return mount() as globalThis.Element
            },
            get children() {
              return element()
            },
          }),
        ),
    }),
    createComponent(Show, {
      get when() {
        return guards() ? node() : null
      },
      children: (owned) =>
        createComponent(OutsideGuards, {
          get guards() {
            return (instance.api as Props).portalGuards
          },
          get owned() {
            return owned() as HTMLElement
          },
          get role() {
            return (instance.api as Props).ownerRole
          },
        }),
    }),
  ]
}

type Extra = (props: Props) => () => Props
type PartsArgs = [
  Primitive,
  Record<string, string>,
  string,
  Primitive?,
  RootCapability?,
  Extra?,
  PopupKit?,
]

/** The anchored popup's Positioner and Viewport, kept out of a Dialog's bundle. */
export interface PopupKit {
  direction: typeof useProvidedDirection
  trigger: typeof triggerGuards
  Positioner(
    useInstance: () => AnyInstance,
    tag: string,
    inTree: boolean,
  ): (props: UsePartProps) => JSX.Element
  viewport(instance: AnyInstance, props: UsePartProps, tag: string): JSX.Element
}

function createPopupParts(
  ...[primitive, tags, component, provider, rootCapability, extra, kit]: PartsArgs
) {
  const Context = instanceContext(primitive)
  // A popup outside the floating tree (Tooltip) neither starts one nor adds its node.
  const capability = primitive.capabilities.popup as Props | undefined
  const inTree = capability?.tree !== false
  const nested = capability?.nest != null
  const keys = optionKeys(primitive)
  const useInstance = () => useRootInstance(primitive, component)

  function Root(props: Props) {
    const parent = useContext(Context)
    const outer = useFloatingTree()
    const owns = !parent && !outer && inTree
    const tree = owns ? new FloatingTreeStore() : outer
    const direction = kit?.direction()
    const update = createRootUpdate(() => renderer)
    const renderer = {
      flushSync(fn: () => void) {
        fn()
        flush()
      },
      rendering: () => update.rendering(),
      tree,
      parent: nested ? parent : undefined,
      get rtl() {
        return untrack(() => direction?.()) === 'rtl'
      },
    }
    // What a component's own Root adds (a Menu's parent link).
    const added = untrack(() => props.renderer)
    if (added) Object.defineProperties(renderer, Object.getOwnPropertyDescriptors(added))
    const above = provider && useContext(instanceContext(provider))
    const add = extra?.(props)
    const instance = usePrimitive(
      primitive,
      () =>
        ({
          ...pick(props, keys, add?.()),
          ...(provider && { provider: above }),
          renderer,
        }) as never,
      update.around,
    )
    const hydrating = useIsHydrating()
    watchPre(
      () => [props.handle as Handle | undefined, hydrating()] as const,
      ([handle, server]) => (isServer || server ? undefined : handle?.attach(instance)),
      { immediate: true },
    )
    const payload = useSelect(instance, payloadOf)
    const arg = {
      get payload() {
        return payload()
      },
    }
    const control = rootCapability?.(instance, props, props)
    const inner = () =>
      createComponent(Context, {
        value: instance,
        get children() {
          const body = createMemo(() => {
            const children = control?.props.children ?? props.children
            // A root capability wraps the children in providers: the function it returns is their accessor.
            if (typeof children !== 'function' || control) return children
            return children(arg)
          })
          // The root capability's `after()` has its own computation: its reads must not re-run the children.
          return [body, control?.after ? createMemo(() => control.after!()) : undefined]
        },
      })
    return owns
      ? createComponent(FloatingTreeContext, {
          value: tree,
          get children() {
            return inner()
          },
        })
      : inner()
  }

  const triggerOutside = nested
    ? `Base UI: <${component}.Trigger> must be used within <${component}.Root> or provided with a handle.`
    : `Base UI: <${component}.Trigger> must be either used within a <${component}.Root> component or provided with a handle.`

  function Trigger(props: UsePartProps) {
    const root = useContext(Context)
    if (!root && !untrack(() => props.handle)) throw new Error(triggerOutside)
    const generated = `base-ui-${createUniqueId()}`
    const key = () => (props.id ?? generated) as string
    let standby: AnyInstance | undefined
    const { instance, ref } = useTriggerInstance(
      props,
      key,
      () => root ?? (standby ??= detachedInstance(primitive)),
    )
    return usePart(
      instance,
      'trigger',
      merge(props, {
        get key() {
          return key()
        },
        get ref() {
          return refsWith(ref, props.ref)
        },
      }),
      tags.trigger,
    )
  }

  const Portal = (props: UsePartProps) => usePortalPart(useInstance(), props, tags.portal, kit)

  const anchored = kit != null
  const useInside = () => {
    if (!anchored || useContext(Within) === 'positioner') return
    throw new Error(
      `Base UI: ${component}PositionerContext is missing. ` +
        `${component}Positioner parts must be placed within <${component}.Positioner>.`,
    )
  }

  function Popup(props: UsePartProps) {
    const instance = useInstance()
    useInside()
    const open = useSelect(instance, (state) => state.open)
    createEffect(open, () => {
      runtime(instance)?.committed()
    })
    const bubbling = createPopupBubbling(() => runtime(instance)?.reactTreeProps ?? {})
    // The runtime's capture handlers after the author's.
    const captures: Props = {}
    for (const key of DISMISS_CAPTURE_KEYS) {
      captures[key] = (event: Event) => {
        invoke(props[key], event)
        runtime(instance)?.reactTreeProps?.[key]?.(event)
      }
    }
    return usePart(
      instance,
      'popup',
      merge(props, captures, {
        get children() {
          return createComponent(PopupBubblingContext, {
            value: bubbling,
            get children() {
              return props.children
            },
          })
        },
      }) as UsePartProps,
      tags.popup,
    )
  }

  function Viewport(props: UsePartProps) {
    const instance = useInstance()
    useInside()
    if (kit) return kit.viewport(instance, props, tags.viewport)
    return usePart(instance, 'viewport', props, tags.viewport)
  }

  // A title or description mounted again is a new element with a new id, as upstream's `useBaseUiId`.
  const label = (slot: string) => (props: UsePartProps) =>
    usePart(useInstance(), slot, merge({ id: `base-ui-${createUniqueId()}` }, props), tags[slot])

  return {
    ...slotParts(primitive, tags),
    ...('title' in tags && { Title: label('title') }),
    ...('description' in tags && { Description: label('description') }),
    Root,
    Trigger,
    Portal,
    ...(kit && { Positioner: kit.Positioner(useInstance, tags.positioner, inTree) }),
    Popup,
    Viewport,
  } as Record<string, Component<any>>
}

const cache = new WeakMap<Primitive, Record<string, Component<any>>>()
/** The parts of a popup primitive, made once; its Root gives `provider`'s nearest instance as the `provider` option; the fifth argument is the root's capability. */
export function popupParts(...args: PartsArgs) {
  if (!cache.has(args[0])) cache.set(args[0], createPopupParts(...args))
  return cache.get(args[0])!
}
