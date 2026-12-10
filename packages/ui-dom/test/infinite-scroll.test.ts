// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import { INFINITE_SCROLL_LOADING_STATUS_DELAY } from '@hamur/ui-core'
import { InfiniteScrollController } from '../src/infinite-scroll'
import type { InfiniteScrollControllerParams } from '../src/infinite-scroll'

/**
 * The controller against a fake geometry: the scroll box spans 0 to 300 px, the test moves the end
 * Sentinel with `place`, and a recorded `IntersectionObserver` lets the test wake its check. The
 * test plays the adapter: it calls `afterRender()` after each change it makes to the params.
 */

class RecordedObserver {
  static instances: RecordedObserver[] = []
  observed = new Set<Element>()
  disconnected = false

  constructor(
    public callback: IntersectionObserverCallback,
    public options: IntersectionObserverInit | undefined,
  ) {
    RecordedObserver.instances.push(this)
  }

  observe(element: Element) {
    this.observed.add(element)
  }

  unobserve(element: Element) {
    this.observed.delete(element)
  }

  disconnect() {
    this.disconnected = true
    this.observed.clear()
  }

  takeRecords() {
    return []
  }

  fire() {
    this.callback([], this as unknown as IntersectionObserver)
  }
}

function rect(top: number, bottom: number) {
  return { top, bottom, left: 0, right: 300, x: 0, y: top, width: 300, height: bottom - top }
}

function setRect(element: HTMLElement, top: number, bottom = top) {
  element.getBoundingClientRect = () => rect(top, bottom) as DOMRect
}

function frame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
}

let warnSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  RecordedObserver.instances = []
  ;(window as any).IntersectionObserver = RecordedObserver
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  document.body.innerHTML = ''
  delete (window as any).IntersectionObserver
  warnSpy.mockRestore()
  vi.useRealTimers()
  resetWarnings()
})

function setup(overrides: Partial<InfiniteScrollControllerParams> = {}) {
  const loads: any[] = []
  const params: InfiniteScrollControllerParams = {
    onLoadMore: (details) => {
      loads.push(details)
    },
    sides: {
      start: { hasMore: false, loading: undefined, error: undefined },
      end: { hasMore: true, loading: false, error: false },
    },
    mode: 'auto',
    threshold: 300,
    maxAutoLoads: Infinity,
    itemCount: undefined,
    totalCount: undefined,
    orientation: 'vertical',
    disabled: false,
    labels: undefined,
    ...overrides,
  }
  const controller = new InfiniteScrollController(() => params)

  const root = document.createElement('div')
  const scroller = document.createElement('div')
  scroller.style.overflow = 'auto'
  Object.defineProperty(scroller, 'clientHeight', { configurable: true, get: () => 300 })
  setRect(scroller, 0, 300)
  const feed = document.createElement('div')
  const sentinel = document.createElement('div')
  const status = document.createElement('div')
  scroller.append(feed, sentinel)
  root.append(scroller, status)
  document.body.append(root)

  const cleanups: Array<() => void> = []
  const articles: HTMLElement[] = []
  function addArticles(count: number) {
    for (let index = 0; index < count; index += 1) {
      const article = document.createElement('article')
      article.setAttribute('aria-label', `Post ${articles.length + 1}`)
      feed.append(article)
      articles.push(article)
      cleanups.push(controller.registerArticle(article, () => undefined))
    }
  }

  controller.setStatusElement(status)
  cleanups.push(controller.registerFeed(feed))
  cleanups.push(controller.registerSentinel('end', sentinel))
  addArticles(10)
  controller.mount(root)
  controller.afterRender()

  return {
    controller,
    params,
    loads,
    root,
    scroller,
    feed,
    sentinel,
    status,
    articles,
    addArticles,
    place: (top: number) => setRect(sentinel, top, top + 20),
    observer: () => RecordedObserver.instances.find((instance) => !instance.disconnected)!,
    dispose() {
      cleanups.splice(0).forEach((cleanup) => cleanup())
      controller.dispose()
    },
  }
}

describe('InfiniteScrollController', () => {
  describe('observers', () => {
    it('observes the Sentinel from its scroll box with the threshold as the margin', () => {
      const { observer, sentinel, scroller } = setup()

      expect(RecordedObserver.instances).toHaveLength(1)
      expect(observer().observed.has(sentinel)).toBe(true)
      expect(observer().options?.root).toBe(scroller)
      expect(observer().options?.rootMargin).toBe('300px 0px')
    })

    it('watches from the viewport when no box scrolls', () => {
      const controller = new InfiniteScrollController(() => ({
        onLoadMore: undefined,
        sides: {
          start: { hasMore: false, loading: undefined, error: undefined },
          end: { hasMore: true, loading: undefined, error: undefined },
        },
        mode: 'auto',
        threshold: 300,
        maxAutoLoads: Infinity,
        itemCount: undefined,
        totalCount: undefined,
        orientation: 'vertical',
        disabled: false,
        labels: undefined,
      }))
      const sentinel = document.createElement('div')
      document.body.append(sentinel)

      const release = controller.registerSentinel('end', sentinel)

      expect(RecordedObserver.instances[0].options?.root ?? null).toBe(null)
      release()
      controller.dispose()
    })

    it('creates a new observer when the threshold changes', () => {
      const { controller, params } = setup()
      expect(RecordedObserver.instances).toHaveLength(1)

      params.threshold = 100
      controller.afterRender()

      expect(RecordedObserver.instances).toHaveLength(2)
      expect(RecordedObserver.instances[0].disconnected).toBe(true)
      expect(RecordedObserver.instances[1].options?.rootMargin).toBe('100px 0px')
    })

    it('disconnects every observer on dispose()', () => {
      const { controller, observer } = setup()
      const instance = observer()
      expect(instance.disconnected).toBe(false)

      controller.dispose()

      expect(instance.disconnected).toBe(true)
    })
  })

  describe('arming and chaining', () => {
    it('loads once per arrival within the threshold', () => {
      const { loads, place, observer } = setup()
      place(700)
      observer().fire()
      expect(loads).toHaveLength(0)

      place(550)
      observer().fire()
      expect(loads.map((details) => details.reason)).toEqual(['scroll'])
    })

    it('does not load again while the user stays near after a load that added nothing', async () => {
      const { controller, params, loads, place, observer } = setup()
      place(500)
      observer().fire()
      expect(loads).toHaveLength(1)
      params.sides.end.loading = true
      controller.afterRender()

      params.sides.end.loading = false
      controller.afterRender()
      await frame()
      observer().fire()

      expect(loads).toHaveLength(1)

      place(900)
      observer().fire()
      place(500)
      observer().fire()
      expect(loads).toHaveLength(2)
    })

    it('chains a load after one that added Articles while the Sentinel is still near', async () => {
      const { controller, params, loads, place, observer, addArticles } = setup()
      place(500)
      observer().fire()
      params.sides.end.loading = true
      controller.afterRender()

      addArticles(3)
      params.sides.end.loading = false
      controller.afterRender()
      await frame()

      expect(loads.map((details) => details.reason)).toEqual(['scroll', 'scroll'])
    })

    it('pauses a side after maxAutoLoads and resumes at reset()', async () => {
      const { controller, params, loads, place, observer, addArticles } = setup({ maxAutoLoads: 1 })
      place(500)
      observer().fire()
      params.sides.end.loading = true
      controller.afterRender()
      addArticles(1)
      params.sides.end.loading = false
      controller.afterRender()
      await frame()

      expect(loads).toHaveLength(1)
      expect(controller.getSideState('end').paused).toBe(true)

      controller.reset()
      expect(controller.getSideState('end').paused).toBe(false)
      await frame()

      expect(loads.map((details) => details.reason)).toEqual(['scroll', 'scroll'])
    })

    it('never loads a disabled Root or an ended side automatically', () => {
      const { params, loads, place, observer } = setup({ disabled: true })
      place(500)
      observer().fire()
      params.disabled = false
      params.sides.end.hasMore = false
      observer().fire()

      expect(loads).toHaveLength(0)
    })
  })

  describe('the promise path', () => {
    it('derives loading and error from the promise, and aborts its signal at reset()', async () => {
      let reject!: (error: unknown) => void
      const { controller, params, loads } = setup()
      params.sides.end = { hasMore: true, loading: undefined, error: undefined }
      params.onLoadMore = (details) => {
        loads.push(details)
        return new Promise((_, fail) => {
          reject = fail
        })
      }

      controller.loadMore('end', 'trigger-press')
      expect(controller.getStatus('end')).toBe('loading')

      reject(new Error('down'))
      await Promise.resolve()
      await Promise.resolve()
      expect(controller.getStatus('end')).toBe('error')
      controller.afterRender()

      controller.loadMore('end', 'trigger-press')
      expect(controller.getStatus('end')).toBe('loading')
      const { signal } = loads[1]
      controller.reset()

      expect(signal.aborted).toBe(true)
      expect(controller.getStatus('end')).toBe('idle')
    })

    it('ignores a promise that settles after its signal aborted', async () => {
      let reject!: (error: unknown) => void
      const { controller, params } = setup()
      params.sides.end = { hasMore: true, loading: undefined, error: undefined }
      params.onLoadMore = () =>
        new Promise((_, fail) => {
          reject = fail
        })
      controller.loadMore('end', 'imperative-action')

      controller.reset()
      reject(new Error('late'))
      await Promise.resolve()
      await Promise.resolve()

      expect(controller.getStatus('end')).toBe('idle')
    })

    it('starts nothing when the app cancels the call', () => {
      const { controller, params } = setup()
      params.sides.end = { hasMore: true, loading: undefined, error: undefined }
      params.onLoadMore = (details) => {
        details.cancel()
        return new Promise(() => {})
      }

      expect(controller.loadMore('end', 'trigger-press')).toBe(false)
      expect(controller.getStatus('end')).toBe('idle')
    })

    it('aborts the pending signal on dispose()', () => {
      const { controller, params, loads } = setup()
      params.sides.end = { hasMore: true, loading: undefined, error: undefined }
      params.onLoadMore = (details) => {
        loads.push(details)
        return new Promise(() => {})
      }
      controller.loadMore('end', 'trigger-press')

      controller.dispose()

      expect(loads[0].signal.aborted).toBe(true)
    })
  })

  describe('the status timer', () => {
    it('announces loading after the delay, once, and clears the timer on dispose()', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      const { controller, params, status } = setup()
      controller.loadMore('end', 'trigger-press')
      params.sides.end.loading = true
      controller.afterRender()

      vi.advanceTimersByTime(INFINITE_SCROLL_LOADING_STATUS_DELAY - 1)
      expect(status.textContent).toBe('')
      vi.advanceTimersByTime(1)
      expect(status.textContent).toBe('Loading more items')

      params.sides.end.loading = false
      controller.afterRender()
      params.sides.end.loading = true
      controller.afterRender()
      expect(vi.getTimerCount()).toBeGreaterThan(0)

      controller.dispose()
      expect(vi.getTimerCount()).toBe(0)
    })

    it('announces the count of new Articles when a load ends', () => {
      const { controller, params, status, addArticles } = setup()
      controller.loadMore('end', 'trigger-press')
      params.sides.end.loading = true
      controller.afterRender()

      addArticles(4)
      params.sides.end.loading = false
      controller.afterRender()

      expect(status.textContent).toBe('Items loaded: 4')
    })
  })

  describe('articles', () => {
    it('numbers the Articles by DOM order, writes the mounted count and one Tab stop', () => {
      const { articles } = setup()

      expect(articles.map((article) => article.getAttribute('aria-posinset'))).toEqual(
        Array.from({ length: 10 }, (_, index) => String(index + 1)),
      )
      expect(articles.every((article) => article.getAttribute('aria-setsize') === '10')).toBe(true)
      expect(articles.filter((article) => article.tabIndex === 0)).toEqual([articles[0]])
    })
  })
})
