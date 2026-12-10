import { flushSync, mount as mountComponent, tick, unmount } from 'svelte'
import type { Component } from 'svelte'

const mounted: Array<() => void> = []

/** Mounts `component` into a fresh element of `document.body`; `unmountAll` removes every mount. */
export async function mount<Props extends Record<string, any>>(
  component: Component<Props>,
  props: Props = {} as Props,
) {
  const host = document.body.appendChild(document.createElement('div'))
  const app = mountComponent(component, { target: host, props })
  mounted.push(() => {
    unmount(app)
    host.remove()
  })
  flushSync()
  await tick()
  return host
}

export function unmountAll() {
  while (mounted.length > 0) {
    mounted.pop()!()
  }
  document.body.replaceChildren()
}

/** Runs `action` (a click, a key), then lets Svelte and Base UI's timers settle. */
export async function interact(action: () => void) {
  action()
  flushSync()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  flushSync()
}
