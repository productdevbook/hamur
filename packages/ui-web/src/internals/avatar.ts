import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { AvatarApi } from '@hamur/ui-dom/avatar'
import { SERVER } from '@hamur/ui-dom/server-base'
import type { PartHooks } from './primitive'

interface Mounted {
  readonly instance: AnyInstance
  readonly unmount: () => void
  binds: number
}

const mounted = new WeakMap<Element, Mounted>()

/**
 * Avatar's Image and Fallback, the `avatar` capability's slots: the image is mounted and loaded
 * for the props it binds with, and the fallback's delay runs, again on each new set of props (a
 * part binds again when they change). The Image wraps the author's `<img>`.
 */
export const avatarImage: PartHooks = {
  rebind: true,
  bind(element, instance) {
    const api = instance.api as AvatarApi
    if (!element.hasAttribute('alt')) element.setAttribute('alt', '')
    // The image loads in the browser; the server renders the Fallback, as the five do.
    if (SERVER) return
    let entry = mounted.get(element)
    if (entry?.instance !== instance) {
      entry?.unmount()
      entry = { instance, unmount: api.mountImage(), binds: 0 }
      mounted.set(element, entry)
    }
    const own = entry
    const bound = ++own.binds
    const stop = api.image()
    return () => {
      stop()
      // A part bound again with new props (a new `src`) stays mounted, so the image can exit.
      queueMicrotask(() => {
        if (own.binds !== bound || mounted.get(element) !== own) return
        mounted.delete(element)
        own.unmount()
      })
    }
  },
}

export const avatarFallback: PartHooks = {
  rebind: true,
  bind: (_, instance) => (instance.api as AvatarApi).fallback(),
}
