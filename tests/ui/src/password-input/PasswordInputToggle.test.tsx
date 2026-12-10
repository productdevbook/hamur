import { describe, expect, it, vi } from 'vitest'
import { Field } from '@base-ui/react/field'
import { PasswordInput } from '@base-ui/react/password-input'
import { createRenderer } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
import { Password, focus, input, toggle, wait } from './fixtures'

/**
 * PasswordInput.Toggle: a `button` with `aria-pressed`, a fixed name from `labels.toggle` that the
 * app's `aria-label` or `aria-labelledby` replaces, `aria-controls` the Input's id, in the tab order
 * and never submitting; the pointer focus rule (a press keeps or moves focus to the Input, a
 * keyboard press leaves it on the Toggle, one touch tap toggles once); and the development warning
 * for a Toggle inside a `label`. Decisions 5, 7, 8, 12 and 16, dom items 1 and 7, and the Neutral
 * test suite section (groups 5, 6 and 12) of `docs/design/log/password-input.md`.
 */
describe('<PasswordInput.Toggle />', () => {
  const { render } = createRenderer()

  describe('ARIA', () => {
    it('renders a button of type button with aria-pressed false, then true when revealed', async () => {
      const { user } = await render(<Password />)
      expect(toggle().tagName).toBe('BUTTON')
      expect(toggle()).toHaveAttribute('type', 'button')
      expect(toggle()).toHaveAttribute('aria-pressed', 'false')
      await user.click(toggle())
      expect(toggle()).toHaveAttribute('aria-pressed', 'true')
      await user.click(toggle())
      expect(toggle()).toHaveAttribute('aria-pressed', 'false')
    })

    it('keeps the name "Show password" in both states', async () => {
      const { user } = await render(<Password />)
      expect(screen.getByRole('button', { name: 'Show password' })).toBe(toggle())
      expect(toggle()).toHaveAttribute('aria-label', 'Show password')
      await user.click(toggle())
      expect(input()).toHaveAttribute('type', 'text')
      expect(screen.getByRole('button', { name: 'Show password' })).toBe(toggle())
      expect(toggle()).toHaveAttribute('aria-label', 'Show password')
    })

    it('replaces the name with the aria-label the app gives', async () => {
      await render(<Password toggleProps={{ 'aria-label': 'Reveal' }} />)
      expect(screen.getByRole('button', { name: 'Reveal' })).toBe(toggle())
      expect(screen.queryByRole('button', { name: 'Show password' })).toBe(null)
    })

    it('replaces the name with aria-labelledby and writes no aria-label beside it', async () => {
      await render(
        <div>
          <span id="reveal-label">Reveal the password</span>
          <Password toggleProps={{ 'aria-labelledby': 'reveal-label' }} />
        </div>,
      )
      expect(toggle()).toHaveAttribute('aria-labelledby', 'reveal-label')
      expect(toggle()).not.toHaveAttribute('aria-label')
      expect(screen.getByRole('button', { name: 'Reveal the password' })).toBe(toggle())
    })

    it('does not take its name from its children', async () => {
      await render(
        <PasswordInput.Root>
          <PasswordInput.Input />
          <PasswordInput.Toggle data-testid="toggle">Show</PasswordInput.Toggle>
        </PasswordInput.Root>,
      )
      expect(toggle().textContent).toBe('Show')
      expect(screen.getByRole('button', { name: 'Show password' })).toBe(toggle())
    })

    it('points aria-controls at the Input id outside a Field', async () => {
      await render(<Password />)
      expect(input().id).not.toBe('')
      expect(toggle()).toHaveAttribute('aria-controls', input().id)
    })

    it('points aria-controls at an explicit Input id', async () => {
      await render(<Password inputProps={{ id: 'current-password' }} />)
      expect(input().id).toBe('current-password')
      await waitFor(() => {
        expect(toggle()).toHaveAttribute('aria-controls', 'current-password')
      })
    })

    it('writes no tabindex, aria-expanded, aria-haspopup, aria-live or role', async () => {
      const { user } = await render(<Password />)
      await user.click(toggle())
      for (const attribute of [
        'tabindex',
        'aria-expanded',
        'aria-haspopup',
        'aria-live',
        'role',
        'data-pressed',
      ]) {
        expect(toggle()).not.toHaveAttribute(attribute)
      }
    })

    it('renders the element render gives, with role button, when nativeButton is false', async () => {
      const { user } = await render(
        <Password toggleProps={{ nativeButton: false, render: <span /> }} />,
      )
      expect(toggle().tagName).toBe('SPAN')
      expect(screen.getByRole('button', { name: 'Show password' })).toBe(toggle())
      await user.click(toggle())
      expect(input()).toHaveAttribute('type', 'text')
      expect(toggle()).toHaveAttribute('aria-pressed', 'true')
    })
  })

  describe('keyboard', () => {
    it('is reached by Tab from the Input', async () => {
      const { user } = await render(<Password around />)
      await user.click(screen.getByTestId('before'))
      await user.tab()
      expect(input()).toHaveFocus()
      await user.tab()
      expect(toggle()).toHaveFocus()
      await user.tab()
      expect(screen.getByTestId('after')).toHaveFocus()
    })

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: ' ' },
    ])('reveals on $name and leaves focus on the Toggle', async ({ key }) => {
      const onVisibleChange = vi.fn()
      const { user } = await render(<Password rootProps={{ onVisibleChange }} />)
      await user.click(input())
      await user.tab()
      expect(toggle()).toHaveFocus()
      await user.keyboard(key)
      expect(input()).toHaveAttribute('type', 'text')
      expect(toggle()).toHaveFocus()
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(onVisibleChange.mock.calls[0][1].reason).toBe('trigger-press')
    })

    it('does not submit the form it is in', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(
        <form onSubmit={onSubmit}>
          <Password />
          <button type="submit">submit</button>
        </form>,
      )
      await user.click(toggle())
      expect(input()).toHaveAttribute('type', 'text')
      expect(onSubmit).not.toHaveBeenCalled()
      await user.click(screen.getByText('submit'))
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })
  })

  describe('pointer and focus', () => {
    it('keeps focus on the Input through a mouse press, without a blur', async () => {
      const onBlur = vi.fn()
      const { user } = await render(<Password />)
      await user.click(input())
      expect(input()).toHaveFocus()
      input().addEventListener('blur', onBlur)
      try {
        await user.click(toggle())
      } finally {
        input().removeEventListener('blur', onBlur)
      }
      expect(input()).toHaveAttribute('type', 'text')
      expect(input()).toHaveFocus()
      expect(onBlur).not.toHaveBeenCalled()
    })

    it('moves focus to the Input after a mouse press when the Input was not focused', async () => {
      const { user } = await render(<Password around />)
      await focus(screen.getByTestId('before'))
      expect(screen.getByTestId('before')).toHaveFocus()
      await user.click(toggle())
      expect(input()).toHaveAttribute('type', 'text')
      expect(input()).toHaveFocus()
    })

    it('toggles once on one touch tap and keeps focus on the Input', async () => {
      const onVisibleChange = vi.fn()
      const onBlur = vi.fn()
      const { user } = await render(<Password rootProps={{ onVisibleChange }} />)
      await user.click(input())
      expect(input()).toHaveFocus()
      input().addEventListener('blur', onBlur)
      try {
        await user.pointer({ keys: '[TouchA]', target: toggle() })
      } finally {
        input().removeEventListener('blur', onBlur)
      }
      expect(onVisibleChange).toHaveBeenCalledTimes(1)
      expect(onVisibleChange.mock.calls[0][0]).toBe(true)
      expect(input()).toHaveAttribute('type', 'text')
      expect(input()).toHaveFocus()
      expect(onBlur).not.toHaveBeenCalled()
    })
  })

  describe('development warnings', () => {
    it('warns when the Toggle is inside a label', async () => {
      await expect(async () => {
        await render(
          <label>
            Password
            <Password />
          </label>,
        )
        await wait(20)
      }).toWarnDev('label')
    })

    it('does not warn for a Toggle beside a Field.Label', async () => {
      await expect(async () => {
        await render(
          <Field.Root name="password">
            <Field.Label>Password</Field.Label>
            <Password />
          </Field.Root>,
        )
        await wait(20)
      }).not.toWarnDev()
    })
  })
})
