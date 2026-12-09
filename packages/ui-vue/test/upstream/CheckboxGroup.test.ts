import { describe, expect, it, vi } from 'vitest'
import { Teleport, h, ref } from 'vue'
import { Checkbox } from '../../src/checkbox'
import { CheckboxGroup } from '../../src/checkbox-group'
import { Field } from '../../src/field'
import { Form } from '../../src/form'
import { fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

/**
 * Translations of upstream's `CheckboxGroup.test.tsx` tests the neutral layer cannot run: the ones
 * that portal with `ReactDOM.createPortal` (here `Teleport`), and the server rendering ones, which
 * render on the client here. The server markup assertions (what the server HTML claims before
 * hydration) are dropped; the ids, labels and `aria-controls` after mounting are kept.
 */
describe('<CheckboxGroup />', () => {
  describe('useCheckboxGroupParent', () => {
    // Upstream clicks the children in a synchronous `forEach`; here every click is awaited, as
    // the controlled value renders in a microtask.
    it('should update the values array when a child checkbox is clicked', async () => {
      const allValues = ['a', 'b', 'c']
      const value = ref(['a'])
      await render(() =>
        h(
          CheckboxGroup,
          {
            value: value.value,
            onValueChange: (next: string[]) => {
              value.value = next
            },
            allValues,
          },
          () => [
            h(Checkbox.Root, { parent: true, 'data-testid': 'parent' }),
            h(Checkbox.Root, { value: 'a', 'data-testid': 'checkboxA' }),
            h(Checkbox.Root, { value: 'b' }),
            h(Checkbox.Root, { value: 'c' }),
          ],
        ),
      )

      expect(screen.getByTestId('parent')).toHaveAttribute('aria-checked', 'mixed')

      const checkboxes = screen
        .getAllByRole('checkbox')
        .filter((v) => v.getAttribute('data-parent') == null)

      const checkboxA = screen.getByTestId('checkboxA')
      expect(checkboxA).toHaveAttribute('aria-checked', 'true')

      for (const checkbox of checkboxes) {
        if (checkbox !== checkboxA) {
          // eslint-disable-next-line no-await-in-loop
          await fireEvent.click(checkbox)
        }
      }

      expect(screen.getByTestId('parent')).toHaveAttribute('aria-checked', 'true')
    })
  })

  describe('Form values', () => {
    it('includes a context-portaled checkbox without native form association', async () => {
      const handleSubmit = vi.fn()
      const portalContainer = document.createElement('div')
      document.body.append(portalContainer)

      await render(() =>
        h(Form, { onFormSubmit: handleSubmit }, () => [
          h(Field.Root, { name: 'fruits' }, () =>
            h(CheckboxGroup, { defaultValue: ['apple'] }, () =>
              h(Teleport, { to: portalContainer }, [h(Checkbox.Root, { value: 'apple' })]),
            ),
          ),
          h('button', { type: 'submit' }, 'Submit'),
        ]),
      )

      await fireEvent.click(screen.getByText('Submit'))

      // Field registration is context-driven, so a portaled checkbox with no explicit `form`
      // association still projects its value into `onFormSubmit`, like other field controls.
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
      portalContainer.remove()
    })

    it('includes a group fully portaled outside the form element', async () => {
      const handleSubmit = vi.fn()
      const portalContainer = document.createElement('div')
      document.body.append(portalContainer)

      await render(() =>
        h(Form, { onFormSubmit: handleSubmit }, () => [
          h(Teleport, { to: portalContainer }, [
            h(Field.Root, { name: 'fruits' }, () =>
              h(CheckboxGroup, { defaultValue: ['apple', 'banana'] }, () => [
                h(Checkbox.Root, { value: 'apple' }),
                h(Checkbox.Root, { value: 'banana', disabled: true }),
              ]),
            ),
          ]),
          h('button', { type: 'submit' }, 'Submit'),
        ]),
      )

      await fireEvent.click(screen.getByText('Submit'))

      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
      portalContainer.remove()
    })

    it('includes a portaled checkbox explicitly associated with the Form', async () => {
      const handleSubmit = vi.fn()
      const portalContainer = document.createElement('div')
      document.body.append(portalContainer)

      await render(() =>
        h(Form, { id: 'current-form', onFormSubmit: handleSubmit }, () => [
          h(Field.Root, { name: 'fruits' }, () =>
            h(CheckboxGroup, { defaultValue: ['apple'] }, () =>
              h(Teleport, { to: portalContainer }, [
                h(Checkbox.Root, { value: 'apple', form: 'current-form' }),
              ]),
            ),
          ),
          h('button', { type: 'submit' }, 'Submit'),
        ]),
      )

      await fireEvent.click(screen.getByText('Submit'))

      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
      portalContainer.remove()
    })
  })

  // Chromium only: the form's native validation runs on a real submit.
  describe('Form', () => {
    it.skipIf(isJSDOM)(
      'validates and focuses required portaled checkboxes within the form',
      async () => {
        const handleSubmit = vi.fn()
        const portalContainer = document.createElement('div')
        document.body.append(portalContainer)

        const { user } = await render(() =>
          h(Form, { onFormSubmit: handleSubmit }, () => [
            h(Field.Root, { name: 'group' }, () =>
              h(CheckboxGroup, { defaultValue: [] }, () => [
                h(Teleport, { to: portalContainer }, [
                  h(Checkbox.Root, {
                    value: 'portaled',
                    required: true,
                    'data-testid': 'portaled',
                  }),
                ]),
                h(Checkbox.Root, { value: 'current' }),
              ]),
            ),
            h('button', { type: 'submit' }, 'Submit'),
          ]),
        )

        await user.click(screen.getByText('Submit'))

        expect(handleSubmit).not.toHaveBeenCalled()
        expect(screen.getByTestId('portaled')).toHaveFocus()

        await user.click(screen.getByTestId('portaled'))
        await user.click(screen.getByText('Submit'))

        expect(handleSubmit).toHaveBeenCalledOnce()
        portalContainer.remove()
      },
    )

    it.skipIf(isJSDOM)(
      'ignores a checkbox portaled into another form without a form attribute',
      async () => {
        const handleSubmit = vi.fn()
        const externalForm = document.createElement('form')
        document.body.append(externalForm)

        const { user } = await render(() =>
          h(Form, { onFormSubmit: handleSubmit }, () => [
            h(Field.Root, { name: 'group' }, () =>
              h(CheckboxGroup, { defaultValue: [] }, () =>
                h(Teleport, { to: externalForm }, [
                  h(Checkbox.Root, { value: 'external', required: true }),
                ]),
              ),
            ),
            h('button', { type: 'submit' }, 'Submit'),
          ]),
        )

        await user.click(screen.getByText('Submit'))

        expect(handleSubmit).toHaveBeenCalledOnce()
        externalForm.remove()
      },
    )
  })

  describe('Field.Label', () => {
    function sharedFieldRootGroup(nativeButton: boolean) {
      const checkboxProps = { nativeButton, render: nativeButton ? h('button') : undefined }

      return h(Field.Root, { name: 'apples' }, () => [
        h(Field.Label, null, () => 'Apples'),
        h(CheckboxGroup, { allValues: ['fuji', 'gala'] }, () => [
          h(Checkbox.Root, { parent: true, 'data-testid': 'parent', ...checkboxProps }),
          h(Checkbox.Root, { value: 'fuji', 'data-testid': 'fuji', ...checkboxProps }),
          h(Checkbox.Root, { value: 'gala', 'data-testid': 'gala', ...checkboxProps }),
        ]),
      ])
    }

    // `expectedCount` is required: a set of unique ids is trivially unique when it is empty,
    // so a regression that drops every id would otherwise pass.
    function expectUniqueIds(expectedCount: number) {
      const ids = Array.from(document.querySelectorAll('[id]'), (element) => element.id)
      expect(ids).toHaveLength(expectedCount)
      expect(new Set(ids).size).toBe(ids.length)
    }

    it.each([false, true])(
      'keeps checkbox ids unique in a shared Field.Root (nativeButton=%s)',
      async (nativeButton) => {
        await render(() => sharedFieldRootGroup(nativeButton))
        expectUniqueIds(nativeButton ? 4 : 7)
      },
    )

    it('labels the group rather than pointing Field.Label at one checkbox inside it', async () => {
      await render(() => sharedFieldRootGroup(false))

      const label = screen.getByText('Apples')
      await waitFor(() => {
        expect(label).not.toHaveAttribute('for')
      })
      expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', label.id)
    })

    it.each([
      { nativeButton: false, parent: false },
      { nativeButton: true, parent: false },
      { nativeButton: false, parent: true },
      { nativeButton: true, parent: true },
    ])(
      'associates Field.Label with a grouped Checkbox (nativeButton=$nativeButton, parent=$parent)',
      async ({ nativeButton, parent }) => {
        await render(() =>
          h(Field.Root, { name: 'apple' }, () =>
            h(CheckboxGroup, { allValues: ['fuji'] }, () =>
              h(Field.Item, null, () => [
                h(Field.Label, { 'data-testid': 'label' }, () => 'Fuji'),
                h(Checkbox.Root, {
                  parent,
                  value: parent ? undefined : 'fuji',
                  nativeButton,
                  render: nativeButton ? h('button') : undefined,
                }),
              ]),
            ),
          ),
        )

        const control = nativeButton
          ? screen.getByRole('checkbox')
          : document.querySelector<HTMLInputElement>('input[type="checkbox"]')!
        expect(control.id).not.toBe('')
        expect(screen.getByTestId('label')).toHaveAttribute('for', control.id)
      },
    )

    it.each([false, true])(
      'points parent aria-controls at the children once they register (nativeButton=%s)',
      async (nativeButton) => {
        const checkboxProps = { nativeButton, render: nativeButton ? h('button') : undefined }
        await render(() =>
          h(Field.Root, { name: 'apple' }, () =>
            h(CheckboxGroup, { allValues: ['fuji'] }, () => [
              h(Field.Item, null, () => [
                h(Field.Label, { 'data-testid': 'label' }, () => 'All'),
                h(Checkbox.Root, { parent: true, 'data-testid': 'parent', ...checkboxProps }),
              ]),
              h(Field.Item, null, () => [
                h(Field.Label, { 'data-testid': 'label' }, () => 'Fuji'),
                h(Checkbox.Root, { value: 'fuji', 'data-testid': 'fuji', ...checkboxProps }),
              ]),
            ]),
          ),
        )

        // Each label must reach its own item's labelable element: the button itself with
        // `nativeButton`, the hidden input rendered next to it otherwise.
        ;[screen.getByTestId('parent'), screen.getByTestId('fuji')].forEach((control, index) => {
          const labelable = nativeButton ? control : control.nextElementSibling
          expect(labelable).not.toBe(null)
          expect(screen.getAllByTestId('label')[index]).toHaveAttribute('for', labelable!.id)
        })

        // Queried without `hidden`, so the relationship has to reach the exposed checkbox
        // rather than the hidden input behind it.
        await waitFor(() => {
          expect(screen.getByTestId('parent').getAttribute('aria-controls')).toBe(
            screen.getByTestId('fuji').id,
          )
        })
      },
    )
  })
})
