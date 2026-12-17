import { expect, vi } from 'vitest'

export const posts = ['Release notes', 'Keyboard access', 'Dark mode']

export type InfiniteScrollState = 'idle' | 'loading' | 'error' | 'end'

export type InfiniteScrollClassNames = Record<
  | 'root'
  | 'feed'
  | 'article'
  | 'sentinel'
  | 'trigger'
  | 'loading'
  | 'loadingIcon'
  | 'error'
  | 'errorIcon'
  | 'end',
  string
>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

export function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

/**
 * The feed with three posts in a manual-mode infinite scroll: each part's classes (as sets, since
 * Angular writes them one by one), the Feed a `feed` and each Article one tab stop's worth of
 * `article`, and below it only what `state` shows: the Trigger while more can load, the Loading
 * with its spinner, the Error with its icon, or the End.
 */
export async function expectInfiniteScroll(
  state: InfiniteScrollState,
  classNames: InfiniteScrollClassNames,
) {
  const root = slot('infinite-scroll')!
  expect(classesOf(root)).toEqual(sorted(classNames.root))

  const feed = slot('infinite-scroll-feed')!
  expect(classesOf(feed)).toEqual(sorted(classNames.feed))
  expect(feed.getAttribute('role')).toBe('feed')
  expect(feed.parentElement).toBe(root)

  const articles = all('infinite-scroll-article')
  expect(articles.map((article) => article.tagName)).toEqual(posts.map(() => 'ARTICLE'))
  expect(articles.map(classesOf)).toEqual(articles.map(() => sorted(classNames.article)))
  expect(articles.map((article) => article.querySelector('h3')?.textContent)).toEqual(posts)

  const sentinel = slot('infinite-scroll-sentinel')!
  expect(classesOf(sentinel)).toEqual(sorted(classNames.sentinel))
  expect(sentinel.getAttribute('data-side')).toBe('end')

  const names = {
    idle: ['trigger'],
    loading: ['trigger', 'loading'],
    error: ['trigger', 'error'],
    end: ['end'],
  }[state]
  const shown = {
    trigger: slot('infinite-scroll-trigger'),
    loading: slot('infinite-scroll-loading'),
    error: slot('infinite-scroll-error'),
    end: slot('infinite-scroll-end'),
  }
  expect(
    Object.entries(shown)
      .filter(([, element]) => element?.childNodes.length)
      .map(([name]) => name),
  ).toEqual(names)

  for (const name of names) {
    const element = shown[name as keyof typeof shown]!
    expect(classesOf(element)).toEqual(sorted(classNames[name as keyof typeof shown]))
    if (name === 'trigger') {
      expect(element.tagName).toBe('BUTTON')
      expect(element.getAttribute('aria-disabled') === 'true').toBe(state === 'loading')
    }
    if (name === 'loading' || name === 'error') {
      const icon = element.querySelector('svg')!
      expect(icon.getAttribute('aria-hidden')).toBe('true')
      expect(classesOf(icon)).toEqual(
        sorted(name === 'loading' ? classNames.loadingIcon : classNames.errorIcon),
      )
    }
  }
}

/** A press on the Trigger asks for the next page once. */
export async function expectTriggerLoads(
  onLoadMore: ReturnType<typeof vi.fn>,
  press: (action: () => void) => unknown = (action) => action(),
) {
  expect(onLoadMore).not.toHaveBeenCalled()
  await press(() => slot('infinite-scroll-trigger')!.click())
  await vi.waitFor(() => expect(onLoadMore).toHaveBeenCalledTimes(1))
}
