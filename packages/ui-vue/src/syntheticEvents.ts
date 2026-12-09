import type { Props } from '@hamur/ui-core'

const PREVENTED = new WeakSet<Event>()

/**
 * Whether a handler called `preventDefault()` on the event. React's synthetic `defaultPrevented`
 * is set by the call whether or not the native event is cancelable; focus and blur events are
 * not, so their native flag stays `false`. `trackPreventDefault` records the call.
 */
export function isDefaultPrevented(event: Event) {
  return event.defaultPrevented || PREVENTED.has(event)
}

function track(event: Event) {
  if (!event.cancelable && !PREVENTED.has(event)) {
    const original = event.preventDefault
    event.preventDefault = function preventDefault(this: Event) {
      PREVENTED.add(this)
      original.call(this)
    }
  }
}

function wrap(handler: unknown): unknown {
  if (Array.isArray(handler)) {
    return handler.map(wrap)
  }
  if (typeof handler !== 'function') {
    return handler
  }
  return (event: Event, ...args: unknown[]) => {
    if (event && typeof event === 'object' && 'cancelable' in event) {
      track(event)
    }
    return handler(event, ...args)
  }
}

/** The attrs with the named listeners (`onFocus`, `onBlur`) recording a `preventDefault()` call. */
export function trackPreventDefault(attrs: Props, names: string[]): Props {
  const out: Props = { ...attrs }
  for (const name of names) {
    if (name in out) {
      out[name] = wrap(out[name])
    }
  }
  return out
}

/**
 * The attrs with the listeners of the given event types (`'focus'`, `'blur'`) recording a
 * `preventDefault()` call and, once called, skipping the part's own handling: events that cannot
 * be canceled still had React's synthetic `defaultPrevented`, which the part's handler checked.
 */
export function skipWhenPrevented(attrs: Props, ...types: string[]): Props {
  return new Proxy(attrs, {
    get(target, name, receiver) {
      const handler = Reflect.get(target, name, receiver)
      if (typeof name !== 'string' || !types.includes(name.toLowerCase().replace(/^on/, ''))) {
        return handler
      }
      return ([] as unknown[]).concat(handler).map((fn) =>
        typeof fn === 'function'
          ? (event: Event, ...args: unknown[]) => {
              track(event)
              fn(event, ...args)
              if (isDefaultPrevented(event)) (event as any).preventBaseUIHandler?.()
            }
          : fn,
      )
    },
  })
}
