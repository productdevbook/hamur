import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import MessageThreadKeyedFixture from './fixtures/MessageThreadKeyedFixture.svelte'

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

async function settle() {
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 60))
  await tick()
}

const seq = (first: number, count: number) =>
  Array.from({ length: count }, (_, index) => first + index)

async function render(ids: number[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ids })
  apps.push(mount(MessageThreadKeyedFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  return {
    get,
    item: (id: number) => get(`message-${id}`),
    async update(next: number[]) {
      current.ids = next
      await settle()
    },
  }
}

describe('MessageThread: a keyed each', () => {
  it('gives the focus of a removed message to the next message', async () => {
    const view = await render(seq(1, 3))
    view.item(2).focus()
    expect(document.activeElement).toBe(view.item(2))

    await view.update([1, 3])

    expect(document.activeElement).toBe(view.item(3))
  })

  it('moves no focus for messages that come', async () => {
    const view = await render(seq(2, 3))
    const item = view.item(3)
    item.focus()

    await view.update(seq(1, 5))

    expect(view.item(3)).toBe(item)
    expect(document.activeElement).toBe(item)
  })

  it.skipIf(!isBrowser)('holds the place and the focus when older messages load', async () => {
    const view = await render(seq(11, 20))
    const viewport = view.get('viewport')
    viewport.scrollTop = 0
    await settle()
    const item = view.item(12)
    item.focus({ preventScroll: true })
    const top = item.getBoundingClientRect().top

    await view.update(seq(1, 30))

    expect(viewport.scrollTop).toBeGreaterThan(0)
    expect(Math.abs(item.getBoundingClientRect().top - top)).toBeLessThan(1)
    expect(document.activeElement).toBe(item)
  })
})
