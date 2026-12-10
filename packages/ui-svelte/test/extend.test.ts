import { flushSync, mount, tick, unmount } from 'svelte'
import type { Component } from 'svelte'
import { render } from 'svelte/server'
import { defineExtendSuite } from '@hamur/ui-behavior-tests/extend'
import SwitchFixture from './extend/SwitchFixture.svelte'
import TrackedPopover from './extend/TrackedPopover.svelte'

const [ServerTrackedPopover] = Object.values(
  import.meta.glob<Component>('./extend/TrackedPopover.svelte', {
    eager: true,
    import: 'default',
    query: '?bnssr',
  }),
)

// What a server has no equivalent of: removed while the server copy renders.
const BROWSER_GLOBALS = ['window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame']

async function settle() {
  flushSync()
  await tick()
  await tick()
}

async function view(component: Component<any>, props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(component, { target: container, props })
  await settle()
  return {
    container,
    async act(fn: () => void) {
      fn()
      await settle()
    },
    unmount() {
      unmount(app)
      container.remove()
    },
  }
}

defineExtendSuite('Svelte', {
  popover: (onClick) => view(TrackedPopover, { onClick }),
  async popoverServerHtml() {
    const saved = new Map<string, PropertyDescriptor>()
    for (const key of BROWSER_GLOBALS) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
      if (descriptor?.configurable) {
        saved.set(key, descriptor)
        delete (globalThis as Record<string, unknown>)[key]
      }
    }
    try {
      return render(ServerTrackedPopover, { props: {} }).body
    } finally {
      for (const [key, descriptor] of saved) Object.defineProperty(globalThis, key, descriptor)
    }
  },
  switch: () => view(SwitchFixture),
})
