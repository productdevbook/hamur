import { $PROXY, untrack } from 'solid-js'
import type { UsePartProps } from './primitive'

/**
 * The props of a part with others added, keys kept: `Object.keys` of a part's props names the
 * handlers the slot binds itself, which a `merge` of them does not.
 */
export function withProps(
  props: object,
  extra: PropertyDescriptorMap,
  omit?: string,
): UsePartProps {
  const own = untrack(() => Object.getOwnPropertyDescriptors(props))
  if (omit) delete own[omit]
  return Object.defineProperties({}, { ...own, ...extra }) as UsePartProps
}

/**
 * `withProps` that follows the props the source gains later (a spread whose keys change): a proxy
 * over the source with `extra` on top, as the part's props. `extra` wins, an `undefined` value
 * hides the source's prop of that name.
 */
export function withLiveProps(props: object, extra: PropertyDescriptorMap): UsePartProps {
  const added: Record<PropertyKey, unknown> = {}
  const own: PropertyDescriptorMap = {}
  for (const key of Reflect.ownKeys(extra))
    own[key as string] = { ...extra[key as string], configurable: true }
  Object.defineProperties(added, own)
  const keys = Reflect.ownKeys(own)
  const view: object = new Proxy(props, {
    get: (target, key) =>
      key === $PROXY ? view : key in added ? added[key] : Reflect.get(target, key),
    has: (target, key) => key === $PROXY || key in added || Reflect.has(target, key),
    ownKeys: (target) => [...new Set([...Reflect.ownKeys(target), ...keys])],
    getOwnPropertyDescriptor: (target, key) =>
      key in added
        ? Object.getOwnPropertyDescriptor(added, key)
        : Reflect.getOwnPropertyDescriptor(target, key),
  })
  return view as UsePartProps
}
