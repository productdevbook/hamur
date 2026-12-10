'use client'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import { awakeApi as runtime } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { outsideGuardAttributes, ownerVisuallyHidden } from '@hamur/ui-dom/popups/portalOwner'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import {
  createParts,
  detachedInstance,
  holdWrites,
  instanceContext,
  popupCapability,
  memo,
  rendering,
  rootId,
  usePart,
  usePrimitive,
  useRootInstance,
  useSelect,
} from './primitive'
import type { RootCapability, UsePartProps } from './primitive'
import { FloatingTreeContext, useFloatingTree } from '../utils/popups/tree/FloatingTree'
import { FloatingTreeStore } from '../utils/popups/tree/FloatingTreeStore'
import { PortalContext } from '../utils/popups/portal/FloatingPortal'

export type { BaseUIComponentProps, NativeButtonProps } from './types'
export type { Align, Side, UseAnchorPositioningSharedParameters } from './useAnchorPositioning'
export type { TransitionStatus } from './useTransitionStatus'
export type { BaseUIChangeEventDetails } from './createBaseUIEventDetails'
export type PayloadChildRenderFunction<Payload> = (arg: {
  payload: Payload | undefined
}) => React.ReactNode

type Props = Record<string, any>
type Handle = {
  readonly instance: AnyInstance | null
  subscribeStore(listener: () => void): () => void
  attach(instance: AnyInstance): () => void
  registerTrigger(id: string, element: Element): () => void
}
type Placed = {
  node: HTMLElement | null
  target: Element | DocumentFragment | null
  legacy: NonNullable<React.ContextType<typeof PortalContext>>
}

export const Within = React.createContext<'portal' | 'positioner' | null>(null)
const noSubscribe = () => () => {}
const payloadOf = (state: { payload: unknown }) => state.payload
const guardsOf = (state: { guards: boolean }) => state.guards
const subscribeOf = memo((handle: Handle) => handle.subscribeStore.bind(handle))
// A detached trigger's element under its id, for an open by id before it binds to the root.
const registrarOf = memo((handle: Handle) => {
  const refs = new Map<string, (element: Element) => () => void>()
  return (key: string) =>
    refs.get(key) ?? refs.set(key, (element) => handle.registerTrigger(key, element)).get(key)!
})
// One setter per portal: the node's legacy context changes with the node.
const nodeSetter = memo(
  (set: React.Dispatch<React.SetStateAction<Placed>>) => (node: HTMLElement | null) =>
    set((placed) =>
      placed.node === node
        ? placed
        : { ...placed, node, legacy: { ...placed.legacy, portalNode: node } },
    ),
)
function Payload({ instance, render }: { instance: AnyInstance; render: (arg: Props) => any }) {
  return render({ payload: useSelect(instance, payloadOf) })
}

function Guard({ api, side }: { api: Props; side: 'before' | 'after' }) {
  const guards = api.portalGuards
  return (
    <span
      ref={(el) => {
        guards.refs[`${side}OutsideRef`].current = el
      }}
      tabIndex={0}
      {...outsideGuardAttributes()}
      style={visuallyHidden}
      onFocus={(event) => guards[`${side}Outside`](event.nativeEvent)}
    />
  )
}

// Before the root's children, so their layout effects find the handle attached.
function Attach({ handle, instance }: { handle: Handle; instance: AnyInstance }) {
  useIsoLayoutEffect(() => handle.attach(instance), [handle, instance])
  return null
}

// The runtime's handlers after the author's, as React events: they bubble through portals.
function chain(own: Props | null, props: Props) {
  const merged: Props = { ...props }
  for (const key of Object.keys(own ?? {})) {
    merged[key] = (event: unknown) => (props[key]?.(event), own![key](event))
  }
  return merged
}

/** A portal part: the slot's element in the container (`document.body`), its subtree inside it. */
export function usePortalPart(instance: AnyInstance, props: UsePartProps, tag = 'div') {
  const parent = React.useContext(PortalContext)?.portalNode
  const [placed, setPlaced] = React.useState<Placed>(() => ({
    node: null,
    target: null,
    legacy: {
      beforeOutsideRef: { current: null },
      afterOutsideRef: { current: null },
      beforeInsideRef: { current: null },
      afterInsideRef: { current: null },
      setFocusManagerState: () => {},
      portalNode: null,
    },
  }))
  const { node, target } = placed
  const { container, children } = props as Props
  useIsoLayoutEffect(() => {
    const resolved = container && 'current' in container ? container.current : container
    const fallback = parent === null ? null : (parent ?? node?.ownerDocument.body ?? document.body)
    const next = container === null ? null : (resolved ?? fallback)
    setPlaced((last) => (last.target === next ? last : { ...last, target: next }))
  }, [container, container?.current, parent, node])
  // A nested portal waits for this one's node and mounts in it: a press or focus stays inside.
  const content = (
    <PortalContext.Provider value={placed.legacy}>
      <Within.Provider value="portal">{children as React.ReactNode}</Within.Provider>
    </PortalContext.Provider>
  )
  const ref = [props.ref, nodeSetter(setPlaced)]
  const own = { id: `${rootId(instance)}-portal`, ...props, ref, children: content }
  // A submenu's runtime is first built here and wakes its parent: held to this part's commit.
  const api = holdWrites(instance, () => runtime(instance))
  const element = usePart(instance, 'portal', own, tag)
  const guards = useSelect(instance, guardsOf) && node && element && api
  return (
    <React.Fragment>
      {target && element && ReactDOM.createPortal(element, target)}
      {guards && (
        <React.Fragment>
          <Guard api={api} side="before" />
          <span role={api.ownerRole} aria-owns={node.id} style={ownerVisuallyHidden} />
          <Guard api={api} side="after" />
        </React.Fragment>
      )}
    </React.Fragment>
  )
}

/** An anchored popup's Positioner, Viewport and `useInPositioner`, from its tags and name. */
export type PopupKit = (tags: Props, name: string, use: () => AnyInstance, inTree: boolean) => Props
export type PartsArgs = [Primitive, Record<string, string>, string, RootCapability?, PopupKit?]
function createPopupParts(...[primitive, tags, component, capability, kit]: PartsArgs) {
  const popup = popupCapability(primitive)
  // A popup outside the floating tree (Tooltip, Dialog) neither starts one nor adds its node.
  const inTree = popup?.tree !== false
  const nested = popup?.nest != null
  const Context = instanceContext(primitive)
  const useInstance = () => useRootInstance(Context, component)
  const anchored = kit && 'positioner' in tags ? kit(tags, component, useInstance, inTree) : null
  const triggerOutside = nested
    ? `Base UI: <${component}.Trigger> must be used within <${component}.Root> or provided with a handle.`
    : `Base UI: <${component}.Trigger> must be either used within a <${component}.Root> component or provided with a handle.`

  const standbyOf = memo((_: Handle) => detachedInstance(primitive))

  // `renderer`: what a component's own Root adds to the renderer (a Menu's parent link).
  function Root({ children, renderer: added, ...options }: Props) {
    const parent = React.useContext(Context)
    const outer = useFloatingTree()
    const renderer = React.useMemo(
      () => ({ flushSync: ReactDOM.flushSync, rendering }),
      [],
    ) as Props
    const owns = !parent && inTree
    renderer.own ??= owns ? new FloatingTreeStore() : undefined
    renderer.tree = owns ? renderer.own : outer
    // Only an anchored popup's runtime reads the direction.
    if (anchored) renderer.rtl = anchored.useRtl()
    if (nested) renderer.parent = parent
    if (added) Object.assign(renderer, added)
    // An open root builds its runtime on commit, rendered parts or not (a drawer's provider report),
    // and runs what its render deferred.
    let control: ReturnType<RootCapability> | undefined
    const synced = React.useRef(options)
    const given: Props = { ...options, renderer }
    for (const key of capability?.deferred ?? []) given[key] = synced.current[key]
    const instance = usePrimitive(primitive, given as never, (made) => {
      control = capability?.(made, options, { children })
      return { commit: () => (runtime(made)?.commit?.(), control?.commit?.()), deps: control?.deps }
    })
    useIsoLayoutEffect(() => {
      const keys = capability?.deferred ?? []
      if (keys.every((key) => Object.is(options[key], synced.current[key]))) return
      synced.current = options
      instance.update({ ...options, renderer } as never)
    })
    const content = (
      <Context.Provider value={instance}>
        {options.handle && <Attach handle={options.handle} instance={instance} />}
        {typeof children === 'function' ? (
          <Payload instance={instance} render={children} />
        ) : (
          (control?.props.children ?? children)
        )}
        {control?.after}
      </Context.Provider>
    )
    return owns ? (
      <FloatingTreeContext.Provider value={renderer.own}>{content}</FloatingTreeContext.Provider>
    ) : (
      content
    )
  }

  function Trigger(props: UsePartProps) {
    const handle = props.handle as Handle | undefined
    const attached = React.useSyncExternalStore(
      handle ? subscribeOf(handle) : noSubscribe,
      () => handle?.instance ?? null,
      () => null,
    )
    const root = React.useContext(Context)
    const instance = attached ?? root ?? (handle ? standbyOf(handle) : null)
    if (!instance) throw new Error(triggerOutside)
    const generated = `base-ui-${React.useId()}`
    const key = (props.id as string | undefined) ?? generated
    const ref = [props.ref, handle && registrarOf(handle)(key)]
    return usePart(instance, 'trigger', { ...props, ref, partKey: key }, tags.trigger)
  }

  const Portal = (props: UsePartProps) => usePortalPart(useInstance(), props, tags.portal)

  function Popup(props: UsePartProps) {
    const instance = useInstance()
    anchored?.useInPositioner()
    const element = usePart(
      instance,
      'popup',
      chain(runtime(instance)?.reactTreeProps, props),
      tags.popup,
    )
    // After each commit that rendered the popup (upstream's passive effect).
    React.useEffect(() => runtime(instance)?.committed(), [element, instance])
    return element
  }

  const Viewport = (props: UsePartProps) => usePart(useInstance(), 'viewport', props, tags.viewport)

  // A title or description mounted again is a new element with a new id, as upstream's `useBaseUiId`.
  const labelPart = (slot: string) =>
    function Label(props: UsePartProps) {
      const id = `base-ui-${React.useId()}`
      return usePart(useInstance(), slot, { ...props, id: props.id ?? id }, tags[slot])
    }

  const parts = {
    ...createParts(primitive, tags),
    ...('title' in tags && { Title: labelPart('title') }),
    ...('description' in tags && { Description: labelPart('description') }),
    Root,
    Trigger,
    Portal,
    Popup,
    Viewport,
    ...(anchored && { Positioner: anchored.Positioner, Viewport: anchored.Viewport }),
  }
  return parts as Record<string, React.FC<any>>
}

const cache = new WeakMap<Primitive, Record<string, React.FC<any>>>()
/** The parts of a popup primitive, made once; `capability` is the root's (Select's Field and inputs). */
export function popupParts(...args: PartsArgs) {
  if (!cache.has(args[0])) cache.set(args[0], createPopupParts(...args))
  return cache.get(args[0])!
}
