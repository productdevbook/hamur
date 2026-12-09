import { describe, expect, it, vi } from 'vitest'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
import { Password, entries, focus, input, select, selection, toggle } from './fixtures'

/**
 * PasswordInput.Input: the type the component writes over the app's, the `autocomplete`,
 * `autocapitalize` and `spellcheck` defaults, `readOnly`, the Field and Form composition (label,
 * description and error ids, the Field state, constraint validation, the submitted value), and the
 * caret and selection kept through a type switch in a real browser. Decisions 9 to 12, 16 and 18
 * and the Field and Form composition and Neutral test suite sections (groups 1, 4, 7, 8 and 9) of
 * `docs/design/log/password-input.md`.
 */
describe('<PasswordInput.Input />', () => {
  const { render } = createRenderer()

  describe('type', () => {
    it.each([
      { name: 'type text on a hidden Root', rootProps: {}, given: 'text', type: 'password' },
      {
        name: 'type password on a revealed Root',
        rootProps: { defaultVisible: true },
        given: 'password',
        type: 'text',
      },
    ])('writes its own type over $name', async ({ rootProps, given, type }) => {
      await render(<Password rootProps={rootProps} inputProps={{ type: given }} />)
      expect(input()).toHaveAttribute('type', type)
    })
  })

  describe('attributes', () => {
    it.each([
      { name: 'autocomplete', attribute: 'autocomplete', value: 'current-password' },
      { name: 'autocapitalize', attribute: 'autocapitalize', value: 'off' },
      { name: 'spellcheck', attribute: 'spellcheck', value: 'false' },
    ])('writes $name="$value" by default', async ({ attribute, value }) => {
      await render(<Password />)
      expect(input()).toHaveAttribute(attribute, value)
    })

    it.each([
      {
        name: 'autocomplete',
        prop: 'autoComplete',
        given: 'new-password',
        attribute: 'autocomplete',
        value: 'new-password',
      },
      {
        name: 'autocomplete as a token list',
        prop: 'autoComplete',
        given: 'current-password webauthn',
        attribute: 'autocomplete',
        value: 'current-password webauthn',
      },
      {
        name: 'autocapitalize',
        prop: 'autoCapitalize',
        given: 'sentences',
        attribute: 'autocapitalize',
        value: 'sentences',
      },
      {
        name: 'spellcheck',
        prop: 'spellCheck',
        given: true,
        attribute: 'spellcheck',
        value: 'true',
      },
    ])('writes the app’s $name', async ({ prop, given, attribute, value }) => {
      await render(<Password inputProps={{ [prop]: given }} />)
      expect(input()).toHaveAttribute(attribute, value)
    })

    it('has no aria-label of its own', async () => {
      await render(<Password />)
      expect(input()).not.toHaveAttribute('aria-label')
      expect(input()).not.toHaveAttribute('aria-labelledby')
    })

    it('passes the other input attributes through', async () => {
      await render(
        <Password
          inputProps={{ name: 'password', placeholder: 'Password', minLength: 8, required: true }}
        />,
      )
      expect(input()).toHaveAttribute('name', 'password')
      expect(input()).toHaveAttribute('placeholder', 'Password')
      expect(input()).toHaveAttribute('minlength', '8')
      expect(input()).toBeRequired()
    })
  })

  describe('prop: readOnly', () => {
    it('leaves the Toggle enabled and revealing on a read-only Input', async () => {
      const { user } = await render(<Password inputProps={{ readOnly: true, defaultValue: 'x' }} />)
      expect(input()).toHaveAttribute('readonly')
      expect(toggle()).not.toBeDisabled()
      expect(toggle()).not.toHaveAttribute('data-disabled')
      await user.click(toggle())
      expect(input()).toHaveAttribute('type', 'text')
      expect(input().value).toBe('x')
    })
  })

  describe('Field', () => {
    it('is named by Field.Label, which does not name the Toggle', async () => {
      await render(
        <Field.Root name="password">
          <Field.Label data-testid="label">Password</Field.Label>
          <Password />
        </Field.Root>,
      )
      expect(screen.getAllByLabelText('Password')).toEqual([input()])
      expect(screen.getByTestId<HTMLLabelElement>('label').htmlFor).toBe(input().id)
      expect(screen.getByRole('button', { name: 'Show password' })).toBe(toggle())
    })

    it('holds the Field.Description and Field.Error ids in aria-describedby', async () => {
      await render(
        <Form errors={{ password: 'Incorrect password' }}>
          <Field.Root name="password">
            <Field.Label>Password</Field.Label>
            <Password />
            <Field.Description data-testid="description">At least 8 characters</Field.Description>
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>,
      )
      const describedBy = input().getAttribute('aria-describedby') ?? ''
      expect(describedBy.split(' ')).toContain(screen.getByTestId('description').id)
      expect(describedBy.split(' ')).toContain(screen.getByTestId('error').id)
      expect(screen.getByTestId('error').textContent).toBe('Incorrect password')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
    })

    it('sets the Field data attributes on the Input and Field.Root', async () => {
      const { user } = await render(
        <Field.Root name="password" data-testid="field">
          <Password />
        </Field.Root>,
      )
      const field = screen.getByTestId('field')
      expect(input()).not.toHaveAttribute('data-focused')
      await user.click(input())
      expect(input()).toHaveAttribute('data-focused')
      expect(field).toHaveAttribute('data-focused')
      expect(input()).not.toHaveAttribute('data-dirty')
      await user.keyboard('hunter2')
      expect(input()).toHaveAttribute('data-dirty')
      expect(input()).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-filled')
      expect(input()).not.toHaveAttribute('data-touched')
      await user.tab()
      expect(toggle()).toHaveFocus()
      expect(input()).toHaveAttribute('data-touched')
      expect(field).toHaveAttribute('data-touched')
    })

    it('gives aria-controls the Input id inside a Field', async () => {
      await render(
        <Field.Root name="password">
          <Field.Label>Password</Field.Label>
          <Password />
        </Field.Root>,
      )
      expect(input().id).not.toBe('')
      expect(toggle()).toHaveAttribute('aria-controls', input().id)
    })

    it('shows Field.Error match="valueMissing" and blocks the submit when empty', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="password" data-testid="field">
            <Password inputProps={{ required: true }} />
            <Field.Error match="valueMissing" data-testid="error">
              Enter a password
            </Field.Error>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      expect(screen.queryByTestId('error')).toBe(null)
      await user.click(screen.getByText('submit'))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Enter a password')
    })
  })

  describe('form', () => {
    it('submits the value under its name in both types, with no other entry', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Field.Root name="password">
            <Password />
          </Field.Root>
        </form>,
      )
      await user.click(input())
      await user.keyboard('hunter2')
      expect(entries()).toEqual([['password', 'hunter2']])
      await user.click(toggle())
      expect(input()).toHaveAttribute('type', 'text')
      expect(entries()).toEqual([['password', 'hunter2']])
    })

    it('passes the value to onFormSubmit and hides on the Form submit', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="password">
            <Password
              rootProps={{ defaultVisible: true }}
              inputProps={{ defaultValue: 'hunter2' }}
            />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      expect(input()).toHaveAttribute('type', 'text')
      await user.click(screen.getByText('submit'))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ password: 'hunter2' })
      await waitFor(() => {
        expect(input()).toHaveAttribute('type', 'password')
      })
    })
  })

  describe.skipIf(isJSDOM)('caret and selection', () => {
    it.each([
      { name: 'a caret in the middle', start: 3, end: 3, direction: undefined },
      { name: 'a backward range', start: 1, end: 5, direction: 'backward' as const },
    ])(
      'keeps $name and the focus on the Input through pointer presses',
      async ({ start, end, direction }) => {
        const { user } = await render(<Password />)
        await user.click(input())
        await user.keyboard('hunter2')
        await select(input(), start, end, direction)
        const before = selection(input())
        expect(before.slice(0, 2)).toEqual([start, end])
        if (direction) {
          expect(before[2]).toBe(direction)
        }

        await user.click(toggle())
        expect(input()).toHaveAttribute('type', 'text')
        expect(document.activeElement).toBe(input())
        expect(selection(input())).toEqual(before)

        await user.click(toggle())
        expect(input()).toHaveAttribute('type', 'password')
        expect(document.activeElement).toBe(input())
        expect(selection(input())).toEqual(before)
      },
    )

    it.each([
      { name: 'a caret in the middle', start: 3, end: 3, direction: undefined },
      { name: 'a backward range', start: 1, end: 5, direction: 'backward' as const },
    ])(
      'keeps $name and the focus on the Toggle through keyboard presses',
      async ({ start, end, direction }) => {
        const { user } = await render(<Password />)
        await user.click(input())
        await user.keyboard('hunter2')
        await select(input(), start, end, direction)
        const before = selection(input())
        expect(before.slice(0, 2)).toEqual([start, end])
        await user.tab()
        expect(document.activeElement).toBe(toggle())

        await user.keyboard('{Enter}')
        expect(input()).toHaveAttribute('type', 'text')
        expect(document.activeElement).toBe(toggle())
        expect(selection(input())).toEqual(before)

        await user.keyboard(' ')
        expect(input()).toHaveAttribute('type', 'password')
        expect(document.activeElement).toBe(toggle())
        expect(selection(input())).toEqual(before)
      },
    )

    it('keeps the selection when the type is switched by a controlled prop', async () => {
      const { setProps } = await render(<Password rootProps={{ visible: false }} />)
      await focus(input())
      input().value = 'hunter2'
      await select(input(), 1, 5, 'backward')
      const before = selection(input())
      await setProps({ rootProps: { visible: true } })
      expect(input()).toHaveAttribute('type', 'text')
      expect(document.activeElement).toBe(input())
      expect(selection(input())).toEqual(before)
    })
  })
})
