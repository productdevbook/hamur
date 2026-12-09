import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { Field } from '../../src/field'
import { Form } from '../../src/form'
import { Switch } from '../../src/switch'
import { useFieldContext } from '../../src/internals'
import { describeConformance } from './describeConformance'
import { act, fireEvent, flush, isJSDOM, render, screen, waitFor } from './helpers'

/** Analogue of `fireEvent.change(el, { target: { value } })`; Vue listens to `input`. */
async function change(element: Element, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(element, value)
  await fireEvent(element, new Event('input', { bubbles: true }))
}

async function flushMicrotasks() {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve()
  }
  await flush()
}

const submit = () => fireEvent.click(screen.getByText('submit'))
const prevent = (event: Event) => event.preventDefault()

// Equivalent of the React `SwappableField` helper.
const SwappableField = defineComponent({
  inheritAttrs: false,
  props: { firstControl: Function, secondControl: Function },
  setup(props, { attrs, slots }) {
    const swapped = ref(false)
    return () =>
      h('div', [
        h(Field.Root, attrs, () => [
          swapped.value ? (props.secondControl as any)() : (props.firstControl as any)(),
          slots.default?.(),
        ]),
        h('button', { type: 'button', onClick: () => (swapped.value = true) }, 'swap'),
      ])
  },
})

describe('<Field.Root />', () => {
  describeConformance(
    (props) => h(Field.Root, props),
    () => ({ refInstanceof: window.HTMLDivElement }),
  )

  it('updates label association when replacing one control with another', async () => {
    const TestCase = defineComponent({
      setup() {
        const showB = ref(false)
        return () => [
          h(Field.Root, null, () => [
            h(Field.Label, null, () => 'Label'),
            showB.value
              ? h(Field.Control, { key: 'b', id: 'control-b' })
              : h(Field.Control, { key: 'a', id: 'control-a' }),
          ]),
          h('button', { type: 'button', onClick: () => (showB.value = true) }, 'Toggle'),
        ]
      },
    })

    await render(() => h(TestCase))

    const label = screen.getByText('Label')
    expect(label).toHaveAttribute('for', 'control-a')

    await fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))

    await waitFor(() => {
      expect(label).toHaveAttribute('for', 'control-b')
    })
  })

  it('drops a stale explicit id when an id-less control replaces the control that owned it', async () => {
    const { setProps } = await render<{ swapped: boolean }>(
      (props) =>
        h(Field.Root, null, () => [
          h(Field.Label, null, () => 'Label'),
          props.swapped
            ? h(Field.Control, { key: 'b', 'data-testid': 'control' })
            : h(Field.Control, { key: 'a', id: 'control', 'data-testid': 'control' }),
        ]),
      { swapped: false },
    )

    const label = screen.getByText('Label')
    expect(label).toHaveAttribute('for', 'control')

    await setProps({ swapped: true })

    const control = screen.getByTestId('control')
    expect(control.id).not.toBe('control')
    expect(label).toHaveAttribute('for', control.id)
  })

  // Not ported: CheckboxGroup, Checkbox
  it.skip('re-associates the label when a CheckboxGroup is replaced by another control', () => {})

  it('updates label associations when the control id changes', async () => {
    const TestCase = defineComponent({
      setup() {
        const controlId = ref('control-a')
        return () => [
          h(Field.Root, null, () => [
            h(Field.Label, null, () => 'Label'),
            h(Field.Control, { id: controlId.value }),
          ]),
          h('button', { type: 'button', onClick: () => (controlId.value = 'control-b') }, 'Change'),
        ]
      },
    })

    await render(() => h(TestCase))

    const label = screen.getByText('Label')

    expect(label).toHaveAttribute('for', 'control-a')

    await fireEvent.click(screen.getByRole('button', { name: 'Change' }))

    await waitFor(() => {
      expect(label).toHaveAttribute('for', 'control-b')
    })
  })

  it('falls back to a generated id when the control id is removed', async () => {
    const TestCase = defineComponent({
      setup() {
        const controlId = ref<string | undefined>('control-a')
        return () => [
          h(Field.Root, null, () => [
            h(Field.Label, null, () => 'Label'),
            h(Field.Control, { id: controlId.value }),
          ]),
          h('button', { type: 'button', onClick: () => (controlId.value = undefined) }, 'Clear'),
        ]
      },
    })

    await render(() => h(TestCase))

    const label = screen.getByText('Label')
    const control = screen.getByRole('textbox')

    expect(label).toHaveAttribute('for', 'control-a')
    expect(control).toHaveAttribute('id', 'control-a')

    await fireEvent.click(screen.getByRole('button', { name: 'Clear' }))

    const updatedId = screen.getByRole('textbox').id

    expect(updatedId).not.toBe('')
    expect(updatedId).not.toBe('control-a')
    expect(label).toHaveAttribute('for', updatedId)
  })

  // Not ported: Select
  it.skip('does not set `aria-labelledby` during SSR when Field.Label is absent', () => {})

  // Not ported: Select, Checkbox
  it.skip('keeps `aria-labelledby` valid when toggling from Checkbox.Root to Select.Root after hydration', () => {})

  // Not ported: Select
  it.skip('removes `aria-labelledby` when Field.Label is removed after hydration', () => {})

  // Not ported: Select, Checkbox
  it.skip('preserves label association without looping when a control is unmounted and remounted', () => {})

  // Not ported: Select, Checkbox
  it.skip('preserves a non-native label association when a control is unmounted and remounted', () => {})

  // React-only: relies on React 19 <Activity>, which has no Vue equivalent (hidden subtrees keep DOM but destroy effects)
  it.skip('keeps an explicit control id while the subtree is hidden', () => {})

  // Not ported: CheckboxGroup, Checkbox
  it.skip('keeps the group label suppressed while its subtree is hidden', () => {})

  describe('prop: disabled', () => {
    it('should add data-disabled style hook to all components', async () => {
      await render(() =>
        h(Field.Root, { 'data-testid': 'field', disabled: true }, () => [
          h(Field.Control, { 'data-testid': 'control' }),
          h(Field.Label, { 'data-testid': 'label' }),
          h(Field.Description, { 'data-testid': 'message' }),
        ]),
      )

      const field = screen.getByTestId('field')
      const control = screen.getByTestId('control')
      const label = screen.getByTestId('label')
      const message = screen.getByTestId('message')

      expect(field).toHaveAttribute('data-disabled', '')
      expect(control).toHaveAttribute('data-disabled', '')
      expect(label).toHaveAttribute('data-disabled', '')
      expect(message).toHaveAttribute('data-disabled', '')
    })

    it('keeps an explicitly invalid field marked invalid while disabled', async () => {
      await render(() =>
        h(Field.Root, { 'data-testid': 'field', disabled: true, invalid: true }, () => [
          h(Field.Control, { 'data-testid': 'control' }),
          h(Field.Label, { 'data-testid': 'label' }),
          h(Field.Description, { 'data-testid': 'description' }),
        ]),
      )

      const field = screen.getByTestId('field')
      const control = screen.getByTestId('control')
      const label = screen.getByTestId('label')
      const description = screen.getByTestId('description')

      expect(field).toHaveAttribute('data-invalid', '')
      expect(control).toHaveAttribute('data-invalid', '')
      expect(label).toHaveAttribute('data-invalid', '')
      expect(description).toHaveAttribute('data-invalid', '')

      // It does not participate in native constraint validation.
      expect(control).not.toHaveAttribute('aria-invalid')
    })

    it('keeps a disabled field with form errors marked invalid', async () => {
      await render(() =>
        h(Form, { errors: { name: 'Server error' } }, () =>
          h(Field.Root, { name: 'name', disabled: true }, () =>
            h(Field.Control, { 'data-testid': 'control' }),
          ),
        ),
      )

      const control = screen.getByTestId('control')

      expect(control).toHaveAttribute('data-invalid', '')
      // It does not participate in native constraint validation.
      expect(control).not.toHaveAttribute('aria-invalid')
    })
  })

  describe('prop: validate', () => {
    it('when not in <Form> the function does not run by default', async () => {
      const validateSpy = vi.fn(() => 'error')
      await render(() =>
        h(Field.Root, { validate: validateSpy }, () => [h(Field.Control), h(Field.Error)]),
      )

      const control = screen.getByRole('textbox')
      const message = screen.queryByText('error')

      expect(message).toBe(null)

      await fireEvent.focus(control)
      await change(control, 'abc')
      expect(validateSpy.mock.calls.length).toBe(0)
      expect(screen.queryByText('error')).toBe(null)

      await fireEvent.blur(control)
      expect(validateSpy.mock.calls.length).toBe(0)
      expect(screen.queryByText('error')).toBe(null)
    })

    it('runs after native validations', async () => {
      await render(() =>
        h(Form, null, () => [
          h(
            Field.Root,
            { validate: (val: unknown) => (val === 'ab' ? 'custom error' : null) },
            () => [
              h(Field.Control, { required: true }),
              h(Field.Error, { match: 'valueMissing' }, () => 'value missing'),
              h(Field.Error, { match: 'customError' }),
            ],
          ),
          h('button', { type: 'submit' }, 'submit'),
        ]),
      )

      expect(screen.queryByText('value missing')).toBe(null)
      expect(screen.queryByText('custom error')).toBe(null)

      const input = screen.getByRole<HTMLInputElement>('textbox')

      // submit
      await fireEvent.click(screen.getByText('submit'))
      expect(screen.queryByText('value missing')).not.toBe(null)
      expect(screen.queryByText('custom error')).toBe(null)

      await fireEvent.focus(input)
      // revalidate
      await change(input, 'ab')
      expect(screen.queryByText('value missing')).toBe(null)
      expect(screen.queryByText('custom error')).not.toBe(null)

      await change(input, '')
      expect(screen.queryByText('value missing')).not.toBe(null)
      // expect(screen.queryByText('custom error')).toBe(null);
    })

    it.each([
      { label: 'an empty array', validate: () => [] },
      { label: 'an undefined', validate: () => undefined },
      { label: 'an empty string', validate: () => '' },
      { label: 'an array of empty strings', validate: () => ['', ''] },
    ])('treats $label result as valid', async ({ validate }) => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())

      await render(() =>
        h(Form, { onSubmit }, () => [
          h(Field.Root, { name: 'field', validationMode: 'onChange', validate }, () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ]),
          h('button', { type: 'submit' }, 'submit'),
        ]),
      )

      const control = screen.getByTestId('control')

      await change(control, 'abc')

      expect(control).not.toHaveAttribute('aria-invalid')
      expect(control).not.toHaveAttribute('data-invalid')
      expect(screen.queryByTestId('error')).toBe(null)
      expect(control).toHaveProperty('validationMessage', '')

      await submit()

      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    describe('async validation pending state', () => {
      it.each(['onSubmit', 'onChange', 'onBlur'] as const)(
        'publishes neutral validity while a validator is in flight in %s mode',
        async (validationMode) => {
          let resolveValidate: ((value: string | null) => void) | undefined
          const validate = vi.fn(
            () =>
              new Promise<string | null>((resolve) => {
                resolveValidate = resolve
              }),
          )

          await render(() =>
            h(Form, { onSubmit: prevent }, () => [
              h(
                Field.Root,
                { 'data-testid': 'root', name: 'username', validationMode, validate },
                () => [
                  h(Field.Control, { 'data-testid': 'control' }),
                  h(Field.Error, { 'data-testid': 'error' }),
                ],
              ),
              h('button', { type: 'submit' }, 'submit'),
            ]),
          )

          const root = screen.getByTestId('root')
          const control = screen.getByTestId('control')

          await change(control, 'taken')
          if (validationMode === 'onBlur') {
            await fireEvent.blur(control)
          } else if (validationMode === 'onSubmit') {
            await submit()
          }

          expect(validate).toHaveBeenCalledTimes(1)
          expect(root).not.toHaveAttribute('data-valid')
          expect(root).not.toHaveAttribute('data-invalid')
          expect(control).not.toHaveAttribute('aria-invalid')
          expect(screen.queryByTestId('error')).toBe(null)

          await act(async () => {
            resolveValidate?.('Username is taken')
            await flushMicrotasks()
          })

          expect(root).toHaveAttribute('data-invalid', '')
          expect(control).toHaveAttribute('aria-invalid', 'true')
          expect(screen.getByTestId('error')).toHaveTextContent('Username is taken')
        },
      )

      it.each(['onChange', 'onBlur'] as const)(
        'retires a previously valid result to neutral while revalidating in %s mode',
        async (validationMode) => {
          const resolvers: Array<(value: string | null) => void> = []
          const validate = vi.fn(
            () =>
              new Promise<string | null>((resolve) => {
                resolvers.push(resolve)
              }),
          )

          await render(() =>
            h(Field.Root, { 'data-testid': 'root', validationMode, validate }, () => [
              h(Field.Control, { 'data-testid': 'control' }),
              h(Field.Error, { 'data-testid': 'error' }),
            ]),
          )

          const root = screen.getByTestId('root')
          const control = screen.getByTestId('control')

          await change(control, 'good')
          if (validationMode === 'onBlur') {
            await fireEvent.blur(control)
          }

          await act(async () => {
            resolvers[0](null)
            await flushMicrotasks()
          })

          expect(root).toHaveAttribute('data-valid', '')

          if (validationMode === 'onBlur') {
            await fireEvent.focus(control)
            await fireEvent.blur(control)
          } else {
            await change(control, 'taken')
          }

          // A valid result never blocks submission, so it retires to neutral mid-flight.
          expect(root).not.toHaveAttribute('data-valid')
          expect(root).not.toHaveAttribute('data-invalid')

          await act(async () => {
            resolvers[1]('Username is taken')
            await flushMicrotasks()
          })

          expect(root).toHaveAttribute('data-invalid', '')
          expect(screen.getByTestId('error')).toHaveTextContent('Username is taken')
        },
      )

      it.each(['onChange', 'onBlur'] as const)(
        'keeps a previously resolved error while revalidating in %s mode',
        async (validationMode) => {
          const resolvers: Array<(value: string | null) => void> = []
          const validate = vi.fn(
            () =>
              new Promise<string | null>((resolve) => {
                resolvers.push(resolve)
              }),
          )

          const onSubmit = vi.fn((event: Event) => event.preventDefault())

          await render(() =>
            h(Form, { onSubmit }, () => [
              h(
                Field.Root,
                { 'data-testid': 'root', name: 'username', validationMode, validate },
                () => [
                  h(Field.Control, { 'data-testid': 'control' }),
                  h(Field.Error, { 'data-testid': 'error' }),
                ],
              ),
              h('button', { type: 'submit' }, 'submit'),
            ]),
          )

          const root = screen.getByTestId('root')
          const control = screen.getByTestId('control')

          await change(control, 'taken')
          if (validationMode === 'onBlur') {
            await fireEvent.blur(control)
          }

          await act(async () => {
            resolvers[0]('Username is taken')
            await flushMicrotasks()
          })

          expect(root).toHaveAttribute('data-invalid', '')

          // A keystroke would optimistically clear the error through the revalidate path, so
          // re-trigger validation without changing the value.
          if (validationMode === 'onBlur') {
            await fireEvent.focus(control)
            await fireEvent.blur(control)
          } else {
            await change(control, 'taken2')
          }

          // The resolved error stays published mid-flight so it keeps blocking submission.
          expect(root).toHaveAttribute('data-invalid', '')
          expect(screen.getByTestId('error')).toHaveTextContent('Username is taken')

          await submit()

          expect(onSubmit).not.toHaveBeenCalled()

          await act(async () => {
            resolvers[resolvers.length - 1](null)
            await flushMicrotasks()
          })

          expect(root).not.toHaveAttribute('data-invalid')
          expect(screen.queryByTestId('error')).toBe(null)
        },
      )

      it('retires a stale native error to neutral once the constraint passes again', async () => {
        const onSubmit = vi.fn((event: Event) => event.preventDefault())
        const resolvers: Array<(value: string | null) => void> = []
        const validate = vi.fn(
          () =>
            new Promise<string | null>((resolve) => {
              resolvers.push(resolve)
            }),
        )

        await render(() =>
          h(Form, { onSubmit }, () => [
            h(
              Field.Root,
              { 'data-testid': 'root', name: 'email', validationMode: 'onChange', validate },
              () => [
                h(Field.Control, { 'data-testid': 'control', type: 'email' }),
                h(Field.Error, { 'data-testid': 'error' }),
              ],
            ),
            h('button', { type: 'submit' }, 'submit'),
          ]),
        )

        const root = screen.getByTestId('root')
        const control = screen.getByTestId('control')

        await change(control, 'nope')

        await act(async () => {
          resolvers[resolvers.length - 1](null)
          await flushMicrotasks()
        })

        expect(root).toHaveAttribute('data-invalid', '')

        await change(control, 'name@example.com')

        // `nextState` already carries the fresh native verdict, so the previous native error must
        // not survive the pending window and keep blocking submission.
        expect(root).not.toHaveAttribute('data-invalid')
        expect(root).not.toHaveAttribute('data-valid')
        expect(screen.queryByTestId('error')).toBe(null)

        await submit()

        expect(onSubmit).toHaveBeenCalledTimes(1)

        await act(async () => {
          resolvers[resolvers.length - 1](null)
          await flushMicrotasks()
        })

        expect(root).toHaveAttribute('data-valid', '')
      })

      it.each(['onSubmit', 'onChange', 'onBlur'] as const)(
        'keeps a native constraint failure published while the validator is in flight in %s mode',
        async (validationMode) => {
          const onSubmit = vi.fn((event: Event) => event.preventDefault())
          const validate = vi.fn(() => new Promise<string | null>(() => {}))

          await render(() =>
            h(Form, { onSubmit }, () => [
              h(
                Field.Root,
                { 'data-testid': 'root', name: 'username', validationMode, validate },
                () => [
                  h(Field.Control, { 'data-testid': 'control', required: true }),
                  h(Field.Error, { 'data-testid': 'error' }),
                ],
              ),
              h('button', { type: 'submit' }, 'submit'),
            ]),
          )

          await submit()

          // In `onBlur` mode a native failure short-circuits the validator, so nothing is in
          // flight and the failure is published by the regular end-of-commit path instead.
          expect(validate).toHaveBeenCalledTimes(validationMode === 'onBlur' ? 0 : 1)
          expect(onSubmit).not.toHaveBeenCalled()
          expect(screen.getByTestId('root')).toHaveAttribute('data-invalid', '')
          expect(screen.getByTestId('control')).toHaveAttribute('aria-invalid', 'true')

          await flushMicrotasks()
        },
      )

      it('retires a resolved async error to neutral while revalidating in onSubmit mode', async () => {
        const onSubmit = vi.fn((event: Event) => event.preventDefault())
        const resolvers: Array<(value: string | null) => void> = []
        const validate = vi.fn(
          () =>
            new Promise<string | null>((resolve) => {
              resolvers.push(resolve)
            }),
        )

        await render(() =>
          h(Form, { onSubmit }, () => [
            h(Field.Root, { 'data-testid': 'root', name: 'username', validate }, () => [
              h(Field.Control, { 'data-testid': 'control' }),
              h(Field.Error, { 'data-testid': 'error' }),
            ]),
            h('button', { type: 'submit' }, 'submit'),
          ]),
        )

        const root = screen.getByTestId('root')
        const control = screen.getByTestId('control')

        await submit()

        await act(async () => {
          resolvers[0]('Username is taken')
          await flushMicrotasks()
        })

        expect(root).toHaveAttribute('data-invalid', '')

        await submit()

        // An async result can't block submission in `onSubmit` mode, so the neutral state lets
        // the second submit through.
        expect(onSubmit).toHaveBeenCalledTimes(2)
        expect(root).not.toHaveAttribute('data-valid')
        expect(root).not.toHaveAttribute('data-invalid')
        expect(control).not.toHaveAttribute('aria-invalid')
        expect(screen.queryByTestId('error')).toBe(null)

        await act(async () => {
          resolvers[1](null)
          await flushMicrotasks()
        })

        expect(root).toHaveAttribute('data-valid', '')
        expect(screen.queryByTestId('error')).toBe(null)
      })
    })

    it('accepts synchronous and async validators with no return value', async () => {
      await render(() => [
        h(Field.Root, { 'data-testid': 'sync', validate: () => {} }),
        h(Field.Root, { 'data-testid': 'async', validate: async () => {} }),
      ])

      expect(screen.getByTestId('sync')).toBeInTheDocument()
      expect(screen.getByTestId('async')).toBeInTheDocument()
    })

    it('should apply aria-invalid prop to control once validation finishes', async () => {
      await render(() =>
        h(Form, null, () => [
          h(Field.Root, { validate: () => 'error' }, () => [h(Field.Control), h(Field.Error)]),
          h('button', { type: 'submit' }, 'submit'),
        ]),
      )

      const control = screen.getByRole('textbox')
      expect(control).not.toHaveAttribute('aria-invalid')

      await submit()
      expect(control).toHaveAttribute('aria-invalid', 'true')
    })

    // Not ported: Checkbox, CheckboxGroup, NumberField, RadioGroup, Radio, Select, Slider
    it.skip('receives all form values as the 2nd argument', () => {})

    it('unmounted fields are excluded from the validate fn', async () => {
      const validateSpy = vi.fn()
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const App = defineComponent({
        setup() {
          const checked = ref(true)
          return () =>
            h(Form, { onSubmit }, () => [
              h('input', {
                type: 'checkbox',
                checked: checked.value,
                onChange: () => (checked.value = !checked.value),
              }),
              checked.value &&
                h(Field.Root, { name: 'input1' }, () => h(Field.Control, { defaultValue: 'one' })),
              h(Field.Root, { name: 'input2', validate: validateSpy }, () =>
                h(Field.Control, { defaultValue: 'two' }),
              ),
              h('button', { type: 'submit' }, 'submit'),
            ])
        },
      })
      await render(() => h(App))

      await submit()

      expect(validateSpy.mock.calls.length).toBe(1)
      expect(validateSpy.mock.calls[0][1]).toEqual({
        input1: 'one',
        input2: 'two',
      })

      await fireEvent.click(screen.getByRole('checkbox'))
      await submit()

      expect(validateSpy.mock.calls.length).toBe(2)
      expect(validateSpy.mock.lastCall?.[1]).toEqual({
        input2: 'two',
      })
      expect(onSubmit).toHaveBeenCalledTimes(2)
    })

    // Not ported: Slider, Select
    it.skip('submits the replacement control value when swapping field-aware controls', () => {})

    // Not ported: CheckboxGroup, Checkbox
    it.skip('excludes registration-gated controls from onFormSubmit when their field name is removed', () => {})

    it('uses the Field.Control name for form submission and form validation values', async () => {
      const handleSubmit = vi.fn()
      const validate = vi.fn((_value: unknown, _formValues: unknown) => null)

      await render(() =>
        h(Form, { onFormSubmit: handleSubmit }, () => [
          h(Field.Root, null, () =>
            h(Field.Control, { name: 'email', defaultValue: 'one@example.com' }),
          ),
          h(Field.Root, { name: 'confirmEmail', validate }, () =>
            h(Field.Control, { defaultValue: 'one@example.com' }),
          ),
          h('button', { type: 'submit' }, 'submit'),
        ]),
      )

      await submit()

      expect(validate.mock.lastCall?.[1]).toEqual({
        email: 'one@example.com',
        confirmEmail: 'one@example.com',
      })
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({
        email: 'one@example.com',
        confirmEmail: 'one@example.com',
      })
    })

    it('updates the Field.Control name fallback when the name changes', async () => {
      const handleSubmit = vi.fn()

      const App = defineComponent({
        setup() {
          const name = ref<string | undefined>('email')
          return () =>
            h(Form, { onFormSubmit: handleSubmit }, () => [
              h(Field.Root, null, () =>
                h(Field.Control, { name: name.value, defaultValue: 'one@example.com' }),
              ),
              h(
                'button',
                { type: 'button', onClick: () => (name.value = 'alternateEmail') },
                'Change name',
              ),
              h(
                'button',
                { type: 'button', onClick: () => (name.value = undefined) },
                'Clear name',
              ),
              h('button', { type: 'submit' }, 'submit'),
            ])
        },
      })

      await render(() => h(App))

      await submit()
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ email: 'one@example.com' })

      await fireEvent.click(screen.getByText('Change name'))
      await submit()
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({
        alternateEmail: 'one@example.com',
      })

      await fireEvent.click(screen.getByText('Clear name'))
      await submit()
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({})
    })

    it('uses the Field.Control name fallback when the Field.Root name is removed', async () => {
      const App = defineComponent({
        setup() {
          const rootName = ref<string | undefined>('rootEmail')
          return () =>
            h(Form, { errors: { email: 'Email is already taken' } }, () => [
              h(Field.Root, { name: rootName.value }, () => [
                h(Field.Control, { name: 'email' }),
                h(Field.Error, { 'data-testid': 'default-error' }),
              ]),
              h(
                'button',
                { type: 'button', onClick: () => (rootName.value = undefined) },
                'Clear root name',
              ),
            ])
        },
      })

      await render(() => h(App))

      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid')
      expect(screen.queryByTestId('default-error')).toBe(null)

      await fireEvent.click(screen.getByText('Clear root name'))

      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByTestId('default-error')).toHaveTextContent('Email is already taken')
    })

    // Not ported: NumberField
    it.skip('updates field-aware control name fallbacks when the name changes', () => {})
  })

  describe('prop: validationMode', () => {
    describe('onSubmit', () => {
      it('should validate the field on submit', async () => {
        await render(() =>
          h(Form, null, () => [
            h(Field.Root, { validate: () => 'error' }, () => [h(Field.Control), h(Field.Error)]),
            h('button', { type: 'submit' }, 'submit'),
          ]),
        )

        const message = screen.queryByText('error')

        expect(message).toBe(null)

        await submit()

        expect(screen.queryByText('error')).not.toBe(null)
      })

      it('revalidates on change', async () => {
        await render(() =>
          h(Form, null, () => [
            h(Field.Root, null, () => [
              h(Field.Control, { type: 'url', required: true, defaultValue: '' }),
              h(Field.Error, { 'data-testid': 'error' }),
            ]),
            h('button', { type: 'submit' }, 'submit'),
          ]),
        )

        const control = screen.getByRole<HTMLInputElement>('textbox')

        expect(screen.queryByTestId('error')).toBe(null)

        await submit()
        expect(screen.queryByTestId('error')).not.toBe(null)

        await change(control, 'http://example')
        expect(screen.queryByTestId('error')).toBe(null)
      })
    })

    describe('onChange', () => {
      it('validates the field on change', async () => {
        await render(() =>
          h(
            Field.Root,
            {
              validationMode: 'onChange',
              validate: (value: unknown) => {
                const str = value as string
                return str.length < 3 ? 'error' : null
              },
            },
            () => [h(Field.Control), h(Field.Error)],
          ),
        )

        const control = screen.getByRole<HTMLInputElement>('textbox')
        const message = screen.queryByText('error')

        expect(message).toBe(null)

        await change(control, 't')

        expect(control).toHaveAttribute('data-invalid', '')
        expect(control).toHaveAttribute('aria-invalid', 'true')
      })
    })

    describe('onBlur', () => {
      it('validates the field on blur', async () => {
        await render(() =>
          h(
            Field.Root,
            {
              validationMode: 'onBlur',
              validate: (value: unknown) => {
                const str = value as string
                return str.length < 3 ? 'error' : null
              },
            },
            () => [h(Field.Control), h(Field.Error)],
          ),
        )

        const control = screen.getByRole<HTMLInputElement>('textbox')
        const message = screen.queryByText('error')

        expect(message).toBe(null)

        await change(control, 't')

        expect(control).not.toHaveAttribute('data-invalid')

        await fireEvent.blur(control)

        expect(control).toHaveAttribute('data-invalid', '')
        expect(control).toHaveAttribute('aria-invalid', 'true')
      })

      it('should not mark invalid if `valueMissing` is the only error and not yet dirtied', async () => {
        await render(() =>
          h(Field.Root, { validationMode: 'onBlur' }, () =>
            h(Field.Control, { 'data-testid': 'control', required: true }),
          ),
        )

        const control = screen.getByTestId('control')

        await fireEvent.focus(control)
        await fireEvent.blur(control)

        expect(control).not.toHaveAttribute('data-invalid')
        expect(control).not.toHaveAttribute('aria-invalid')
      })

      it('does not publish errors while `valueMissing` is suppressed', async () => {
        let latestValidity: any = null

        await render(() =>
          h(Field.Root, { validationMode: 'onBlur' }, () => [
            h(Field.Control, { 'data-testid': 'control', required: true }),
            h(Field.Validity, null, (validity: any) => {
              latestValidity = validity
              return null
            }),
          ]),
        )

        const control = screen.getByTestId('control')

        await fireEvent.focus(control)
        await fireEvent.blur(control)

        expect(latestValidity!.validity.valid).toBe(true)
        expect(latestValidity!.errors).toEqual([])
        expect(latestValidity!.error).toBe('')
      })

      it('should mark invalid if `valueMissing` is the only error and dirtied', async () => {
        await render(() =>
          h(Field.Root, { validationMode: 'onBlur' }, () =>
            h(Field.Control, { 'data-testid': 'control', required: true }),
          ),
        )

        const control = screen.getByTestId('control')

        await fireEvent.focus(control)
        await change(control, 'a')
        await change(control, '')
        await fireEvent.blur(control)

        expect(control).toHaveAttribute('data-invalid', '')
        expect(control).toHaveAttribute('aria-invalid', 'true')
      })

      it('supports async validation', async () => {
        await render(() =>
          h(
            Field.Root,
            { validationMode: 'onBlur', validate: () => Promise.resolve('error') },
            () => [h(Field.Control), h(Field.Error)],
          ),
        )

        const control = screen.getByRole('textbox')
        const message = screen.queryByText('error')

        expect(message).toBe(null)

        await fireEvent.focus(control)
        await fireEvent.blur(control)

        await flushMicrotasks()

        await waitFor(() => {
          expect(screen.queryByText('error')).not.toBe(null)
        })
      })

      it('ignores stale async validation results', async () => {
        const resolvers: Record<string, (value: string | null) => void> = {}
        const validate = vi.fn((value: unknown) => {
          return new Promise<string | null>((resolve) => {
            resolvers[value as string] = resolve
          })
        })

        await render(() =>
          h(Field.Root, { validationMode: 'onChange', validate }, () => [
            h(Field.Control),
            h(Field.Error),
          ]),
        )

        const control = screen.getByRole<HTMLInputElement>('textbox')

        await change(control, 'old')
        await change(control, 'new')

        await act(async () => {
          resolvers.new(null)
          await flushMicrotasks()
        })

        expect(screen.queryByText('old error')).toBe(null)
        expect(control).not.toHaveAttribute('aria-invalid')

        await act(async () => {
          resolvers.old('old error')
          await flushMicrotasks()
        })

        expect(screen.queryByText('old error')).toBe(null)
        expect(control).not.toHaveAttribute('aria-invalid')
      })

      it('should apply [data-field] style hooks to field components', async () => {
        await render(() =>
          h(Field.Root, { validationMode: 'onBlur' }, () => [
            h(Field.Label, { 'data-testid': 'label' }, () => 'Label'),
            h(Field.Description, { 'data-testid': 'description' }, () => 'Description'),
            h(Field.Error, { 'data-testid': 'error' }),
            h(Field.Control, { 'data-testid': 'control', required: true }),
          ]),
        )

        const control = screen.getByTestId<HTMLInputElement>('control')
        const label = screen.getByTestId('label')
        const description = screen.getByTestId('description')
        let error = screen.queryByTestId('error')

        expect(control).not.toHaveAttribute('data-valid')
        expect(label).not.toHaveAttribute('data-valid')
        expect(description).not.toHaveAttribute('data-valid')
        expect(error).toBe(null)

        await fireEvent.focus(control)
        await change(control, 'a')
        await change(control, '')
        await fireEvent.blur(control)

        error = screen.getByTestId('error')

        expect(control).toHaveAttribute('data-invalid', '')
        expect(label).toHaveAttribute('data-invalid', '')
        expect(description).toHaveAttribute('data-invalid', '')
        expect(error).toHaveAttribute('data-invalid', '')

        await act(async () => {
          control.value = 'value'
          control.focus()
          control.blur()
        })

        error = screen.queryByTestId('error')

        expect(control).toHaveAttribute('data-valid', '')
        expect(label).toHaveAttribute('data-valid', '')
        expect(description).toHaveAttribute('data-valid', '')
        expect(error).toBe(null)
      })

      describe('revalidation', () => {
        it('revalidates on change for `valueMissing`', async () => {
          await render(() =>
            h(Field.Root, { validationMode: 'onBlur' }, () => [
              h(Field.Control, { required: true }),
              h(Field.Error),
            ]),
          )

          const control = screen.getByRole('textbox')
          const message = screen.queryByText('error')

          expect(message).toBe(null)

          await fireEvent.focus(control)
          await change(control, 't')
          await fireEvent.blur(control)

          expect(control).not.toHaveAttribute('aria-invalid', 'true')

          await fireEvent.focus(control)
          await change(control, '')
          await fireEvent.blur(control)

          expect(control).toHaveAttribute('aria-invalid')
        })

        it('handles both `required` and `typeMismatch`', async () => {
          await render(() =>
            h(Field.Root, { validationMode: 'onBlur' }, () => [
              h(Field.Control, { type: 'email', required: true }),
              h(Field.Error, { 'data-testid': 'error' }),
            ]),
          )

          const control = screen.getByRole('textbox')
          const message = screen.queryByTestId('error')

          expect(message).toBe(null)

          await fireEvent.focus(control)
          await fireEvent.blur(control)

          expect(control).not.toHaveAttribute('aria-invalid')

          await fireEvent.focus(control)
          await change(control, 'tt')
          await fireEvent.blur(control)

          expect(control).toHaveAttribute('aria-invalid', 'true')

          await fireEvent.focus(control)
          await change(control, '')
          await fireEvent.blur(control)

          expect(control).toHaveAttribute('aria-invalid', 'true')

          await fireEvent.focus(control)
          await change(control, 'email@email.com')
          await fireEvent.blur(control)

          expect(control).not.toHaveAttribute('aria-invalid')
        })

        it('revalidates on change when clearing a type mismatch leaves only `valueMissing`', async () => {
          await render(() =>
            h(Field.Root, { validationMode: 'onBlur' }, () => [
              h(Field.Control, { type: 'email', required: true, 'data-testid': 'control' }),
              h(
                Field.Error,
                { match: 'typeMismatch', 'data-testid': 'type-error' },
                () => 'Invalid email',
              ),
              h(
                Field.Error,
                { match: 'valueMissing', 'data-testid': 'required-error' },
                () => 'Required',
              ),
            ]),
          )

          const control = screen.getByTestId('control')

          await fireEvent.focus(control)
          await change(control, 'invalid')
          await fireEvent.blur(control)

          expect(screen.getByTestId('type-error')).not.toBe(null)
          expect(screen.queryByTestId('required-error')).toBe(null)

          await fireEvent.focus(control)
          await change(control, '')

          expect(screen.queryByTestId('type-error')).toBe(null)
          expect(screen.getByTestId('required-error')).not.toBe(null)
        })

        it('clears valueMissing on change but defers other native errors like typeMismatch until blur when both are active', async () => {
          await render(() =>
            h(Field.Root, { validationMode: 'onBlur' }, () => [
              h(Field.Control, { type: 'email', required: true, 'data-testid': 'control' }),
              h(Field.Error, { 'data-testid': 'error' }),
            ]),
          )

          const control = screen.getByTestId('control')

          await fireEvent.focus(control)
          await fireEvent.blur(control)
          expect(control).not.toHaveAttribute('aria-invalid', 'true')
          expect(screen.queryByTestId('error')).toBe(null)

          await fireEvent.focus(control)
          await change(control, 'a')
          await change(control, '')
          await fireEvent.blur(control)

          expect(control).toHaveAttribute('aria-invalid', 'true')
          expect(screen.getByTestId('error')).not.toBe(null)

          await fireEvent.focus(control)
          await change(control, 't')

          // The field becomes temporarily valid because only 'valueMissing' is checked for immediate clearing.
          // Other errors like 'typeMismatch' are deferred to the next blur/submit.
          expect(control).not.toHaveAttribute('aria-invalid', 'true')
          expect(screen.queryByTestId('error')).toBe(null)

          await fireEvent.blur(control)

          expect(control).toHaveAttribute('aria-invalid', 'true')
          expect(screen.getByTestId('error')).not.toBe(null)
          expect(screen.getByTestId('error').textContent).not.toBe('')

          await fireEvent.focus(control)
          await change(control, 'test@example.com')

          expect(control).not.toHaveAttribute('aria-invalid', 'true')
          expect(screen.queryByTestId('error')).toBe(null)

          await fireEvent.blur(control)

          expect(control).not.toHaveAttribute('aria-invalid', 'true')
          expect(screen.queryByTestId('error')).toBe(null)
        })
      })

      describe('computed validity state', () => {
        it('should not mark field as invalid for valueMissing if not dirty', async () => {
          await render(() =>
            h(Field.Root, { validationMode: 'onBlur' }, () =>
              h(Field.Control, { 'data-testid': 'control', required: true }),
            ),
          )

          const control = screen.getByTestId('control')

          await fireEvent.focus(control)
          await fireEvent.blur(control)

          expect(control).not.toHaveAttribute('data-invalid')
          expect(control).not.toHaveAttribute('aria-invalid')
        })

        it('should mark field as invalid for valueMissing if dirty', async () => {
          await render(() =>
            h(Field.Root, { validationMode: 'onBlur' }, () =>
              h(Field.Control, { 'data-testid': 'control', required: true }),
            ),
          )

          const control = screen.getByTestId('control')

          // Mark as touched and dirtied
          await fireEvent.focus(control)
          await change(control, 'a')
          await change(control, '')
          await fireEvent.blur(control)

          // valueMissing is true, and markedDirtyRef is true, so valid should be false
          expect(control).toHaveAttribute('data-invalid', '')
          expect(control).toHaveAttribute('aria-invalid', 'true')
        })

        it('should mark field as invalid for other errors (e.g., typeMismatch) even if not dirty', async () => {
          await render(() =>
            h(Field.Root, { validationMode: 'onBlur' }, () =>
              h(Field.Control, {
                'data-testid': 'control',
                type: 'email',
                defaultValue: 'not_an_email@',
              }),
            ),
          )

          const control = screen.getByTestId('control')

          // Mark as touched but not dirty
          await fireEvent.focus(control)
          await fireEvent.blur(control)

          // typeMismatch is true, so valid should be false regardless of dirty state
          expect(control).toHaveAttribute('data-invalid', '')
          expect(control).toHaveAttribute('aria-invalid', 'true')
        })
      })
    })
  })

  describe('prop: validateDebounceTime', () => {
    // The shared renderer waits on a real timer, so fake timers are installed after mounting.
    async function renderFakeTimers(factory: () => any) {
      const result = await render(factory)
      vi.useFakeTimers()
      return result
    }
    const tick = async (ms: number) => {
      vi.advanceTimersByTime(ms)
      await flush()
    }

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should debounce validation', async () => {
      await renderFakeTimers(() =>
        h(
          Field.Root,
          {
            validationDebounceTime: 100,
            validationMode: 'onChange',
            validate: (value: unknown) => {
              const str = value as string
              return str.length < 3 ? 'error' : null
            },
          },
          () => [h(Field.Control), h(Field.Error)],
        ),
      )

      const control = screen.getByRole<HTMLInputElement>('textbox')
      const message = screen.queryByText('error')

      expect(message).toBe(null)

      await change(control, 't')

      expect(control).not.toHaveAttribute('aria-invalid')

      await tick(99)

      await change(control, 'te')

      await tick(99)

      expect(control).not.toHaveAttribute('aria-invalid')

      await tick(1)

      expect(control).toHaveAttribute('aria-invalid', 'true')
      expect(screen.queryByText('error')).not.toBe(null)
    })

    // Not ported: Checkbox
    it.skip('should debounce validation for field-aware controls', () => {})

    // Not ported: RadioGroup, Radio
    it.skip('should debounce validation for radio groups', () => {})

    it('drops a pending debounced validation when the control unmounts', async () => {
      const validate = vi.fn(() => 'error')

      const App = defineComponent({
        setup() {
          const mounted = ref(true)
          return () =>
            h('div', [
              h(
                Field.Root,
                {
                  'data-testid': 'root',
                  validationDebounceTime: 100,
                  validationMode: 'onChange',
                  validate,
                },
                () => [
                  mounted.value && h(Field.Control, { 'data-testid': 'control' }),
                  h(Field.Error, { 'data-testid': 'error' }),
                ],
              ),
              h('button', { type: 'button', onClick: () => (mounted.value = false) }, 'unmount'),
            ])
        },
      })

      await renderFakeTimers(() => h(App))

      await change(screen.getByTestId('control'), 'abc')

      await tick(99)

      await fireEvent.click(screen.getByText('unmount'))

      await tick(100)

      expect(validate).not.toHaveBeenCalled()
      expect(screen.queryByTestId('error')).toBe(null)
      expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid')
    })

    it('ignores async validation results superseded during debounce', async () => {
      const resolvers: Record<string, (value: string | null) => void> = {}
      const validate = vi.fn((value: unknown) => {
        return new Promise<string | null>((resolve) => {
          resolvers[value as string] = resolve
        })
      })

      await renderFakeTimers(() =>
        h(Field.Root, { validationDebounceTime: 100, validationMode: 'onChange', validate }, () => [
          h(Field.Control),
          h(Field.Error),
        ]),
      )

      const control = screen.getByRole<HTMLInputElement>('textbox')

      await change(control, 'old')
      await tick(100)

      expect(validate.mock.lastCall?.[0]).toBe('old')

      await change(control, 'new')

      await act(async () => {
        resolvers.old('old error')
        await flushMicrotasks()
      })

      expect(screen.queryByText('old error')).toBe(null)
      expect(control).not.toHaveAttribute('aria-invalid')

      await tick(100)

      await act(async () => {
        resolvers.new(null)
        await flushMicrotasks()
      })

      expect(validate.mock.lastCall?.[0]).toBe('new')
      expect(screen.queryByText('old error')).toBe(null)
      expect(control).not.toHaveAttribute('aria-invalid')
    })

    it('drops an in-flight async validation when the control unmounts', async () => {
      let resolveValidate: ((value: string | null) => void) | undefined
      const validate = vi.fn(
        () =>
          new Promise<string | null>((resolve) => {
            resolveValidate = resolve
          }),
      )

      const App = defineComponent({
        setup() {
          const mounted = ref(true)
          return () =>
            h('div', [
              h(Field.Root, { 'data-testid': 'root', validationMode: 'onChange', validate }, () => [
                mounted.value && h(Field.Control, { 'data-testid': 'control' }),
                h(Field.Error, { 'data-testid': 'error' }),
              ]),
              h('button', { type: 'button', onClick: () => (mounted.value = false) }, 'unmount'),
            ])
        },
      })

      await render(() => h(App))

      await change(screen.getByTestId('control'), 'abc')
      expect(validate).toHaveBeenCalledTimes(1)

      await fireEvent.click(screen.getByText('unmount'))

      await act(async () => {
        resolveValidate?.('error')
        await flushMicrotasks()
      })

      expect(screen.queryByTestId('error')).toBe(null)
      expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid')
    })

    it('keeps the published error when async validation rejects', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      let commit: ((value: unknown) => Promise<void>) | undefined

      const ReadCommit = defineComponent({
        setup() {
          commit = (useFieldContext(false) as any).validation.commit
          return () => null
        },
      })

      let calls = 0
      const validate = async () => {
        calls += 1
        if (calls === 2) {
          throw new Error('network')
        }
        return 'Username is taken'
      }

      await render(() =>
        h(Form, { onSubmit }, () => [
          h(Field.Root, { name: 'username', validationMode: 'onBlur', validate }, () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Error, { 'data-testid': 'error' }),
            h(ReadCommit),
          ]),
          h('button', { type: 'submit' }, 'submit'),
        ]),
      )

      const control = screen.getByTestId('control')

      await fireEvent.focus(control)
      await change(control, 'taken')
      await fireEvent.blur(control)
      await flushMicrotasks()

      expect(screen.getByTestId('error')).toHaveTextContent('Username is taken')

      await expect(commit?.('taken')).rejects.toThrow('network')

      expect(screen.getByTestId('error')).toHaveTextContent('Username is taken')
      expect(control).toHaveAttribute('aria-invalid', 'true')

      await submit()
      await flushMicrotasks()

      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('drops a pending validation when another field-aware control takes ownership', async () => {
      const validate = vi.fn(() => 'error')

      const App = defineComponent({
        setup() {
          const showSwitch = ref(false)
          return () =>
            h('div', [
              h(
                Field.Root,
                {
                  'data-testid': 'root',
                  validationDebounceTime: 100,
                  validationMode: 'onChange',
                  validate,
                },
                () => [
                  h(Field.Control, { 'data-testid': 'control' }),
                  showSwitch.value && h(Switch.Root),
                  h(Field.Error, { 'data-testid': 'error' }),
                ],
              ),
              h(
                'button',
                { type: 'button', onClick: () => (showSwitch.value = true) },
                'add switch',
              ),
            ])
        },
      })

      await renderFakeTimers(() => h(App))

      await change(screen.getByTestId('control'), 'abc')

      await tick(99)

      await fireEvent.click(screen.getByText('add switch'))

      await tick(100)

      expect(validate).not.toHaveBeenCalled()
      expect(screen.queryByTestId('error')).toBe(null)
      expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid')
    })

    it('keeps a pending debounce armed across the first registration', async () => {
      const validate = vi.fn(() => 'error')

      await renderFakeTimers(() =>
        h(
          Field.Root,
          {
            'data-testid': 'root',
            validationDebounceTime: 100,
            validationMode: 'onChange',
            validate,
          },
          () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ],
        ),
      )

      await change(screen.getByTestId('control'), 'abc')

      await tick(100)

      expect(validate).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('error')).toHaveTextContent('error')
    })
  })

  describe('custom validity ownership', () => {
    it('keeps a message set outside the field when submitting', async () => {
      const onFormSubmit = vi.fn()

      await render(() =>
        h(Form, { onFormSubmit }, () => [
          h(Field.Root, { name: 'external' }, () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ]),
          h('button', { type: 'submit' }, 'submit'),
        ]),
      )

      const control = screen.getByTestId<HTMLInputElement>('control')
      control.setCustomValidity('external error')

      await submit()

      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(control.validationMessage).toBe('external error')
      expect(screen.getByTestId('error')).toHaveTextContent('external error')
    })

    it('keeps a message set outside the field when validating on change', async () => {
      await render(() =>
        h(Field.Root, { validationMode: 'onChange' }, () => [
          h(Field.Control, { 'data-testid': 'control' }),
          h(Field.Error, { 'data-testid': 'error' }),
        ]),
      )

      const control = screen.getByTestId<HTMLInputElement>('control')
      control.setCustomValidity('external error')

      await change(control, 'abc')

      expect(control.validationMessage).toBe('external error')
      expect(control).toHaveAttribute('data-invalid', '')
      expect(screen.getByTestId('error')).toHaveTextContent('external error')
    })

    it('keeps a message set outside the field when revalidating on change', async () => {
      await render(() =>
        h(Field.Root, { validationMode: 'onBlur' }, () => [
          h(Field.Control, { 'data-testid': 'control', required: true }),
          h(Field.Error, { 'data-testid': 'error' }),
        ]),
      )

      const control = screen.getByTestId<HTMLInputElement>('control')

      await fireEvent.focus(control)
      await change(control, 'a')
      await change(control, '')
      await fireEvent.blur(control)
      expect(control).toHaveAttribute('data-invalid', '')

      control.setCustomValidity('external error')
      await change(control, 'abc')

      expect(control.validationMessage).toBe('external error')
      expect(control).toHaveAttribute('data-invalid', '')
      expect(screen.getByTestId('error')).toHaveTextContent('external error')
    })

    it('keeps other native errors deferred while a message set outside the field survives', async () => {
      const handleValidity = vi.fn()
      await render(() =>
        h(Field.Root, { name: 'field', validationMode: 'onBlur' }, () => [
          h(Field.Control, { type: 'email', required: true }),
          h(
            Field.Error,
            { match: 'typeMismatch', 'data-testid': 'type-mismatch' },
            () => 'invalid email',
          ),
          h(Field.Validity, null, handleValidity),
        ]),
      )

      const control = screen.getByRole<HTMLInputElement>('textbox')

      await fireEvent.focus(control)
      await change(control, 'a')
      await change(control, '')
      await fireEvent.blur(control)
      expect(control).toHaveAttribute('data-invalid', '')

      control.setCustomValidity('external error')
      await change(control, 'abc')

      expect(screen.queryByTestId('type-mismatch')).toBe(null)
      expect(handleValidity.mock.lastCall?.[0].validity.typeMismatch).toBe(false)
      expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(true)
      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(false)
      expect(handleValidity.mock.lastCall?.[0].errors).toEqual(['external error'])
    })

    it('clears the message it set itself', async () => {
      await render(() =>
        h(
          Field.Root,
          {
            validationMode: 'onChange',
            validate: (value: unknown) => (value === 'bad' ? 'custom error\r\nmore' : null),
          },
          () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ],
        ),
      )

      const control = screen.getByTestId<HTMLInputElement>('control')

      await change(control, 'bad')

      expect(control.validationMessage).toBe('custom error\nmore')

      await change(control, 'good')

      expect(control.validationMessage).toBe('')
      expect(screen.queryByTestId('error')).toBe(null)
    })

    it('restores a message its own one displaced', async () => {
      await render(() =>
        h(
          Field.Root,
          {
            validationMode: 'onChange',
            validate: (value: unknown) => (value === 'bad' ? 'custom error' : null),
          },
          () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ],
        ),
      )

      const control = screen.getByTestId<HTMLInputElement>('control')
      control.setCustomValidity('external error')

      await change(control, 'bad')

      expect(control.validationMessage).toBe('custom error')

      await change(control, 'good')

      expect(control.validationMessage).toBe('external error')
      expect(screen.getByTestId('error')).toHaveTextContent('external error')
    })

    it('does not restore a message that was withdrawn while its own one was installed', async () => {
      await render(() =>
        h(
          Field.Root,
          {
            validationMode: 'onChange',
            validate: (value: unknown) => (value === 'bad' ? 'custom error' : null),
          },
          () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ],
        ),
      )

      const control = screen.getByTestId<HTMLInputElement>('control')
      control.setCustomValidity('external error')

      await change(control, 'bad')

      expect(control.validationMessage).toBe('custom error')

      control.setCustomValidity('')

      await change(control, 'good')

      expect(control.validationMessage).toBe('')
      expect(screen.queryByTestId('error')).toBe(null)
    })

    it('clears its own message on an input that became disabled', async () => {
      const App = defineComponent({
        setup() {
          const actionsRef = ref<{ validate(): unknown } | null>(null)
          const disabled = ref(false)
          const failing = ref(true)

          return () =>
            h('div', [
              h(
                Field.Root,
                {
                  ref: actionsRef,
                  validate: () => (failing.value ? 'custom error' : null),
                },
                () => h(Field.Control, { 'data-testid': 'control', disabled: disabled.value }),
              ),
              h(
                'button',
                { type: 'button', onClick: () => actionsRef.value?.validate() },
                'validate',
              ),
              h(
                'button',
                { type: 'button', onClick: () => (disabled.value = !disabled.value) },
                'toggle disabled',
              ),
              h('button', { type: 'button', onClick: () => (failing.value = false) }, 'pass'),
            ])
        },
      })

      await render(() => h(App))

      const control = screen.getByTestId<HTMLInputElement>('control')

      await fireEvent.click(screen.getByText('validate'))

      expect(control.validationMessage).toBe('custom error')

      await fireEvent.click(screen.getByText('toggle disabled'))
      await fireEvent.click(screen.getByText('pass'))
      await fireEvent.click(screen.getByText('validate'))
      await fireEvent.click(screen.getByText('toggle disabled'))

      expect(control.validationMessage).toBe('')
    })

    it('does not adopt a native message as the message it displaced', async () => {
      await render(() =>
        h(
          Field.Root,
          {
            validationMode: 'onChange',
            validate: (value: unknown) => (value === 'bad' ? 'custom error' : null),
          },
          () => h(Field.Control, { 'data-testid': 'control', type: 'email' }),
        ),
      )

      const control = screen.getByTestId<HTMLInputElement>('control')

      await change(control, 'bad')
      expect(control.validationMessage).toBe('custom error')

      await change(control, 'a@b.co')

      expect(control.validity.customError).toBe(false)
      expect(control.validationMessage).toBe('')
    })

    // Not ported: RadioGroup, Radio
    it.skip('keeps a message set outside the field on another input of the same field', () => {})

    it.skipIf(isJSDOM)(
      'ignores a message set outside the field on a control barred from validation',
      async () => {
        const onFormSubmit = vi.fn()

        await render(() =>
          h(Form, { onFormSubmit }, () => [
            h(Field.Root, { name: 'field', validationMode: 'onChange' }, () => [
              h(Field.Control, { 'data-testid': 'control', readOnly: true }),
              h(Field.Error, { 'data-testid': 'error' }),
            ]),
            h('button', { type: 'submit' }, 'submit'),
          ]),
        )

        const control = screen.getByTestId<HTMLInputElement>('control')
        expect(control.willValidate).toBe(false)
        control.setCustomValidity('external error')

        await change(control, 'abc')

        expect(control).not.toHaveAttribute('data-invalid')
        expect(screen.queryByTestId('error')).toBe(null)

        await submit()

        expect(onFormSubmit).toHaveBeenCalledTimes(1)
      },
    )

    it.skipIf(isJSDOM)('does not write its own message to a barred control', async () => {
      const App = defineComponent({
        setup() {
          const readOnly = ref(true)
          return () =>
            h('div', [
              h(Field.Root, { validationMode: 'onChange', validate: () => 'custom error' }, () => [
                h(Field.Control, { 'data-testid': 'control', readOnly: readOnly.value }),
                h(Field.Error, { 'data-testid': 'error' }),
              ]),
              h(
                'button',
                { type: 'button', onClick: () => (readOnly.value = false) },
                'make editable',
              ),
            ])
        },
      })

      await render(() => h(App))

      const control = screen.getByTestId<HTMLInputElement>('control')
      control.setCustomValidity('external error')

      await change(control, 'abc')

      expect(screen.getByTestId('error')).toHaveTextContent('custom error')

      await fireEvent.click(screen.getByText('make editable'))

      expect(control.validationMessage).toBe('external error')
    })
  })

  describe('style hooks', () => {
    describe('touched', () => {
      it('should apply [data-touched] style hook to all components when touched', async () => {
        await render(() =>
          h(Field.Root, { 'data-testid': 'root' }, () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Label, { 'data-testid': 'label' }),
            h(Field.Description, { 'data-testid': 'description' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ]),
        )

        const root = screen.getByTestId('root')
        const control = screen.getByTestId('control')
        const label = screen.getByTestId('label')
        const description = screen.getByTestId('description')
        const error = screen.queryByTestId('error')

        expect(root).not.toHaveAttribute('data-touched')
        expect(control).not.toHaveAttribute('data-touched')
        expect(label).not.toHaveAttribute('data-touched')
        expect(description).not.toHaveAttribute('data-touched')
        expect(error).toBe(null)

        await fireEvent.focus(control)
        await fireEvent.blur(control)

        expect(root).toHaveAttribute('data-touched', '')
        expect(control).toHaveAttribute('data-touched', '')
        expect(label).toHaveAttribute('data-touched', '')
        expect(description).toHaveAttribute('data-touched', '')
        expect(error).toBe(null)
      })
    })

    describe('dirty', () => {
      it('should apply [data-dirty] style hook to all components when dirty', async () => {
        await render(() =>
          h(Field.Root, { 'data-testid': 'root' }, () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Label, { 'data-testid': 'label' }),
            h(Field.Description, { 'data-testid': 'description' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ]),
        )

        const root = screen.getByTestId('root')
        const control = screen.getByTestId('control')
        const label = screen.getByTestId('label')
        const description = screen.getByTestId('description')

        expect(root).not.toHaveAttribute('data-dirty')
        expect(control).not.toHaveAttribute('data-dirty')
        expect(label).not.toHaveAttribute('data-dirty')
        expect(description).not.toHaveAttribute('data-dirty')

        await change(control, 'value')

        expect(root).toHaveAttribute('data-dirty', '')
        expect(control).toHaveAttribute('data-dirty', '')
        expect(label).toHaveAttribute('data-dirty', '')
        expect(description).toHaveAttribute('data-dirty', '')

        await change(control, '')

        expect(root).not.toHaveAttribute('data-dirty')
        expect(control).not.toHaveAttribute('data-dirty')
        expect(label).not.toHaveAttribute('data-dirty')
        expect(description).not.toHaveAttribute('data-dirty')
      })

      // Not ported: NumberField
      it.skip('should clear [data-dirty] when a null-valued control returns to its empty initial value', () => {})

      // Not ported: Select
      it.skip('should clear [data-dirty] when a Select returns to its null initial value', () => {})

      // Not ported: RadioGroup, Radio
      it.skip('keeps [data-dirty] on a RadioGroup when returning to the first picked value', () => {})
    })

    describe('control remount', () => {
      // Not ported: NumberField
      it.skip('clears dirty after an empty text control returns to empty following a null-valued control', () => {})

      it('keeps the original baseline when a controlled control remounts', async () => {
        const App = defineComponent({
          setup() {
            const value = ref('a')
            const mounted = ref(true)
            return () =>
              h('div', [
                h(Field.Root, { 'data-testid': 'root' }, () =>
                  mounted.value
                    ? h(Field.Control, {
                        'data-testid': 'control',
                        value: value.value,
                        onValueChange: (next: string) => (value.value = next),
                      })
                    : null,
                ),
                h(
                  'button',
                  { type: 'button', onClick: () => (mounted.value = !mounted.value) },
                  'toggle',
                ),
              ])
          },
        })

        await render(() => h(App))
        const root = screen.getByTestId('root')

        await change(screen.getByTestId('control'), 'b')
        await waitFor(() => {
          expect(root).toHaveAttribute('data-dirty', '')
        })

        await fireEvent.click(screen.getByText('toggle'))
        await fireEvent.click(screen.getByText('toggle'))

        expect(root).toHaveAttribute('data-dirty', '')

        await change(screen.getByTestId('control'), 'a')
        await waitFor(() => {
          expect(root).not.toHaveAttribute('data-dirty')
        })
      })

      it('keeps the field baseline when the control is swapped', async () => {
        await render(() =>
          h(SwappableField, {
            'data-testid': 'root',
            firstControl: () => h(Field.Control, { key: 'a', defaultValue: 'a' }),
            secondControl: () =>
              h(Field.Control, { key: 'b', 'data-testid': 'control', defaultValue: 'x' }),
          }),
        )
        const root = screen.getByTestId('root')

        await fireEvent.click(screen.getByText('swap'))
        const control = screen.getByTestId('control')

        await change(control, 'y')
        await waitFor(() => {
          expect(root).toHaveAttribute('data-dirty', '')
        })

        // The baseline is still the field's original value, not the swapped-in control's default.
        await change(control, 'a')
        await waitFor(() => {
          expect(root).not.toHaveAttribute('data-dirty')
        })
      })

      // Not ported: NumberField
      it.skip('captures the baseline only once in StrictMode', () => {})
    })

    describe('filled', () => {
      it('should apply [data-filled] style hook to all components when filled', async () => {
        await render(() =>
          h(Field.Root, { 'data-testid': 'root' }, () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Label, { 'data-testid': 'label' }),
            h(Field.Description, { 'data-testid': 'description' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ]),
        )

        const root = screen.getByTestId('root')
        const control = screen.getByTestId('control')
        const label = screen.getByTestId('label')
        const description = screen.getByTestId('description')

        expect(root).not.toHaveAttribute('data-filled')
        expect(control).not.toHaveAttribute('data-filled')
        expect(label).not.toHaveAttribute('data-filled')
        expect(description).not.toHaveAttribute('data-filled')

        await change(control, 'value')

        expect(root).toHaveAttribute('data-filled', '')
        expect(control).toHaveAttribute('data-filled', '')
        expect(label).toHaveAttribute('data-filled', '')
        expect(description).toHaveAttribute('data-filled', '')

        await change(control, '')

        expect(root).not.toHaveAttribute('data-filled')
        expect(control).not.toHaveAttribute('data-filled')
        expect(label).not.toHaveAttribute('data-filled')
        expect(description).not.toHaveAttribute('data-filled')
      })

      it('changes [data-filled] when the value is changed externally', async () => {
        const App = defineComponent({
          setup() {
            const value = ref('')
            return () =>
              h('div', [
                h(Field.Root, null, () =>
                  h(Field.Control, {
                    value: value.value,
                    onInput: (event: Event) =>
                      (value.value = (event.target as HTMLInputElement).value),
                  }),
                ),
                h('button', { onClick: () => (value.value = 'test') }, 'change'),
                h('button', { onClick: () => (value.value = '') }, 'reset'),
              ])
          },
        })

        const { user } = await render(() => h(App))

        expect(screen.getByRole('textbox')).not.toHaveAttribute('data-filled', '')

        await user.click(screen.getByRole('button', { name: 'change' }))
        expect(screen.getByRole('textbox')).toHaveAttribute('data-filled', '')

        await user.click(screen.getByRole('button', { name: 'reset' }))
        expect(screen.getByRole('textbox')).not.toHaveAttribute('data-filled', '')
      })
    })

    describe('focused', () => {
      it('should apply [data-focused] style hook to all components when focused', async () => {
        await render(() =>
          h(Field.Root, { 'data-testid': 'root' }, () => [
            h(Field.Control, { 'data-testid': 'control' }),
            h(Field.Label, { 'data-testid': 'label' }),
            h(Field.Description, { 'data-testid': 'description' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ]),
        )

        const root = screen.getByTestId('root')
        const control = screen.getByTestId('control')
        const label = screen.getByTestId('label')
        const description = screen.getByTestId('description')

        expect(root).not.toHaveAttribute('data-focused')
        expect(control).not.toHaveAttribute('data-focused')
        expect(label).not.toHaveAttribute('data-focused')
        expect(description).not.toHaveAttribute('data-focused')

        await fireEvent.focus(control)

        expect(root).toHaveAttribute('data-focused', '')
        expect(control).toHaveAttribute('data-focused', '')
        expect(label).toHaveAttribute('data-focused', '')
        expect(description).toHaveAttribute('data-focused', '')

        await fireEvent.blur(control)

        expect(root).not.toHaveAttribute('data-focused')
        expect(control).not.toHaveAttribute('data-focused')
        expect(label).not.toHaveAttribute('data-focused')
        expect(description).not.toHaveAttribute('data-focused')
      })
    })
  })

  describe('defaultValue behavior', () => {
    it('should not reset to defaultValue when input value is programmatically changed and then focused', async () => {
      let instance: any = null

      await render(() =>
        h(Field.Root, null, () =>
          h(Field.Control, {
            ref: (value: unknown) => {
              instance = value
            },
            defaultValue: 'foo',
            'data-testid': 'input',
          }),
        ),
      )

      const input = screen.getByTestId('input') as HTMLInputElement

      expect(input.value).toBe('foo')

      if (instance?.inputRef.current) {
        instance.inputRef.current.value = ''
      }

      expect(input.value).toBe('')

      await fireEvent.focus(input)

      expect(input.value).toBe('')
    })

    it('should not reset to defaultValue when input value is programmatically changed to non-empty value and then focused', async () => {
      let instance: any = null

      await render(() =>
        h(Field.Root, null, () =>
          h(Field.Control, {
            ref: (value: unknown) => {
              instance = value
            },
            defaultValue: 'foo',
            'data-testid': 'input',
          }),
        ),
      )

      const input = screen.getByTestId('input') as HTMLInputElement

      expect(input.value).toBe('foo')

      if (instance?.inputRef.current) {
        instance.inputRef.current.value = 'abc'
      }

      expect(input.value).toBe('abc')

      await fireEvent.focus(input)

      expect(input.value).toBe('abc')
    })
  })

  describe('prop: dirty', () => {
    it('controls the dirty state', async () => {
      await render(() =>
        h(Field.Root, { 'data-testid': 'root', dirty: true }, () => [
          h(Field.Control, { 'data-testid': 'control' }),
          h(Field.Label, { 'data-testid': 'label' }),
          h(Field.Description, { 'data-testid': 'description' }),
          h(Field.Error, { 'data-testid': 'error' }),
        ]),
      )

      ;['root', 'control', 'label', 'description'].forEach((part) => {
        expect(screen.getByTestId(part)).toHaveAttribute('data-dirty')
      })
    })

    it('uses the controlled dirty state for required validation', async () => {
      await render(() =>
        h(Field.Root, { dirty: true, validationMode: 'onBlur' }, () => [
          h(Field.Control, { 'data-testid': 'control', required: true }),
          h(Field.Error, { 'data-testid': 'error' }),
        ]),
      )

      const control = screen.getByTestId('control')

      await fireEvent.focus(control)
      await fireEvent.blur(control)

      expect(control).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByTestId('error')).not.toBe(null)
    })

    it('does not update controlled dirty state from user input', async () => {
      await render(() =>
        h(Field.Root, { 'data-testid': 'root', dirty: false }, () => h(Field.Control)),
      )

      await change(screen.getByRole('textbox'), 'changed')

      expect(screen.getByTestId('root')).not.toHaveAttribute('data-dirty')
    })
  })

  describe('prop: touched', () => {
    it('controls the touched state', async () => {
      await render(() =>
        h(Field.Root, { 'data-testid': 'root', touched: true }, () => [
          h(Field.Control, { 'data-testid': 'control' }),
          h(Field.Label, { 'data-testid': 'label' }),
          h(Field.Description, { 'data-testid': 'description' }),
          h(Field.Error, { 'data-testid': 'error' }),
        ]),
      )

      ;['root', 'control', 'label', 'description'].forEach((part) => {
        expect(screen.getByTestId(part)).toHaveAttribute('data-touched')
      })
    })

    it('does not update controlled touched state on blur', async () => {
      await render(() =>
        h(Field.Root, { 'data-testid': 'root', touched: false }, () => h(Field.Control)),
      )

      await fireEvent.focus(screen.getByRole('textbox'))
      await fireEvent.blur(screen.getByRole('textbox'))

      expect(screen.getByTestId('root')).not.toHaveAttribute('data-touched')
    })
  })

  describe('prop: actionsRef', () => {
    it('validates the field when the `validate` method is called', async () => {
      const App = defineComponent({
        setup() {
          const actionsRef = ref<{ validate(): unknown } | null>(null)
          return () =>
            h('div', [
              h(Field.Root, { name: 'username', ref: actionsRef }, () => [
                h(Field.Control, { defaultValue: '', required: true }),
                h(Field.Error, { 'data-testid': 'error' }),
              ]),
              h(
                'button',
                { type: 'button', onClick: () => actionsRef.value?.validate() },
                'validate',
              ),
            ])
        },
      })

      const { user } = await render(() => h(App))

      expect(screen.queryByTestId('error')).toBe(null)

      await user.click(screen.getByText('validate'))

      expect(screen.queryByTestId('error')).not.toBe(null)
    })

    it('validates a logical field without a mounted control', async () => {
      const App = defineComponent({
        setup() {
          const actionsRef = ref<{ validate(): unknown } | null>(null)
          return () =>
            h('div', [
              h(Field.Root, { ref: actionsRef, validate: () => 'Logical field error' }, () =>
                h(Field.Error),
              ),
              h(
                'button',
                { type: 'button', onClick: () => actionsRef.value?.validate() },
                'validate',
              ),
            ])
        },
      })

      const { user } = await render(() => h(App))

      await user.click(screen.getByRole('button', { name: 'validate' }))

      expect(screen.getByText('Logical field error')).toBeVisible()
    })

    it('validates the current control value when the `validate` method is called', async () => {
      const validate = vi.fn((value: unknown) => (value === 'valid' ? null : 'error'))

      const App = defineComponent({
        setup() {
          const actionsRef = ref<{ validate(): unknown } | null>(null)
          return () =>
            h('div', [
              h(Field.Root, { ref: actionsRef, validate }, () => [
                h(Field.Control),
                h(Field.Error, { 'data-testid': 'error' }),
              ]),
              h(
                'button',
                { type: 'button', onClick: () => actionsRef.value?.validate() },
                'validate',
              ),
            ])
        },
      })

      const { user } = await render(() => h(App))
      const control = screen.getByRole('textbox')

      await change(control, 'valid')
      await user.click(screen.getByText('validate'))

      expect(validate.mock.lastCall?.[0]).toBe('valid')
      expect(screen.queryByTestId('error')).toBe(null)
    })
  })
})
