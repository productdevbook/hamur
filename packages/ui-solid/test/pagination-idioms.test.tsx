import { Errored, createEffect, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { takeDiagnostics } from './diagnostics'
import { DirectionProvider } from '../src/direction-provider'
import { Pagination } from '../src/pagination'

beforeEach(() => {
  reset()
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}
const click = async (element: Element, init: MouseEventInit = {}) => {
  element.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init }),
  )
  await settle()
}

const bar = (rootProps: Record<string, unknown> = {}) => (
  <Pagination.Root {...rootProps}>
    <Pagination.First data-testid="first" />
    <Pagination.Previous data-testid="previous" />
    <Pagination.Collection>
      {(entry) =>
        entry.type === 'page' ? (
          <Pagination.Item value={entry.value} data-testid={`item-${entry.value}`}>
            {entry.value}
          </Pagination.Item>
        ) : (
          <Pagination.Ellipsis data-testid={`ellipsis-${entry.position}`} />
        )
      }
    </Pagination.Collection>
    <Pagination.Next data-testid="next" />
    <Pagination.Last data-testid="last" />
    <Pagination.Value data-testid="value" />
    <Pagination.Status data-testid="status" />
    <Pagination.PageSize data-testid="size" />
  </Pagination.Root>
)

const stay = (event: Event) => event.preventDefault()
const at = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const items = (container: Element) =>
  [...container.querySelectorAll<HTMLElement>('[data-testid^="item-"]')].map(
    (item) => item.textContent,
  )
const stops = (container: Element) =>
  [...container.querySelectorAll<HTMLElement>('nav button')].map((button) =>
    button.getAttribute('tabindex'),
  )

describe('Pagination idioms', () => {
  it('renders the landmark, the controls with their names, and the current page', async () => {
    const { container } = render(() => bar({ totalPages: 5, defaultValue: 2 }))
    await settle()
    expect(container.querySelector('nav')!.getAttribute('aria-label')).toBe('Pagination')
    expect(at(container, 'first').getAttribute('aria-label')).toBe('First page')
    expect(at(container, 'previous').getAttribute('aria-label')).toBe('Previous page')
    expect(at(container, 'next').getAttribute('aria-label')).toBe('Next page')
    expect(at(container, 'last').getAttribute('aria-label')).toBe('Last page')
    expect(at(container, 'item-2').getAttribute('aria-label')).toBe('Page 2')
    expect(at(container, 'item-2').getAttribute('aria-current')).toBe('page')
    expect(at(container, 'item-2').hasAttribute('data-active')).toBe(true)
    expect(at(container, 'item-3').getAttribute('aria-current')).toBe(null)
    expect(at(container, 'item-3').getAttribute('type')).toBe('button')
    expect(items(container)).toEqual(['1', '2', '3', '4', '5'])
    expect(at(container, 'value').textContent).toBe('Page 2 of 5')
  })

  it('disables First and Previous on the first page with aria-disabled, keeping them focusable', async () => {
    const { container } = render(() => bar({ totalPages: 5 }))
    await settle()
    for (const id of ['first', 'previous']) {
      const control = at(container, id)
      expect(control.getAttribute('aria-disabled')).toBe('true')
      expect(control.hasAttribute('disabled')).toBe(false)
      expect(control.hasAttribute('data-disabled')).toBe(true)
    }
    expect(at(container, 'next').getAttribute('aria-disabled')).toBe(null)
  })

  it('gets the native disabled attribute with focusableWhenDisabled false', async () => {
    const { container } = render(() => (
      <Pagination.Root totalPages={3}>
        <Pagination.Previous focusableWhenDisabled={false} data-testid="previous" />
      </Pagination.Root>
    ))
    await settle()
    expect(at(container, 'previous').hasAttribute('disabled')).toBe(true)
    expect(at(container, 'previous').getAttribute('aria-disabled')).toBe(null)
  })

  it('changes the page uncontrolled, and reports each reason with its details', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => bar({ totalPages: 9, defaultValue: 4, onValueChange }))
    await settle()
    await click(at(container, 'item-5'))
    expect(onValueChange).toHaveBeenLastCalledWith(
      5,
      expect.objectContaining({ reason: 'item-press' }),
    )
    expect(at(container, 'item-5').getAttribute('aria-current')).toBe('page')
    await click(at(container, 'next'))
    expect(onValueChange.mock.lastCall![0]).toBe(6)
    expect(onValueChange.mock.lastCall![1].reason).toBe('next-press')
    await click(at(container, 'previous'))
    expect(onValueChange.mock.lastCall![1].reason).toBe('previous-press')
    await click(at(container, 'last'))
    expect(onValueChange.mock.lastCall![0]).toBe(9)
    expect(onValueChange.mock.lastCall![1].reason).toBe('last-press')
    await click(at(container, 'first'))
    expect(onValueChange.mock.lastCall![0]).toBe(1)
    expect(onValueChange.mock.lastCall![1].reason).toBe('first-press')
    expect(at(container, 'value').textContent).toBe('Page 1 of 9')
  })

  it('does not call onValueChange for the current page, and cancels a change', async () => {
    const onValueChange = vi.fn((_: number, details: { cancel(): void }) => details.cancel())
    const { container } = render(() => bar({ totalPages: 5, defaultValue: 2, onValueChange }))
    await settle()
    await click(at(container, 'item-2'))
    expect(onValueChange).not.toHaveBeenCalled()
    await click(at(container, 'item-4'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(at(container, 'item-2').getAttribute('aria-current')).toBe('page')
    expect(at(container, 'item-4').getAttribute('aria-current')).toBe(null)
  })

  it('follows a controlled value signal, and the totals and the disabled flag as signals', async () => {
    const [value, setValue] = createSignal(1)
    const [totalPages, setTotalPages] = createSignal(5)
    const [disabled, setDisabled] = createSignal(false)
    const onValueChange = vi.fn()
    const { container } = render(() =>
      bar({
        get value() {
          return value()
        },
        get totalPages() {
          return totalPages()
        },
        get disabled() {
          return disabled()
        },
        onValueChange,
      }),
    )
    await settle()
    await click(at(container, 'item-3'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(at(container, 'item-1').getAttribute('aria-current')).toBe('page')
    setValue(3)
    await settle()
    expect(at(container, 'item-3').getAttribute('aria-current')).toBe('page')
    expect(at(container, 'value').textContent).toBe('Page 3 of 5')
    setTotalPages(4)
    await settle()
    expect(at(container, 'value').textContent).toBe('Page 3 of 4')
    setDisabled(true)
    await settle()
    expect(container.querySelector('nav')!.hasAttribute('data-disabled')).toBe(true)
    expect(at(container, 'item-2').getAttribute('aria-disabled')).toBe('true')
    await click(at(container, 'item-2'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('has an unknown number of pages without totals: no Last, Next while hasNextPage holds', async () => {
    const [hasNextPage, setHasNextPage] = createSignal(true)
    const { container } = render(() =>
      bar({
        defaultValue: 2,
        get hasNextPage() {
          return hasNextPage()
        },
      }),
    )
    await settle()
    expect(container.querySelector('[data-testid="last"]')).toBeNull()
    expect(at(container, 'next').getAttribute('aria-disabled')).toBe(null)
    expect(at(container, 'value').textContent).toBe('Page 2')
    setHasNextPage(false)
    await settle()
    expect(at(container, 'next').getAttribute('aria-disabled')).toBe('true')
  })

  it('renders links with getPageHref, and drops the href of a disabled link', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      bar({ totalPages: 5, getPageHref: (page: number) => `/p/${page}`, onValueChange }),
    )
    await settle()
    const item = at(container, 'item-3')
    expect(item.tagName).toBe('A')
    expect(item.getAttribute('href')).toBe('/p/3')
    expect(at(container, 'next').getAttribute('rel')).toBe('next')
    const previous = at(container, 'previous')
    expect(previous.tagName).toBe('A')
    expect(previous.getAttribute('role')).toBe('link')
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect(previous.hasAttribute('href')).toBe(false)
    document.addEventListener('click', stay)
    await click(item, { ctrlKey: true })
    expect(onValueChange).not.toHaveBeenCalled()
    await click(item)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    document.removeEventListener('click', stay)
  })

  it('switches between buttons and links as getPageHref comes and goes', async () => {
    const [href, setHref] = createSignal<((page: number) => string) | undefined>(undefined)
    const { container } = render(() =>
      bar({
        totalPages: 3,
        get getPageHref() {
          return href()
        },
      }),
    )
    await settle()
    expect(at(container, 'item-2').tagName).toBe('BUTTON')
    setHref(() => (page: number) => `/p/${page}`)
    await settle()
    expect(at(container, 'item-2').tagName).toBe('A')
    expect(at(container, 'item-2').getAttribute('href')).toBe('/p/2')
    expect(at(container, 'next').tagName).toBe('A')
    setHref(undefined)
    await settle()
    expect(at(container, 'item-2').tagName).toBe('BUTTON')
    expect(at(container, 'item-2').hasAttribute('href')).toBe(false)
  })

  it('collapses the range with ellipses that know their side, keeping the elements of the pages', async () => {
    const { container } = render(() => bar({ totalPages: 20, defaultValue: 10 }))
    await settle()
    expect(at(container, 'ellipsis-start').getAttribute('aria-hidden')).toBe('true')
    expect(at(container, 'ellipsis-start').textContent).toBe('…')
    expect(at(container, 'ellipsis-start').getAttribute('data-position')).toBe('start')
    expect(at(container, 'ellipsis-end').getAttribute('data-position')).toBe('end')
    const current = at(container, 'item-10')
    const neighbour = at(container, 'item-11')
    await click(neighbour)
    expect(at(container, 'item-10')).toBe(current)
    expect(at(container, 'item-11')).toBe(neighbour)
    expect(neighbour.getAttribute('aria-current')).toBe('page')
  })

  it('calls the Collection child once per key, and index follows the place in the range', async () => {
    const calls: string[] = []
    const indexes = new Map<string, number>()
    const { container } = render(() => (
      <Pagination.Root totalPages={20} defaultValue={1}>
        <Pagination.Collection>
          {(entry, index) => {
            calls.push(entry.key)
            createEffect(index, (value) => {
              indexes.set(entry.key, value)
            })
            return entry.type === 'page' ? (
              <Pagination.Item value={entry.value} data-testid={`item-${entry.value}`}>
                {entry.value}
              </Pagination.Item>
            ) : (
              <Pagination.Ellipsis />
            )
          }}
        </Pagination.Collection>
      </Pagination.Root>
    ))
    await settle()
    const first = calls.length
    const position = indexes.get('page-1')
    await click(at(container, 'item-2'))
    await click(at(container, 'item-3'))
    expect(calls.length).toBeGreaterThanOrEqual(first)
    expect(calls.filter((call) => call === 'page-1').length).toBe(1)
    expect(indexes.get('page-1')).toBe(position)
  })

  it('writes the Value text from a function child that reads live values', async () => {
    const [page, setPage] = createSignal(2)
    const { container } = render(() => (
      <Pagination.Root value={page()} totalPages={7} itemCount={64} defaultPageSize={10}>
        <Pagination.Value data-testid="value">
          {(values) => (
            <>
              {values.page}/{values.totalPages} {values.start}-{values.end} of {values.itemCount}
            </>
          )}
        </Pagination.Value>
        <Pagination.Value data-testid="plain">fixed</Pagination.Value>
      </Pagination.Root>
    ))
    await settle()
    expect(at(container, 'value').textContent).toBe('2/7 11-20 of 64')
    expect(at(container, 'plain').textContent).toBe('fixed')
    setPage(7)
    await settle()
    expect(at(container, 'value').textContent).toBe('7/7 61-64 of 64')
  })

  it('announces through Status after a change, empty on the first render, polite and hidden', async () => {
    const { container } = render(() => bar({ totalPages: 5, defaultValue: 1 }))
    await settle()
    const status = at(container, 'status')
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(status.style.position).toBe('fixed')
    expect(status.textContent).toBe('')
    await click(at(container, 'item-2'))
    expect(status.textContent).toBe('Page 2 of 5')
    await click(at(container, 'item-2'))
    await click(at(container, 'next'))
    expect(status.textContent).toBe('Page 3 of 5')
  })

  it('changes the page size from PageSize, keeps the first item visible and reports both changes', async () => {
    const onPageSizeChange = vi.fn()
    const onValueChange = vi.fn()
    const { container } = render(() =>
      bar({
        itemCount: 200,
        defaultValue: 3,
        defaultPageSize: 10,
        onPageSizeChange,
        onValueChange,
      }),
    )
    await settle()
    const select = at(container, 'size') as HTMLSelectElement
    expect([...select.options].map((option) => option.value)).toEqual(['10', '20', '50', '100'])
    expect(select.value).toBe('10')
    expect(select.getAttribute('aria-label')).toBe('Items per page')
    select.value = '20'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(onPageSizeChange.mock.lastCall![0]).toBe(20)
    expect(onPageSizeChange.mock.lastCall![1].reason).toBe('page-size-change')
    expect(onValueChange.mock.lastCall![0]).toBe(2)
    expect(onValueChange.mock.lastCall![1].reason).toBe('page-size-change')
    expect(select.value).toBe('20')
    expect(at(container, 'value').textContent).toBe('Page 2 of 10')
    expect(at(container, 'status').textContent).toBe('Showing 21–40 of 200')
  })

  it('cancels a page size change, offers its options and adds the current size', async () => {
    const onPageSizeChange = vi.fn((_: number, details: { cancel(): void }) => details.cancel())
    const { container } = render(() => (
      <Pagination.Root itemCount={100} defaultPageSize={25} onPageSizeChange={onPageSizeChange}>
        <Pagination.PageSize options={[5, 10]} data-testid="size" />
        <Pagination.Value data-testid="value" />
      </Pagination.Root>
    ))
    await settle()
    const select = at(container, 'size') as HTMLSelectElement
    expect([...select.options].map((option) => option.value)).toEqual(
      expect.arrayContaining(['10', '25', '5']),
    )
    expect(select.options.length).toBe(3)
    expect(at(container, 'value').textContent).toBe('Page 1 of 4')
    select.value = '10'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(onPageSizeChange).toHaveBeenCalledTimes(1)
    expect(at(container, 'value').textContent).toBe('Page 1 of 4')
  })

  it('follows a controlled page size signal', async () => {
    const [pageSize, setPageSize] = createSignal(10)
    const { container } = render(() => (
      <Pagination.Root itemCount={100} pageSize={pageSize()}>
        <Pagination.PageSize data-testid="size" />
        <Pagination.Value data-testid="value" />
      </Pagination.Root>
    ))
    await settle()
    expect(at(container, 'value').textContent).toBe('Page 1 of 10')
    setPageSize(50)
    await settle()
    expect((at(container, 'size') as HTMLSelectElement).value).toBe('50')
    expect(at(container, 'value').textContent).toBe('Page 1 of 2')
  })

  it('keeps one tab stop in roving mode, moves with the arrows, Home and End, and reverses in rtl', async () => {
    const { container } = render(() => bar({ totalPages: 3, defaultValue: 2, focusMode: 'roving' }))
    await settle()
    const buttons = [...container.querySelectorAll<HTMLElement>('nav button')]
    const active = at(container, 'item-2')
    expect(active.getAttribute('tabindex')).toBe('0')
    expect(stops(container).filter((stop) => stop === '0').length).toBe(1)
    active.focus()
    await key(active, 'ArrowRight')
    expect(document.activeElement).toBe(at(container, 'item-3'))
    await key(document.activeElement!, 'Home')
    expect(document.activeElement).toBe(buttons[0])
    await key(document.activeElement!, 'End')
    expect(document.activeElement).toBe(at(container, 'last'))
    await key(document.activeElement!, 'ArrowRight')
    expect(document.activeElement).toBe(buttons[0])

    const rtl = render(() => (
      <DirectionProvider direction="rtl">
        {bar({ totalPages: 3, defaultValue: 2, focusMode: 'roving' })}
      </DirectionProvider>
    ))
    await settle()
    const other = at(rtl.container, 'item-2')
    other.focus()
    await key(other, 'ArrowLeft')
    expect(document.activeElement).toBe(at(rtl.container, 'item-3'))
  })

  it('does not wrap with loopFocus false, and follows the vertical orientation', async () => {
    const { container } = render(() =>
      bar({ totalPages: 3, focusMode: 'roving', loopFocus: false, orientation: 'vertical' }),
    )
    await settle()
    const first = container.querySelector<HTMLElement>('nav button')!
    first.focus()
    await key(first, 'ArrowUp')
    expect(document.activeElement).toBe(first)
    await key(first, 'ArrowDown')
    expect(document.activeElement).toBe(at(container, 'item-1'))
  })

  it('keeps the arrow keys of the PageSize select out of the roving group', async () => {
    const { container } = render(() => bar({ totalPages: 3, focusMode: 'roving' }))
    await settle()
    const select = at(container, 'size')
    select.focus()
    const down = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    select.dispatchEvent(down)
    await settle()
    expect(document.activeElement).toBe(select)
  })

  it('gives each part its state to class, style and render, and hands out the refs', async () => {
    let root: HTMLElement | null = null
    let item: HTMLElement | null = null
    const { container } = render(() => (
      <Pagination.Root
        totalPages={3}
        defaultValue={2}
        ref={(element) => (root = element)}
        className={(state) => (state.disabled ? 'off' : 'on')}
      >
        <Pagination.Item
          value={2}
          ref={(element) => (item = element)}
          className={(state) => `item-${state.active ? 'active' : 'idle'}`}
          style={(state) => ({ '--active': state.active ? '1' : '0' })}
          data-testid="two"
        />
        <Pagination.Item
          value={3}
          nativeButton={false}
          render={(props, state) => <a {...props} data-state-active={String(state.active)} />}
          data-testid="three"
        />
        <Pagination.Ellipsis className={(state) => `e-${String(state.position)}`} data-testid="e" />
      </Pagination.Root>
    ))
    await settle()
    expect(root).toBe(container.querySelector('nav'))
    expect((root as unknown as HTMLElement).className).toBe('on')
    expect(item).toBe(at(container, 'two'))
    expect(at(container, 'two').className).toBe('item-active')
    expect(at(container, 'two').style.getPropertyValue('--active')).toBe('1')
    expect(at(container, 'three').tagName).toBe('A')
    expect(at(container, 'three').getAttribute('data-state-active')).toBe('false')
    expect(at(container, 'e').className).toBe('e-undefined')
    await click(at(container, 'three'))
    expect(at(container, 'two').className).toBe('item-idle')
    expect(at(container, 'three').getAttribute('data-state-active')).toBe('true')
  })

  it('lets the author name the controls, and names the landmark with labels', async () => {
    const { container } = render(() => (
      <Pagination.Root
        totalPages={3}
        labels={{ root: 'Seiten', next: 'Weiter', page: 'Seite {page}' }}
      >
        <Pagination.Next data-testid="next" />
        <Pagination.Next aria-label="Own" data-testid="own" />
        <Pagination.Next aria-labelledby="x" data-testid="by" />
        <Pagination.Item value={2} data-testid="item" />
      </Pagination.Root>
    ))
    await settle()
    expect(container.querySelector('nav')!.getAttribute('aria-label')).toBe('Seiten')
    expect(at(container, 'next').getAttribute('aria-label')).toBe('Weiter')
    expect(at(container, 'own').getAttribute('aria-label')).toBe('Own')
    expect(at(container, 'by').getAttribute('aria-labelledby')).toBe('x')
    expect(at(container, 'item').getAttribute('aria-label')).toBe('Seite 2')
  })

  it('warns once when the value is out of range, and shows the nearest page', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = render(() => bar({ totalPages: 3, value: 9 }))
    await settle()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toMatch(/outside 1 to the number of pages/)
    expect(at(container, 'item-3').getAttribute('aria-current')).toBe('page')
    warn.mockRestore()
  })

  it('throws for a part outside a Root', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = render(() => (
      <>
        <Errored fallback={(failure) => <i>{String((failure() as Error).message)}</i>}>
          <Pagination.Next />
        </Errored>
        <Errored fallback={(failure) => <i>{String((failure() as Error).message)}</i>}>
          <Pagination.Collection>{() => null}</Pagination.Collection>
        </Errored>
      </>
    ))
    await settle()
    const messages = [...container.querySelectorAll('i')].map((node) => node.textContent)
    expect(messages.length).toBe(2)
    for (const message of messages) expect(message).toMatch(/PaginationRootContext is missing/)
    takeDiagnostics()
    error.mockRestore()
  })
})
