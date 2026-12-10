import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PaginationAuditFixture from './fixtures/PaginationAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state<Record<string, any>>({ ref: null, ...props })
  apps.push(mount(PaginationAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)!
  const maybe = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  return {
    container,
    current,
    get,
    maybe,
    pages: () =>
      [...container.querySelectorAll<HTMLElement>('[data-testid^=page-]')]
        .filter((element) => element.dataset.testid !== 'page-size')
        .map((element) => element.textContent?.trim()),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      get(id).click()
      await settle()
    },
    async key(id: string, key: string) {
      get(id).focus()
      get(id).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
    },
  }
}

describe('Pagination: value', () => {
  it('starts on defaultValue, moves with the controls and reports reasons', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { totalPages: 10, defaultValue: 4, onValueChange } })
    expect(view.get('page-4').getAttribute('aria-current')).toBe('page')
    await view.click('next')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(5)
    expect(onValueChange.mock.calls[0][1].reason).toBe('next-press')
    expect(view.get('page-5').getAttribute('aria-current')).toBe('page')
    await view.click('previous')
    expect(onValueChange.mock.calls[1][1].reason).toBe('previous-press')
    await view.click('last')
    expect(onValueChange.mock.calls[2][0]).toBe(10)
    expect(onValueChange.mock.calls[2][1].reason).toBe('last-press')
    await view.click('first')
    expect(onValueChange.mock.calls[3][0]).toBe(1)
    expect(onValueChange.mock.calls[3][1].reason).toBe('first-press')
    await view.click('page-3')
    expect(onValueChange.mock.calls[4][0]).toBe(3)
    expect(onValueChange.mock.calls[4][1].reason).toBe('item-press')
    expect(onValueChange.mock.calls[4][1].event).toBeInstanceOf(Event)
  })

  it('does not report the page it is already on', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { totalPages: 5, defaultValue: 2, onValueChange } })
    await view.click('page-2')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('follows a controlled value and keeps it when the app does not update', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { totalPages: 5, value: 2, onValueChange } })
    await view.click('next')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.get('page-2').getAttribute('aria-current')).toBe('page')
    await view.update({ root: { totalPages: 5, value: 4, onValueChange } })
    expect(view.get('page-4').getAttribute('aria-current')).toBe('page')
  })

  it('keeps the page when the change is canceled', async () => {
    const view = await render({
      root: {
        totalPages: 5,
        defaultValue: 2,
        onValueChange: (_: number, details: any) => details.cancel(),
      },
    })
    await view.click('next')
    expect(view.get('page-2').getAttribute('aria-current')).toBe('page')
  })
})

describe('Pagination: controls', () => {
  it('disables first and previous on the first page and next and last on the last, keeping focus', async () => {
    const view = await render({ root: { totalPages: 3, defaultValue: 1 } })
    for (const id of ['first', 'previous']) {
      expect(view.get(id).getAttribute('aria-disabled')).toBe('true')
      expect(view.get(id).hasAttribute('data-disabled')).toBe(true)
      expect(view.get(id).hasAttribute('disabled')).toBe(false)
    }
    expect(view.get('next').hasAttribute('aria-disabled')).toBe(false)
    await view.click('last')
    expect(view.get('next').getAttribute('aria-disabled')).toBe('true')
    expect(view.get('last').getAttribute('aria-disabled')).toBe('true')
  })

  it('gives a disabled button the native disabled attribute when focusableWhenDisabled is false', async () => {
    const view = await render({
      root: { totalPages: 3, defaultValue: 1 },
      previous: { focusableWhenDisabled: false },
    })
    expect(view.get('previous').hasAttribute('disabled')).toBe(true)
  })

  it('renders buttons with type and labels, and the label of a page', async () => {
    const view = await render({ root: { totalPages: 3, defaultValue: 2 } })
    expect(view.get('next').tagName).toBe('BUTTON')
    expect(view.get('next').getAttribute('type')).toBe('button')
    expect(view.get('next').getAttribute('aria-label')).toBe('Next page')
    expect(view.get('previous').getAttribute('aria-label')).toBe('Previous page')
    expect(view.get('first').getAttribute('aria-label')).toBe('First page')
    expect(view.get('last').getAttribute('aria-label')).toBe('Last page')
    expect(view.get('page-2').getAttribute('aria-label')).toBe('Page 2')
    expect(view.get('page-3').getAttribute('aria-label')).toBe('Page 3')
  })

  it('lets the author name a control', async () => {
    const view = await render({
      root: { totalPages: 3 },
      next: { 'aria-label': 'Forward' },
      previous: { 'aria-labelledby': 'heading' },
    })
    expect(view.get('next').getAttribute('aria-label')).toBe('Forward')
    expect(view.get('previous').getAttribute('aria-labelledby')).toBe('heading')
  })

  it('renders links with an href in link mode, and no href while disabled', async () => {
    const view = await render({
      root: { totalPages: 3, defaultValue: 1, getPageHref: (page: number) => `/p/${page}` },
    })
    expect(view.get('next').tagName).toBe('A')
    expect(view.get('next').getAttribute('href')).toBe('/p/2')
    expect(view.get('next').getAttribute('rel')).toBe('next')
    expect(view.get('page-3').getAttribute('href')).toBe('/p/3')
    expect(view.get('page-1').getAttribute('href')).toBe('/p/1')
    expect(view.get('previous').hasAttribute('href')).toBe(false)
    expect(view.get('previous').getAttribute('role')).toBe('link')
    expect(view.get('previous').getAttribute('aria-disabled')).toBe('true')
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    view.get('previous').dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
  })

  it('renders no Last while the number of pages is unknown', async () => {
    const view = await render({ root: {} })
    expect(view.maybe('last')).toBeNull()
    expect(view.get('next').hasAttribute('aria-disabled')).toBe(false)
    const noNext = await render({ root: { hasNextPage: false } })
    expect(noNext.get('next').getAttribute('aria-disabled')).toBe('true')
  })

  it('disables every control with the root disabled', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { totalPages: 5, defaultValue: 3, disabled: true, onValueChange },
    })
    expect(view.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('page-2').getAttribute('aria-disabled')).toBe('true')
    expect(view.get('page-size').hasAttribute('disabled')).toBe(true)
    await view.click('page-2')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('states the item as active and disabled for the render snippet and class', async () => {
    const view = await render({
      variant: 'render',
      root: { totalPages: 3, defaultValue: 2 },
    })
    expect(view.get('item').getAttribute('data-state')).toBe('true-false')
    expect(view.get('root').getAttribute('data-seen')).toBe('false')
    expect(view.get('item').getAttribute('data-active')).toBe('')
  })
})

describe('Pagination: range', () => {
  it('collapses the range with ellipses on both sides and names their side', async () => {
    const view = await render({ root: { totalPages: 20, defaultValue: 10 } })
    expect(view.pages()).toEqual(['1', '9', '10', '11', '20'])
    expect(view.get('ellipsis-start').textContent).toBe('…')
    expect(view.get('ellipsis-start').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('ellipsis-start').getAttribute('data-position')).toBe('start')
    expect(view.get('ellipsis-end').getAttribute('data-position')).toBe('end')
  })

  it('follows siblingCount, boundaryCount and itemCount with the page size', async () => {
    const view = await render({
      root: {
        itemCount: 95,
        defaultValue: 1,
        defaultPageSize: 10,
        siblingCount: 0,
        boundaryCount: 2,
      },
    })
    expect(view.pages()).toEqual(['1', '2', '3', '4', '9', '10'])
  })

  it('keeps the pressed item element when the range moves', async () => {
    const view = await render({ root: { totalPages: 20, defaultValue: 9 } })
    const before = view.get('page-10')
    await view.click('page-10')
    expect(view.get('page-10')).toBe(before)
  })
})

describe('Pagination: Value, Status and PageSize', () => {
  it('shows the current page as text, a snippet of the values, and no total while unknown', async () => {
    const view = await render({ root: { totalPages: 10, defaultValue: 3 } })
    expect(view.get('value').tagName).toBe('SPAN')
    expect(view.get('value').textContent).toBe('Page 3 of 10')
    await view.click('next')
    expect(view.get('value').textContent).toBe('Page 4 of 10')
    const range = await render({
      root: { itemCount: 95, defaultValue: 2, defaultPageSize: 20 },
      value: { snippet: true },
    })
    expect(range.get('value').textContent).toBe('21-40 of 95')
    const unknown = await render({ root: { defaultValue: 2 } })
    expect(unknown.get('value').textContent).toBe('Page 2')
  })

  it('announces the new page in a polite live region, empty on the first render', async () => {
    const view = await render({ root: { totalPages: 10, defaultValue: 3 } })
    const status = view.get('status')
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(status.textContent).toBe('')
    await view.click('next')
    expect(status.textContent).toBe('Page 4 of 10')
  })

  it('renders the sizes as options and changes the size and the page', async () => {
    const onPageSizeChange = vi.fn()
    const onValueChange = vi.fn()
    const view = await render({
      root: {
        itemCount: 200,
        defaultValue: 3,
        defaultPageSize: 10,
        onPageSizeChange,
        onValueChange,
      },
    })
    const select = view.get('page-size') as HTMLSelectElement
    expect(select.tagName).toBe('SELECT')
    expect([...select.options].map((option) => option.value)).toEqual(['10', '20', '50', '100'])
    expect(select.value).toBe('10')
    expect(select.getAttribute('aria-label')).toBe('Items per page')
    select.value = '20'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(onPageSizeChange).toHaveBeenCalledTimes(1)
    expect(onPageSizeChange.mock.calls[0][0]).toBe(20)
    expect(onPageSizeChange.mock.calls[0][1].reason).toBe('page-size-change')
    expect(onValueChange.mock.calls[0][0]).toBe(2)
    expect(onValueChange.mock.calls[0][1].reason).toBe('page-size-change')
    expect(view.get('page-2').getAttribute('aria-current')).toBe('page')
  })

  it('takes the sizes from options, adds the current size, and renders its own children', async () => {
    const view = await render({
      root: { itemCount: 200, defaultPageSize: 15 },
      pageSize: { options: [5, 25] },
    })
    const select = view.get('page-size') as HTMLSelectElement
    expect([...select.options].map((option) => option.value)).toEqual(['5', '15', '25'])
    const custom = await render({ root: { itemCount: 200 }, pageSizeChildren: true })
    const own = custom.get('page-size') as HTMLSelectElement
    expect([...own.options].map((option) => option.textContent)).toEqual(['5 rows', '10 rows'])
  })

  it('keeps the page size when the change is canceled', async () => {
    const view = await render({
      root: {
        itemCount: 200,
        defaultPageSize: 10,
        onPageSizeChange: (_: number, details: any) => details.cancel(),
      },
    })
    const select = view.get('page-size') as HTMLSelectElement
    expect(view.get('value').textContent).toBe('Page 1 of 20')
    select.value = '50'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(view.get('value').textContent).toBe('Page 1 of 20')
  })
})

describe('Pagination: roving focus', () => {
  it('makes every control a tab stop in the tab mode', async () => {
    const view = await render({ root: { totalPages: 5, defaultValue: 2 } })
    expect(view.get('page-3').getAttribute('tabindex')).toBe('0')
    expect(view.get('next').getAttribute('tabindex')).toBe('0')
  })

  it('gives one tab stop in the roving mode and moves it with the arrow keys, Home and End', async () => {
    const view = await render({ root: { totalPages: 5, defaultValue: 2, focusMode: 'roving' } })
    const stops = [...view.container.querySelectorAll<HTMLElement>('button')].filter(
      (element) => element.getAttribute('tabindex') === '0',
    )
    expect(stops.length).toBe(1)
    expect(stops[0]).toBe(view.get('page-2'))
    await view.key('page-2', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('page-3'))
    expect(view.get('page-3').getAttribute('tabindex')).toBe('0')
    expect(view.get('page-2').getAttribute('tabindex')).toBe('-1')
    await view.key('page-3', 'End')
    expect(document.activeElement).toBe(view.get('last'))
    await view.key('last', 'Home')
    expect(document.activeElement).toBe(view.get('first'))
    await view.key('first', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('last'))
  })

  it('does not wrap without loopFocus, and follows the vertical orientation', async () => {
    const view = await render({
      root: { totalPages: 3, defaultValue: 1, focusMode: 'roving', loopFocus: false },
    })
    await view.key('first', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('first'))
    const vertical = await render({
      root: { totalPages: 3, defaultValue: 1, focusMode: 'roving', orientation: 'vertical' },
    })
    await vertical.key('page-1', 'ArrowRight')
    expect(document.activeElement).toBe(vertical.get('page-1'))
    await vertical.key('page-1', 'ArrowDown')
    expect(document.activeElement).toBe(vertical.get('page-2'))
  })

  it('reverses the arrow keys in a right-to-left direction', async () => {
    const view = await render({
      variant: 'direction',
      root: { totalPages: 3, defaultValue: 1, focusMode: 'roving' },
    })
    await view.key('page-1', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('page-2'))
  })

  it('keeps the arrow keys inside the page size select', async () => {
    const view = await render({ root: { totalPages: 5, defaultValue: 2, focusMode: 'roving' } })
    await view.key('page-size', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('page-size'))
  })
})

describe('Pagination: rendering idioms', () => {
  it('names the landmark Pagination unless it is named, and from labels', async () => {
    const view = await render({ root: { totalPages: 3 } })
    expect(view.get('root').tagName).toBe('NAV')
    expect(view.get('root').getAttribute('aria-label')).toBe('Pagination')
    const own = await render({ root: { totalPages: 3, 'aria-label': 'Results' } })
    expect(own.get('root').getAttribute('aria-label')).toBe('Results')
    const labels = await render({ root: { totalPages: 3, labels: { root: 'Pages' } } })
    expect(labels.get('root').getAttribute('aria-label')).toBe('Pages')
  })

  it('binds the ref, passes attributes, and runs handlers in either spelling', async () => {
    const onclick = vi.fn()
    const onClick = vi.fn()
    const view = await render({ root: { totalPages: 3, id: 'pager' }, item: { onclick } })
    expect(view.current.ref).toBe(view.get('root'))
    expect(view.get('root').id).toBe('pager')
    view.get('page-2').click()
    await settle()
    expect(onclick).toHaveBeenCalledTimes(1)
    const camel = await render({ root: { totalPages: 3 }, item: { onClick } })
    camel.get('page-2').click()
    await settle()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('takes class and style as functions of the state', async () => {
    const view = await render({
      root: {
        totalPages: 3,
        defaultValue: 2,
        class: (state: any) => (state.disabled ? 'off' : 'on'),
        style: (state: any) => ({ opacity: state.disabled ? '0.5' : '1' }),
      },
      item: { class: (state: any) => (state.active ? 'now' : 'later') },
    })
    expect(view.get('root').className).toBe('on')
    expect(view.get('root').style.opacity).toBe('1')
    expect(view.get('page-2').className).toBe('now')
    expect(view.get('page-1').className).toBe('later')
  })

  it('renders an ellipsis outside the collection with no position', async () => {
    const view = await render({ variant: 'ellipsis-alone' })
    expect(view.get('ellipsis').textContent).toBe('…')
    expect(view.get('ellipsis').hasAttribute('data-position')).toBe(false)
  })
})
