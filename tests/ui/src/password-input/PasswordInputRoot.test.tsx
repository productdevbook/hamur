import { describe, expect, it, vi } from 'vitest'
import { Field } from '@base-ui/react/field'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { afterReset, cancelledReset, realClick } from '../neutral/formReset'
import {
  CAUSES,
  ControlledPassword,
  LoginForm,
  Password,
  indicator,
  input,
  restorePage,
  root,
  toggle,
} from './fixtures'

/**
 * PasswordInput.Root: the visibility (`visible`, `defaultVisible`, `onVisibleChange` and its
 * reasons, `cancel()`), the hide on the form's submit and reset and on a bfcache restore, the
 * Root's and Field's `disabled`, `labels`, its data attributes, `render`, `className` and `style`,
 * and the server render and hydration. Decisions 3, 4, 9, 13, 14, 17 and 19 and the Events, SSR
 * and Neutral test suite sections (groups 1, 2, 3, 8, 10 and 11) of
 * `docs/design/log/password-input.md`.
 */
describe('<PasswordInput.Root />', () => {
  const { render, renderToString } = createRenderer()

  describe('type', () => {
    it('renders type password at first, text after a Toggle press and password after another', async () => {
      const { user } = await render(<Password />)
      expect(input()).toHaveAttribute('type', 'password')
      await user.click(toggle())
      expect(input()).toHaveAttribute('type', 'text')
      await user.click(toggle())
      expect(input()).toHaveAttribute('type', 'password')
    })

    it.each([
      { name: 'defaultVisible', rootProps: { defaultVisible: true } },
      { name: 'visible', rootProps: { visible: true } },
    ])('renders type text on the first render with $name', async ({ rootProps }) => {
      await render(<Password rootProps={rootProps} />)
      expect(input()).toHaveAttribute('type', 'text')
      expect(toggle()).toHaveAttribute('aria-pressed', 'true')
    })
  })

  describe('prop: onVisibleChange', () => {
    it('calls onVisibleChange(true) with the trigger-press reason, the click and the Toggle as trigger', async () => {
      const onVisibleChange = vi.fn()
      const { user } = await render(<Password rootProps={{ onVisibleChange }} />)
      await user.click(toggle())
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      const [visible, details] = onVisibleChange.mock.calls[0]
      expect(visible).toBe(true)
      expect(details.reason).toBe('trigger-press')
      expect(details.event.type).toBe('click')
      expect(details.trigger).toBe(toggle())
    })

    it('calls onVisibleChange(false) with trigger-press on the second press', async () => {
      const onVisibleChange = vi.fn()
      const { user } = await render(<Password rootProps={{ onVisibleChange }} />)
      await user.click(toggle())
      await user.click(toggle())
      expect(onVisibleChange).toHaveBeenCalledTimes(2)
      expect(onVisibleChange.mock.calls[1][0]).toBe(false)
      expect(onVisibleChange.mock.calls[1][1].reason).toBe('trigger-press')
    })

    it('keeps the visibility when the handler calls cancel()', async () => {
      const onVisibleChange = vi.fn((_visible: boolean, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(<Password rootProps={{ onVisibleChange }} />)
      await user.click(toggle())
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(onVisibleChange.mock.calls[0][0]).toBe(true)
      expect(input()).toHaveAttribute('type', 'password')
      expect(toggle()).toHaveAttribute('aria-pressed', 'false')
      expect(root()).not.toHaveAttribute('data-visible')
    })
  })

  describe('prop: visible', () => {
    it('does not change a controlled Root until visible does', async () => {
      const onVisibleChange = vi.fn()
      const { user, setProps } = await render(
        <Password rootProps={{ visible: false, onVisibleChange }} />,
      )
      await user.click(toggle())
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(onVisibleChange.mock.calls[0][0]).toBe(true)
      expect(input()).toHaveAttribute('type', 'password')
      expect(toggle()).toHaveAttribute('aria-pressed', 'false')

      await setProps({ rootProps: { visible: true, onVisibleChange } })
      expect(input()).toHaveAttribute('type', 'text')
      expect(toggle()).toHaveAttribute('aria-pressed', 'true')
    })

    it('follows a controlled Root whose state takes every change', async () => {
      const { user } = await render(<ControlledPassword />)
      await user.click(toggle())
      expect(input()).toHaveAttribute('type', 'text')
      await user.click(toggle())
      expect(input()).toHaveAttribute('type', 'password')
    })
  })

  describe('hide on submit, reset and bfcache restore', () => {
    it.each(CAUSES)(
      'hides an uncontrolled Root on $name with onVisibleChange(false) and $reason',
      async ({ reason, eventType, run }) => {
        const onVisibleChange = vi.fn()
        const { user } = await render(
          <LoginForm rootProps={{ defaultVisible: true }} onVisibleChange={onVisibleChange} />,
        )
        expect(input()).toHaveAttribute('type', 'text')
        await run(user)
        await waitFor(() => {
          expect(input()).toHaveAttribute('type', 'password')
        })
        expect(onVisibleChange).toHaveBeenCalledTimes(1)
        const [visible, details] = onVisibleChange.mock.calls[0]
        expect(visible).toBe(false)
        expect(details.reason).toBe(reason)
        expect(details.event.type).toBe(eventType)
        expect(details.trigger).toBe(undefined)
        expect(toggle()).toHaveAttribute('aria-pressed', 'false')
      },
    )

    it.each(CAUSES)(
      'hides a controlled Root on $name through onVisibleChange',
      async ({ reason, run }) => {
        const onVisibleChange = vi.fn()
        const { user } = await render(
          <LoginForm controlled initial onVisibleChange={onVisibleChange} />,
        )
        expect(input()).toHaveAttribute('type', 'text')
        await run(user)
        await waitFor(() => {
          expect(toggle()).toHaveAttribute('aria-pressed', 'false')
        })
        expect(input()).toHaveAttribute('type', 'password')
        expect(onVisibleChange).toHaveBeenCalledTimes(1)
        expect(onVisibleChange.mock.calls[0][0]).toBe(false)
        expect(onVisibleChange.mock.calls[0][1].reason).toBe(reason)
      },
    )

    it.each(CAUSES)('keeps the text when the hide on $name is canceled', async ({ run }) => {
      const onVisibleChange = vi.fn((_visible: boolean, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(
        <LoginForm rootProps={{ defaultVisible: true }} onVisibleChange={onVisibleChange} />,
      )
      await run(user)
      await afterReset()
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(onVisibleChange.mock.calls[0][0]).toBe(false)
      expect(input()).toHaveAttribute('type', 'text')
      expect(toggle()).toHaveAttribute('aria-pressed', 'true')
    })

    it.each(CAUSES)('calls nothing on $name when already hidden', async ({ run }) => {
      const onVisibleChange = vi.fn()
      const { user } = await render(<LoginForm onVisibleChange={onVisibleChange} />)
      expect(input()).toHaveAttribute('type', 'password')
      await run(user)
      await afterReset()
      expect(onVisibleChange).not.toHaveBeenCalled()
      expect(input()).toHaveAttribute('type', 'password')
    })

    it('does not hide when the reset is prevented', async () => {
      const onVisibleChange = vi.fn()
      const { user } = await render(
        <LoginForm
          rootProps={{ defaultVisible: true }}
          onVisibleChange={onVisibleChange}
          formProps={{
            onReset: (event: Event) => {
              event.preventDefault()
            },
          }}
        />,
      )
      await user.click(screen.getByText('reset'))
      await afterReset()
      expect(onVisibleChange).not.toHaveBeenCalled()
      expect(input()).toHaveAttribute('type', 'text')
    })

    it.skipIf(isJSDOM)(
      'does not hide when an ancestor cancels the reset of a real press',
      async () => {
        const onVisibleChange = vi.fn()
        await render(
          <LoginForm rootProps={{ defaultVisible: true }} onVisibleChange={onVisibleChange} />,
        )
        expect(await cancelledReset(() => realClick(screen.getByText('reset')))).toBe(1)
        expect(onVisibleChange).not.toHaveBeenCalled()
        expect(input()).toHaveAttribute('type', 'text')
      },
    )

    it('does not hide on a pageshow that is not a bfcache restore', async () => {
      const onVisibleChange = vi.fn()
      await render(
        <LoginForm rootProps={{ defaultVisible: true }} onVisibleChange={onVisibleChange} />,
      )
      await restorePage(false)
      expect(onVisibleChange).not.toHaveBeenCalled()
      expect(input()).toHaveAttribute('type', 'text')
    })

    it.each([
      { name: 'an uncontrolled Root', controlled: false },
      { name: 'a controlled Root', controlled: true },
    ])(
      'makes the Input type password by the end of the submit event for $name',
      async ({ controlled }) => {
        const types: string[] = []
        const listener = () => types.push(input().type)
        const { user } = await render(
          <LoginForm
            controlled={controlled}
            initial
            rootProps={controlled ? {} : { defaultVisible: true }}
          />,
        )
        expect(input()).toHaveAttribute('type', 'text')
        document.addEventListener('submit', listener)
        try {
          await user.click(screen.getByText('submit'))
        } finally {
          document.removeEventListener('submit', listener)
        }
        expect(types).toEqual(['password'])
      },
    )

    it('ignores a surrounding form when the named owner is absent', async () => {
      const onVisibleChange = vi.fn()
      const { user } = await render(
        <LoginForm
          rootProps={{ defaultVisible: true }}
          inputProps={{ form: 'absent' }}
          onVisibleChange={onVisibleChange}
        />,
      )
      expect(input().form).toBeNull()
      await user.click(screen.getByText('submit'))
      expect(onVisibleChange).not.toHaveBeenCalled()
      expect(input()).toHaveAttribute('type', 'text')
    })

    it('hides on submit after the named form is replaced', async () => {
      const onVisibleChange = vi.fn()
      await render(
        <div>
          <form id="login" />
          <Password
            rootProps={{ defaultVisible: true, onVisibleChange }}
            inputProps={{ form: 'login' }}
          />
        </div>,
      )
      const replacement = document.createElement('form')
      replacement.id = 'login'
      input().form!.replaceWith(replacement)
      expect(input().form).toBe(replacement)
      await act(async () => {
        replacement.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      })

      await waitFor(() => expect(input()).toHaveAttribute('type', 'password'))
      expect(onVisibleChange.mock.calls[0][1].reason).toBe('form-submit')
    })

    it('hides on the submit of the form the Input names with the form attribute', async () => {
      const onVisibleChange = vi.fn()
      const { user } = await render(
        <div>
          <form
            id="login"
            onSubmit={(event: Event) => {
              event.preventDefault()
            }}
          >
            <button type="submit">submit</button>
          </form>
          <Password
            rootProps={{ defaultVisible: true, onVisibleChange }}
            inputProps={{ form: 'login', name: 'password' }}
          />
        </div>,
      )
      expect(input().form).toBe(document.getElementById('login'))
      await user.click(screen.getByText('submit'))
      await waitFor(() => {
        expect(input()).toHaveAttribute('type', 'password')
      })
      expect(onVisibleChange.mock.calls[0][1].reason).toBe('form-submit')
    })
  })

  describe('prop: disabled', () => {
    it.each([
      { name: 'the Root', element: <Password rootProps={{ disabled: true }} /> },
      {
        name: 'Field.Root',
        element: (
          <Field.Root disabled>
            <Password />
          </Field.Root>
        ),
      },
    ])('disables the Input and the Toggle from the disabled of $name', async ({ element }) => {
      await render(element)
      expect(input()).toBeDisabled()
      expect(toggle()).toBeDisabled()
      expect(root()).toHaveAttribute('data-disabled')
      expect(toggle()).toHaveAttribute('data-disabled')
    })

    it('does not reveal when the Toggle of a disabled Root is pressed', async () => {
      const onVisibleChange = vi.fn()
      const { user } = await render(<Password rootProps={{ disabled: true, onVisibleChange }} />)
      await user.click(toggle())
      expect(onVisibleChange).not.toHaveBeenCalled()
      expect(input()).toHaveAttribute('type', 'password')
    })

    it('enables the Input and the Toggle without disabled', async () => {
      await render(<Password />)
      expect(input()).not.toBeDisabled()
      expect(toggle()).not.toBeDisabled()
      expect(root()).not.toHaveAttribute('data-disabled')
      expect(toggle()).not.toHaveAttribute('data-disabled')
    })
  })

  describe('prop: labels', () => {
    it('names the Toggle with labels.toggle', async () => {
      await render(<Password rootProps={{ labels: { toggle: 'Afficher le mot de passe' } }} />)
      expect(screen.getByRole('button', { name: 'Afficher le mot de passe' })).toBe(toggle())
    })

    it('ignores an undefined labels.toggle override', async () => {
      await render(<Password rootProps={{ labels: { toggle: undefined } }} />)
      expect(screen.getByRole('button', { name: 'Show password' })).toBe(toggle())
    })
  })

  describe('data attributes', () => {
    it('sets data-visible on all four parts while revealed and removes it when hidden', async () => {
      const { user } = await render(<Password />)
      const parts = [root(), input(), toggle(), indicator()]
      parts.forEach((part) => {
        expect(part).not.toHaveAttribute('data-visible')
      })
      await user.click(toggle())
      parts.forEach((part) => {
        expect(part).toHaveAttribute('data-visible')
      })
      await user.click(toggle())
      parts.forEach((part) => {
        expect(part).not.toHaveAttribute('data-visible')
      })
    })
  })

  describe('className, style and render', () => {
    it.each([
      { name: 'Root', prop: 'rootProps', testId: 'root' },
      { name: 'Input', prop: 'inputProps', testId: 'input' },
      { name: 'Toggle', prop: 'toggleProps', testId: 'toggle' },
      { name: 'Indicator', prop: 'indicatorProps', testId: 'indicator' },
    ])('passes className and style to $name', async ({ prop, testId }) => {
      await render(<Password {...{ [prop]: { className: 'custom', style: { color: 'red' } } }} />)
      expect(screen.getByTestId(testId)).toHaveClass('custom')
      expect(screen.getByTestId(testId).style.color).toBe('red')
    })

    it('renders the Root as a div, or as the element render gives', async () => {
      const { unmount } = await render(<Password />)
      expect(root().tagName).toBe('DIV')
      unmount()
      await render(<Password rootProps={{ render: <section /> }} />)
      expect(root().tagName).toBe('SECTION')
      expect(root()).toContainElement(input())
    })
  })

  describe('server rendering', () => {
    it.each([
      {
        name: 'hidden by default',
        rootProps: {},
        type: 'password',
        pressed: 'false',
        revealed: false,
      },
      {
        name: 'defaultVisible',
        rootProps: { defaultVisible: true },
        type: 'text',
        pressed: 'true',
        revealed: true,
      },
      {
        name: 'visible',
        rootProps: { visible: true },
        type: 'text',
        pressed: 'true',
        revealed: true,
      },
    ])(
      'renders the final markup on the server: $name',
      async ({ rootProps, type, pressed, revealed }) => {
        const { container } = await renderToString(<Password rootProps={rootProps} />)
        const field = container.querySelector<HTMLInputElement>('[data-testid="input"]')!
        const button = container.querySelector<HTMLElement>('[data-testid="toggle"]')!
        expect(field).toHaveAttribute('type', type)
        expect(field).toHaveAttribute('autocomplete', 'current-password')
        expect(field).toHaveAttribute('autocapitalize', 'off')
        expect(field).toHaveAttribute('spellcheck', 'false')
        expect(field.id).not.toBe('')
        expect(button).toHaveAttribute('type', 'button')
        expect(button).toHaveAttribute('aria-pressed', pressed)
        expect(button).toHaveAttribute('aria-label', 'Show password')
        expect(button).toHaveAttribute('aria-controls', field.id)
        for (const testId of ['root', 'input', 'toggle', 'indicator']) {
          expect(
            container.querySelector(`[data-testid="${testId}"]`)!.hasAttribute('data-visible'),
          ).toBe(revealed)
        }
      },
    )

    it('renders aria-controls equal to the id Field.Label points to on the server', async () => {
      const { container } = await renderToString(
        <Field.Root name="password">
          <Field.Label data-testid="label">Password</Field.Label>
          <Password />
        </Field.Root>,
      )
      const field = container.querySelector<HTMLInputElement>('[data-testid="input"]')!
      const label = container.querySelector<HTMLLabelElement>('[data-testid="label"]')!
      expect(field.id).not.toBe('')
      expect(label.htmlFor).toBe(field.id)
      expect(container.querySelector('[data-testid="toggle"]')).toHaveAttribute(
        'aria-controls',
        field.id,
      )
    })

    it('renders the Toggle with visibility hidden on the server and shows it after hydration', async () => {
      const { container, hydrate } = await renderToString(<Password />)
      const button = container.querySelector<HTMLElement>('[data-testid="toggle"]')!
      expect(button.style.visibility).toBe('hidden')
      await hydrate()
      const hydrated = container.querySelector<HTMLElement>('[data-testid="toggle"]')!
      expect(hydrated).toBe(button)
      await waitFor(() => {
        expect(getComputedStyle(hydrated).visibility).toBe('visible')
      })
    })

    it('hydrates without a mismatch, a warning or an error, keeping the Input element', async () => {
      const { container, hydrate } = await renderToString(
        <Password rootProps={{ defaultVisible: true }} />,
      )
      const field = container.querySelector<HTMLInputElement>('[data-testid="input"]')!
      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
      expect(container.querySelector('[data-testid="input"]')).toBe(field)
      expect(field).toHaveAttribute('type', 'text')
    })

    it('renders the Toggle visible at once on a client-only mount', async () => {
      await render(<Password />)
      expect(toggle().style.visibility).not.toBe('hidden')
      expect(getComputedStyle(toggle()).visibility).toBe('visible')
    })
  })
})
