import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SearchHighlightKeyedFixture from './fixtures/SearchHighlightKeyedFixture.svelte'

class FakeHighlight extends Set<Range> {
  priority = 0
}

const apps: Record<string, any>[] = []
let highlights: Map<string, Set<Range>>
beforeEach(() => {
  highlights = new Map()
  vi.stubGlobal('CSS', { highlights })
  vi.stubGlobal('Highlight', FakeHighlight)
})
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('SearchHighlight: a keyed each', () => {
  it('keeps the current match when text comes before and after it', async () => {
    const props = $state({ lines: ['cat a', 'cat b'] })
    apps.push(mount(SearchHighlightKeyedFixture, { target: document.body, props }))
    flushSync()
    await tick()
    const currentIn = () =>
      [...highlights.get('search-highlight-current')!][0].startContainer.parentElement!.textContent
    const counted = () => document.querySelector('[data-testid="count"]')!.textContent
    expect(currentIn()).toBe('cat b')
    expect(counted()).toBe('2/2')

    props.lines = ['cat 0', 'cat a', 'cat b', 'cat c']

    await vi.waitFor(() => expect(counted()).toBe('3/4'))
    expect(currentIn()).toBe('cat b')
  })
})
