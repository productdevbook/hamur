import { describe, expect, it, vi } from 'vitest'
import { Field } from '@base-ui/react/field'
import { createRenderer, isJSDOM } from '#test-utils'
import { flushMicrotasks, screen, waitFor } from '@mui/internal-test-utils'
import { afterReset, cancelledReset, realClick } from '../neutral/formReset'
import {
  ControlledSearch,
  Search,
  clear,
  focus,
  icon,
  input,
  queryClear,
  root,
  typeInOneTask,
} from './fixtures'

const styled = { className: 'custom', style: { color: 'red' } }
const parts = () => [root(), input(), clear(), icon()]

/**
 * SearchField.Root: the value (`value`, `defaultValue`, `onValueChange` with `none`, `cancel()`,
 * a controlled Root), the form reset (`form-reset`), `disabled`, `readOnly`, `loading`, `labels`,
 * the data attributes of the four parts, `render`, `className` and `style`, and the server render
 * and hydration. Decisions 6, 7, 17, 18, 27, 34, 35 and 39 and the State, Events, SSR and Neutral
 * test suite sections (groups 2, 11, 12 and 13) of `docs/design/log/search-field.md`.
 */
describe('<SearchField.Root />', () => {
  const { render, renderToString } = createRenderer()

  describe('prop: onValueChange', () => {
    it('calls onValueChange with each typed value and the none reason, the input event', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Search rootProps={{ onValueChange }} />)
      expect(input().value).toBe('')
      await user.click(input())
      await user.keyboard('cat')
      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['c', 'ca', 'cat'])
      const [, details] = onValueChange.mock.calls[2]
      expect(details.reason).toBe('none')
      expect(details.event.type).toBe('input')
      expect(details.trigger).toBe(undefined)
      expect(input().value).toBe('cat')
    })

    it('calls onValueChange with the none reason on a paste', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Search rootProps={{ onValueChange }} />)
      await user.click(input())
      await user.paste('cats')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('cats')
      expect(onValueChange.mock.calls[0][1].reason).toBe('none')
      expect(input().value).toBe('cats')
    })

    it.each([
      { name: 'an uncontrolled Root', controlled: false },
      { name: 'a controlled Root', controlled: true },
    ])('keeps every key typed in one task in $name', async ({ controlled }) => {
      const onValueChange = vi.fn()
      await render(
        controlled ? (
          <ControlledSearch onValueChange={onValueChange} />
        ) : (
          <Search rootProps={{ onValueChange }} />
        ),
      )
      await focus(input())
      await typeInOneTask('cats')
      expect(input().value).toBe('cats')
      expect(onValueChange.mock.lastCall![0]).toBe('cats')
      expect(root()).toHaveAttribute('data-filled')
    })

    it('keeps the value when the handler calls cancel()', async () => {
      const onValueChange = vi.fn((_value: string, details: { cancel(): void }) => details.cancel())
      const { user } = await render(<Search rootProps={{ defaultValue: 'cat', onValueChange }} />)
      await user.click(input())
      await user.keyboard('s')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('cats')
      expect(input().value).toBe('cat')
    })
  })

  describe('prop: defaultValue', () => {
    it('renders the defaultValue in the Input and fills the Root', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats' }} />)
      expect(input().value).toBe('cats')
      expect(root()).toHaveAttribute('data-filled')
      expect(queryClear()).not.toBe(null)
    })

    it('starts empty without a defaultValue', async () => {
      await render(<Search />)
      expect(input().value).toBe('')
      expect(root()).not.toHaveAttribute('data-filled')
      expect(queryClear()).toBe(null)
    })
  })

  describe('prop: value', () => {
    it('does not change a controlled Root until value does', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Search rootProps={{ value: 'cat', onValueChange }} />,
      )
      await user.click(input())
      await user.keyboard('s')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('cats')
      expect(input().value).toBe('cat')

      await setProps({ rootProps: { value: 'cats', onValueChange } })
      expect(input().value).toBe('cats')
    })

    it('follows a controlled Root whose state takes every change', async () => {
      const { user } = await render(<ControlledSearch />)
      await user.click(input())
      await user.keyboard('cats')
      expect(input().value).toBe('cats')
      expect(root()).toHaveAttribute('data-filled')
      await user.click(clear())
      expect(input().value).toBe('')
      expect(root()).not.toHaveAttribute('data-filled')
    })

    it('shows the Root value and not a value passed to the Input', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats' }} inputProps={{ value: 'dogs' }} />)
      expect(input().value).toBe('cats')
    })
  })

  describe('form reset', () => {
    it('requests the defaultValue with form-reset from an uncontrolled Root', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Search rootProps={{ defaultValue: 'cat', onValueChange }} />
          <button type="reset">reset</button>
        </form>,
      )
      await user.click(input())
      await user.keyboard('s')
      expect(input().value).toBe('cats')
      onValueChange.mockClear()
      await user.click(screen.getByText('reset'))
      await waitFor(() => {
        expect(onValueChange).toHaveBeenCalledTimes(1)
      })
      const [value, details] = onValueChange.mock.calls[0]
      expect(value).toBe('cat')
      expect(details.reason).toBe('form-reset')
      expect(details.event.type).toBe('reset')
      expect(details.trigger).toBe(undefined)
      expect(input().value).toBe('cat')
    })

    it.each([
      { name: 'the default empty defaultValue', rootProps: {}, expected: '' },
      { name: 'its defaultValue', rootProps: { defaultValue: 'cat' }, expected: 'cat' },
    ])('requests $name with form-reset from a controlled Root', async ({ rootProps, expected }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <ControlledSearch initial="dogs" rootProps={rootProps} onValueChange={onValueChange} />
          <button type="reset">reset</button>
        </form>,
      )
      expect(input().value).toBe('dogs')
      await user.click(screen.getByText('reset'))
      await waitFor(() => {
        expect(onValueChange).toHaveBeenCalledTimes(1)
      })
      expect(onValueChange.mock.calls[0][0]).toBe(expected)
      expect(onValueChange.mock.calls[0][1].reason).toBe('form-reset')
      await waitFor(() => {
        expect(input().value).toBe(expected)
      })
    })

    it('does nothing when the reset is prevented', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form
          onReset={(event: Event) => {
            event.preventDefault()
          }}
        >
          <Search rootProps={{ defaultValue: 'cat', onValueChange }} />
          <button type="reset">reset</button>
        </form>,
      )
      await user.click(input())
      await user.keyboard('s')
      onValueChange.mockClear()
      await user.click(screen.getByText('reset'))
      await afterReset()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('cats')
    })

    it.skipIf(isJSDOM)(
      'keeps the value when an ancestor cancels the reset of a real press',
      async () => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <form>
            <Search rootProps={{ defaultValue: 'cat', onValueChange }} />
            <button type="reset">reset</button>
          </form>,
        )
        await user.click(input())
        await user.keyboard('s')
        onValueChange.mockClear()
        expect(await cancelledReset(() => realClick(screen.getByText('reset')))).toBe(1)
        expect(onValueChange).not.toHaveBeenCalled()
        expect(input().value).toBe('cats')
      },
    )

    it('calls nothing when the value already equals the defaultValue', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form>
          <Search rootProps={{ defaultValue: 'cat', onValueChange }} />
          <button type="reset">reset</button>
        </form>,
      )
      expect(input().value).toBe('cat')
      await user.click(screen.getByText('reset'))
      await afterReset()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('cat')
    })

    it.each([
      { name: 'an uncontrolled Root', controlled: false },
      { name: 'a controlled Root', controlled: true },
    ])(
      'leaves the Root value in the Input after a canceled reset in $name',
      async ({ controlled }) => {
        const onValueChange = vi.fn((_value: string, details: any) => {
          if (details.reason === 'form-reset') {
            details.cancel()
          }
        })
        const { user } = await render(
          <form>
            {controlled ? (
              <ControlledSearch
                initial="cat"
                rootProps={{ defaultValue: 'cat' }}
                onValueChange={onValueChange}
              />
            ) : (
              <Search rootProps={{ defaultValue: 'cat', onValueChange }} />
            )}
            <button type="reset">reset</button>
          </form>,
        )
        await user.click(input())
        await user.keyboard('s')
        expect(input().value).toBe('cats')
        await user.click(screen.getByText('reset'))
        await waitFor(() => {
          expect(onValueChange.mock.lastCall![1].reason).toBe('form-reset')
        })
        await flushMicrotasks()
        expect(input().value).toBe('cats')
        expect(root()).toHaveAttribute('data-filled')
      },
    )

    it('resets after the named form is replaced', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <div>
          <form id="filters" />
          <Search
            rootProps={{ defaultValue: 'cat', onValueChange }}
            inputProps={{ form: 'filters' }}
          />
        </div>,
      )
      await user.click(input())
      await user.keyboard('s')
      onValueChange.mockClear()
      const replacement = document.createElement('form')
      replacement.id = 'filters'
      input().form!.replaceWith(replacement)
      expect(input().form).toBe(replacement)
      replacement.reset()
      await afterReset()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][1].reason).toBe('form-reset')
      expect(input().value).toBe('cat')
    })

    it('resets on the reset of the form the Input names with the form attribute', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <div>
          <form id="filters">
            <button type="reset">reset</button>
          </form>
          <Search
            rootProps={{ defaultValue: 'cat', onValueChange }}
            inputProps={{ form: 'filters' }}
          />
        </div>,
      )
      expect(input().form).toBe(document.getElementById('filters'))
      await user.click(input())
      await user.keyboard('s')
      onValueChange.mockClear()
      await user.click(screen.getByText('reset'))
      await waitFor(() => {
        expect(input().value).toBe('cat')
      })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][1].reason).toBe('form-reset')
    })
  })

  describe('prop: disabled', () => {
    it.each([
      {
        name: 'the Root',
        element: <Search rootProps={{ disabled: true, defaultValue: 'cats' }} />,
      },
      {
        name: 'Field.Root',
        element: (
          <Field.Root disabled>
            <Search rootProps={{ defaultValue: 'cats' }} />
          </Field.Root>
        ),
      },
    ])(
      'disables the Input and the rendered Clear from the disabled of $name',
      async ({ element }) => {
        await render(element)
        expect(input()).toBeDisabled()
        expect(clear()).toBeDisabled()
        for (const part of [root(), input(), clear(), icon()]) {
          expect(part).toHaveAttribute('data-disabled')
        }
      },
    )

    it('enables the Input and the Clear without disabled', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats' }} />)
      expect(input()).not.toBeDisabled()
      expect(clear()).not.toBeDisabled()
      for (const part of [root(), input(), clear(), icon()]) {
        expect(part).not.toHaveAttribute('data-disabled')
      }
    })
  })

  describe('prop: readOnly', () => {
    it('makes the Input readonly, sets data-readonly and renders no Clear while filled', async () => {
      await render(<Search rootProps={{ readOnly: true, defaultValue: 'cats' }} />)
      expect(input()).toHaveAttribute('readonly')
      expect(root()).toHaveAttribute('data-readonly')
      expect(input()).toHaveAttribute('data-readonly')
      expect(root()).toHaveAttribute('data-filled')
      expect(queryClear()).toBe(null)
    })

    it('renders the Clear on the same filled field when not read-only', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats' }} />)
      expect(input()).not.toHaveAttribute('readonly')
      expect(root()).not.toHaveAttribute('data-readonly')
      expect(input()).not.toHaveAttribute('data-readonly')
      expect(queryClear()).not.toBe(null)
    })
  })

  describe('prop: loading', () => {
    it('sets data-loading on all four parts while loading', async () => {
      const { setProps } = await render(<Search rootProps={{ defaultValue: 'cats' }} />)
      parts().forEach((part) => {
        expect(part).not.toHaveAttribute('data-loading')
      })
      await setProps({ rootProps: { defaultValue: 'cats', loading: true } })
      parts().forEach((part) => {
        expect(part).toHaveAttribute('data-loading')
      })
    })

    it('writes no aria-busy or aria-live on any part while loading', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats', loading: true }} />)
      expect(root()).toHaveAttribute('data-loading')
      for (const part of [root(), input(), clear(), icon()]) {
        expect(part).not.toHaveAttribute('aria-busy')
        expect(part).not.toHaveAttribute('aria-live')
      }
      expect(root().querySelector('[aria-busy], [aria-live], [role="status"]')).toBe(null)
    })
  })

  describe('prop: labels', () => {
    it('names the Clear with labels.clear', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats', labels: { clear: 'Effacer' } }} />)
      expect(screen.getByRole('button', { name: 'Effacer' })).toBe(clear())
    })

    it('ignores an undefined labels.clear override', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats', labels: { clear: undefined } }} />)
      expect(screen.getByRole('button', { name: 'Clear search' })).toBe(clear())
    })
  })

  describe('data attributes', () => {
    it('sets data-filled on the Root and the Input while filled and removes it when cleared', async () => {
      const { user } = await render(<Search />)
      expect(root()).not.toHaveAttribute('data-filled')
      expect(input()).not.toHaveAttribute('data-filled')
      await user.click(input())
      await user.keyboard('c')
      expect(root()).toHaveAttribute('data-filled')
      expect(input()).toHaveAttribute('data-filled')
      await user.click(clear())
      expect(root()).not.toHaveAttribute('data-filled')
      expect(input()).not.toHaveAttribute('data-filled')
    })
  })

  describe('className, style and render', () => {
    it.each([
      { name: 'Root', prop: 'rootProps', testId: 'root' },
      { name: 'Input', prop: 'inputProps', testId: 'input' },
      { name: 'Clear', prop: 'clearProps', testId: 'clear' },
      { name: 'Icon', prop: 'iconProps', testId: 'icon' },
    ])('passes className and style to $name', async ({ prop, testId }) => {
      await render(
        <Search
          rootProps={{ defaultValue: 'cats', ...(prop === 'rootProps' ? styled : {}) }}
          {...(prop === 'rootProps' ? {} : { [prop]: styled })}
        />,
      )
      expect(screen.getByTestId(testId)).toHaveClass('custom')
      expect(screen.getByTestId(testId).style.color).toBe('red')
    })

    it('renders the Root as a div with no role, or as the element render gives', async () => {
      const { unmount } = await render(<Search />)
      expect(root().tagName).toBe('DIV')
      expect(root()).not.toHaveAttribute('role')
      unmount()
      await render(<Search rootProps={{ render: <section /> }} />)
      expect(root().tagName).toBe('SECTION')
      expect(root()).toContainElement(input())
    })
  })

  describe('server rendering', () => {
    it.each([
      { name: 'defaultValue', rootProps: { defaultValue: 'cats' } },
      { name: 'value', rootProps: { value: 'cats' } },
    ])(
      'renders the final markup of a filled field from $name on the server',
      async ({ rootProps }) => {
        const { container } = await renderToString(<Search rootProps={rootProps} />)
        const field = container.querySelector<HTMLInputElement>('[data-testid="input"]')!
        const button = container.querySelector<HTMLElement>('[data-testid="clear"]')
        expect(field).toHaveAttribute('type', 'text')
        expect(field).toHaveAttribute('role', 'searchbox')
        expect(field).toHaveAttribute('inputmode', 'search')
        expect(field).toHaveAttribute('enterkeyhint', 'search')
        expect(field).toHaveAttribute('autocomplete', 'off')
        expect(field).toHaveAttribute('autocapitalize', 'off')
        expect(field).toHaveAttribute('autocorrect', 'off')
        expect(field).toHaveAttribute('spellcheck', 'false')
        expect(field.value).toBe('cats')
        expect(field.id).not.toBe('')
        expect(container.querySelector('[data-testid="root"]')).toHaveAttribute('data-filled')
        expect(button).not.toBe(null)
        expect(button).toHaveAttribute('type', 'button')
        expect(button).toHaveAttribute('aria-label', 'Clear search')
        expect(button).toHaveAttribute('aria-controls', field.id)
        expect(button).toHaveAttribute('data-visible')
      },
    )

    it('renders type search without a role on the server', async () => {
      const { container } = await renderToString(<Search inputProps={{ type: 'search' }} />)
      const field = container.querySelector<HTMLInputElement>('[data-testid="input"]')!
      expect(field).toHaveAttribute('type', 'search')
      expect(field).not.toHaveAttribute('role')
    })

    it('renders no Clear for an empty field on the server', async () => {
      const { container } = await renderToString(<Search />)
      expect(container.querySelector('[data-testid="input"]')).not.toBe(null)
      expect(container.querySelector('[data-testid="root"]')).not.toHaveAttribute('data-filled')
      expect(container.querySelector('[data-testid="clear"]')).toBe(null)
    })

    it('renders aria-controls equal to the id Field.Label points to on the server', async () => {
      const { container } = await renderToString(
        <Field.Root name="q">
          <Field.Label data-testid="label">Search</Field.Label>
          <Search rootProps={{ defaultValue: 'cats' }} />
        </Field.Root>,
      )
      const field = container.querySelector<HTMLInputElement>('[data-testid="input"]')!
      const label = container.querySelector<HTMLLabelElement>('[data-testid="label"]')!
      expect(field.id).not.toBe('')
      expect(label.htmlFor).toBe(field.id)
      expect(container.querySelector('[data-testid="clear"]')).toHaveAttribute(
        'aria-controls',
        field.id,
      )
    })

    it('renders the Clear with visibility hidden on the server and shows it after hydration', async () => {
      const { container, hydrate } = await renderToString(
        <Search rootProps={{ defaultValue: 'cats' }} />,
      )
      const button = container.querySelector<HTMLElement>('[data-testid="clear"]')!
      expect(button.style.visibility).toBe('hidden')
      await hydrate()
      const hydrated = container.querySelector<HTMLElement>('[data-testid="clear"]')!
      expect(hydrated).toBe(button)
      await waitFor(() => {
        expect(getComputedStyle(hydrated).visibility).toBe('visible')
      })
    })

    it('hydrates without a mismatch, a warning or an error, keeping the Input element', async () => {
      const { container, hydrate } = await renderToString(
        <Search rootProps={{ defaultValue: 'cats' }} />,
      )
      const field = container.querySelector<HTMLInputElement>('[data-testid="input"]')!
      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
      expect(container.querySelector('[data-testid="input"]')).toBe(field)
      expect(field.value).toBe('cats')
    })

    it('renders the Clear visible at once on a client-only mount', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats' }} />)
      expect(clear().style.visibility).not.toBe('hidden')
      expect(getComputedStyle(clear()).visibility).toBe('visible')
    })
  })
})
