import type { Component } from "svelte"

/** Calls the compiled `wrapper` with the props it was given and a `server` prop that reads the wrapper's own settings, as lazy hydration reads `lazy`. */
export function withServer(wrapper: unknown, server: object): Component<Record<string, unknown>> {
  const call = wrapper as (anchor: unknown, props: object) => unknown
  return ((anchor: unknown, props: object) =>
    call(
      anchor,
      new Proxy(props, {
        get: (target, key, receiver) => (key === "server" ? server : Reflect.get(target, key, receiver)),
      }),
    )) as never
}
