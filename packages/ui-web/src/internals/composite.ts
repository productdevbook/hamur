/**
 * What the composites (ToggleGroup, Toolbar, Tabs, Accordion) pass to the parts and roots inside
 * them on web: a root's instance by its primitive's name (`provideInstance`, read with
 * `instanceOf`), a key per element for a repeated slot, and the watch of an enclosing part's
 * `disabled` attribute. The web counterpart of a framework's composite contexts.
 */
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { contextOf, followContext, provide } from './form'
import { ELEMENT_PREFIX } from './prefix'

export function watchRtl(host: Element, api: { setRtl(rtl: boolean): void }, providerOnly = false) {
  const provider = host.closest(`${ELEMENT_PREFIX}-direction-provider`)
  const direction = providerOnly ? provider : (host.closest('[direction]') ?? provider)
  const dir = providerOnly ? null : host.closest('[dir]')
  const update = () =>
    api.setRtl((direction?.getAttribute('direction') ?? dir?.getAttribute('dir')) === 'rtl')
  update()
  const observer = new MutationObserver(update)
  if (direction) observer.observe(direction, { attributeFilter: ['direction', 'dir'] })
  if (dir && dir !== direction) observer.observe(dir, { attributeFilter: ['dir'] })
  return () => observer.disconnect()
}

const keys = new WeakMap<Element, string>()
let sequence = 0

/** The element's key among its siblings, one per element, as a framework's `useId` gives. */
export function keyOf(element: Element) {
  let key = keys.get(element)
  if (!key) keys.set(element, (key = `base-ui-w-k${(sequence += 1)}`))
  return key
}

const instanceKey = (name: string) => `instance:${name}`
const unchanged = () => () => {}

/** Provides `instance` to the elements inside `host`, under its primitive's name. */
export const provideInstance = (host: Element, instance: AnyInstance) =>
  provide(host, instanceKey(instance.primitive.name), { value: instance, subscribe: unchanged })

/** The instance of the nearest root of the primitive `name` around `host`. */
export const instanceOf = (host: Element, name: string) =>
  contextOf(host, instanceKey(name))?.value as AnyInstance | undefined

/** Calls `run` once a root of `name` is provided around `host` after it bound. */
export const followInstance = (host: Element, name: string, run: () => void) =>
  followContext(host, instanceKey(name), run)

/** Whether the closest `tag` around `host` has the `disabled` attribute. */
export const closestDisabled = (host: Element, tag: string) =>
  Boolean(host.parentElement?.closest(tag)?.hasAttribute('disabled'))

/** Calls `run` when the `disabled` attribute of the closest `tag` around `host` changes. */
export function watchClosestDisabled(host: Element, tag: string, run: () => void) {
  const element = host.parentElement?.closest(tag)
  if (!element) return () => {}
  const observer = new MutationObserver(run)
  observer.observe(element, { attributes: true, attributeFilter: ['disabled'] })
  return () => observer.disconnect()
}
