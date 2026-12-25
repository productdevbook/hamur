import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from '@base-ui/react/pagination'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'

/**
 * The behavior tests of Pagination. Upstream has no Pagination, so this file is the spec
 * (`docs/design/log/pagination.md`, on top of section 5 of `pagination-research.md`, whose 5.9
 * lists the titles): it is written once in the neutral form and runs on every adapter and on the
 * React mirror.
 */

function Pages(props: {
  rootProps?: Record<string, any>
  ends?: boolean
  collection?: boolean
  value?: boolean
  valueChildren?: (state: any) => any
  status?: boolean
  pageSize?: Record<string, any> | null
  around?: boolean
  ellipsisText?: string | null
}) {
  const {
    rootProps = {},
    ends = false,
    collection = true,
    value = false,
    valueChildren,
    status = false,
    pageSize = null,
    around = false,
    ellipsisText = '…',
  } = props
  return (
    <div>
      {around ? <button type="button">before</button> : null}
      <Pagination.Root totalPages={10} {...rootProps}>
        <ul>
          {ends ? (
            <li>
              <Pagination.First />
            </li>
          ) : null}
          <li>
            <Pagination.Previous />
          </li>
          {collection ? (
            <Pagination.Collection>
              {(entry: any) =>
                entry.type === 'page' ? (
                  <li key={entry.key}>
                    <Pagination.Item value={entry.value} data-entry="">
                      {entry.value}
                    </Pagination.Item>
                  </li>
                ) : (
                  <li key={entry.key}>
                    {ellipsisText === null ? (
                      <Pagination.Ellipsis data-entry="" />
                    ) : (
                      <Pagination.Ellipsis data-entry="">{ellipsisText}</Pagination.Ellipsis>
                    )}
                  </li>
                )
              }
            </Pagination.Collection>
          ) : null}
          <li>
            <Pagination.Next />
          </li>
          {ends ? (
            <li>
              <Pagination.Last />
            </li>
          ) : null}
        </ul>
        {value ? <Pagination.Value data-testid="value">{valueChildren}</Pagination.Value> : null}
        {pageSize ? <Pagination.PageSize {...pageSize} /> : null}
        {status ? <Pagination.Status /> : null}
      </Pagination.Root>
      {around ? <button type="button">after</button> : null}
    </div>
  )
}

/** The rendered entries in order: page numbers and `…` for an ellipsis. */
const sequence = () =>
  Array.from(document.querySelectorAll('[data-entry]'))
    .map((entry) => entry.textContent)
    .join(' ')
const button = (name: string) => screen.getByRole('button', { name })
const link = (name: string) => screen.getByRole('link', { name })
const page = (value: number) => button(`Page ${value}`)
const current = () => Array.from(document.querySelectorAll('[aria-current="page"]'))
const currentPage = () => current().map((element) => element.getAttribute('aria-label'))
const getPageHref = (value: number) => `#page-${value}`
const valueText = () => screen.getByTestId('value').textContent

describe('<Pagination />', () => {
  const { render } = createRenderer()

  describe('roles and names', () => {
    it('renders the root as a navigation landmark named "Pagination"', async () => {
      await render(<Pages />)
      const nav = screen.getByRole('navigation', { name: 'Pagination' })
      expect(nav.tagName).toBe('NAV')
    })

    it('replaces the landmark name with aria-label', async () => {
      await render(<Pages rootProps={{ 'aria-label': 'Search results pages' }} />)
      expect(screen.getByRole('navigation', { name: 'Search results pages' })).not.toBe(null)
      expect(screen.queryByRole('navigation', { name: 'Pagination' })).toBe(null)
    })

    it('names every control by default', async () => {
      await render(<Pages ends rootProps={{ defaultValue: 5 }} />)
      for (const name of ['First page', 'Previous page', 'Next page', 'Last page', 'Page 1']) {
        expect(button(name)).not.toBe(null)
      }
    })

    it('overrides every default name with labels', async () => {
      await render(
        <Pages
          ends
          value
          rootProps={{
            defaultValue: 3,
            labels: {
              root: 'Pages',
              page: 'Go to {page}',
              previous: 'Back',
              next: 'Forward',
              first: 'Start',
              last: 'End',
              value: '{page} / {totalPages}',
            },
          }}
        />,
      )
      expect(screen.getByRole('navigation', { name: 'Pages' })).not.toBe(null)
      for (const name of ['Go to 1', 'Go to 3', 'Back', 'Forward', 'Start', 'End']) {
        expect(button(name)).not.toBe(null)
      }
      expect(screen.queryByRole('button', { name: 'Page 3' })).toBe(null)
      expect(valueText()).toBe('3 / 10')
    })

    it('marks exactly one Item, the current one, with aria-current="page" and data-active', async () => {
      await render(<Pages rootProps={{ defaultValue: 4 }} />)
      expect(currentPage()).toEqual(['Page 4'])
      const active = Array.from(document.querySelectorAll('[data-active]'))
      expect(active).toEqual([page(4)])
      expect(page(3)).not.toHaveAttribute('aria-current')
      expect(page(3)).not.toHaveAttribute('data-active')
    })

    it('hides the ellipsis from assistive technology, shows … by default, with its position', async () => {
      await render(<Pages ellipsisText={null} rootProps={{ defaultValue: 5 }} />)
      const ellipses = Array.from(document.querySelectorAll('span[data-entry]'))
      expect(ellipses).toHaveLength(2)
      expect(ellipses.map((ellipsis) => ellipsis.getAttribute('data-position'))).toEqual([
        'start',
        'end',
      ])
      for (const ellipsis of ellipses) {
        expect(ellipsis).toHaveAttribute('aria-hidden', 'true')
        expect(ellipsis.textContent).toBe('…')
      }
    })

    it('renders the text the app puts inside the ellipsis', async () => {
      await render(<Pages ellipsisText="more pages" rootProps={{ defaultValue: 5 }} />)
      const ellipses = Array.from(document.querySelectorAll('span[data-entry]'))
      expect(ellipses.map((ellipsis) => ellipsis.textContent)).toEqual(['more pages', 'more pages'])
    })
  })

  describe('the page range', () => {
    it.each([
      { name: 'page 1', value: 1, expected: '1 2 3 4 5 … 10' },
      { name: 'page 4', value: 4, expected: '1 2 3 4 5 … 10' },
      { name: 'page 5', value: 5, expected: '1 … 4 5 6 … 10' },
      { name: 'page 7', value: 7, expected: '1 … 6 7 8 9 10' },
      { name: 'page 10', value: 10, expected: '1 … 6 7 8 9 10' },
    ])('keeps seven slots on $name of 10', async ({ value, expected }) => {
      await render(<Pages rootProps={{ defaultValue: value }} />)
      expect(sequence()).toBe(expected)
    })

    it('shows every page when the total fits the slots', async () => {
      await render(<Pages rootProps={{ totalPages: 7, defaultValue: 4 }} />)
      expect(sequence()).toBe('1 2 3 4 5 6 7')
    })

    it('applies siblingCount and boundaryCount', async () => {
      await render(
        <Pages
          rootProps={{ totalPages: 20, defaultValue: 10, siblingCount: 2, boundaryCount: 2 }}
        />,
      )
      expect(sequence()).toBe('1 2 … 8 9 10 11 12 … 19 20')
    })

    it.each([
      { name: 'page 1', value: 1, expected: '1 2 … 10' },
      { name: 'page 5', value: 5, expected: '1 … 4 5 6 … 10' },
      { name: 'page 10', value: 10, expected: '1 … 9 10' },
    ])(
      'shows only siblingCount pages beside the current one on $name with fixedItems={false}',
      async ({ value, expected }) => {
        await render(<Pages rootProps={{ defaultValue: value, fixedItems: false }} />)
        expect(sequence()).toBe(expected)
      },
    )

    it('shows a single hidden page instead of an ellipsis with fixedItems={false}', async () => {
      await render(<Pages rootProps={{ defaultValue: 4, fixedItems: false }} />)
      expect(sequence()).toBe('1 2 3 4 5 … 10')
    })

    it('renders no entries and disables the four controls when totalPages is 0', async () => {
      await render(<Pages ends rootProps={{ totalPages: 0 }} />)
      expect(sequence()).toBe('')
      for (const name of ['First page', 'Previous page', 'Next page', 'Last page']) {
        expect(button(name)).toHaveAttribute('aria-disabled', 'true')
      }
    })

    it('shows the last page as current for a value above totalPages, without an event, and warns once', async () => {
      const onValueChange = vi.fn()
      await expect(async () => {
        const { setProps } = await render(<Pages rootProps={{ value: 15, onValueChange }} />)
        await setProps({ rootProps: { value: 15, onValueChange, siblingCount: 1 } })
      }).toWarnDev('Pagination')
      expect(currentPage()).toEqual(['Page 10'])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('button mode', () => {
    it('renders type="button" controls, so a click inside a form does not submit it', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(
        <form data-testid="form">
          <Pages ends rootProps={{ defaultValue: 5 }} />
        </form>,
      )
      screen.getByTestId('form').addEventListener('submit', onSubmit)
      const controls = Array.from(
        screen.getByRole('navigation').querySelectorAll<HTMLButtonElement>('button'),
      )
      expect(controls.length).toBe(9)
      for (const control of controls) {
        expect(control.getAttribute('type')).toBe('button')
      }
      await user.click(button('Previous page'))
      await user.click(page(3))
      expect(onSubmit).not.toHaveBeenCalled()
      expect(currentPage()).toEqual(['Page 3'])
    })

    it.each([
      { name: 'Previous page', value: 1 },
      { name: 'First page', value: 1 },
      { name: 'Next page', value: 10 },
      { name: 'Last page', value: 10 },
    ])(
      'keeps $name at its bound focusable with aria-disabled and ignores click, Enter and Space',
      async ({ name, value }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Pages ends rootProps={{ defaultValue: value, onValueChange }} />,
        )
        const control = button(name)
        expect(control).toHaveAttribute('aria-disabled', 'true')
        expect(control).toHaveAttribute('data-disabled')
        expect(control).not.toHaveAttribute('disabled')

        await act(() => control.focus())
        expect(control).toHaveFocus()
        await user.click(control)
        await user.keyboard('{Enter}')
        await user.keyboard(' ')
        expect(onValueChange).not.toHaveBeenCalled()
        expect(currentPage()).toEqual([`Page ${value}`])
      },
    )

    it.each([
      { name: 'Previous page', value: 2, expected: 1 },
      { name: 'Next page', value: 9, expected: 10 },
    ])('enables $name off its bound', async ({ name, value, expected }) => {
      const { user } = await render(<Pages ends rootProps={{ defaultValue: value }} />)
      const control = button(name)
      expect(control).not.toHaveAttribute('aria-disabled', 'true')
      expect(control).not.toHaveAttribute('data-disabled')
      await user.click(control)
      expect(currentPage()).toEqual([`Page ${expected}`])
    })

    it('renders native disabled at the bound with focusableWhenDisabled={false}', async () => {
      await render(
        <Pagination.Root totalPages={10}>
          <Pagination.Previous focusableWhenDisabled={false} />
          <Pagination.Next focusableWhenDisabled={false} />
        </Pagination.Root>,
      )
      expect(button('Previous page')).toHaveAttribute('disabled')
      expect(button('Next page')).not.toHaveAttribute('disabled')
    })

    it.each([
      { key: 'Enter', input: '{Enter}' },
      { key: 'Space', input: ' ' },
    ])('activates an Item with $key', async ({ input }) => {
      const { user } = await render(<Pages rootProps={{ defaultValue: 2 }} />)
      await act(() => page(3).focus())
      await user.keyboard(input)
      expect(currentPage()).toEqual(['Page 3'])
    })
  })

  describe('link mode', () => {
    it('renders every enabled control as an a with the built href, the current Item included', async () => {
      await render(<Pages ends rootProps={{ defaultValue: 5, getPageHref }} />)
      const nav = screen.getByRole('navigation')
      expect(nav.querySelector('button')).toBe(null)
      expect(link('Page 5')).toHaveAttribute('aria-current', 'page')
      const expected: Array<[string, number]> = [
        ['First page', 1],
        ['Previous page', 4],
        ['Page 1', 1],
        ['Page 5', 5],
        ['Page 10', 10],
        ['Next page', 6],
        ['Last page', 10],
      ]
      for (const [name, value] of expected) {
        expect(link(name).tagName).toBe('A')
        expect(link(name)).toHaveAttribute('href', `#page-${value}`)
      }
    })

    it('puts rel="prev" and rel="next" on enabled Previous and Next only', async () => {
      await render(<Pages ends rootProps={{ defaultValue: 5, getPageHref }} />)
      expect(link('Previous page')).toHaveAttribute('rel', 'prev')
      expect(link('Next page')).toHaveAttribute('rel', 'next')
      expect(link('First page')).not.toHaveAttribute('rel')
      expect(link('Last page')).not.toHaveAttribute('rel')
    })

    it.each([
      { name: 'Previous page', value: 1 },
      { name: 'First page', value: 1 },
      { name: 'Next page', value: 10 },
      { name: 'Last page', value: 10 },
    ])(
      'renders $name at its bound without href or rel, as role="link" with aria-disabled, and prevents its click',
      async ({ name, value }) => {
        const onValueChange = vi.fn()
        await render(<Pages ends rootProps={{ defaultValue: value, getPageHref, onValueChange }} />)
        const control = link(name)
        expect(control.tagName).toBe('A')
        expect(control).not.toHaveAttribute('href')
        expect(control).not.toHaveAttribute('rel')
        expect(control).toHaveAttribute('role', 'link')
        expect(control).toHaveAttribute('aria-disabled', 'true')
        expect(control).toHaveAttribute('data-disabled')
        expect(await fireEvent.click(control)).toBe(false)
        expect(onValueChange).not.toHaveBeenCalled()
      },
    )

    it('sets the page and calls onValueChange on a plain click of a link Item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Pages rootProps={{ defaultValue: 5, getPageHref, onValueChange }} />,
      )
      await user.click(link('Page 6'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(6)
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      expect(link('Page 6')).toHaveAttribute('aria-current', 'page')
    })

    it.each([
      { name: 'Control', key: 'Control' },
      { name: 'Meta', key: 'Meta' },
      { name: 'Shift', key: 'Shift' },
      { name: 'Alt', key: 'Alt' },
    ])('does not call onValueChange on a $name click of a link Item', async ({ key }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Pages rootProps={{ defaultValue: 5, getPageHref, onValueChange }} />,
      )
      await user.keyboard(`{${key}>}`)
      await user.click(link('Page 6'))
      await user.keyboard(`{/${key}}`)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(link('Page 5')).toHaveAttribute('aria-current', 'page')
    })
  })

  describe('prop: value / onValueChange', () => {
    it('keeps a controlled value until the prop changes', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(<Pages rootProps={{ value: 5, onValueChange }} />)
      await user.click(button('Next page'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(6)
      expect(currentPage()).toEqual(['Page 5'])

      await setProps({ rootProps: { value: 6, onValueChange } })
      expect(currentPage()).toEqual(['Page 6'])
    })

    it.each([
      { name: 'Next', control: 'Next page', expected: 6, reason: 'next-press' },
      { name: 'Previous', control: 'Previous page', expected: 4, reason: 'previous-press' },
      { name: 'First', control: 'First page', expected: 1, reason: 'first-press' },
      { name: 'Last', control: 'Last page', expected: 10, reason: 'last-press' },
      { name: 'an Item', control: 'Page 6', expected: 6, reason: 'item-press' },
    ])(
      'reports the new page and the $reason reason when $name is pressed',
      async ({ control, expected, reason }) => {
        const onValueChange = vi.fn()
        const { user } = await render(<Pages ends rootProps={{ defaultValue: 5, onValueChange }} />)
        await user.click(button(control))
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toBe(expected)
        expect(onValueChange.mock.calls[0][1].reason).toBe(reason)
        expect(currentPage()).toEqual([`Page ${expected}`])
      },
    )

    it('keeps the page when the change is canceled', async () => {
      const onValueChange = vi.fn((_value: number, details: { cancel(): void }) => details.cancel())
      const { user } = await render(<Pages rootProps={{ defaultValue: 5, onValueChange }} />)
      await user.click(button('Next page'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(currentPage()).toEqual(['Page 5'])
    })

    it('does not call onValueChange when the current Item is pressed', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Pages rootProps={{ defaultValue: 5, onValueChange }} />)
      await user.click(page(5))
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(page(6))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('prop: disabled', () => {
    it('ignores pointer and keyboard on every control of a disabled Root', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Pages ends rootProps={{ defaultValue: 5, disabled: true, onValueChange }} />,
      )
      expect(screen.getByRole('navigation')).toHaveAttribute('data-disabled')
      for (const name of ['First page', 'Previous page', 'Page 6', 'Next page', 'Last page']) {
        expect(button(name)).toHaveAttribute('aria-disabled', 'true')
        expect(button(name)).toHaveAttribute('data-disabled')
      }
      await user.click(page(6))
      await user.click(button('Next page'))
      await act(() => button('Last page').focus())
      await user.keyboard('{Enter}')
      await user.keyboard(' ')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(currentPage()).toEqual(['Page 5'])
    })

    it('ignores a click on every link of a disabled Root', async () => {
      const onValueChange = vi.fn()
      await render(
        <Pages ends rootProps={{ defaultValue: 5, disabled: true, getPageHref, onValueChange }} />,
      )
      for (const name of ['First page', 'Previous page', 'Page 6', 'Next page', 'Last page']) {
        expect(link(name)).not.toHaveAttribute('href')
        expect(link(name)).toHaveAttribute('aria-disabled', 'true')
        expect(await fireEvent.click(link(name))).toBe(false)
      }
      expect(onValueChange).not.toHaveBeenCalled()
      expect(currentPage()).toEqual(['Page 5'])
    })
  })

  describe('focus', () => {
    it('leaves focus on Next after pressing it on the second-to-last page', async () => {
      const { user } = await render(<Pages around rootProps={{ defaultValue: 9 }} />)
      await act(() => button('before').focus())
      expect(button('before')).toHaveFocus()
      await user.click(button('Next page'))
      expect(currentPage()).toEqual(['Page 10'])
      expect(button('Next page')).toHaveAttribute('aria-disabled', 'true')
      expect(button('Next page')).toHaveFocus()
    })

    it('keeps focus on Item 7 after pressing it moves the range', async () => {
      const { user } = await render(<Pages rootProps={{ totalPages: 20, defaultValue: 6 }} />)
      expect(sequence()).toBe('1 … 5 6 7 … 20')
      await user.click(page(7))
      expect(sequence()).toBe('1 … 6 7 8 … 20')
      expect(page(7)).toHaveFocus()
    })

    it('makes every control a Tab stop by default', async () => {
      const { user } = await render(<Pages around rootProps={{ defaultValue: 5 }} />)
      await act(() => button('before').focus())
      await user.tab()
      expect(button('Previous page')).toHaveFocus()
      await user.tab()
      expect(page(1)).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(page(1)).toHaveFocus()
    })
  })

  describe('prop: focusMode="roving"', () => {
    it('gives the controls one Tab stop', async () => {
      const { user } = await render(
        <Pages around ends rootProps={{ defaultValue: 5, focusMode: 'roving' }} />,
      )
      const nav = screen.getByRole('navigation')
      await act(() => button('before').focus())
      await user.tab()
      expect(nav.contains(document.activeElement)).toBe(true)
      await user.tab()
      expect(button('after')).toHaveFocus()
    })

    it('moves focus with the arrow keys, skipping the ellipsis, without changing the page', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Pages ends rootProps={{ defaultValue: 5, focusMode: 'roving', onValueChange }} />,
      )
      await act(() => page(5).focus())
      await user.keyboard('{ArrowRight}')
      expect(page(6)).toHaveFocus()
      await user.keyboard('{ArrowLeft}{ArrowLeft}')
      expect(page(4)).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(page(1)).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(currentPage()).toEqual(['Page 5'])
    })

    it('moves focus to the first and last control with Home and End', async () => {
      const { user } = await render(
        <Pages ends rootProps={{ defaultValue: 5, focusMode: 'roving' }} />,
      )
      await act(() => page(5).focus())
      await user.keyboard('{End}')
      expect(button('Last page')).toHaveFocus()
      await user.keyboard('{Home}')
      expect(button('First page')).toHaveFocus()
    })

    it('wraps from the last control to the first by default', async () => {
      const { user } = await render(
        <Pages ends rootProps={{ defaultValue: 5, focusMode: 'roving' }} />,
      )
      await act(() => button('Last page').focus())
      await user.keyboard('{ArrowRight}')
      expect(button('First page')).toHaveFocus()
    })

    it('stops at the last control with loopFocus={false}', async () => {
      const { user } = await render(
        <Pages ends rootProps={{ defaultValue: 5, focusMode: 'roving', loopFocus: false }} />,
      )
      await act(() => button('Last page').focus())
      await user.keyboard('{ArrowRight}')
      expect(button('Last page')).toHaveFocus()
    })

    it('moves with ArrowDown and ignores ArrowRight with orientation="vertical"', async () => {
      const { user } = await render(
        <Pages
          ends
          rootProps={{ defaultValue: 5, focusMode: 'roving', orientation: 'vertical' }}
        />,
      )
      await act(() => page(5).focus())
      await user.keyboard('{ArrowRight}')
      expect(page(5)).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(page(6)).toHaveFocus()
    })
  })

  describe('prop: itemCount', () => {
    it('derives the page count from itemCount and the page size', async () => {
      const { user } = await render(
        <Pages ends rootProps={{ totalPages: undefined, itemCount: 125 }} />,
      )
      await user.click(button('Last page'))
      expect(currentPage()).toEqual(['Page 13'])
      expect(sequence()).toBe('1 … 9 10 11 12 13')
    })

    it('uses pageSize to derive the page count', async () => {
      await render(<Pages rootProps={{ totalPages: undefined, itemCount: 95, pageSize: 20 }} />)
      expect(sequence()).toBe('1 2 3 4 5')
    })

    it('lets totalPages win over itemCount', async () => {
      await render(<Pages rootProps={{ totalPages: 3, itemCount: 95 }} />)
      expect(sequence()).toBe('1 2 3')
    })
  })

  describe('unknown total', () => {
    const unknown = { totalPages: undefined }

    it('renders "Page {page}" in Value and no Last', async () => {
      await render(<Pages ends value rootProps={{ ...unknown, defaultValue: 4 }} />)
      expect(valueText()).toBe('Page 4')
      expect(screen.queryByRole('button', { name: 'Last page' })).toBe(null)
    })

    it('yields no page after the current one', async () => {
      await render(<Pages rootProps={{ ...unknown, defaultValue: 5 }} />)
      expect(currentPage()).toEqual(['Page 5'])
      expect(page(1)).not.toBe(null)
      for (const value of [6, 7, 8]) {
        expect(screen.queryByRole('button', { name: `Page ${value}` })).toBe(null)
      }
    })

    it('yields the start pages only when boundaryCount asks for them', async () => {
      await render(<Pages rootProps={{ ...unknown, defaultValue: 5, boundaryCount: 0 }} />)
      expect(currentPage()).toEqual(['Page 5'])
      expect(screen.queryByRole('button', { name: 'Page 1' })).toBe(null)
    })

    it('enables Next while hasNextPage holds', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Pages rootProps={{ ...unknown, defaultValue: 3, onValueChange }} />,
      )
      expect(button('Next page')).not.toHaveAttribute('aria-disabled', 'true')
      await user.click(button('Next page'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(4)
      expect(onValueChange.mock.calls[0][1].reason).toBe('next-press')

      await setProps({
        rootProps: { ...unknown, defaultValue: 3, onValueChange, hasNextPage: false },
      })
      expect(button('Next page')).toHaveAttribute('aria-disabled', 'true')
      await user.click(button('Next page'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('Value', () => {
    it('renders "Page 3 of 10"', async () => {
      await render(<Pages value rootProps={{ defaultValue: 3 }} />)
      expect(screen.getByTestId('value').tagName).toBe('SPAN')
      expect(valueText()).toBe('Page 3 of 10')
    })

    it('follows the page', async () => {
      const { user } = await render(<Pages value rootProps={{ defaultValue: 3 }} />)
      await user.click(button('Next page'))
      expect(valueText()).toBe('Page 4 of 10')
    })

    it('passes the page, the totals and the item range to a children function', async () => {
      await render(
        <Pages
          value
          valueChildren={(state: any) =>
            [
              state.page,
              state.totalPages,
              state.pageSize,
              state.start,
              state.end,
              state.itemCount,
            ].join('|')
          }
          rootProps={{ totalPages: undefined, itemCount: 95, defaultValue: 10 }}
        />,
      )
      expect(valueText()).toBe('10|10|10|91|95|95')
    })
  })

  describe('Status', () => {
    it('renders an empty polite live region on the first render', async () => {
      await render(<Pages status rootProps={{ defaultValue: 3 }} />)
      const status = screen.getByRole('status')
      expect(status).toHaveAttribute('aria-atomic', 'true')
      expect(status.textContent).toBe('')
    })

    it('writes "Page {page} of {totalPages}" after a page change', async () => {
      const { user } = await render(<Pages status rootProps={{ defaultValue: 3 }} />)
      expect(screen.getByRole('status').textContent).toBe('')
      await user.click(button('Next page'))
      await waitFor(() => {
        expect(screen.getByRole('status').textContent).toBe('Page 4 of 10')
      })
    })

    it('writes the item range after a page change when itemCount is known', async () => {
      const { user } = await render(
        <Pages status rootProps={{ totalPages: undefined, itemCount: 95 }} />,
      )
      expect(screen.getByRole('status').textContent).toBe('')
      await user.click(button('Next page'))
      await waitFor(() => {
        expect(screen.getByRole('status').textContent).toBe('Showing 11–20 of 95')
      })
    })

    it('writes the item range after a page-size change', async () => {
      const { user } = await render(
        <Pages
          status
          pageSize={{ 'data-testid': 'size' }}
          rootProps={{ totalPages: undefined, itemCount: 95 }}
        />,
      )
      expect(screen.getByRole('status').textContent).toBe('')
      await user.selectOptions(screen.getByTestId('size'), '20')
      await waitFor(() => {
        expect(screen.getByRole('status').textContent).toBe('Showing 1–20 of 95')
      })
    })
  })

  describe('PageSize', () => {
    const items = { totalPages: undefined, itemCount: 1000 }

    it('renders a native select named by labels.pageSize with the default options', async () => {
      await render(
        <Pages pageSize={{}} rootProps={{ ...items, labels: { pageSize: 'Rows per page' } }} />,
      )
      const select = screen.getByRole('combobox', { name: 'Rows per page' }) as HTMLSelectElement
      expect(select.tagName).toBe('SELECT')
      expect(Array.from(select.options).map((option) => option.value)).toEqual([
        '10',
        '20',
        '50',
        '100',
      ])
      expect(select.value).toBe('10')
    })

    it('renders the given options', async () => {
      await render(
        <Pages pageSize={{ options: [5, 25] }} rootProps={{ ...items, defaultPageSize: 25 }} />,
      )
      const select = screen.getByRole('combobox') as HTMLSelectElement
      expect(Array.from(select.options).map((option) => option.value)).toEqual(['5', '25'])
      expect(select.value).toBe('25')
    })

    it.each([
      { name: 'page 5 from 10 to 20', from: 5, size: '20', expected: 3, pages: 50 },
      { name: 'page 5 from 10 to 50', from: 5, size: '50', expected: 1, pages: 20 },
      { name: 'page 7 from 10 to 20', from: 7, size: '20', expected: 4, pages: 50 },
      { name: 'page 100 from 10 to 20', from: 100, size: '20', expected: 50, pages: 50 },
    ])(
      'keeps the first item of the current page visible on $name',
      async ({ from, size, expected, pages }) => {
        const onValueChange = vi.fn()
        const onPageSizeChange = vi.fn()
        const { user } = await render(
          <Pages
            value
            pageSize={{}}
            rootProps={{ ...items, defaultValue: from, onValueChange, onPageSizeChange }}
          />,
        )
        expect(valueText()).toBe(`Page ${from} of 100`)
        await user.selectOptions(screen.getByRole('combobox'), size)
        expect(onPageSizeChange).toHaveBeenCalledTimes(1)
        expect(onPageSizeChange.mock.calls[0][0]).toBe(Number(size))
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toBe(expected)
        expect(onValueChange.mock.calls[0][1].reason).toBe('page-size-change')
        expect(valueText()).toBe(`Page ${expected} of ${pages}`)
      },
    )

    it('does not call onValueChange when the kept page is the same', async () => {
      const onValueChange = vi.fn()
      const onPageSizeChange = vi.fn()
      const { user } = await render(
        <Pages value pageSize={{}} rootProps={{ ...items, onValueChange, onPageSizeChange }} />,
      )
      await user.selectOptions(screen.getByRole('combobox'), '20')
      expect(onPageSizeChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(valueText()).toBe('Page 1 of 50')
    })

    it('keeps a controlled pageSize until the prop changes', async () => {
      const onPageSizeChange = vi.fn()
      const { user, setProps } = await render(
        <Pages value pageSize={{}} rootProps={{ ...items, pageSize: 10, onPageSizeChange }} />,
      )
      await user.selectOptions(screen.getByRole('combobox'), '50')
      expect(onPageSizeChange).toHaveBeenCalledTimes(1)
      expect(onPageSizeChange.mock.calls[0][0]).toBe(50)
      expect(valueText()).toBe('Page 1 of 100')

      await setProps({
        value: true,
        pageSize: {},
        rootProps: { ...items, pageSize: 50, onPageSizeChange },
      })
      expect(valueText()).toBe('Page 1 of 20')
    })
  })
})
