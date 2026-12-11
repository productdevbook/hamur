import { createEffect, createRenderEffect, createSignal, isHydrating, untrack } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useIsHydrating } from '../hydration'

type Props = Record<string, any>
interface Handle {
  readonly instance: AnyInstance | null
  subscribeStore(listener: () => void): () => void
  registerTrigger(id: string, element: Element): () => void
}

/** A part's `ref` prop with `ref` in front of it, as an array Solid takes. */
export const refsWith = (ref: (element: any) => void, own: unknown) => [
  ref,
  ...(Array.isArray(own) ? own : [own]),
]

/**
 * The instance a popup's Trigger renders against: its handle's root once attached (not while
 * hydrating), else `fallback`. The returned `ref` registers the element with the handle under `key`,
 * so an open by id finds a trigger the root has not bound yet.
 */
export function useTriggerInstance(props: Props, key: () => string, fallback: () => AnyInstance) {
  const hydrating = useIsHydrating()
  const handle = () => props.handle as Handle | undefined
  const [attached, setAttached] = createSignal<AnyInstance | null>(
    untrack(() => (hydrating() ? null : (handle()?.instance ?? null))),
    { ownedWrite: true },
  )
  createRenderEffect(
    () => [handle(), hydrating()] as const,
    ([current, server]) => {
      if (isServer) return undefined
      setAttached(server ? null : (current?.instance ?? null))
      return current && !server
        ? current.subscribeStore(() => setAttached(current.instance))
        : undefined
    },
  )
  const [element, setElement] = createSignal<Element | undefined>(undefined, { ownedWrite: true })
  createEffect(
    () => [handle(), key(), element()] as const,
    ([current, id, el]) => (current && el ? current.registerTrigger(id, el) : undefined),
  )
  return { instance: () => attached() ?? fallback(), ref: setElement }
}

/** The element a Portal mounts into: its `container` (an element or `{ current }`), `null` for none, else the parent portal's node or the body. */
export function usePortalTarget(
  container: () => any,
  parentNode: () => Element | null | undefined,
) {
  const resolve = () => {
    const value = isServer ? null : container()
    if (value === null) return null
    const resolved = value && 'current' in value ? value.current : value
    return resolved ?? parentNode() ?? document.body
  }
  // The server renders no portal; reading `container` while hydrating would render the part again if its signal was written meanwhile.
  const [target, setTarget] = createSignal<Element | null>(
    untrack(() => (isServer || isHydrating() || container()?.current === null ? null : resolve())),
    { ownedWrite: true },
  )
  createEffect(resolve, (next) => {
    setTarget(next)
  })
  return target
}
