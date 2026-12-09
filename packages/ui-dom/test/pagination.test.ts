// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getButtonProps, getFocusableWhenDisabledProps, getPaginationModel } from '@hamur/ui-core'
import type { PaginationInput, PaginationModel, Props } from '@hamur/ui-core'
import {
  PaginationStatusTracker,
  changePaginationPageSize,
  checkPaginationValue,
  getPaginationCompositeOptions,
  getPaginationControl,
  getPaginationEllipsisProps,
  getPaginationPageSize,
  getPaginationRootProps,
  getPaginationStatusProps,
  isPaginationModifiedClick,
} from '../src/pagination'
import type { PaginationControlOptions, PaginationPart } from '../src/pagination'

/**
 * The DOM glue of Pagination without a framework: each control is rendered into a real element
 * from the returned tag and props. The behavior tests cover the same paths through every adapter.
 */

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function model(overrides: Partial<PaginationInput> = {}): PaginationModel {
  return getPaginationModel({
    value: 5,
    totalPages: 10,
    pageSize: 10,
    siblingCount: 1,
    boundaryCount: 1,
    fixedItems: true,
    hasNextPage: true,
    disabled: false,
    ...overrides,
  })
}

const href = (page: number) => `#page-${page}`

/** Renders a control as an adapter would: the tag, its props, and the button behavior. */
function mount(part: PaginationPart, options: Partial<PaginationControlOptions> = {}) {
  const commit = vi.fn()
  const control = getPaginationControl({ model: model(), part, commit, ...options })
  let props: Props = control.props
  if (control.button) {
    const { disabled, focusableWhenDisabled } = control.button
    props = getButtonProps(
      { disabled, native: true },
      getFocusableWhenDisabledProps({ disabled, focusableWhenDisabled, isNativeButton: true }),
      props,
    )
  }
  const element = document.createElement(control.tag)
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) {
      element.addEventListener(key.slice(2).toLowerCase(), (event) => {
        ;(value as (event: Event) => void)(event)
      })
    } else if (key === 'disabled') {
      ;(element as HTMLButtonElement).disabled = Boolean(value)
    } else if (value != null && value !== false) {
      element.setAttribute(key === 'tabIndex' ? 'tabindex' : key, String(value))
    }
  }
  document.body.append(element)
  return { element, control, commit }
}

function click(element: Element, init: MouseEventInit = {}) {
  return element.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init }),
  )
}

describe('getPaginationControl', () => {
  describe('button mode', () => {
    it('renders a button of type button with the default name', () => {
      const { element } = mount('next')
      expect(element.tagName).toBe('BUTTON')
      expect(element.getAttribute('type')).toBe('button')
      expect(element.getAttribute('aria-label')).toBe('Next page')
      expect(element.hasAttribute('href')).toBe(false)
    })

    it.each([
      { part: 'first', page: 1, reason: 'first-press' },
      { part: 'previous', page: 4, reason: 'previous-press' },
      { part: 'next', page: 6, reason: 'next-press' },
      { part: 'last', page: 10, reason: 'last-press' },
    ] as const)('$part goes to page $page with reason $reason', ({ part, page, reason }) => {
      const { element, commit } = mount(part)
      click(element)
      expect(commit).toHaveBeenCalledTimes(1)
      expect(commit.mock.calls[0][0]).toBe(page)
      expect(commit.mock.calls[0][1].reason).toBe(reason)
      expect(commit.mock.calls[0][1].event).toBeInstanceOf(MouseEvent)
    })

    it('an Item goes to its page with reason item-press and is named "Page n"', () => {
      const { element, commit } = mount('item', { value: 7 })
      expect(element.getAttribute('aria-label')).toBe('Page 7')
      click(element)
      expect(commit.mock.calls[0][0]).toBe(7)
      expect(commit.mock.calls[0][1].reason).toBe('item-press')
    })

    it('the current Item has aria-current and does not commit', () => {
      const { element, control, commit } = mount('item', { value: 5 })
      expect(control.active).toBe(true)
      expect(element.getAttribute('aria-current')).toBe('page')
      click(element)
      expect(commit).not.toHaveBeenCalled()
      expect(mount('item', { value: 6 }).element.hasAttribute('aria-current')).toBe(false)
    })

    it('a control at its bound stays focusable with aria-disabled and ignores a click', () => {
      const commit = vi.fn()
      const { element } = mount('next', { model: model({ value: 10 }), commit })
      expect(element.getAttribute('aria-disabled')).toBe('true')
      expect((element as HTMLButtonElement).disabled).toBe(false)
      click(element)
      expect(commit).not.toHaveBeenCalled()
    })

    it('focusableWhenDisabled false gives native disabled at the bound', () => {
      const { element } = mount('previous', {
        model: model({ value: 1 }),
        focusableWhenDisabled: false,
      })
      expect((element as HTMLButtonElement).disabled).toBe(true)
    })

    it('a modifier click on a button still changes the page', () => {
      const { element, commit } = mount('next')
      click(element, { ctrlKey: true })
      expect(commit).toHaveBeenCalledTimes(1)
    })

    it('every control of a disabled root ignores a click', () => {
      for (const part of ['first', 'previous', 'next', 'last', 'item'] as const) {
        const commit = vi.fn()
        const { element, control } = mount(part, {
          model: model({ disabled: true }),
          value: 7,
          commit,
        })
        expect(control.disabled).toBe(true)
        click(element)
        expect(commit).not.toHaveBeenCalled()
      }
    })
  })

  describe('link mode', () => {
    it('renders an a with the built href, also on the current Item', () => {
      const next = mount('next', { getPageHref: href }).element
      expect(next.tagName).toBe('A')
      expect(next.getAttribute('href')).toBe('#page-6')
      expect(next.hasAttribute('type')).toBe(false)
      const current = mount('item', { getPageHref: href, value: 5 }).element
      expect(current.getAttribute('href')).toBe('#page-5')
      expect(current.getAttribute('aria-current')).toBe('page')
    })

    it('sets rel on enabled Previous and Next only', () => {
      expect(mount('previous', { getPageHref: href }).element.getAttribute('rel')).toBe('prev')
      expect(mount('next', { getPageHref: href }).element.getAttribute('rel')).toBe('next')
      expect(mount('first', { getPageHref: href }).element.hasAttribute('rel')).toBe(false)
      expect(mount('item', { getPageHref: href, value: 6 }).element.hasAttribute('rel')).toBe(false)
    })

    it.each([
      { part: 'first', value: 1 },
      { part: 'previous', value: 1 },
      { part: 'next', value: 10 },
      { part: 'last', value: 10 },
    ] as const)(
      '$part at its bound has no href and no rel, role link, aria-disabled, a prevented click',
      ({ part, value }) => {
        const commit = vi.fn()
        const { element } = mount(part, { getPageHref: href, model: model({ value }), commit })
        expect(element.hasAttribute('href')).toBe(false)
        expect(element.hasAttribute('rel')).toBe(false)
        expect(element.getAttribute('role')).toBe('link')
        expect(element.getAttribute('aria-disabled')).toBe('true')
        expect(element.getAttribute('tabindex')).toBe('0')
        expect(click(element)).toBe(false)
        expect(commit).not.toHaveBeenCalled()
      },
    )

    it('a disabled link with focusableWhenDisabled false is not focusable', () => {
      const { element } = mount('next', {
        getPageHref: href,
        model: model({ value: 10 }),
        focusableWhenDisabled: false,
      })
      expect(element.hasAttribute('tabindex')).toBe(false)
    })

    it('a plain click commits and lets the browser follow the link', () => {
      const { element, commit } = mount('item', { getPageHref: href, value: 7 })
      expect(click(element)).toBe(true)
      expect(commit).toHaveBeenCalledTimes(1)
      expect(commit.mock.calls[0][0]).toBe(7)
    })

    it.each([
      { name: 'Ctrl', init: { ctrlKey: true } },
      { name: 'Meta', init: { metaKey: true } },
      { name: 'Shift', init: { shiftKey: true } },
      { name: 'Alt', init: { altKey: true } },
      { name: 'the middle button', init: { button: 1 } },
    ])('a click with $name only opens the link', ({ init }) => {
      const { element, commit } = mount('item', { getPageHref: href, value: 7 })
      expect(click(element, init)).toBe(true)
      expect(commit).not.toHaveBeenCalled()
    })
  })

  it('leaves the name to the application when it names the control', () => {
    expect(mount('next', { named: true }).element.hasAttribute('aria-label')).toBe(false)
  })

  it('takes names from the labels', () => {
    const labelled = model({ labels: { next: 'Sonraki sayfa', page: 'Sayfa {page}' } })
    expect(mount('next', { model: labelled }).element.getAttribute('aria-label')).toBe(
      'Sonraki sayfa',
    )
    expect(mount('item', { model: labelled, value: 3 }).element.getAttribute('aria-label')).toBe(
      'Sayfa 3',
    )
  })

  describe('roving', () => {
    it('marks the current Item as the composite tab stop', () => {
      expect(
        mount('item', { roving: true, value: 5 }).element.hasAttribute(
          'data-composite-item-active',
        ),
      ).toBe(true)
      expect(
        mount('item', { roving: true, value: 6 }).element.hasAttribute(
          'data-composite-item-active',
        ),
      ).toBe(false)
      expect(mount('item', { value: 5 }).element.hasAttribute('data-composite-item-active')).toBe(
        false,
      )
    })

    it('leaves tabIndex of a disabled link to the composite', () => {
      const { element } = mount('next', {
        roving: true,
        getPageHref: href,
        model: model({ value: 10 }),
      })
      expect(element.hasAttribute('tabindex')).toBe(false)
    })

    it('turns on Home and End on the composite', () => {
      expect(getPaginationCompositeOptions({ orientation: 'vertical', loopFocus: false })).toEqual({
        orientation: 'vertical',
        loopFocus: false,
        enableHomeAndEndKeys: true,
      })
    })
  })

  describe('unknown total', () => {
    it('enables Next while hasNextPage holds', () => {
      const unknown = model({ totalPages: undefined, value: 3 })
      const commit = vi.fn()
      click(mount('next', { model: unknown, commit }).element)
      expect(commit.mock.calls[0][0]).toBe(4)
      const last = mount('next', { model: { ...unknown, hasNextPage: false } })
      expect(last.control.disabled).toBe(true)
    })
  })
})

describe('isPaginationModifiedClick', () => {
  it('is false for a plain primary click', () => {
    expect(isPaginationModifiedClick({ button: 0 })).toBe(false)
  })

  it('is true for a secondary button', () => {
    expect(isPaginationModifiedClick({ button: 2 })).toBe(true)
  })
})

describe('getPaginationRootProps', () => {
  it('names the landmark unless the application does', () => {
    expect(getPaginationRootProps({ model: model(), named: false })['aria-label']).toBe(
      'Pagination',
    )
    expect(getPaginationRootProps({ model: model(), named: true })['aria-label']).toBe(undefined)
  })
})

describe('getPaginationEllipsisProps', () => {
  it('is hidden', () => {
    expect(getPaginationEllipsisProps()).toEqual({ 'aria-hidden': true })
  })
})

describe('Status', () => {
  it('is a polite atomic status region', () => {
    expect(getPaginationStatusProps()).toMatchObject({
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': true,
    })
  })

  it('stays empty on the first update and announces each later page or size change', () => {
    const tracker = new PaginationStatusTracker()
    expect(tracker.update(model({ value: 3 }))).toBe(null)
    expect(tracker.update(model({ value: 3 }))).toBe(null)
    expect(tracker.update(model({ value: 4 }))).toBe('Page 4 of 10')
    expect(tracker.update(model({ value: 4, pageSize: 20 }))).toBe('Page 4 of 10')
    expect(
      tracker.update(model({ value: 2, totalPages: undefined, itemCount: 95, pageSize: 20 })),
    ).toBe('Showing 21–40 of 95')
  })
})

function sizeSelect(overrides: Partial<Parameters<typeof getPaginationPageSize>[0]> = {}) {
  const setPageSize = vi.fn(() => true)
  const commit = vi.fn()
  const { props, sizes } = getPaginationPageSize({
    model: model({ value: 3 }),
    setPageSize,
    commit,
    ...overrides,
  })
  const select = document.createElement('select')
  for (const size of sizes) {
    const option = document.createElement('option')
    option.value = String(size)
    option.textContent = String(size)
    select.append(option)
  }
  select.value = props.value
  select.addEventListener('change', props.onChange)
  if (props.onKeyDown) {
    select.addEventListener('keydown', props.onKeyDown)
  }
  document.body.append(select)
  return { select, props, sizes, setPageSize, commit }
}

describe('page size', () => {
  it('offers 10, 20, 50 and 100, named "Items per page"', () => {
    const { sizes, props } = sizeSelect()
    expect(sizes).toEqual([10, 20, 50, 100])
    expect(props['aria-label']).toBe('Items per page')
    expect(props.value).toBe('10')
  })

  it('reports the size, then the page that keeps the first item, both as page-size-change', () => {
    const { select, setPageSize, commit } = sizeSelect()
    select.value = '20'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    expect(setPageSize).toHaveBeenCalledTimes(1)
    expect(setPageSize.mock.calls[0][0]).toBe(20)
    expect((setPageSize.mock.calls[0] as any[])[1].reason).toBe('page-size-change')
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit.mock.calls[0][0]).toBe(2)
    expect(commit.mock.calls[0][1].reason).toBe('page-size-change')
  })

  it('keeps the page when the size change is canceled', () => {
    const setPageSize = vi.fn(() => false)
    const commit = vi.fn()
    changePaginationPageSize({ model: model({ value: 3 }), pageSize: 50, setPageSize, commit })
    expect(setPageSize).toHaveBeenCalledTimes(1)
    expect(commit).not.toHaveBeenCalled()
  })

  it('does not report the page when it stays the same', () => {
    const setPageSize = vi.fn(() => true)
    const commit = vi.fn()
    changePaginationPageSize({ model: model({ value: 1 }), pageSize: 50, setPageSize, commit })
    expect(setPageSize).toHaveBeenCalledTimes(1)
    expect(commit).not.toHaveBeenCalled()
  })

  it('is disabled with the root', () => {
    expect(sizeSelect({ model: model({ disabled: true }) }).props.disabled).toBe(true)
  })

  it('keeps arrow keys from the composite in roving mode', () => {
    const { select } = sizeSelect({ roving: true })
    const outer = vi.fn()
    document.body.addEventListener('keydown', outer)
    select.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(outer).not.toHaveBeenCalled()
    select.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    expect(outer).toHaveBeenCalledTimes(1)
  })
})

describe('checkPaginationValue', () => {
  it('warns when the value is displayed clamped', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    checkPaginationValue(model({ value: 4 }))
    expect(spy).not.toHaveBeenCalled()
    checkPaginationValue(model({ value: 40 }))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(String(spy.mock.calls[0][0])).toContain('Pagination: `value` is outside')
  })
})
