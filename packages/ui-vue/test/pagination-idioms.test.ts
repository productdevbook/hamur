import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Pagination } from '../src/pagination'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

const quiet = () => {
  for (const log of logs)
    (log as { mockImplementation(fn: () => void): void }).mockImplementation(() => {})
}
const messages = () => logs.flatMap((log) => log.mock.calls.map((call) => String(call[0])))
const clearLogs = () => {
  for (const log of logs) (log as { mockClear(): void }).mockClear()
}

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  await settle()
}
const label = (container: Element) =>
  [...container.querySelectorAll('[data-page]')].map((element) => element.textContent)

const pagination = (
  props: Record<string, unknown> = {},
  parts: (() => VNode | VNode[])[] = [],
  controls: Record<string, Record<string, unknown>> = {},
) =>
  h(Pagination.Root, { 'data-testid': 'root', totalPages: 10, defaultValue: 5, ...props }, () => [
    h(Pagination.First, { 'data-testid': 'first', ...controls.first }, () => 'First'),
    h(Pagination.Previous, { 'data-testid': 'previous', ...controls.previous }, () => 'Previous'),
    h(Pagination.Collection, null, (entry: any) =>
      entry.type === 'page'
        ? h(
            Pagination.Item,
            {
              key: entry.key,
              value: entry.value,
              'data-testid': `page-${entry.value}`,
              'data-page': '',
            },
            () => String(entry.value),
          )
        : h(Pagination.Ellipsis, { key: entry.key, 'data-testid': `ellipsis-${entry.position}` }),
    ),
    h(Pagination.Next, { 'data-testid': 'next', ...controls.next }, () => 'Next'),
    h(Pagination.Last, { 'data-testid': 'last', ...controls.last }, () => 'Last'),
    ...parts.map((part) => part()),
  ])

const serverPagination = () =>
  pagination({ focusMode: 'roving' }, [
    () => h(Pagination.Value),
    () => h(Pagination.Status),
    () => h(Pagination.PageSize),
  ])

describe('Pagination: the idioms of the Pagination before the primitive', () => {
  it('renders the landmark, the controls as named buttons and the current page', async () => {
    const container = mount(() => pagination())
    await settle()
    const root = byId(container, 'root')!
    expect(root.tagName).toBe('NAV')
    expect(root.getAttribute('aria-label')).toBe('Pagination')
    expect(label(container)).toEqual(['1', '4', '5', '6', '10'])
    const current = byId(container, 'page-5')!
    expect(current.tagName).toBe('BUTTON')
    expect(current.getAttribute('type')).toBe('button')
    expect(current.getAttribute('aria-current')).toBe('page')
    expect(current.hasAttribute('data-active')).toBe(true)
    expect(byId(container, 'page-4')!.hasAttribute('aria-current')).toBe(false)
    expect(byId(container, 'page-4')!.getAttribute('aria-label')).toBe('Page 4')
    expect(byId(container, 'first')!.getAttribute('aria-label')).toBe('First page')
    expect(byId(container, 'previous')!.getAttribute('aria-label')).toBe('Previous page')
    expect(byId(container, 'next')!.getAttribute('aria-label')).toBe('Next page')
    expect(byId(container, 'last')!.getAttribute('aria-label')).toBe('Last page')
    expect(byId(container, 'ellipsis-start')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'ellipsis-start')!.getAttribute('data-position')).toBe('start')
    expect(byId(container, 'ellipsis-end')!.textContent).toBe('…')
  })

  it('goes to a page on a press, reporting the value and the reason, then update:value', async () => {
    const calls: [number, string][] = []
    const model = vi.fn()
    const container = mount(() =>
      pagination({
        onValueChange: (value: number, details: any) => calls.push([value, details.reason]),
        'onUpdate:value': model,
      }),
    )
    await settle()
    await press(byId(container, 'page-6')!)
    await press(byId(container, 'next')!)
    await press(byId(container, 'previous')!)
    await press(byId(container, 'first')!)
    await press(byId(container, 'last')!)
    expect(calls).toEqual([
      [6, 'item-press'],
      [7, 'next-press'],
      [6, 'previous-press'],
      [1, 'first-press'],
      [10, 'last-press'],
    ])
    expect(model.mock.calls).toEqual([[6], [7], [6], [1], [10]])
    expect(byId(container, 'page-10')!.getAttribute('aria-current')).toBe('page')
  })

  it('keeps the page when canceled, and follows a controlled value only', async () => {
    const canceled = mount(() =>
      pagination({ onValueChange: (_: number, details: any) => details.cancel() }),
    )
    await settle()
    await press(byId(canceled, 'page-6')!)
    expect(byId(canceled, 'page-5')!.getAttribute('aria-current')).toBe('page')

    const value = ref(5)
    const container = mount(() => pagination({ value: value.value, defaultValue: undefined }))
    await settle()
    await press(byId(container, 'next')!)
    expect(byId(container, 'page-5')!.getAttribute('aria-current')).toBe('page')
    value.value = 8
    await settle()
    expect(byId(container, 'page-8')!.getAttribute('aria-current')).toBe('page')
  })

  it('disables Previous and First on the first page with aria-disabled, and ignores the press', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => pagination({ defaultValue: 1, onValueChange }))
    await settle()
    for (const id of ['first', 'previous']) {
      const control = byId(container, id)!
      expect(control.getAttribute('aria-disabled')).toBe('true')
      expect(control.hasAttribute('disabled')).toBe(false)
      expect(control.hasAttribute('data-disabled')).toBe(true)
      await press(control)
    }
    expect(onValueChange).not.toHaveBeenCalled()
    expect(byId(container, 'next')!.hasAttribute('aria-disabled')).toBe(false)
  })

  it('uses the native disabled attribute with focusableWhenDisabled false', async () => {
    const container = mount(() =>
      pagination({ defaultValue: 1 }, [], {
        previous: { focusableWhenDisabled: false },
      }),
    )
    await settle()
    expect(byId(container, 'previous')!.hasAttribute('disabled')).toBe(true)
    expect(byId(container, 'previous')!.hasAttribute('aria-disabled')).toBe(false)
  })

  it('disables every control and marks the root while disabled', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => pagination({ disabled: true, onValueChange }))
    await settle()
    expect(byId(container, 'root')!.hasAttribute('data-disabled')).toBe(true)
    await press(byId(container, 'page-6')!)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(byId(container, 'page-6')!.getAttribute('aria-disabled')).toBe('true')
  })

  it('renders links with getPageHref, a disabled one with no href, and skips a modified click', async () => {
    const onValueChange = vi.fn()
    const container = mount(() =>
      pagination({ getPageHref: (page: number) => `/p/${page}`, defaultValue: 1, onValueChange }),
    )
    await settle()
    const item = byId(container, 'page-2')!
    expect(item.tagName).toBe('A')
    expect(item.getAttribute('href')).toBe('/p/2')
    expect(item.hasAttribute('type')).toBe(false)
    expect(byId(container, 'next')!.getAttribute('rel')).toBe('next')
    const previous = byId(container, 'previous')!
    expect(previous.tagName).toBe('A')
    expect(previous.hasAttribute('href')).toBe(false)
    expect(previous.getAttribute('role')).toBe('link')
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    item.addEventListener('click', (event) => event.preventDefault())
    item.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }))
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    await press(item)
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('renders Last nothing while the number of pages is unknown', async () => {
    const container = mount(() => pagination({ totalPages: undefined }))
    await settle()
    expect(byId(container, 'last')).toBeNull()
    expect(byId(container, 'next')!.hasAttribute('aria-disabled')).toBe(false)
  })

  it('calls the default slot of a control and of the ellipsis with the state', async () => {
    const container = mount(() =>
      h(Pagination.Root, { totalPages: 10, defaultValue: 5 }, () => [
        h(
          Pagination.Item,
          { value: 5, 'data-testid': 'item' },
          (state: any) => `${state.active}/${state.disabled}`,
        ),
        h(Pagination.Next, { 'data-testid': 'next' }, (state: any) => `next:${state.disabled}`),
        h(Pagination.Ellipsis, { 'data-testid': 'dots' }, (state: any) => `dots:${state.position}`),
      ]),
    )
    await settle()
    expect(byId(container, 'item')!.textContent).toBe('true/false')
    expect(byId(container, 'next')!.textContent).toBe('next:false')
    expect(byId(container, 'dots')!.textContent).toBe('dots:undefined')
  })

  it('moves focus between the controls with the arrow keys in roving mode, one tab stop', async () => {
    const container = mount(() =>
      pagination({ focusMode: 'roving', totalPages: 3, defaultValue: 2 }),
    )
    await settle()
    const controls = [...container.querySelectorAll<HTMLElement>('button')]
    expect(controls.filter((control) => control.tabIndex === 0)).toHaveLength(1)
    expect(byId(container, 'page-2')!.tabIndex).toBe(0)
    byId(container, 'page-2')!.focus()
    await key(byId(container, 'page-2')!, 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'page-3'))
    await key(byId(container, 'page-3')!, 'ArrowLeft')
    expect(document.activeElement).toBe(byId(container, 'page-2'))
    await key(byId(container, 'page-2')!, 'Home')
    expect(document.activeElement).toBe(byId(container, 'first'))
  })

  it('renders every control as a tab stop by default', async () => {
    const container = mount(() => pagination({ totalPages: 3, defaultValue: 2 }))
    await settle()
    expect(
      [...container.querySelectorAll<HTMLElement>('button')].every(
        (control) => control.tabIndex === 0,
      ),
    ).toBe(true)
  })

  it('writes Value as "Page 5 of 10" and calls its slot with the values', async () => {
    const values = vi.fn()
    const container = mount(() =>
      pagination({ itemCount: 95, totalPages: undefined }, [
        () => h(Pagination.Value, { 'data-testid': 'value' }),
        () =>
          h(Pagination.Value, { 'data-testid': 'custom' }, (v: any) => {
            values(v)
            return `${v.start}-${v.end} of ${v.itemCount}`
          }),
      ]),
    )
    await settle()
    expect(byId(container, 'value')!.textContent).toBe('Page 5 of 10')
    expect(byId(container, 'custom')!.textContent).toBe('41-50 of 95')
    expect(values.mock.calls[0][0]).toMatchObject({
      page: 5,
      totalPages: 10,
      pageSize: 10,
      start: 41,
      end: 50,
      itemCount: 95,
    })
    await press(byId(container, 'next')!)
    expect(byId(container, 'value')!.textContent).toBe('Page 6 of 10')
    expect(byId(container, 'custom')!.textContent).toBe('51-60 of 95')
  })

  it('announces the page in Status after a change, empty before', async () => {
    const container = mount(() =>
      pagination({}, [() => h(Pagination.Status, { 'data-testid': 'status' })]),
    )
    await settle()
    const status = byId(container, 'status')!
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toBe('')
    await press(byId(container, 'next')!)
    expect(status.textContent).toBe('Page 6 of 10')
  })

  it('changes the page size from PageSize, keeping the first item, and reports it', async () => {
    const sizes: [number, string][] = []
    const pages: [number, string][] = []
    const model = vi.fn()
    const container = mount(() =>
      pagination(
        {
          itemCount: 200,
          totalPages: undefined,
          defaultValue: 3,
          onPageSizeChange: (size: number, details: any) => sizes.push([size, details.reason]),
          'onUpdate:pageSize': model,
          onValueChange: (value: number, details: any) => pages.push([value, details.reason]),
        },
        [() => h(Pagination.PageSize, { 'data-testid': 'size' })],
      ),
    )
    await settle()
    const select = byId(container, 'size') as HTMLSelectElement
    expect(select.tagName).toBe('SELECT')
    expect([...select.options].map((option) => option.value)).toEqual(['10', '20', '50', '100'])
    expect(select.value).toBe('10')
    expect(select.getAttribute('aria-label')).toBe('Items per page')
    select.value = '20'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(sizes).toEqual([[20, 'page-size-change']])
    expect(model.mock.calls).toEqual([[20]])
    expect(pages).toEqual([[2, 'page-size-change']])
    expect(byId(container, 'page-2')!.getAttribute('aria-current')).toBe('page')
  })

  it('renders the options a PageSize is given and its own slot', async () => {
    const container = mount(() =>
      pagination({}, [
        () => h(Pagination.PageSize, { 'data-testid': 'sizes', options: [5, 15] }),
        () =>
          h(Pagination.PageSize, { 'data-testid': 'own' }, (state: any) =>
            h('option', { value: '10' }, `ten ${state.disabled}`),
          ),
      ]),
    )
    await settle()
    expect(
      [...(byId(container, 'sizes') as HTMLSelectElement).options].map((option) => option.value),
    ).toEqual(['5', '10', '15'])
    expect((byId(container, 'own') as HTMLSelectElement).options[0].textContent).toBe('ten false')
  })

  it('names the landmark with labels, aria-label or aria-labelledby', async () => {
    const container = mount(() => [
      pagination({ 'data-testid': 'labels', labels: { root: 'Pages' } }),
      pagination({ 'data-testid': 'named', 'aria-label': 'Results' }),
      pagination({ 'data-testid': 'by', 'aria-labelledby': 'heading' }),
    ])
    await settle()
    expect(byId(container, 'labels')!.getAttribute('aria-label')).toBe('Pages')
    expect(byId(container, 'named')!.getAttribute('aria-label')).toBe('Results')
    expect(byId(container, 'by')!.hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'by')!.getAttribute('aria-labelledby')).toBe('heading')
  })

  it('names a control with its own aria-label, and drops the name with aria-labelledby', async () => {
    const container = mount(() =>
      pagination({}, [], {
        next: { 'aria-label': 'Forward' },
        previous: { 'aria-labelledby': 'heading' },
      }),
    )
    await settle()
    expect(byId(container, 'next')!.getAttribute('aria-label')).toBe('Forward')
    expect(byId(container, 'previous')!.getAttribute('aria-labelledby')).toBe('heading')
  })

  it('keeps an item element and its focus while the range moves', async () => {
    const container = mount(() => pagination({ totalPages: 20, defaultValue: 5 }))
    await settle()
    const six = byId(container, 'page-6')!
    six.focus()
    await press(six)
    expect(byId(container, 'page-6')).toBe(six)
    expect(document.activeElement).toBe(six)
  })

  it('renders a custom element through render, with the state', async () => {
    const container = mount(() =>
      h(Pagination.Root, { totalPages: 3, defaultValue: 2 }, () =>
        h(Pagination.Item, {
          value: 2,
          nativeButton: false,
          'data-testid': 'item',
          render: (props: any, state: any) =>
            h('li', { ...props, 'data-active-state': String(state.active) }),
        }),
      ),
    )
    await settle()
    expect(byId(container, 'item')!.tagName).toBe('LI')
    expect(byId(container, 'item')!.getAttribute('data-active-state')).toBe('true')
  })

  it('warns when a button element is not a native button', async () => {
    quiet()
    mount(() =>
      h(Pagination.Root, { totalPages: 3 }, () =>
        h(Pagination.Item, { value: 1, render: h('div') }),
      ),
    )
    await settle()
    expect(messages().length).toBe(1)
    expect(messages()[0]).toContain('nativeButton')
    clearLogs()
  })

  it('warns when the page is outside the pages', async () => {
    quiet()
    mount(() => pagination({ totalPages: 3, defaultValue: 9 }))
    await settle()
    expect(messages().length).toBe(1)
    clearLogs()
  })

  it('exposes the root element as $el', async () => {
    const root = ref<{ $el: Element } | null>(null)
    const container = mount(() => pagination({ ref: root }))
    await settle()
    expect(root.value!.$el).toBe(byId(container, 'root'))
  })

  it('throws outside a Root', () => {
    quiet()
    const container = document.createElement('div')
    const app = createApp({ render: () => h(Pagination.Next) })
    expect(() => app.mount(container)).toThrow(/PaginationRootContext is missing/)
    clearLogs()
  })

  it('renders on the server and hydrates with no mismatch', async () => {
    const render = serverPagination
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toMatch(/<nav[^>]* aria-label="Pagination"/)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(container.querySelector('[aria-current="page"]')!.textContent).toBe('5')
  })
})
