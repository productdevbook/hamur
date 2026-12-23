import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act } from '@mui/internal-test-utils'
import { realWait } from '../neutral/timing'
import {
  ListDetail,
  Nested,
  OwnRows,
  Routed,
  Scene,
  Split,
  back,
  byTestId,
  detail,
  field,
  focus,
  focused,
  follows,
  gone,
  item,
  list,
  observed,
  outside,
  ported,
  press,
  root,
  setStacked,
  startStacked,
  title,
  useLayout,
} from './fixtures'
import type { SceneProps } from './fixtures'

/**
 * The behavior tests of ListDetail. Upstream has no such part, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter and on the React mirror. jsdom has no
 * layout, so there the panes are painted by a stand-in; the browsers use a container query.
 */

// A custom element takes no `render` of another element's tag and no function as `className`.
const customElementParts = customElements.get('hamur-list-detail') != null

describe.skipIf(!ported)('<ListDetail />', () => {
  // Before the renderer, so the stand-ins outlive its unmount.
  useLayout()
  const { render, renderToString } = createRenderer()

  async function scene(props: SceneProps = {}) {
    startStacked(props.stacked ?? false)
    let current = props
    const result = await render(<Scene {...current} />)
    await observed()
    return {
      ...result,
      async update(next: SceneProps) {
        current = { ...current, ...next }
        await result.setProps(current)
        await observed()
      },
    }
  }

  describe('markup', () => {
    it('writes the list view and renders Empty while no item is open', async () => {
      await scene()

      expect(root()).toHaveAttribute('data-view', 'list')
      expect(root()).toHaveAttribute('data-empty', '')
      expect(detail()).toHaveAttribute('data-empty', '')
      expect(root()).not.toHaveAttribute('data-activation-direction')
      expect(gone('empty')).toBe(false)
      expect(item('a')).toHaveAttribute('type', 'button')
      expect(item('a')).not.toHaveAttribute('aria-current')
    })

    it('marks the open item and drops Empty', async () => {
      await scene({ rootProps: { defaultValue: 'b' } })

      expect(root()).toHaveAttribute('data-view', 'detail')
      expect(root()).not.toHaveAttribute('data-empty')
      expect(detail()).not.toHaveAttribute('data-empty')
      expect(item('b')).toHaveAttribute('aria-current', 'true')
      expect(item('b')).toHaveAttribute('data-selected', '')
      expect(item('a')).not.toHaveAttribute('aria-current')
      expect(item('a')).not.toHaveAttribute('data-selected')
      expect(gone('empty')).toBe(true)
    })

    it('gives no role and no name to the plain parts', async () => {
      await scene()

      for (const element of [root(), list(), detail()]) {
        expect(element).not.toHaveAttribute('role')
        expect(element).not.toHaveAttribute('aria-label')
        expect(element).not.toHaveAttribute('aria-labelledby')
      }
    })

    it.skipIf(customElementParts)('names a landmark Detail by its Title', async () => {
      await scene({ landmark: true })

      expect(detail().tagName).toBe('SECTION')
      expect(title().id).not.toBe('')
      expect(detail()).toHaveAttribute('aria-labelledby', title().id)
    })

    it.skipIf(customElementParts)('gives way to a name the app adds to the Detail', async () => {
      const { update } = await scene({ landmark: true })
      expect(detail()).toHaveAttribute('aria-labelledby', title().id)

      await update({ detailProps: { 'aria-label': 'Message' } })

      expect(detail()).toHaveAttribute('aria-label', 'Message')
      expect(detail()).not.toHaveAttribute('aria-labelledby')
    })

    it.skipIf(customElementParts)('hands each part its state', async () => {
      const name = (state: Record<string, unknown>) =>
        Object.entries(state)
          .map(([key, value]) => `${key}-${value}`)
          .join(' ')
      await render(
        <ListDetail.Root data-testid="root" defaultValue="a" className={name}>
          <ListDetail.List data-testid="list" className={name} />
          <ListDetail.Detail data-testid="detail" className={name} />
        </ListDetail.Root>,
      )

      expect(root().getAttribute('class')).toContain('value-a view-detail stacked-false')
      expect(list()).toHaveAttribute('class', 'stacked-false')
      expect(detail()).toHaveAttribute('class', 'stacked-false empty-false')
    })
  })

  describe('value', () => {
    it('opens an item on press and closes it with Back, with the reason', async () => {
      const onValueChange = vi.fn()
      await scene({ rootProps: { onValueChange } })

      await press(item('b'))
      expect(root()).toHaveAttribute('data-view', 'detail')
      expect(root()).toHaveAttribute('data-activation-direction', 'forward')
      expect(onValueChange.mock.calls[0][0]).toBe('b')
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')

      await press(item('b'))
      expect(onValueChange).toHaveBeenCalledTimes(1)

      await press(back())
      expect(root()).toHaveAttribute('data-view', 'list')
      expect(root()).toHaveAttribute('data-activation-direction', 'backward')
      expect(onValueChange.mock.calls[1][0]).toBe(null)
      expect(onValueChange.mock.calls[1][1].reason).toBe('close-press')
    })

    it('keeps the pane when the change is canceled', async () => {
      const onValueChange = vi.fn((_, details) => details.cancel())
      await scene({ rootProps: { onValueChange } })

      await press(item('a'))

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(root()).toHaveAttribute('data-view', 'list')
      expect(item('a')).not.toHaveAttribute('aria-current')
    })

    it('follows a controlled value and nothing else', async () => {
      const onValueChange = vi.fn()
      const { update } = await scene({ rootProps: { value: null, onValueChange } })

      await press(item('a'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(root()).toHaveAttribute('data-view', 'list')

      await update({ rootProps: { value: 'c', onValueChange } })
      expect(root()).toHaveAttribute('data-view', 'detail')
      expect(item('c')).toHaveAttribute('aria-current', 'true')
      expect(root()).toHaveAttribute('data-activation-direction', 'forward')
    })

    it('ignores a disabled Item', async () => {
      const onValueChange = vi.fn()
      await scene({ rootProps: { onValueChange }, itemProps: { a: { disabled: true } } })

      expect(item('a')).toBeDisabled()
      expect(item('a')).toHaveAttribute('data-disabled', '')
      await follows(item('a'))
      expect(onValueChange).not.toHaveBeenCalled()
      await follows(item('b'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('link items', () => {
    it('opens on a plain click and leaves the navigation to the link', async () => {
      await scene({ links: true })

      expect(item('a').tagName).toBe('A')
      expect(item('a')).not.toHaveAttribute('type')
      expect(item('a')).not.toHaveAttribute('role')
      expect(await follows(item('a'))).toBe(true)
      expect(root()).toHaveAttribute('data-view', 'detail')
    })

    it.each([
      { name: 'Ctrl', init: { ctrlKey: true } },
      { name: 'Meta', init: { metaKey: true } },
      { name: 'Shift', init: { shiftKey: true } },
      { name: 'Alt', init: { altKey: true } },
    ])('leaves a $name click to the browser', async ({ init }) => {
      const onValueChange = vi.fn()
      await scene({ links: true, rootProps: { onValueChange } })

      expect(await follows(item('a'), init)).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(root()).toHaveAttribute('data-view', 'list')
    })

    it('leaves a link that opens elsewhere to the browser', async () => {
      const onValueChange = vi.fn()
      await scene({ links: true, target: '_blank', rootProps: { onValueChange } })

      expect(await follows(item('a'))).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('stops the navigation of a canceled press', async () => {
      await scene({
        links: true,
        rootProps: { onValueChange: (_: unknown, details: any) => details.cancel() },
      })

      expect(await follows(item('a'))).toBe(false)
      expect(root()).toHaveAttribute('data-view', 'list')
    })

    it('marks a disabled link and follows it nowhere', async () => {
      const onValueChange = vi.fn()
      await scene({
        links: true,
        rootProps: { onValueChange },
        itemProps: { a: { disabled: true } },
      })

      expect(item('a')).toHaveAttribute('aria-disabled', 'true')
      expect(await follows(item('a'))).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('stacked', () => {
    it('writes data-stacked on the Root, the panes and Back, and follows a resize', async () => {
      const onStackedChange = vi.fn()
      await scene({ stacked: true, rootProps: { onStackedChange } })
      const parts = () => [root(), list(), detail(), back()]

      for (const part of parts()) expect(part).toHaveAttribute('data-stacked', '')
      expect(back()).not.toHaveAttribute('hidden')

      await setStacked(false)
      for (const part of parts()) expect(part).not.toHaveAttribute('data-stacked')
      expect(back()).toHaveAttribute('hidden')
      expect(
        onStackedChange.mock.calls.map(([stacked, details]) => [stacked, details.reason]),
      ).toEqual([
        [true, 'none'],
        [false, 'container-resize'],
      ])
    })

    it('reports nothing on a wide mount', async () => {
      const onStackedChange = vi.fn()
      await scene({ rootProps: { onStackedChange } })

      expect(back()).toHaveAttribute('hidden')
      expect(onStackedChange).not.toHaveBeenCalled()
    })
  })

  describe('focus while stacked', () => {
    it('goes to the Title on a press and back to the same Item', async () => {
      await scene({ stacked: true })

      await press(item('b'))
      expect(focused()).toBe(title())
      expect(title()).toHaveAttribute('tabindex', '-1')

      await press(back())
      expect(focused()).toBe(item('b'))
      expect(title()).not.toHaveAttribute('tabindex')
    })

    it('moves for a change the app makes', async () => {
      const { update } = await scene({ stacked: true, rootProps: { value: null } })
      await focus(item('c'))

      await update({ rootProps: { value: 'a' } })
      expect(focused()).toBe(title())

      await update({ rootProps: { value: null } })
      expect(focused()).toBe(item('a'))
    })

    it('takes nothing on mount with an item open', async () => {
      await scene({ stacked: true, rootProps: { defaultValue: 'a' } })

      expect(focused()).toBe(document.body)
    })

    it('leaves a field elsewhere on the page alone', async () => {
      const { update } = await scene({ stacked: true, rootProps: { value: null } })
      await focus(outside())

      await update({ rootProps: { value: 'a' } })

      expect(focused()).toBe(outside())
    })

    it('goes to the Detail without a Title', async () => {
      await scene({ stacked: true, withTitle: false })

      await press(item('a'))

      expect(focused()).toBe(detail())
    })

    it('falls back to the List when the item is gone', async () => {
      const { update } = await scene({ stacked: true })
      await press(item('b'))

      await update({ items: ['a', 'c'] })
      await press(back())

      expect(focused()).toBe(list())
    })

    it('returns to the last focused row of the app, with no Item', async () => {
      startStacked(true)
      await render(<OwnRows stacked />)
      await observed()

      await press(byTestId('row-b'))
      expect(focused()).toBe(title())
      await press(back())
      expect(focused()).toBe(byTestId('row-b'))
    })

    it('uses initialFocus and finalFocus', async () => {
      const initialFocus = () => field()
      const finalFocus = () => outside()
      await scene({ stacked: true, rootProps: { initialFocus, finalFocus } })

      await press(item('a'))
      expect(focused()).toBe(field())
      await press(back())
      expect(focused()).toBe(outside())
    })

    it('leaves the focus with initialFocus and finalFocus false', async () => {
      await scene({ stacked: true, rootProps: { initialFocus: false, finalFocus: false } })

      await press(item('a'))
      expect(root()).toHaveAttribute('data-view', 'detail')
      // A browser drops the focus of the list that hides.
      expect(focused()).toBe(isJSDOM ? item('a') : document.body)
      await focus(field())
      await press(back())
      expect(focused()).not.toBe(item('a'))
    })
  })

  describe('focus side by side', () => {
    it('stays through a press', async () => {
      await scene()

      await press(item('a'))
      expect(root()).toHaveAttribute('data-view', 'detail')
      expect(focused()).toBe(item('a'))
    })

    it('stays through a controlled change', async () => {
      const { update } = await scene({ rootProps: { value: null } })
      await focus(item('a'))

      await update({ rootProps: { value: 'b' } })
      expect(root()).toHaveAttribute('data-view', 'detail')
      expect(focused()).toBe(item('a'))
    })
  })

  describe('focus when the layout changes', () => {
    it('leaves the list that hides for the Title', async () => {
      const onValueChange = vi.fn()
      await scene({ rootProps: { defaultValue: 'b', onValueChange } })
      await focus(item('a'))

      await setStacked(true)

      expect(focused()).toBe(title())
      expect(root()).toHaveAttribute('data-view', 'detail')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('leaves the detail that hides for the list', async () => {
      await scene()
      await focus(field())

      await setStacked(true)

      expect(list().contains(focused()) || focused() === list()).toBe(true)
    })

    it('stays in the pane that is kept, both ways', async () => {
      await scene({ rootProps: { defaultValue: 'a' } })
      await focus(field())

      await setStacked(true)
      expect(focused()).toBe(field())
      await setStacked(false)
      expect(focused()).toBe(field())
    })

    it('leaves the Back that hides for the Title', async () => {
      await scene({ stacked: true, rootProps: { defaultValue: 'a' } })
      await focus(back())
      expect(focused()).toBe(back())

      await setStacked(false)

      expect(back()).toHaveAttribute('hidden')
      expect(focused()).toBe(title())
    })

    it('moves nothing when the focus is elsewhere', async () => {
      await scene()
      await focus(outside())

      await setStacked(true)

      expect(focused()).toBe(outside())
    })
  })

  describe('server rendering', () => {
    it.each([
      { name: 'list', value: null },
      { name: 'detail', value: 'a' },
    ])('renders the $name view and hydrates without moving focus', async ({ name, value }) => {
      startStacked(true)
      const { container, hydrate } = await renderToString(
        <Scene stacked rootProps={{ defaultValue: value }} />,
      )
      const find = (id: string) => container.querySelector(`[data-testid="${id}"]`)!

      expect(find('root')).toHaveAttribute('data-view', name)
      expect(find('root')).not.toHaveAttribute('data-stacked')
      expect(find('back')).not.toHaveAttribute('hidden')

      await act(async () => {
        await hydrate()
      })
      await observed()

      expect(root()).toHaveAttribute('data-view', name)
      expect(root()).toHaveAttribute('data-stacked', '')
      expect(focused()).toBe(document.body)
    })
  })

  describe('warnings', () => {
    it('warns about a Root without both panes', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await render(
        <ListDetail.Root>
          <ListDetail.List />
        </ListDetail.Root>,
      )
      await realWait(20)

      expect(warn.mock.calls.flat().join()).toContain('without both of its panes')
      warn.mockRestore()
    })
  })

  describe('with a URL per item', () => {
    it('returns to the list with the browser back after a press', async () => {
      startStacked(true)
      await render(<Routed />)
      await observed()

      await press(item('a'))
      expect(window.location.hash).toBe('#a')
      expect(root()).toHaveAttribute('data-view', 'detail')

      await act(async () => {
        const popped = new Promise((resolve) => {
          window.addEventListener('popstate', resolve, { once: true })
        })
        window.history.back()
        await popped
      })
      await observed()
      expect(root()).toHaveAttribute('data-view', 'list')
      expect(focused()).toBe(item('a'))
    })

    it('replaces a deep-linked detail on Back and adds no entry', async () => {
      window.history.replaceState({ item: 'a', deep: true }, '', '#a')
      startStacked(true)
      await render(<Routed />)
      await observed()
      const { length } = window.history

      await press(back())

      expect(root()).toHaveAttribute('data-view', 'list')
      expect(window.location.hash).toBe('#list')
      expect(window.history.length).toBe(length)
    })
  })

  describe.skipIf(isJSDOM)('in a browser', () => {
    const browser = async () => (await import('vitest/browser')).userEvent

    it('keeps the hidden pane out of the tab order', async () => {
      const user = await browser()
      await scene({ stacked: true })
      await focus(item('b'))

      await act(() => user.keyboard('{Enter}'))
      await observed()
      expect(focused()).toBe(title())
      await act(() => user.keyboard('{Shift>}{Tab}{/Shift}'))
      expect(focused()).toBe(back())
      await act(() => user.keyboard('{Enter}'))
      await observed()
      expect(focused()).toBe(item('b'))
      await act(() => user.keyboard('{Tab}'))
      expect(focused()).toBe(item('c'))
      await act(() => user.keyboard('{Tab}'))
      expect(focused()).toBe(outside())
    })

    it('restores the scroll of the list', async () => {
      const items = Array.from({ length: 30 }, (_, index) => `row-${index}`)
      await scene({ stacked: true, items })
      await act(async () => {
        list().style.height = '200px'
        list().style.overflow = 'auto'
        list().scrollTop = 600
      })
      await observed()

      await press(item('row-16'))
      await press(back())

      expect(list().scrollTop).toBe(600)
      expect(focused()).toBe(item('row-16'))
    })

    it("shows a List Detail inside a Detail with the example's CSS", async () => {
      startStacked(true)
      await render(<Nested />)
      await observed()
      const shown = (id: string) => byTestId(id).getClientRects().length > 0

      expect(shown('list')).toBe(false)
      expect(shown('detail')).toBe(true)
      expect(shown('inner-list')).toBe(true)
      expect(shown('inner-detail')).toBe(false)
    })

    it('keeps the sizes of a Splitter through a stacked layout', async () => {
      const onValueChange = vi.fn()
      startStacked(false)
      await render(<Split onValueChange={onValueChange} />)
      await observed()
      const panel = () => byTestId('list-panel')
      const { width } = panel().getBoundingClientRect()
      expect(width).toBeCloseTo(240, -1)
      const initial = onValueChange.mock.lastCall?.[0] ?? { list: 30, detail: 70 }

      await setStacked(true)
      expect(root()).toHaveAttribute('data-stacked', '')
      expect(panel().getBoundingClientRect().width).toBe(300)
      await setStacked(false)

      expect(panel().getBoundingClientRect().width).toBe(width)
      expect(onValueChange.mock.lastCall?.[0]).toEqual(initial)
    })
  })
})
