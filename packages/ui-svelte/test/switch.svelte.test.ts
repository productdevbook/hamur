import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineSwitchSuite } from '@hamur/ui-behavior-tests'
import SwitchHarness from './fixtures/SwitchHarness.svelte'

defineSwitchSuite({
  async switch(props = {}, wrapInLabel = false) {
    const container = document.createElement('div')
    // Native `change` only fires on connected inputs.
    document.body.append(container)
    const current = $state({ ...props, wrapInLabel })
    const app = mount(SwitchHarness, { target: container, props: current })
    await tick()
    return {
      container,
      flush: async () => {
        await tick()
        await tick()
      },
      async update(next) {
        Object.assign(current, next)
        await tick()
      },
      unmount() {
        unmount(app)
        container.remove()
      },
    }
  },
})

describe('Svelte Switch label lookup', () => {
  const cleanups: (() => void)[] = []
  afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

  async function mountSwitches(count: number, before?: (container: HTMLElement) => void) {
    const container = document.createElement('div')
    document.body.append(container)
    before?.(container)
    const apps = Array.from({ length: count }, (_, i) =>
      mount(SwitchHarness, { target: container, props: { id: `switch-${i}` } }),
    )
    cleanups.push(() => {
      apps.forEach((app) => unmount(app))
      container.remove()
    })
    await tick()
    await tick()
    return container
  }

  it('does not read `labels` (a walk of the whole tree per control) when no label can match', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'labels')!
    let reads = 0
    Object.defineProperty(HTMLInputElement.prototype, 'labels', {
      configurable: true,
      get() {
        reads += 1
        return descriptor.get!.call(this)
      },
    })
    try {
      const container = await mountSwitches(5)
      expect(container.querySelectorAll('[role="switch"]')).toHaveLength(5)
      expect(reads).toBe(0)
    } finally {
      Object.defineProperty(HTMLInputElement.prototype, 'labels', descriptor)
    }
  })

  it('still labels a switch by a `label[for]` that is not its sibling', async () => {
    const container = await mountSwitches(2, (host) => {
      const label = document.createElement('label')
      label.htmlFor = 'switch-1'
      label.id = 'far-label'
      label.textContent = 'Second'
      host.append(label)
    })
    const switches = container.querySelectorAll('[role="switch"]')
    await vi.waitFor(() => expect(switches[1].getAttribute('aria-labelledby')).toBe('far-label'))
    expect(switches[0].hasAttribute('aria-labelledby')).toBe(false)
  })
})
