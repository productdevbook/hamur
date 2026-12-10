import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { PartLife } from '../primitive'
import { createStyleApplier } from '../style'

/**
 * The author's style, then `animation-name: none` while an open must not replay its keyframes; the
 * author's `id` unless empty; and a boolean `hidden` until the panel has been shown. The controller
 * turns the attribute into `until-found` once bound, so a hydrated vnode can only match it as a
 * boolean (Vue's own check reads the server's bare `hidden` the same way). `hiddenUntilFound` is
 * the part's own, or its root's.
 */
export const panelLifeOf =
  (
    override: (instance: AnyInstance) => unknown,
    hiddenUntilFound: (instance: AnyInstance, props: Record<string, unknown>) => unknown,
  ): PartLife =>
  (instance, props, attrs, element) => {
    const state = instance.state as { open: boolean; mounted: boolean }
    let shown = false
    const read = (key: string | symbol) => {
      if (key === 'id') return attrs.id || undefined
      if (key !== 'hidden') return attrs[key as string]
      shown ||= state.open || state.mounted
      return attrs.hidden ?? (hiddenUntilFound(instance, props) && !shown ? true : undefined)
    }
    return {
      style: createStyleApplier(() => element() as HTMLElement | null),
      props: new Proxy(props, {
        get: (target, key: string) =>
          key === 'style'
            ? (current: unknown) => [
                typeof target.style === 'function' ? target.style(current) : target.style,
                override(instance),
              ]
            : target[key],
      }),
      attrs: new Proxy(attrs, {
        get: (_, key) => read(key),
        has: (target, key) => key === 'hidden' || key in target,
        ownKeys: (target) => [...new Set(['hidden', ...Reflect.ownKeys(target)])],
        getOwnPropertyDescriptor: (target, key) =>
          key === 'hidden'
            ? { value: read(key), enumerable: true, configurable: true, writable: true }
            : Reflect.getOwnPropertyDescriptor(target, key),
      }),
    }
  }
