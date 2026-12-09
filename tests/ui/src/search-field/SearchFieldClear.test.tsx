import { describe, expect, it, vi } from 'vitest'
import { Field } from '@base-ui/react/field'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  ControlledSearch,
  NATIVE_CANCEL_CSS,
  Search,
  clear,
  focus,
  input,
  queryClear,
  reasons,
  root,
  settle,
  wait,
} from './fixtures'

const isFirefox = typeof navigator !== 'undefined' && /Firefox\//.test(navigator.userAgent)

function NativeCancelStyle() {
  return <style>{NATIVE_CANCEL_CSS}</style>
}

/**
 * A real click where Chromium and WebKit draw the native cancel button: inside the content box's
 * inline end, about one glyph wide (measured in Chromium: it ends at the content edge and spans
 * about 1em). The pseudo-element's computed size is the input's, so it cannot be read.
 */
async function clickInlineEnd(element: HTMLElement) {
  const { userEvent: browserUser } = await import('vitest/browser')
  const box = element.getBoundingClientRect()
  const style = getComputedStyle(element)
  const contentEnd = box.width - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight)
  const x = contentEnd - parseFloat(style.fontSize) * 0.75
  await act(async () => browserUser.click(element, { position: { x, y: box.height / 2 } } as any))
}

/**
 * SearchField.Clear: its presence (`keepMounted`, `data-visible`, read-only, disabled), the press
 * (`clear-press` with the Clear as `trigger`, `cancel()`, focus to the Input after the click, the
 * keyboard on an opted-in Clear), its markup (`type="button"`, the name from `labels.clear` that
 * the app's `aria-label` or `aria-labelledby` replaces, `aria-controls`, `tabindex="-1"` and the
 * opt-in, never `aria-hidden`), the development warning for a Clear inside a `label`, and in a real
 * browser the pointer, touch and native-control cases. Decisions 17 to 24 and 36, dom items 3 and 6,
 * and the Neutral test suite section (groups 3, 4, 5 and 14, Chromium 1, 2 and 5) of
 * `docs/design/log/search-field.md`.
 */
describe('<SearchField.Clear />', () => {
  const { render } = createRenderer()

  describe('presence', () => {
    it('is not rendered while empty, rendered while filled and unmounted after a clear', async () => {
      const { user } = await render(<Search />)
      expect(queryClear()).toBe(null)
      await user.click(input())
      await user.keyboard('c')
      expect(queryClear()).not.toBe(null)
      expect(clear()).toHaveAttribute('data-visible')
      await user.click(clear())
      expect(input().value).toBe('')
      expect(queryClear()).toBe(null)
    })

    it('stays mounted with keepMounted and toggles data-visible with the value', async () => {
      const { user } = await render(<Search clearProps={{ keepMounted: true }} />)
      expect(queryClear()).not.toBe(null)
      expect(clear()).not.toHaveAttribute('data-visible')
      await user.click(input())
      await user.keyboard('c')
      expect(clear()).toHaveAttribute('data-visible')
      await user.click(clear())
      expect(input().value).toBe('')
      expect(queryClear()).not.toBe(null)
      expect(clear()).not.toHaveAttribute('data-visible')
    })

    it('is not rendered on a filled read-only field', async () => {
      await render(<Search rootProps={{ readOnly: true, defaultValue: 'cats' }} />)
      expect(input().value).toBe('cats')
      expect(queryClear()).toBe(null)
    })

    it('does nothing when pressed on a read-only field with keepMounted', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Search
          rootProps={{ readOnly: true, defaultValue: 'cats', onValueChange }}
          clearProps={{ keepMounted: true }}
        />,
      )
      expect(clear()).not.toHaveAttribute('data-visible')
      await user.click(clear())
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('cats')
    })

    it.each([
      { name: 'the Root', rootProps: { disabled: true }, clearProps: {}, field: false },
      { name: 'Field.Root', rootProps: {}, clearProps: {}, field: true },
      { name: 'its own disabled', rootProps: {}, clearProps: { disabled: true }, field: false },
    ])(
      'is rendered and disabled while filled when disabled by $name',
      async ({ rootProps, clearProps, field }) => {
        const onValueChange = vi.fn()
        const search = (
          <Search
            rootProps={{ ...rootProps, defaultValue: 'cats', onValueChange }}
            clearProps={clearProps}
          />
        )
        const { user } = await render(field ? <Field.Root disabled>{search}</Field.Root> : search)
        expect(queryClear()).not.toBe(null)
        expect(clear()).toBeDisabled()
        expect(clear()).toHaveAttribute('data-disabled')
        await user.click(clear())
        expect(onValueChange).not.toHaveBeenCalled()
        expect(input().value).toBe('cats')
      },
    )

    it('leaves the Input enabled when only the Clear is disabled', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats' }} clearProps={{ disabled: true }} />)
      expect(clear()).toBeDisabled()
      expect(input()).not.toBeDisabled()
      expect(root()).not.toHaveAttribute('data-disabled')
    })
  })

  describe('press', () => {
    it('calls onValueChange with an empty value, clear-press, the click and the Clear as trigger', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Search rootProps={{ defaultValue: 'cats', onValueChange }} />)
      const button = clear()
      await user.click(button)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      const [value, details] = onValueChange.mock.calls[0]
      expect(value).toBe('')
      expect(details.reason).toBe('clear-press')
      expect(details.event.type).toBe('click')
      expect(details.trigger).toBe(button)
      expect(input().value).toBe('')
    })

    it('focuses the Input after the click when focus was elsewhere', async () => {
      const { user } = await render(<Search around rootProps={{ defaultValue: 'cats' }} />)
      await focus(screen.getByTestId('before'))
      expect(screen.getByTestId('before')).toHaveFocus()
      await user.click(clear())
      expect(input().value).toBe('')
      expect(input()).toHaveFocus()
    })

    it('keeps the value and the Clear when the handler calls cancel()', async () => {
      const onValueChange = vi.fn((_value: string, details: { cancel(): void }) => details.cancel())
      const { user } = await render(<Search rootProps={{ defaultValue: 'cats', onValueChange }} />)
      await user.click(clear())
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
      expect(input().value).toBe('cats')
      expect(queryClear()).not.toBe(null)
      expect(root()).toHaveAttribute('data-filled')
    })

    it('clears a controlled Root through onValueChange', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <ControlledSearch initial="cats" onValueChange={onValueChange} />,
      )
      await user.click(clear())
      expect(reasons(onValueChange)).toEqual(['clear-press'])
      expect(input().value).toBe('')
      expect(queryClear()).toBe(null)
    })

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: ' ' },
    ])(
      'clears on $name on a Clear with tabIndex 0 and moves focus to the Input',
      async ({ key }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Search
            rootProps={{ defaultValue: 'cats', onValueChange }}
            clearProps={{ tabIndex: 0 }}
          />,
        )
        await user.click(input())
        await user.tab()
        expect(clear()).toHaveFocus()
        await user.keyboard(key)
        expect(reasons(onValueChange)).toEqual(['clear-press'])
        expect(input().value).toBe('')
        expect(input()).toHaveFocus()
      },
    )
  })

  describe('markup', () => {
    it('renders a button of type button that does not submit its form', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(
        <form onSubmit={onSubmit}>
          <Search rootProps={{ defaultValue: 'cats' }} />
          <button type="submit">submit</button>
        </form>,
      )
      expect(clear().tagName).toBe('BUTTON')
      expect(clear()).toHaveAttribute('type', 'button')
      await user.click(clear())
      expect(input().value).toBe('')
      expect(onSubmit).not.toHaveBeenCalled()
      await user.click(screen.getByText('submit'))
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it('is named "Clear search" and not from its children', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats' }} clearProps={{ children: 'x' }} />)
      expect(clear().textContent).toBe('x')
      expect(clear()).toHaveAttribute('aria-label', 'Clear search')
      expect(screen.getByRole('button', { name: 'Clear search' })).toBe(clear())
    })

    it('replaces the name with the aria-label the app gives', async () => {
      await render(
        <Search
          rootProps={{ defaultValue: 'cats' }}
          clearProps={{ 'aria-label': 'Reset filter' }}
        />,
      )
      expect(screen.getByRole('button', { name: 'Reset filter' })).toBe(clear())
      expect(screen.queryByRole('button', { name: 'Clear search' })).toBe(null)
    })

    it('replaces the name with aria-labelledby and writes no aria-label beside it', async () => {
      await render(
        <div>
          <span id="clear-label">Clear the filter</span>
          <Search
            rootProps={{ defaultValue: 'cats' }}
            clearProps={{ 'aria-labelledby': 'clear-label' }}
          />
        </div>,
      )
      expect(clear()).toHaveAttribute('aria-labelledby', 'clear-label')
      expect(clear()).not.toHaveAttribute('aria-label')
      expect(screen.getByRole('button', { name: 'Clear the filter' })).toBe(clear())
    })

    it('points aria-controls at the Input id outside a Field', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats' }} />)
      expect(input().id).not.toBe('')
      expect(clear()).toHaveAttribute('aria-controls', input().id)
    })

    it('points aria-controls at the Input id inside a Field', async () => {
      await render(
        <Field.Root name="q">
          <Field.Label>Search</Field.Label>
          <Search rootProps={{ defaultValue: 'cats' }} />
        </Field.Root>,
      )
      expect(input().id).not.toBe('')
      expect(clear()).toHaveAttribute('aria-controls', input().id)
    })

    it('points aria-controls at an explicit Input id', async () => {
      await render(
        <Search rootProps={{ defaultValue: 'cats' }} inputProps={{ id: 'site-search' }} />,
      )
      expect(input().id).toBe('site-search')
      await waitFor(() => {
        expect(clear()).toHaveAttribute('aria-controls', 'site-search')
      })
    })

    it('writes tabindex -1 and never aria-hidden, aria-live or aria-pressed', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats' }} />)
      expect(clear()).toHaveAttribute('tabindex', '-1')
      for (const attribute of ['aria-hidden', 'aria-live', 'aria-pressed']) {
        expect(clear()).not.toHaveAttribute(attribute)
      }
    })

    it('is skipped by Tab by default', async () => {
      const { user } = await render(<Search around rootProps={{ defaultValue: 'cats' }} />)
      await user.click(screen.getByTestId('before'))
      await user.tab()
      expect(input()).toHaveFocus()
      await user.tab()
      expect(screen.getByTestId('after')).toHaveFocus()
    })

    it('is reached by Tab from the Input with tabIndex 0', async () => {
      const { user } = await render(
        <Search around rootProps={{ defaultValue: 'cats' }} clearProps={{ tabIndex: 0 }} />,
      )
      expect(clear()).toHaveAttribute('tabindex', '0')
      await user.click(screen.getByTestId('before'))
      await user.tab()
      expect(input()).toHaveFocus()
      await user.tab()
      expect(clear()).toHaveFocus()
      await user.tab()
      expect(screen.getByTestId('after')).toHaveFocus()
    })

    it('renders the element render gives, with role button, when nativeButton is false', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Search
          rootProps={{ defaultValue: 'cats', onValueChange }}
          clearProps={{ nativeButton: false, render: <span /> }}
        />,
      )
      expect(clear().tagName).toBe('SPAN')
      expect(screen.getByRole('button', { name: 'Clear search' })).toBe(clear())
      await user.click(clear())
      expect(reasons(onValueChange)).toEqual(['clear-press'])
      expect(input().value).toBe('')
    })
  })

  describe('development warnings', () => {
    it('warns when the Clear is inside a label', async () => {
      await expect(async () => {
        await render(
          <label>
            Search
            <Search rootProps={{ defaultValue: 'cats' }} />
          </label>,
        )
        await wait(20)
      }).toWarnDev('label')
    })

    it('does not warn for a Clear beside a Field.Label', async () => {
      await expect(async () => {
        await render(
          <Field.Root name="q">
            <Field.Label>Search</Field.Label>
            <Search rootProps={{ defaultValue: 'cats' }} />
          </Field.Root>,
        )
        await wait(20)
      }).not.toWarnDev()
    })
  })

  describe.skipIf(isJSDOM)('pointer in a real browser', () => {
    it('keeps a focused Input from blurring through a mouse press and leaves it active', async () => {
      const onBlur = vi.fn()
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Search rootProps={{ defaultValue: 'cats' }} />)
      await focus(input())
      await act(() => input().setSelectionRange(2, 2))
      expect(input().selectionStart).toBe(2)
      expect(document.activeElement).toBe(input())
      input().addEventListener('blur', onBlur)
      try {
        await act(async () => browserUser.click(clear()))
      } finally {
        input().removeEventListener('blur', onBlur)
      }
      await waitFor(() => {
        expect(input().value).toBe('')
      })
      expect(onBlur).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(input())
    })

    it('clears on one touch tap of an unfocused field, focuses the Input and sends the tap nowhere else', async () => {
      const onValueChange = vi.fn()
      const clicks: EventTarget[] = []
      const listener = (event: Event) => clicks.push(event.target!)
      const { user } = await render(
        <Search around rootProps={{ defaultValue: 'cats', onValueChange }} />,
      )
      await focus(screen.getByTestId('before'))
      const button = clear()
      document.addEventListener('click', listener, true)
      try {
        await user.pointer({ keys: '[TouchA]', target: button })
      } finally {
        document.removeEventListener('click', listener, true)
      }
      expect(reasons(onValueChange)).toEqual(['clear-press'])
      expect(input().value).toBe('')
      expect(input()).toHaveFocus()
      expect(clicks).toEqual([button])
    })
  })

  describe.skipIf(isJSDOM)('native clear control', () => {
    it('leaves the Clear as the only clear control of a type search Input with the docs CSS', async () => {
      const onValueChange = vi.fn()
      await render(
        <div>
          <NativeCancelStyle />
          <Search
            rootProps={{ defaultValue: 'cats', onValueChange }}
            inputProps={{ type: 'search', style: { width: 200 } }}
          />
        </div>,
      )
      await focus(input())
      await clickInlineEnd(input())
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('cats')
      expect(screen.getAllByRole('button')).toEqual([clear()])
    })

    it.skipIf(isFirefox)(
      'shows a second, native clear control on a type search Input without the docs CSS',
      async () => {
        const onValueChange = vi.fn()
        await render(
          <Search
            rootProps={{ defaultValue: 'cats', onValueChange }}
            inputProps={{ type: 'search', style: { width: 200 } }}
          />,
        )
        await focus(input())
        await clickInlineEnd(input())
        await waitFor(() => {
          expect(input().value).toBe('')
        })
        expect(reasons(onValueChange)).toEqual(['none'])
      },
    )
  })
})
