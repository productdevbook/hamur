// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

describe('paginationPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let pagination: typeof import('../../src/pagination')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    pagination = await import('../../src/pagination')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(pagination.paginationPrimitive, {
      host: k.testHost.host(),
      options: { totalPages: 10, ...options },
    })
  const render = (
    instance: ReturnType<typeof create>,
    slot: string,
    props: Record<string, unknown> = {},
  ) => {
    const tag =
      slot === 'pageSize' || slot === 'status' || slot === 'root'
        ? (pagination.paginationTags as Record<string, string>)[slot]
        : pagination.getPaginationControlTag(instance.options)
    const part = mount(instance, slot, { tag, props })
    unmounts.push(part.unmount)
    return part.element
  }

  it('renders a button Item with its name, the current one with aria-current and data-active', () => {
    const instance = create({ defaultValue: 3 })
    const current = render(instance, 'item', { value: 3 })
    const other = render(instance, 'item', { value: 4 })
    expect(current.tagName).toBe('BUTTON')
    expect(current.getAttribute('type')).toBe('button')
    expect(current.getAttribute('aria-label')).toBe('Page 3')
    expect(current.getAttribute('aria-current')).toBe('page')
    expect(current.hasAttribute('data-active')).toBe(true)
    expect(other.hasAttribute('aria-current')).toBe(false)
    expect(other.hasAttribute('data-active')).toBe(false)
  })

  it('keeps Previous at its bound focusable with aria-disabled, or natively disabled', () => {
    const instance = create()
    const focusable = render(instance, 'previous')
    const native = render(instance, 'previous', { focusableWhenDisabled: false })
    expect(focusable.getAttribute('aria-disabled')).toBe('true')
    expect(focusable.hasAttribute('disabled')).toBe(false)
    expect(native.hasAttribute('disabled')).toBe(true)
    expect(native.hasAttribute('aria-disabled')).toBe(false)
  })

  it('renders links with href and rel, and a disabled link as role="link" with a prevented click', () => {
    const onValueChange = vi.fn()
    const instance = create({ getPageHref: (page: number) => `#${page}`, onValueChange })
    const next = render(instance, 'next')
    const previous = render(instance, 'previous')
    expect(next.tagName).toBe('A')
    expect(next.getAttribute('href')).toBe('#2')
    expect(next.getAttribute('rel')).toBe('next')
    expect(previous.hasAttribute('href')).toBe(false)
    expect(previous.getAttribute('role')).toBe('link')
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    previous.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('writes the href again when getPageHref changes, with the page unchanged', () => {
    const instance = create({ getPageHref: (page: number) => `#a-${page}` })
    const next = render(instance, 'next')
    expect(next.getAttribute('href')).toBe('#a-2')
    instance.update({ totalPages: 10, getPageHref: (page: number) => `#b-${page}` } as never)
    expect(next.getAttribute('href')).toBe('#b-2')
  })

  it('commits the page a control goes to with its reason, and nothing for the current Item', () => {
    const onValueChange = vi.fn()
    const instance = create({ defaultValue: 5, onValueChange })
    const next = render(instance, 'next')
    const current = render(instance, 'item', { value: 5 })
    current.click()
    expect(onValueChange).not.toHaveBeenCalled()
    next.click()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(6)
    expect(onValueChange.mock.calls[0][1].reason).toBe('next-press')
    expect(instance.state.value).toBe(6)
  })

  it('renders no Last while the number of pages is unknown', () => {
    const instance = create({ totalPages: undefined })
    expect(render(instance, 'last').isConnected).toBe(false)
    expect(render(create(), 'last').isConnected).toBe(true)
  })

  it('writes no Status text at first, then the new page after a change', () => {
    const instance = create({ defaultValue: 3 })
    const status = render(instance, 'status')
    const next = render(instance, 'next')
    expect(status.getAttribute('role')).toBe('status')
    expect(status.textContent).toBe('')
    next.click()
    expect(status.textContent).toBe('Page 4 of 10')
  })

  it('keeps the first item of the page visible when the page size changes', () => {
    const onValueChange = vi.fn()
    const instance = create({
      totalPages: undefined,
      itemCount: 1000,
      defaultValue: 5,
      onValueChange,
    })
    const select = render(instance, 'pageSize') as HTMLSelectElement
    for (const size of pagination.getPaginationPageSizes(instance, undefined)) {
      const option = document.createElement('option')
      option.value = String(size)
      select.append(option)
    }
    select.value = '20'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    expect(instance.state.pageSize).toBe(20)
    expect(onValueChange.mock.calls[0][0]).toBe(3)
    expect(onValueChange.mock.calls[0][1].reason).toBe('page-size-change')
  })
})
