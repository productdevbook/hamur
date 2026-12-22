import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import LogKeyedFixture from './fixtures/LogKeyedFixture.svelte'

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

async function render(props: { ids: number[]; anchoring?: string; root?: Record<string, any> }) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state(props)
  apps.push(mount(LogKeyedFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  return {
    get,
    offset: (id: number) =>
      get(`line-${id}`).getBoundingClientRect().top - get('viewport').getBoundingClientRect().top,
    async scrollTo(top: number) {
      get('viewport').scrollTop = top
      await settle()
    },
    async update(ids: number[]) {
      current.ids = ids
      await settle()
    },
  }
}

describe('Log: a keyed each', () => {
  it('counts only the new Items when the oldest go in the same update', async () => {
    const view = await render({ ids: seq(10, 3), root: { following: false } })
    expect(view.get('jump').hasAttribute('data-count')).toBe(false)

    await view.update(seq(11, 3))

    expect(view.get('jump').getAttribute('data-count')).toBe('1')
  })

  describe.skipIf(!isBrowser).each([{ anchoring: 'auto' }, { anchoring: 'none' }])(
    'the place while released, overflow-anchor $anchoring',
    ({ anchoring }) => {
      it.each([
        { name: 'on a prepend at the start', top: 0, seen: 101, next: seq(91, 60) },
        { name: 'on a prepend in the middle', top: 410, seen: 123, next: seq(91, 60) },
        { name: 'when the oldest go as new ones come', top: 410, seen: 123, next: seq(105, 50) },
        { name: 'when older lines come as the newest go', top: 410, seen: 123, next: seq(96, 50) },
      ])('keeps the lines in view $name', async ({ top, seen, next }) => {
        const view = await render({ ids: seq(101, 50), anchoring })
        await view.scrollTo(top)
        const before = view.offset(seen)
        const { scrollTop } = view.get('viewport')

        await view.update(next)

        expect(Math.abs(view.offset(seen) - before)).toBeLessThan(1)
        expect(view.get('viewport').scrollTop).not.toBe(scrollTop)
      })
    },
  )
})
