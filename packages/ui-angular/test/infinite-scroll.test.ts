import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { InfiniteScroll, InfiniteScrollRoot } from '../src/infinite-scroll'
import type { InfiniteScrollRootLoadEventDetails } from '../src/infinite-scroll'
import { flush, render, screen } from './helpers'

const FEED = `
  <div hamurInfiniteScrollFeed aria-label="Posts" data-testid="feed">
    @for (post of posts(); track post) {
      <article hamurInfiniteScrollArticle [index]="$index" [attr.aria-labelledby]="'title-' + post" [attr.data-testid]="'post-' + post">
        <h3 [id]="'title-' + post">Post {{ post }}</h3>
      </article>
    }
  </div>
  <div hamurInfiniteScrollSentinel data-testid="sentinel">
    <div hamurInfiniteScrollLoading data-testid="loading">Loading</div>
    <div hamurInfiniteScrollError data-testid="error">Failed</div>
    <div hamurInfiniteScrollEnd data-testid="end">No more</div>
    <button hamurInfiniteScrollTrigger data-testid="trigger">Load more</button>
  </div>`

describe('InfiniteScroll smoke', () => {
  it('loads from the Trigger and shows the state parts of the side', async () => {
    const calls: InfiniteScrollRootLoadEventDetails[] = []
    @Component({
      imports: [InfiniteScroll],
      template: `<div
        hamurInfiniteScrollRoot
        mode="manual"
        [hasMore]="hasMore()"
        [loading]="loading()"
        [onLoadMore]="load"
        data-testid="root"
      >
        ${FEED}
      </div>`,
    })
    class Host {
      posts = signal([1, 2, 3])
      hasMore = signal(true)
      loading = signal(false)
      load = (details: InfiniteScrollRootLoadEventDetails) => {
        calls.push(details)
        this.loading.set(true)
      }
    }
    const { component } = await render(Host)
    expect(screen.getByTestId('feed')).not.toHaveAttribute('aria-busy')
    expect(screen.getByTestId('post-2')).toHaveAttribute('aria-posinset', '2')
    expect(screen.queryByTestId('loading')).toBeNull()
    expect(screen.queryByTestId('end')).toBeNull()

    screen.getByTestId('trigger').click()
    await flush()
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ side: 'end', reason: 'trigger-press' })
    expect(screen.getByTestId('feed')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('loading')).toBeInTheDocument()
    expect(screen.getByTestId('trigger')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('root')).toHaveAttribute('data-loading')

    component.posts.set([1, 2, 3, 4, 5, 6])
    component.loading.set(false)
    component.hasMore.set(false)
    await flush()
    expect(screen.getByTestId('feed')).not.toHaveAttribute('aria-busy')
    expect(screen.queryByTestId('loading')).toBeNull()
    expect(screen.queryByTestId('trigger')).toBeNull()
    expect(screen.getByTestId('end')).toBeInTheDocument()
    expect(screen.getByTestId('post-6')).toHaveAttribute('aria-posinset', '6')
  })

  it('shows the error part and retries from the Trigger', async () => {
    let count = 0
    @Component({
      imports: [InfiniteScroll],
      template: `<div hamurInfiniteScrollRoot mode="manual" [error]="true" [onLoadMore]="load">
        ${FEED}
      </div>`,
    })
    class Host {
      posts = signal([1, 2, 3])
      load = () => {
        count += 1
      }
    }
    await render(Host)
    expect(screen.getByTestId('error')).toBeInTheDocument()
    screen.getByTestId('trigger').click()
    await flush()
    expect(count).toBe(1)
  })

  it('loads through the exported actions and the actionsRef', async () => {
    const reasons: string[] = []
    @Component({
      imports: [InfiniteScroll],
      template: `<div
        hamurInfiniteScrollRoot
        #root="hamurInfiniteScrollRoot"
        mode="manual"
        [onLoadMore]="load"
      >
        ${FEED}
      </div>`,
    })
    class Host {
      posts = signal([1, 2, 3])
      root = viewChild.required<InfiniteScrollRoot>('root')
      load = (details: InfiniteScrollRootLoadEventDetails) => {
        reasons.push(details.reason)
      }
    }
    const { component } = await render(Host)
    component.root().actions.loadMore('end')
    await flush()
    expect(reasons).toEqual(['imperative-action'])
  })

  it('writes the status region after the children', async () => {
    @Component({
      imports: [InfiniteScroll],
      template: `<div hamurInfiniteScrollRoot data-testid="root">${FEED}</div>`,
    })
    class Host {
      posts = signal([1])
    }
    await render(Host)
    const last = screen.getByTestId('root').lastElementChild
    expect(last).toHaveAttribute('role', 'status')
  })
})
