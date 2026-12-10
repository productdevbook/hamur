/**
 * A DOM event as a controller's handlers read a framework's: `currentTarget` is the part's
 * element, which a native event a renderer delivers late (React's) no longer has. `prevented`
 * stands for `defaultPrevented` as React's event copied it when it was made, before the author's
 * handlers (an Autocomplete's Enter) ran.
 */
export function eventAt<E extends Event>(event: E, element: Element, prevented?: boolean): E {
  // The target is a stand-in: an event's own non-configurable members bind a proxy of the event.
  return new Proxy({} as E, {
    get(_, name) {
      if (name === 'currentTarget') return element
      if (name === 'nativeEvent') return event
      if (name === 'defaultPrevented' && prevented !== undefined) return prevented
      const value = Reflect.get(event, name, event)
      return typeof value === 'function' ? value.bind(event) : value
    },
  })
}
