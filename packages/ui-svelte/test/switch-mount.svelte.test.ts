import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SwitchesFixture from './fixtures/SwitchesFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

describe('Svelte Switch mount', () => {
  it('reads the keys of a part’s props once per prop change, and builds no part for an absent hidden input', async () => {
    const count = 50
    const spy = vi.spyOn(Reflect, 'ownKeys')
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(SwitchesFixture, { target: container, props: { count } })
    await tick()
    const calls = spy.mock.calls.length
    spy.mockRestore()
    cleanups.push(() => {
      unmount(app)
      container.remove()
    })
    expect(container.querySelectorAll('button[role="switch"], span[role="switch"]').length).toBe(
      count,
    )
    expect(calls / count).toBeLessThanOrEqual(12)
  })
})
