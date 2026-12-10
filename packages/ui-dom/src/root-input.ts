import type { AnyInstance, PartContext } from '@hamur/ui-core/primitive/index'

/**
 * The id of a nested control (a PasswordInput or SearchField Input, its own Field control
 * instance) registered as its root's `slot` part, so a root part's `ref(slot)` names it
 * (`aria-controls`). `sync` registers the id it is given again only when it changed.
 */
export function inputIdLink(slot = 'input') {
  let release: (() => void) | undefined
  let registered: string | undefined
  return {
    sync(root: AnyInstance | undefined, id: string | undefined) {
      if (!root || (release && id === registered)) return
      release?.()
      registered = id
      release = root.part(slot as never).register(id)
    },
    release() {
      release?.()
      release = undefined
    },
  }
}

interface ControlView {
  readonly root?: { readonly instance: AnyInstance } | undefined
  readonly field: { readonly controlId: string | undefined }
}

/**
 * Registers a nested control's id with its root (`state.root`) from the control's api, so the
 * server's HTML and the first render carry the reference, until the instance is destroyed.
 */
export function registerInputIdFromApi(instance: AnyInstance, slot?: string) {
  const link = inputIdLink(slot)
  instance.own(
    instance.watch((tracker) => {
      const state = instance.view(tracker).state as unknown as ControlView
      link.sync(state.root?.instance, state.field.controlId)
    }),
  )
  instance.own(() => link.release())
}

/**
 * The same from the control's element, again on each new props: a renderer that destroys and
 * keeps the instance (React's StrictMode) ends the registration the api made while rendering.
 * Returns the release, and runs `also` after each registration.
 */
export function registerInputIdFromPart(part: PartContext, also?: () => void, slot?: string) {
  const link = inputIdLink(slot)
  const sync = () => {
    const state = part.state as ControlView
    link.sync(state.root?.instance, state.field.controlId)
    also?.()
  }
  sync()
  const stop = part.watchProps?.(sync)
  return () => {
    stop?.()
    link.release()
  }
}

/** The value `map` holds for `key`, made by `make` the first time. */
export function getOrCreate<K extends object, V>(map: WeakMap<K, V>, key: K, make: () => V): V {
  let value = map.get(key)
  if (value === undefined) map.set(key, (value = make()))
  return value
}
