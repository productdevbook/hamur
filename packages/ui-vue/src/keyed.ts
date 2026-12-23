import { useId } from 'vue'

/** A part keyed by itself: its slot's `key` is the component's own, so its siblings are not it. */
export const keyed = (props: Record<string, unknown>) => {
  const key = useId()
  return new Proxy(props, {
    get: (target, name, receiver) =>
      name === 'partKey' ? key : Reflect.get(target, name, receiver),
  })
}
