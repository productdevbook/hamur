import { createApp } from 'vue'
import type { VNodeChild } from 'vue'

const apps: Array<() => void> = []

/** Mounts `render` into a fresh element of `document.body`; `unmountAll` removes every mount. */
export function mount(render: () => VNodeChild) {
  const host = document.body.appendChild(document.createElement('div'))
  const app = createApp({ render })
  app.mount(host)
  apps.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

export function unmountAll() {
  while (apps.length > 0) {
    apps.pop()!()
  }
  document.body.replaceChildren()
}
