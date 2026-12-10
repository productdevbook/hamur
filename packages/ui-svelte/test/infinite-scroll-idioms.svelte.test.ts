import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import InfiniteScrollAuditFixture from './fixtures/InfiniteScrollAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

class Ref<T> {
  current: T | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(InfiniteScrollAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  return {
    container,
    seen,
    get,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      get(id).click()
      await settle()
    },
  }
}

const MANUAL = { mode: 'manual' }

describe('InfiniteScroll: structure', () => {
  it('renders the Root with the Feed, its Articles and the status region last', async () => {
    const view = await render({ root: { ...MANUAL, itemCount: 3, totalCount: 10 } })
    const root = view.get('root')
    expect(root.tagName).toBe('DIV')
    expect(view.get('feed').getAttribute('role')).toBe('feed')
    expect(view.get('feed').getAttribute('aria-busy')).toBeNull()
    const article = view.get('article-1')
    expect(article.tagName).toBe('ARTICLE')
    expect(article.getAttribute('aria-posinset')).toBe('2')
    expect(article.getAttribute('aria-setsize')).toBe('10')
    expect(article.getAttribute('data-index')).toBe('1')
    expect(article.getAttribute('aria-label')).toBe('Post 2')
    const status = root.lastElementChild as HTMLElement
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(status.getAttribute('role')).toBe('status')
  })

  it('falls back to the item count for the set size', async () => {
    const view = await render({ root: { ...MANUAL, itemCount: 3 } })
    expect(view.get('article-0').getAttribute('aria-setsize')).toBe('3')
    await view.update({ root: { ...MANUAL, itemCount: 3, totalCount: -1 } })
    expect(view.get('article-0').getAttribute('aria-setsize')).toBe('-1')
  })

  it('renders the Sentinel with its side, status and paused state', async () => {
    const view = await render({ root: MANUAL })
    const sentinel = view.get('sentinel')
    expect(sentinel.tagName).toBe('DIV')
    expect(sentinel.getAttribute('data-side')).toBe('end')
    expect(sentinel.getAttribute('data-status')).toBe('idle')
    expect(sentinel.hasAttribute('data-paused')).toBe(true)
    const auto = await render({ root: { hasMore: false } })
    expect(auto.get('sentinel').getAttribute('data-status')).toBe('ended')
    expect(auto.get('sentinel').hasAttribute('data-paused')).toBe(false)
    const capped = await render({ root: { maxAutoLoads: 0 } })
    expect(capped.get('sentinel').hasAttribute('data-paused')).toBe(true)
  })

  it('renders the Trigger as a button until its side has ended', async () => {
    const view = await render({ root: MANUAL })
    const trigger = view.get('trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.textContent!.trim()).toBe('Load more')
    expect(trigger.getAttribute('data-side')).toBe('end')
    expect(trigger.hasAttribute('data-loading')).toBe(false)
    expect(trigger.hasAttribute('aria-disabled')).toBe(false)
    await view.update({ root: { ...MANUAL, hasMore: false } })
    expect(view.get('trigger')).toBeNull()
  })

  it('renders Loading, Error and End only while their side has that status', async () => {
    const view = await render({ root: MANUAL })
    for (const id of ['loading', 'error', 'end']) expect(view.get(id)).toBeNull()
    await view.update({ root: { ...MANUAL, loading: true } })
    expect(view.get('loading').textContent).toBe('Loading')
    expect(view.get('loading').getAttribute('data-side')).toBe('end')
    expect(view.get('error')).toBeNull()
    expect(view.get('root').hasAttribute('data-loading')).toBe(true)
    expect(view.get('feed').getAttribute('aria-busy')).toBe('true')
    expect(view.get('feed').hasAttribute('data-loading')).toBe(true)
    await view.update({ root: { ...MANUAL, loading: false, error: true } })
    expect(view.get('loading')).toBeNull()
    expect(view.get('error').textContent).toBe('Failed')
    await view.update({ root: { ...MANUAL, error: false, hasMore: false } })
    expect(view.get('error')).toBeNull()
    expect(view.get('end').textContent).toBe('The end')
  })

  it('gives the parts inside a Sentinel its side', async () => {
    const view = await render({
      sides: ['start', 'end'],
      root: { ...MANUAL, hasMoreStart: true, loadingStart: true },
    })
    expect(view.get('sentinel-start').getAttribute('data-side')).toBe('start')
    expect(view.get('loading-start').getAttribute('data-side')).toBe('start')
    expect(view.get('trigger-start').getAttribute('data-side')).toBe('start')
    expect(view.get('loading')).toBeNull()
    expect(view.get('trigger').getAttribute('data-side')).toBe('end')
  })

  it('takes its own side outside a Sentinel', async () => {
    const view = await render({ root: { ...MANUAL, hasMoreStart: true }, startTrigger: true })
    expect(view.get('plain-trigger').getAttribute('data-side')).toBe('start')
  })

  it('writes the root state attributes', async () => {
    const empty = await render({ count: 0, root: { ...MANUAL, hasMore: false } })
    expect(empty.get('root').hasAttribute('data-empty')).toBe(true)
    expect(empty.get('root').hasAttribute('data-disabled')).toBe(false)
    const disabled = await render({ root: { ...MANUAL, disabled: true, itemCount: 3 } })
    expect(disabled.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(disabled.get('root').hasAttribute('data-empty')).toBe(false)
  })
})

describe('InfiniteScroll: loading', () => {
  it('loads the end side from the Trigger with its details', async () => {
    const onLoadMore = vi.fn()
    const view = await render({ root: { ...MANUAL, onLoadMore } })
    await view.click('trigger')
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    const details = onLoadMore.mock.calls[0][0]
    expect(details.side).toBe('end')
    expect(details.reason).toBe('trigger-press')
    expect(details.signal).toBeInstanceOf(AbortSignal)
    expect(details.event).toBeInstanceOf(Event)
  })

  it('loads the start side from a Trigger inside its Sentinel', async () => {
    const onLoadMore = vi.fn()
    const view = await render({
      sides: ['start', 'end'],
      root: { ...MANUAL, hasMoreStart: true, onLoadMore },
    })
    await view.click('trigger-start')
    expect(onLoadMore.mock.calls[0][0].side).toBe('start')
  })

  it('keeps the side loading until the returned promise settles and shows its error', async () => {
    let resolve!: () => void
    let reject!: (error: unknown) => void
    let pending = new Promise<void>((done, fail) => ((resolve = done), (reject = fail)))
    const onLoadMore = vi.fn(() => pending)
    const view = await render({ root: { ...MANUAL, onLoadMore } })
    await view.click('trigger')
    expect(view.get('loading')).not.toBeNull()
    expect(view.get('root').hasAttribute('data-loading')).toBe(true)
    expect(view.get('trigger').getAttribute('aria-disabled')).toBe('true')
    expect(view.get('trigger').hasAttribute('disabled')).toBe(false)
    expect(view.get('trigger').hasAttribute('data-loading')).toBe(true)
    await view.click('trigger')
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    resolve()
    await settle()
    expect(view.get('loading')).toBeNull()
    expect(view.get('trigger').hasAttribute('aria-disabled')).toBe(false)
    pending = new Promise<void>((done, fail) => ((resolve = done), (reject = fail)))
    await view.click('trigger')
    expect(onLoadMore).toHaveBeenCalledTimes(2)
    reject(new Error('no'))
    await settle()
    expect(view.get('error')).not.toBeNull()
    expect(view.get('loading')).toBeNull()
  })

  it('does not load when disabled', async () => {
    const onLoadMore = vi.fn()
    const view = await render({ root: { ...MANUAL, disabled: true, onLoadMore } })
    expect(view.get('trigger').getAttribute('aria-disabled')).toBe('true')
    expect(view.get('trigger').hasAttribute('data-disabled')).toBe(true)
    await view.click('trigger')
    expect(onLoadMore).not.toHaveBeenCalled()
  })

  it('does not load when the change is canceled', async () => {
    const onLoadMore = vi.fn((details: any) => details.cancel())
    const view = await render({ root: { ...MANUAL, onLoadMore } })
    await view.click('trigger')
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    expect(view.get('loading')).toBeNull()
  })

  it('keeps the Trigger focusable while loading and runs its handlers unless the Root is disabled', async () => {
    const onclick = vi.fn()
    const view = await render({
      root: { ...MANUAL, loading: true },
      trigger: { onclick },
    })
    const trigger = view.get('trigger')
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
    trigger.focus()
    expect(document.activeElement).toBe(trigger)
    await view.update({ root: { ...MANUAL, loading: false } })
    expect(view.get('trigger').hasAttribute('aria-disabled')).toBe(false)
    view.get('trigger').click()
    expect(onclick).toHaveBeenCalledTimes(1)
    await view.update({ root: { ...MANUAL, disabled: true } })
    view.get('trigger').click()
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('takes a controlled loading over the promise', async () => {
    const onLoadMore = vi.fn(() => new Promise(() => {}))
    const view = await render({ root: { ...MANUAL, onLoadMore, loading: false } })
    await view.click('trigger')
    expect(view.get('loading')).toBeNull()
    await view.update({ root: { ...MANUAL, onLoadMore, loading: true } })
    expect(view.get('loading')).not.toBeNull()
  })
})

describe('InfiniteScroll: actions and Svelte idioms', () => {
  it('assigns actionsRef and loads through it', async () => {
    const actionsRef = new Ref<any>()
    const onLoadMore = vi.fn()
    const view = await render({ root: { ...MANUAL, actionsRef, onLoadMore } })
    expect(Object.keys(actionsRef.current).sort()).toEqual(['loadMore', 'reset'])
    actionsRef.current.loadMore()
    await settle()
    expect(onLoadMore.mock.calls[0][0]).toMatchObject({ side: 'end', reason: 'imperative-action' })
    actionsRef.current.reset()
    await settle()
    expect(view.get('root')).not.toBeNull()
  })

  it('binds ref to each part element', async () => {
    const view = await render({ root: { ...MANUAL, loading: true } })
    const refs = view.seen.refs
    expect(refs.root).toBe(view.get('root'))
    expect(refs.feed).toBe(view.get('feed'))
    expect(refs.sentinel).toBe(view.get('sentinel'))
    expect(refs.trigger).toBe(view.get('trigger'))
    expect(refs.loading).toBe(view.get('loading'))
    expect(refs.article).toBe(view.get('article-2'))
  })

  it('passes class, style and attributes through and resolves functions with the state', async () => {
    const className = (state: any) => (state.loading ? 'busy' : 'idle')
    const view = await render({
      root: {
        ...MANUAL,
        class: className,
        style: (state: any) => (state.empty ? undefined : 'color: red'),
        'data-extra': 'x',
      },
      feed: { class: ['a', { b: true }] },
      trigger: { class: 'btn', style: 'opacity: 0.5' },
    })
    expect(view.get('root').className).toBe('idle')
    expect(view.get('root').style.color).toBe('red')
    expect(view.get('root').getAttribute('data-extra')).toBe('x')
    expect(view.get('feed').className).toBe('a b')
    expect(view.get('trigger').className).toBe('btn')
    expect(view.get('trigger').style.opacity).toBe('0.5')
    await view.update({ root: { ...MANUAL, loading: true, class: className } })
    expect(view.get('root').className).toBe('busy')
  })

  it('renders parts through the render snippet', async () => {
    for (const part of ['root', 'feed', 'sentinel']) {
      const view = await render({ root: MANUAL, renderPart: part })
      expect(view.get(part).tagName).toBe('I')
      expect(view.get(part).hasAttribute('data-rendered')).toBe(true)
    }
    const view = await render({ root: MANUAL, renderPart: 'feed' })
    expect(view.get('feed').getAttribute('role')).toBe('feed')
    const trigger = await render({
      root: MANUAL,
      renderPart: 'trigger',
      trigger: { nativeButton: false },
    })
    expect(trigger.get('trigger').getAttribute('data-rendered')).toBe('end')
    expect(trigger.get('trigger').getAttribute('data-side')).toBe('end')
  })
})

describe('InfiniteScroll: development warnings', () => {
  it('warns once for an Article without a name', async () => {
    await render({ root: { ...MANUAL, hasMore: false }, articleLabels: false })
    expect(errors.splice(0).map((args) => String(args[0]))).toEqual([
      expect.stringContaining('InfiniteScroll.Article has neither aria-label nor aria-labelledby'),
    ])
  })

  it('warns when a side has more and nothing can load it', async () => {
    await render({ sides: [], root: { ...MANUAL } })
    expect(errors.splice(0).map((args) => String(args[0]))).toEqual([
      expect.stringContaining('InfiniteScroll side="end" has hasMore'),
    ])
  })
})
