import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DurationFieldFixture from './fixtures/DurationFieldFixture.svelte'

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

describe('DurationField', () => {
  it('reports the duration and keeps the unit word with its number', async () => {
    const onValueChange = vi.fn()
    apps.push(
      mount(DurationFieldFixture, {
        target: document.body,
        props: { name: 'length', largestUnit: 'days', defaultValue: 'P1D', onValueChange },
      }),
    )
    flushSync()
    await tick()
    const word = () => document.querySelector('span[data-type="literal"]')!.textContent!.trim()
    const hidden = document.querySelector<HTMLInputElement>('input[name="length"]')!
    const day = document.querySelector<HTMLInputElement>('input[data-type="day"]')!
    expect(word()).toBe('day')
    expect(hidden.value).toBe('P1D')

    day.focus()
    flushSync()
    day.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
    )
    flushSync()
    await tick()

    expect(onValueChange.mock.calls[0][0]).toBe('P2D')
    expect(hidden.value).toBe('P2D')
    expect(word()).toBe('days')
  })
})
