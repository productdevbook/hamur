import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { InfiniteScroll } from '../src/infinite-scroll'
import type {
  InfiniteScrollRootActions,
  InfiniteScrollRootLoadEventDetails,
} from '../src/infinite-scroll'
import { flush, render, screen } from './helpers'

const FEED = `
  <div hamurInfiniteScrollFeed aria-label="Posts" data-testid="feed">
    @for (post of posts(); track post) {
      <article hamurInfiniteScrollArticle [index]="$index" [attr.data-testid]="'post-' + post">
        <h3>Post {{ post }}</h3>
      </article>
    }
  </div>`

const SENTINEL = `
  <div hamurInfiniteScrollSentinel data-testid="sentinel">
    <div hamurInfiniteScrollLoading data-testid="loading">Loading</div>
    <div hamurInfiniteScrollError data-testid="error">Failed</div>
    <div hamurInfiniteScrollEnd data-testid="end">No more</div>
    <button hamurInfiniteScrollTrigger data-testid="trigger">Load more</button>
  </div>`

describe('InfiniteScroll idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [InfiniteScroll],
      template: `<div
        hamurInfiniteScrollRoot
        #r="hamurInfiniteScrollRoot"
        mode="manual"
        [loading]="true"
        [itemCount]="0"
      >
        <div hamurInfiniteScrollFeed #f="hamurInfiniteScrollFeed" aria-label="Posts">
          <article hamurInfiniteScrollArticle #a="hamurInfiniteScrollArticle" [index]="4"></article>
        </div>
        <div hamurInfiniteScrollSentinel #s="hamurInfiniteScrollSentinel" side="end">
          <div hamurInfiniteScrollLoading #l="hamurInfiniteScrollLoading"></div>
          <button hamurInfiniteScrollTrigger #t="hamurInfiniteScrollTrigger"></button>
        </div>
        <div hamurInfiniteScrollSentinel #s2="hamurInfiniteScrollSentinel" side="start">
          <div hamurInfiniteScrollEnd #e="hamurInfiniteScrollEnd"></div>
          <div hamurInfiniteScrollError #x="hamurInfiniteScrollError"></div>
        </div>
        <output data-testid="out"
          >{{ r.state().loading }}|{{ r.state().empty }}|{{ r.state().disabled }}</output
        >
        <output data-testid="parts"
          >{{ f != null }}|{{ a != null }}|{{ s != null }}|{{ s2 != null }}|{{ l != null }}|{{
            t != null
          }}|{{ e != null }}|{{ x != null }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('true|false|false')
    expect(screen.getByTestId('parts').textContent).toBe('true|true|true|true|true|true|true|true')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [InfiniteScroll],
      template: `<div
        hamurInfiniteScrollRoot
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        [hasMore]="true"
        mode="manual"
        data-testid="root"
      >
        <div hamurInfiniteScrollFeed class="f" title="feed" aria-label="Posts" data-testid="feed">
          <article
            hamurInfiniteScrollArticle
            class="ar"
            title="article"
            data-testid="article"
          ></article>
        </div>
        <div hamurInfiniteScrollSentinel class="s" title="sentinel" data-testid="sentinel">
          <button hamurInfiniteScrollTrigger class="t" title="trigger" data-testid="trigger">
            More
          </button>
          <div hamurInfiniteScrollLoading class="l" title="loading" data-testid="loading"></div>
        </div>
        <div hamurInfiniteScrollSentinel class="s" side="start" data-testid="start">
          <div hamurInfiniteScrollEnd class="e" title="end" data-testid="end"></div>
          <div hamurInfiniteScrollError class="x" title="error" data-testid="error"></div>
        </div>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    for (const [id, cls] of [
      ['feed', 'f'],
      ['article', 'ar'],
      ['sentinel', 's'],
      ['trigger', 't'],
    ] as const) {
      expect(screen.getByTestId(id)).toHaveClass(cls)
      expect(screen.getByTestId(id)).toHaveAttribute('title', id)
    }
    expect(root).not.toHaveAttribute('baseinfinitescrollroot')
    expect(screen.getByTestId('feed')).not.toHaveAttribute('baseinfinitescrollfeed')
  })

  it('takes the function forms of className and styleFn on every part', async () => {
    @Component({
      imports: [InfiniteScroll],
      template: `<div
        hamurInfiniteScrollRoot
        mode="manual"
        [loading]="true"
        [className]="cls"
        [styleFn]="sty"
        data-testid="root"
      >
        <div hamurInfiniteScrollFeed aria-label="Posts" [className]="feedCls" data-testid="feed">
          <article
            hamurInfiniteScrollArticle
            [index]="2"
            [className]="articleCls"
            data-testid="article"
          ></article>
        </div>
        <div
          hamurInfiniteScrollSentinel
          [className]="sentinelCls"
          [styleFn]="sentinelStyle"
          data-testid="sentinel"
        >
          <button
            hamurInfiniteScrollTrigger
            [className]="triggerCls"
            [styleFn]="triggerStyle"
            data-testid="trigger"
          ></button>
          <div hamurInfiniteScrollLoading [className]="sideCls" data-testid="loading"></div>
        </div>
      </div>`,
    })
    class Host {
      cls = (state: { loading: boolean; empty: boolean }) => `r-${state.loading}-${state.empty}`
      sty = (state: { loading: boolean }) => ({ '--loading': String(state.loading) })
      feedCls = (state: { loading: boolean }) => `feed-${state.loading}`
      articleCls = (state: { index: number | undefined }) => `article-${state.index}`
      sentinelCls = (state: { side: string; status: string }) => `s-${state.side}-${state.status}`
      sentinelStyle = (state: { status: string }) => ({ '--status': state.status })
      triggerCls = (state: { side: string; loading: boolean }) => `t-${state.side}-${state.loading}`
      triggerStyle = (state: { loading: boolean }) => ({ '--t': String(state.loading) })
      sideCls = (state: { side: string }) => `side-${state.side}`
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('r-true-false')
    expect(screen.getByTestId('root').style.getPropertyValue('--loading')).toBe('true')
    expect(screen.getByTestId('feed')).toHaveClass('feed-true')
    expect(screen.getByTestId('article')).toHaveClass('article-2')
    expect(screen.getByTestId('sentinel')).toHaveClass('s-end-loading')
    expect(screen.getByTestId('sentinel').style.getPropertyValue('--status')).toBe('loading')
    expect(screen.getByTestId('trigger')).toHaveClass('t-end-true')
    expect(screen.getByTestId('trigger').style.getPropertyValue('--t')).toBe('true')
    expect(screen.getByTestId('loading')).toHaveClass('side-end')
  })

  it('reads the number, boolean and string inputs as attributes and as bindings', async () => {
    @Component({
      imports: [InfiniteScroll],
      template: `<div
          hamurInfiniteScrollRoot
          mode="manual"
          disabled
          [itemCount]="3"
          [totalCount]="10"
          threshold="50"
          maxAutoLoads="2"
          orientation="horizontal"
          data-testid="attrs"
        >
          <div hamurInfiniteScrollFeed aria-label="Posts">
            <article hamurInfiniteScrollArticle data-testid="attr-article"></article>
          </div>
          <div hamurInfiniteScrollSentinel>
            <button hamurInfiniteScrollTrigger data-testid="attr-trigger">More</button>
          </div>
        </div>
        <div
          hamurInfiniteScrollRoot
          mode="manual"
          [disabled]="false"
          [itemCount]="1"
          [totalCount]="-1"
          [hasMore]="false"
          data-testid="bound"
        >
          <div hamurInfiniteScrollFeed aria-label="Posts">
            <article hamurInfiniteScrollArticle data-testid="bound-article"></article>
          </div>
          <div hamurInfiniteScrollSentinel>
            <button hamurInfiniteScrollTrigger data-testid="bound-trigger">More</button>
            <div hamurInfiniteScrollEnd data-testid="bound-end">End</div>
          </div>
        </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('attrs')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('attr-article')).toHaveAttribute('aria-setsize', '10')
    expect(screen.getByTestId('attr-trigger')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('attr-trigger')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('bound')).not.toHaveAttribute('data-disabled')
    expect(screen.getByTestId('bound-article')).toHaveAttribute('aria-setsize', '-1')
    expect(screen.queryByTestId('bound-trigger')).toBe(null)
    expect(screen.getByTestId('bound-end')).toBeInTheDocument()
  })

  it('loads from the Trigger with the side, the reason and an abort signal, and derives loading from the promise', async () => {
    const calls: InfiniteScrollRootLoadEventDetails[] = []
    let finish!: () => void
    @Component({
      imports: [InfiniteScroll],
      template: `<div
        hamurInfiniteScrollRoot
        mode="manual"
        [onLoadMore]="load"
        [itemCount]="3"
        data-testid="root"
      >
        ${FEED} ${SENTINEL}
      </div>`,
    })
    class Host {
      posts = signal([1, 2, 3])
      load = (details: InfiniteScrollRootLoadEventDetails) => {
        calls.push(details)
        return new Promise<void>((resolve) => {
          finish = resolve
        })
      }
    }
    await render(Host)
    expect(screen.queryByTestId('loading')).toBe(null)
    screen.getByTestId('trigger').click()
    await flush()
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ side: 'end', reason: 'trigger-press' })
    expect(calls[0].signal.aborted).toBe(false)
    expect(screen.getByTestId('root')).toHaveAttribute('data-loading')
    expect(screen.getByTestId('feed')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('loading')).toBeInTheDocument()
    expect(screen.getByTestId('sentinel')).toHaveAttribute('data-status', 'loading')
    screen.getByTestId('trigger').click()
    await flush()
    expect(calls).toHaveLength(1)
    finish()
    await flush()
    await flush()
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-loading')
    expect(screen.queryByTestId('loading')).toBe(null)
    expect(screen.getByTestId('sentinel')).toHaveAttribute('data-status', 'idle')
  })

  it('sets the error from a rejection and retries from the Trigger', async () => {
    let count = 0
    @Component({
      imports: [InfiniteScroll],
      template: `<div hamurInfiniteScrollRoot mode="manual" [onLoadMore]="load" [itemCount]="3">
        ${FEED} ${SENTINEL}
      </div>`,
    })
    class Host {
      posts = signal([1, 2, 3])
      load = () => {
        count += 1
        return count === 1 ? Promise.reject(new Error('no')) : Promise.resolve()
      }
    }
    await render(Host)
    screen.getByTestId('trigger').click()
    await flush()
    await flush()
    expect(screen.getByTestId('error')).toBeInTheDocument()
    expect(screen.getByTestId('sentinel')).toHaveAttribute('data-status', 'error')
    screen.getByTestId('trigger').click()
    await flush()
    await flush()
    expect(count).toBe(2)
    expect(screen.queryByTestId('error')).toBe(null)
  })

  it('gives the parts inside a Sentinel its side, and a part outside takes its own side input', async () => {
    @Component({
      imports: [InfiniteScroll],
      template: `<div
        hamurInfiniteScrollRoot
        mode="manual"
        [hasMoreStart]="true"
        [loadingStart]="true"
        [hasMore]="false"
        [itemCount]="1"
      >
        ${FEED}
        <div hamurInfiniteScrollSentinel side="start" data-testid="start">
          <div hamurInfiniteScrollLoading data-testid="start-loading">L</div>
          <div hamurInfiniteScrollEnd data-testid="start-end">E</div>
          <button hamurInfiniteScrollTrigger data-testid="start-trigger">T</button>
        </div>
        <div hamurInfiniteScrollSentinel data-testid="end">
          <div hamurInfiniteScrollLoading data-testid="end-loading">L</div>
          <div hamurInfiniteScrollEnd data-testid="end-end">E</div>
          <button hamurInfiniteScrollTrigger data-testid="end-trigger">T</button>
        </div>
        <div hamurInfiniteScrollEnd side="end" data-testid="loose-end">E</div>
        <div hamurInfiniteScrollLoading side="start" data-testid="loose-loading">L</div>
      </div>`,
    })
    class Host {
      posts = signal([1])
    }
    await render(Host)
    expect(screen.getByTestId('start')).toHaveAttribute('data-side', 'start')
    expect(screen.getByTestId('start')).toHaveAttribute('data-status', 'loading')
    expect(screen.getByTestId('start-loading')).toBeInTheDocument()
    expect(screen.queryByTestId('start-end')).toBe(null)
    expect(screen.getByTestId('start-trigger')).toHaveAttribute('data-side', 'start')
    expect(screen.getByTestId('start-trigger')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('end')).toHaveAttribute('data-side', 'end')
    expect(screen.getByTestId('end')).toHaveAttribute('data-status', 'ended')
    expect(screen.queryByTestId('end-loading')).toBe(null)
    expect(screen.getByTestId('end-end')).toBeInTheDocument()
    expect(screen.queryByTestId('end-trigger')).toBe(null)
    expect(screen.getByTestId('loose-end')).toBeInTheDocument()
    expect(screen.getByTestId('loose-loading')).toBeInTheDocument()
  })

  it('renders the Trigger as a native button or as another element, and keeps it focusable while loading', async () => {
    @Component({
      imports: [InfiniteScroll],
      template: `<div hamurInfiniteScrollRoot mode="manual" [loading]="true" [itemCount]="1">
        ${FEED}
        <div hamurInfiniteScrollSentinel>
          <button hamurInfiniteScrollTrigger data-testid="native">T</button>
          <span hamurInfiniteScrollTrigger [nativeButton]="false" data-testid="custom">T</span>
          <button hamurInfiniteScrollTrigger [focusableWhenDisabled]="false" data-testid="strict">
            T
          </button>
        </div>
      </div>`,
    })
    class Host {
      posts = signal([1])
    }
    await render(Host)
    const native = screen.getByTestId('native')
    expect(native).toHaveAttribute('aria-disabled', 'true')
    expect(native).not.toHaveAttribute('disabled')
    expect(native.getAttribute('tabindex')).not.toBe('-1')
    const custom = screen.getByTestId('custom')
    expect(custom).toHaveAttribute('role', 'button')
    expect(custom).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('strict')).toHaveAttribute('disabled')
  })

  it('does not load while disabled, then loads from the Trigger, and exposes the actions', async () => {
    const reasons: string[] = []
    const actions: { current: InfiniteScrollRootActions | null } = { current: null }
    const disabled = signal(true)
    @Component({
      imports: [InfiniteScroll],
      template: `<div
        hamurInfiniteScrollRoot
        mode="manual"
        [disabled]="disabled()"
        [actionsRef]="actions"
        [onLoadMore]="load"
        data-testid="root"
      >
        ${FEED} ${SENTINEL}
      </div>`,
    })
    class Host {
      posts = signal([1, 2, 3])
      disabled = disabled
      actions = actions
      load = (details: InfiniteScrollRootLoadEventDetails) => {
        reasons.push(details.reason)
      }
    }
    await render(Host)
    expect(Object.keys(actions.current!).sort()).toEqual(['loadMore', 'reset'])
    screen.getByTestId('trigger').click()
    actions.current!.loadMore('end')
    await flush()
    expect(reasons).toEqual([])
    disabled.set(false)
    await flush()
    screen.getByTestId('trigger').click()
    await flush()
    expect(reasons).toEqual(['trigger-press'])
  })

  it('writes the Articles posinset, setsize and index, from the template or from the order', async () => {
    @Component({
      imports: [InfiniteScroll],
      template: `<div hamurInfiniteScrollRoot [itemCount]="3" data-testid="root">
        <div hamurInfiniteScrollFeed aria-label="Posts">
          <article hamurInfiniteScrollArticle [index]="7" data-testid="indexed"></article>
          <article hamurInfiniteScrollArticle data-testid="plain"></article>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('indexed')).toHaveAttribute('aria-posinset', '8')
    expect(screen.getByTestId('indexed')).toHaveAttribute('data-index', '7')
    expect(screen.getByTestId('indexed')).toHaveAttribute('aria-setsize', '3')
    expect(screen.getByTestId('plain')).toHaveAttribute('aria-setsize', '3')
  })

  it('makes the Feed a feed that names the Tab stop and moves between Articles with Page Down', async () => {
    @Component({
      imports: [InfiniteScroll],
      template: `<div hamurInfiniteScrollRoot [itemCount]="3">${FEED}</div>`,
    })
    class Host {
      posts = signal([1, 2, 3])
    }
    await render(Host)
    const feed = screen.getByTestId('feed')
    expect(feed).toHaveAttribute('role', 'feed')
    expect(feed).not.toHaveAttribute('aria-busy')
    const first = screen.getByTestId('post-1')
    first.focus()
    first.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }),
    )
    await flush()
    expect(document.activeElement).toBe(screen.getByTestId('post-2'))
    expect(screen.getByTestId('post-2')).toHaveAttribute('tabindex', '0')
    expect(first).toHaveAttribute('tabindex', '-1')
  })

  it('writes the status region last, after the children', async () => {
    @Component({
      imports: [InfiniteScroll],
      template: `<div hamurInfiniteScrollRoot data-testid="root">${FEED} ${SENTINEL}</div>`,
    })
    class Host {
      posts = signal([1])
    }
    await render(Host)
    const last = screen.getByTestId('root').lastElementChild as HTMLElement
    expect(last).toHaveAttribute('role', 'status')
    expect(last).toHaveAttribute('aria-live', 'polite')
    expect(last.hasAttribute('data-testid')).toBe(false)
  })

  it('throws when a part is outside a Root', async () => {
    @Component({
      imports: [InfiniteScroll],
      template: `<div hamurInfiniteScrollFeed></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(
      'InfiniteScroll parts must be placed within <InfiniteScroll.Root>.',
    )
  })
})
