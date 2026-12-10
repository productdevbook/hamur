import { describe, expect, it, vi } from 'vitest'
import { Fragment, defineComponent, h, ref } from 'vue'
import { Switch } from '../../src/switch'
import { Field } from '../../src/field'
import { Form } from '../../src/form'
import { describeConformance } from './describeConformance'
import { act, createFormDataSpy, fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

describe('<Switch.Root />', () => {
  describeConformance(
    (props) => h(Switch.Root, props),
    () => ({
      refInstanceof: window.HTMLSpanElement,
      testRenderPropWith: 'span',
      button: true,
    }),
  )

  // hiddenInputSizeTests
  // Sizes need layout.
  describe.skipIf(isJSDOM)('hidden input size', () => {
    it('grows from zero size to an on-screen 1px box when reported invalid', async () => {
      const { container } = await render(() => h(Switch.Root, { required: true }))

      const input = container.querySelector<HTMLInputElement>('input[aria-hidden]')!
      // Unnamed radios are never missing a value, so fail the way Field validation does.
      input.setCustomValidity('Invalid')
      expect(input.validity.valid).toBe(false)
      expect(getRect(input)).toEqual({ top: 0, width: 0, height: 0 })

      await act(async () => {
        input.reportValidity()
      })

      expect(getRect(input)).toEqual({ top: 0, width: 1, height: 1 })
    })
  })

  describe('interactions', () => {
    it('tolerates imperative interaction in its ref callback before the hidden input mounts', async () => {
      await render(() =>
        h(Switch.Root, {
          render: (props: any) =>
            h('span', {
              ...props,
              ref: (element: HTMLElement | null) => {
                props.ref(element)
                if (element) {
                  element.focus()
                  element.blur()
                  element.click()
                }
              },
            }),
        }),
      )

      expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
    })

    it('should change its state when clicked', async () => {
      await render(() => h(Switch.Root))
      const switchElement = screen.getByRole('switch')

      expect(switchElement).toHaveAttribute('aria-checked', 'false')

      await act(async () => {
        switchElement.click()
      })

      expect(switchElement).toHaveAttribute('aria-checked', 'true')
    })

    it('should update its state when changed from outside', async () => {
      const Test = defineComponent({
        setup() {
          const checked = ref(false)
          return () =>
            h('div', [
              h('button', { onClick: () => (checked.value = !checked.value) }, 'Toggle'),
              h(Switch.Root, { checked: checked.value }),
              ';',
            ])
        },
      })

      await render(() => h(Test))
      const switchElement = screen.getByRole('switch')
      const button = screen.getByText('Toggle')

      expect(switchElement).toHaveAttribute('aria-checked', 'false')
      await act(async () => {
        button.click()
      })

      expect(switchElement).toHaveAttribute('aria-checked', 'true')

      await act(async () => {
        button.click()
      })

      expect(switchElement).toHaveAttribute('aria-checked', 'false')
    })

    it('should update its state if the underlying input is toggled', async () => {
      await render(() => h(Switch.Root))
      const switchElement = screen.getByRole('switch')
      const internalInput = screen.getByRole('checkbox', { hidden: true })

      await act(async () => {
        internalInput.click()
      })

      expect(switchElement).toHaveAttribute('aria-checked', 'true')
    })

    it('ignores a hidden input click canceled before React handles it', async () => {
      const handleCheckedChange = vi.fn()
      await render(() => h(Switch.Root, { onCheckedChange: handleCheckedChange }))

      const switchElement = screen.getByRole('switch')
      const input = screen.getByRole('checkbox', { hidden: true })
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      event.preventDefault()

      await fireEvent(input, event)

      expect(handleCheckedChange).not.toHaveBeenCalled()
      expect(switchElement).toHaveAttribute('aria-checked', 'false')
    })

    it.each([{ key: 'Enter' }, { key: 'Space' }])(
      'can be activated with $key key',
      async ({ key }) => {
        const { user } = await render(() => h(Switch.Root))

        const switchEl = screen.getByRole('switch')
        expect(switchEl).toHaveAttribute('aria-checked', 'false')

        await user.keyboard('[Tab]')
        expect(switchEl).toHaveFocus()

        await user.keyboard(`[${key}]`)
        expect(switchEl).toHaveAttribute('aria-checked', 'true')
      },
    )
  })

  describe('extra props', () => {
    it('should override the built-in attributes', async () => {
      await render(() => h(Switch.Root, { role: 'checkbox', 'data-testid': 'switch' }))
      expect(screen.getByTestId('switch')).toHaveAttribute('role', 'checkbox')
    })

    it('sets `aria-labelledby` from a sibling label associated with the hidden input', async () => {
      await render(() =>
        h('div', [
          h('label', { for: 'switch-input' }, 'Label'),
          h(Switch.Root, { id: 'switch-input' }),
        ]),
      )

      const label = screen.getByText('Label')
      expect(label.id).not.toBe('')
      expect(screen.getByRole('switch')).toHaveAttribute('aria-labelledby', label.id)
    })

    it('updates fallback `aria-labelledby` when the hidden input id changes', async () => {
      const TestCase = defineComponent({
        setup() {
          const id = ref('switch-input-a')

          return () =>
            h(Fragment, [
              h('label', { for: 'switch-input-a' }, 'Label A'),
              h('label', { for: 'switch-input-b' }, 'Label B'),
              h(Switch.Root, { id: id.value }),
              h(
                'button',
                { type: 'button', onClick: () => (id.value = 'switch-input-b') },
                'Toggle',
              ),
            ])
        },
      })

      await render(() => h(TestCase))

      const switchEl = screen.getByRole('switch')
      const labelA = screen.getByText('Label A')

      expect(labelA.id).not.toBe('')
      expect(switchEl).toHaveAttribute('aria-labelledby', labelA.id)

      await fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))

      const labelB = screen.getByText('Label B')

      await waitFor(() => {
        expect(switchEl).toHaveAttribute('aria-labelledby', labelB.id)
      })
      expect(labelB.id).not.toBe('')
      expect(labelB.id).not.toBe(labelA.id)
    })

    it('prefers `aria-label` over an associated label', async () => {
      await render(() =>
        h(Fragment, [
          h('label', [h(Switch.Root, { 'aria-label': 'Wi-Fi' }), 'Wi-Fi']),
          h(Field.Root, () => [
            h(Field.Label, () => [h(Switch.Root, { 'aria-label': 'Bluetooth' }), 'Bluetooth']),
          ]),
        ]),
      )

      const [nativeLabelled, fieldLabelled] = screen.getAllByRole('switch')
      expect(nativeLabelled).not.toHaveAttribute('aria-labelledby')
      expect(nativeLabelled).toHaveAccessibleName('Wi-Fi')
      expect(fieldLabelled).not.toHaveAttribute('aria-labelledby')
      expect(fieldLabelled).toHaveAccessibleName('Bluetooth')
    })

    it("prefers a render element's `aria-label` over an associated label", async () => {
      await render(() =>
        h(Fragment, [
          h('label', [h(Switch.Root, { render: h('span', { 'aria-label': 'Wi-Fi' }) }), 'Wi-Fi']),
          h(Field.Root, () => [
            h(Field.Label, () => [
              h(Switch.Root, { render: h('span', { 'aria-label': 'Bluetooth' }) }),
              'Bluetooth',
            ]),
          ]),
        ]),
      )

      const [nativeLabelled, fieldLabelled] = screen.getAllByRole('switch')
      expect(nativeLabelled).not.toHaveAttribute('aria-labelledby')
      expect(nativeLabelled).toHaveAccessibleName('Wi-Fi')
      expect(fieldLabelled).not.toHaveAttribute('aria-labelledby')
      expect(fieldLabelled).toHaveAccessibleName('Bluetooth')
    })
  })

  describe('prop: onCheckedChange', () => {
    it('should call onCheckedChange when clicked', async () => {
      const handleChange = vi.fn()
      await render(() => h(Switch.Root, { onCheckedChange: handleChange }))
      const switchElement = screen.getByRole('switch')

      await act(async () => {
        switchElement.click()
      })

      expect(handleChange.mock.calls.length).toBe(1)
      expect(handleChange.mock.calls[0][0]).toBe(true)
    })

    it('should report keyboard modifier event properties when calling onCheckedChange', async () => {
      const handleChange = vi.fn((checked, eventDetails) => eventDetails)
      const { user } = await render(() => h(Switch.Root, { onCheckedChange: handleChange }))
      const switchElement = screen.getByRole('switch')

      await user.keyboard('{Shift>}')
      await user.click(switchElement)
      await user.keyboard('{/Shift}')

      expect(handleChange.mock.calls.length).toBe(1)
      expect(handleChange.mock.results[0]?.value.event.shiftKey).toBe(true)
    })

    it('does not change state when canceled via a root click', async () => {
      const { user } = await render(() =>
        h(Field.Root, () =>
          h(Switch.Root, {
            'data-testid': 'button',
            onCheckedChange: (_: boolean, eventDetails: any) => eventDetails.cancel(),
          }),
        ),
      )

      const switchElement = screen.getByTestId('button')
      const input = screen.getByRole<HTMLInputElement>('checkbox', { hidden: true })

      await user.click(switchElement)

      expect(switchElement).toHaveAttribute('aria-checked', 'false')
      expect(input.checked).toBe(false)
      expect(switchElement).not.toHaveAttribute('data-dirty')
      expect(switchElement).not.toHaveAttribute('data-filled')
    })

    it('does not change state when canceled via a hidden input click', async () => {
      const { user } = await render(() =>
        h(Field.Root, () =>
          h(Switch.Root, {
            'data-testid': 'button',
            onCheckedChange: (_: boolean, eventDetails: any) => eventDetails.cancel(),
          }),
        ),
      )

      const switchElement = screen.getByTestId('button')
      const input = screen.getByRole<HTMLInputElement>('checkbox', { hidden: true })

      await user.click(input)

      expect(switchElement).toHaveAttribute('aria-checked', 'false')
      expect(input.checked).toBe(false)
      expect(switchElement).not.toHaveAttribute('data-dirty')
      expect(switchElement).not.toHaveAttribute('data-filled')
    })
  })

  describe('prop: onClick', () => {
    it('should call onClick when clicked', async () => {
      const handleClick = vi.fn()
      await render(() => h(Switch.Root, { onClick: handleClick }))
      const switchElement = screen.getByRole('switch')

      await act(async () => {
        switchElement.click()
      })

      expect(handleClick.mock.calls.length).toBe(1)
    })

    it.each([false, true])(
      'propagates a single click event to ancestors per user click (nativeButton=%s)',
      async (nativeButton) => {
        const handleParentClick = vi.fn()
        await render(() =>
          h('div', { onClick: handleParentClick }, [
            h(Switch.Root, {
              nativeButton,
              render: nativeButton ? h('button') : undefined,
            }),
          ]),
        )

        await fireEvent.click(screen.getByRole('switch'))

        expect(handleParentClick).toHaveBeenCalledTimes(1)
        expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
      },
    )

    it.each([false, true])(
      'does not propagate to ancestors when stopPropagation() is called (nativeButton=%s)',
      async (nativeButton) => {
        const handleParentClick = vi.fn()
        await render(() =>
          h('div', { onClick: handleParentClick }, [
            h(Switch.Root, {
              nativeButton,
              render: nativeButton ? h('button') : undefined,
              onClick: (event: MouseEvent) => event.stopPropagation(),
            }),
          ]),
        )

        await fireEvent.click(screen.getByRole('switch'))

        expect(handleParentClick).toHaveBeenCalledTimes(0)
        expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
      },
    )
  })

  describe('prop: disabled', () => {
    it('uses aria-disabled instead of HTML disabled', async () => {
      await render(() => h(Switch.Root, { disabled: true }))
      expect(screen.getByRole('switch')).not.toHaveAttribute('disabled')
      expect(screen.getByRole('switch')).toHaveAttribute('aria-disabled', 'true')
    })

    it('should not have the `disabled` attribute when `disabled` is not set', async () => {
      await render(() => h(Switch.Root))
      expect(screen.getByRole('switch')).not.toHaveAttribute('disabled')
    })

    it('should not change its state when clicked', async () => {
      await render(() => h(Switch.Root, { disabled: true }))
      const switchElement = screen.getByRole('switch')

      expect(switchElement).toHaveAttribute('aria-checked', 'false')

      await act(async () => {
        switchElement.click()
      })

      expect(switchElement).toHaveAttribute('aria-checked', 'false')
    })
  })

  describe('prop: readOnly', () => {
    it('should have the `aria-readonly` attribute', async () => {
      await render(() => h(Switch.Root, { readOnly: true }))
      expect(screen.getByRole('switch')).toHaveAttribute('aria-readonly', 'true')
    })

    it('should not have the aria attribute when `readOnly` is not set', async () => {
      await render(() => h(Switch.Root))
      expect(screen.getByRole('switch')).not.toHaveAttribute('aria-readonly')
    })

    it('should not change its state when clicked', async () => {
      await render(() => h(Switch.Root, { readOnly: true }))
      const switchElement = screen.getByRole('switch')

      expect(switchElement).toHaveAttribute('aria-checked', 'false')

      await act(async () => {
        switchElement.click()
      })

      expect(switchElement).toHaveAttribute('aria-checked', 'false')
    })

    it('should not change its state when its label is clicked', async () => {
      await render(() =>
        h('label', { 'data-testid': 'label' }, [h(Switch.Root, { readOnly: true })]),
      )
      const switchElement = screen.getByRole('switch')

      expect(switchElement).toHaveAttribute('aria-checked', 'false')

      const labelElement = screen.getByTestId('label')

      await act(async () => {
        labelElement.click()
      })

      expect(switchElement).toHaveAttribute('aria-checked', 'false')
    })
  })

  describe('prop: required', () => {
    it('should have the `aria-required` attribute', async () => {
      await render(() => h(Switch.Root, { required: true }))
      expect(screen.getByRole('switch')).toHaveAttribute('aria-required', 'true')
    })

    it('should not have the aria attribute when `required` is not set', async () => {
      await render(() => h(Switch.Root))
      expect(screen.getByRole('switch')).not.toHaveAttribute('aria-required')
    })
  })

  describe('prop: inputRef', () => {
    it('should be able to access the native input', async () => {
      // `inputRef` is exposed on the component instance.
      const inputRef = ref<any>(null)
      await render(() => h(Switch.Root, { ref: inputRef }))
      const internalInput = screen.getByRole('checkbox', { hidden: true })

      expect(inputRef.value.inputRef.current).toBe(internalInput)
    })
  })

  it('should place the style hooks on the root and the thumb', async () => {
    const { setProps } = await render(
      (props: Record<string, any>) =>
        h(Switch.Root, props, () => h(Switch.Thumb, { 'data-testid': 'thumb' })),
      { defaultChecked: true, disabled: true, readOnly: true, required: true },
    )

    const switchElement = screen.getByRole('switch')
    const thumb = screen.getByTestId('thumb')

    expect(switchElement).toHaveAttribute('data-checked', '')
    expect(switchElement).toHaveAttribute('data-disabled', '')
    expect(switchElement).toHaveAttribute('data-readonly', '')
    expect(switchElement).toHaveAttribute('data-required', '')

    expect(thumb).toHaveAttribute('data-checked', '')
    expect(thumb).toHaveAttribute('data-disabled', '')
    expect(thumb).toHaveAttribute('data-readonly', '')
    expect(thumb).toHaveAttribute('data-required', '')

    await setProps({ disabled: false, readOnly: false })
    await fireEvent.click(switchElement)

    expect(switchElement).toHaveAttribute('data-unchecked', '')
    expect(switchElement).not.toHaveAttribute('data-checked')

    expect(thumb).toHaveAttribute('data-unchecked', '')
    expect(thumb).not.toHaveAttribute('data-checked')
  })

  it('should set the name attribute only on the input', async () => {
    await render(() => h(Switch.Root, { name: 'switch-name' }))

    const switchElement = screen.getByRole('switch')
    const input = screen.getByRole('checkbox', { hidden: true })

    expect(input).toHaveAttribute('name', 'switch-name')
    expect(switchElement).not.toHaveAttribute('name')
  })

  it('should not set the value attribute by default', async () => {
    await render(() => h(Switch.Root))

    const input = screen.getByRole('checkbox', { hidden: true })

    expect(input).not.toHaveAttribute('value')
  })

  it('should set the value attribute only on the input', async () => {
    await render(() => h(Switch.Root, { value: '1' }))

    const switchElement = screen.getByRole('switch')
    const input = screen.getByRole('checkbox', { hidden: true })

    expect(input).toHaveAttribute('value', '1')
    expect(switchElement).not.toHaveAttribute('value')
  })

  describe('with native <label>', () => {
    it('should toggle the switch when a wrapping <label> is clicked', async () => {
      const { user } = await render(() =>
        h('label', { 'data-testid': 'label' }, [h(Switch.Root), 'Toggle']),
      )

      const switchElement = screen.getByRole('switch')
      expect(switchElement).toHaveAttribute('aria-checked', 'false')

      await user.click(screen.getByTestId('label'))
      expect(switchElement).toHaveAttribute('aria-checked', 'true')
    })

    it('should toggle the switch when a explicitly linked <label> is clicked', async () => {
      const { user } = await render(() =>
        h('div', [
          h('label', { 'data-testid': 'label', for: 'mySwitch' }, 'Toggle'),

          h(Switch.Root, { id: 'mySwitch' }),
        ]),
      )

      const switchElement = screen.getByRole('switch')
      expect(switchElement).toHaveAttribute('aria-checked', 'false')

      await user.click(screen.getByTestId('label'))
      expect(switchElement).toHaveAttribute('aria-checked', 'true')
    })

    it('should associate `id` with the native button when `nativeButton=true`', async () => {
      const { user } = await render(() =>
        h('div', [
          h('label', { 'data-testid': 'label', for: 'mySwitch' }, 'Toggle'),

          h(Switch.Root, { id: 'mySwitch', nativeButton: true, render: h('button') }),
        ]),
      )

      const switchElement = screen.getByRole('switch')
      expect(switchElement).toHaveAttribute('id', 'mySwitch')

      const hiddenInput = screen.getByRole('checkbox', { hidden: true })
      expect(hiddenInput).not.toHaveAttribute('id', 'mySwitch')

      expect(switchElement).toHaveAttribute('aria-checked', 'false')
      await user.click(screen.getByTestId('label'))
      expect(switchElement).toHaveAttribute('aria-checked', 'true')
    })
  })

  describe('Form', () => {
    it.skipIf(isJSDOM)(
      'preserves Field validation props through canceled changes, submit, and reset',
      async () => {
        let cancelChanges = true
        const submitSpy = vi.fn((event: SubmitEvent) => {
          event.preventDefault()
        })
        const { user } = await render(() =>
          h(Form, { onSubmit: submitSpy }, () => [
            h(Field.Root, { name: 'notifications' }, () => [
              h(Switch.Root, {
                required: true,
                'aria-describedby': 'external-description',
                onCheckedChange: (_: boolean, details: any) => {
                  if (cancelChanges) {
                    details.cancel()
                  }
                },
              }),
              h(Field.Description, { 'data-testid': 'description' }, () => 'Choose a setting'),
              h(Field.Error, { match: 'valueMissing', 'data-testid': 'error' }, () => 'required'),
            ]),
            h('button', { type: 'submit' }, 'Submit'),
            h('button', { type: 'reset' }, 'Reset'),
          ]),
        )

        const switchElement = screen.getByRole('switch')
        const description = screen.getByTestId('description')
        expect(switchElement).toHaveAttribute(
          'aria-describedby',
          `external-description ${description.id}`,
        )

        await user.click(switchElement)
        expect(switchElement).toHaveAttribute('aria-checked', 'false')

        await user.click(screen.getByRole('button', { name: 'Submit' }))
        expect(submitSpy).not.toHaveBeenCalled()
        expect(switchElement).toHaveAttribute('aria-invalid', 'true')
        expect(screen.getByTestId('error')).toHaveTextContent('required')

        cancelChanges = false
        await user.click(switchElement)
        expect(switchElement).toHaveAttribute('aria-checked', 'true')
        expect(switchElement).not.toHaveAttribute('aria-invalid')
        await user.click(screen.getByRole('button', { name: 'Submit' }))
        expect(submitSpy).toHaveBeenCalledTimes(1)

        await user.click(screen.getByRole('button', { name: 'Reset' }))
        // Switch state is managed by the component, so a native form reset does not change it.
        expect(switchElement).toHaveAttribute('aria-checked', 'true')
        expect(switchElement).not.toHaveAttribute('aria-invalid')
        expect(switchElement).toHaveAttribute(
          'aria-describedby',
          `external-description ${description.id}`,
        )
      },
    )

    // FormData is not available in JSDOM
    it.skipIf(isJSDOM)(
      'should include the switch value in form submission, matching native checkbox behavior',
      async () => {
        const submitSpy = createFormDataSpy('test-switch')

        const { user } = await render(() =>
          h(Form, { onSubmit: submitSpy }, () => [
            h(Field.Root, { name: 'test-switch' }, () => h(Switch.Root)),
            h('button', { type: 'submit' }, 'Submit'),
          ]),
        )

        const switchElement = screen.getByRole('switch')
        const submitButton = screen.getByRole('button')!

        await user.click(submitButton)

        expect(submitSpy.mock.calls.length).toBe(1)
        expect(submitSpy.mock.results.at(-1)?.value).toBe(null)

        await user.click(switchElement)
        await user.click(submitButton)

        expect(submitSpy.mock.calls.length).toBe(2)
        expect(submitSpy.mock.results.at(-1)?.value).toBe('on')
      },
    )

    it.skipIf(isJSDOM)('submits to an external form when `form` is provided', async () => {
      const submitSpy = createFormDataSpy('test-switch')

      const { user } = await render(() =>
        h(Fragment, [
          h('form', { id: 'external-form', onSubmit: submitSpy }, [
            h('button', { type: 'submit' }, 'Submit'),
          ]),
          h(Switch.Root, { name: 'test-switch', form: 'external-form' }),
        ]),
      )

      await user.click(screen.getByRole('switch'))
      await user.click(screen.getByRole('button'))

      expect(submitSpy.mock.calls.length).toBe(1)
      expect(submitSpy.mock.results.at(-1)?.value).toBe('on')
    })

    it.skipIf(isJSDOM)('submits uncheckedValue to an external form when off', async () => {
      const submitSpy = createFormDataSpy('test-switch')

      await render(() =>
        h(Fragment, [
          h('form', { id: 'external-form', onSubmit: submitSpy }, [
            h('button', { type: 'submit' }, 'Submit'),
          ]),
          h(Switch.Root, { name: 'test-switch', form: 'external-form', uncheckedValue: 'off' }),
        ]),
      )

      await fireEvent.click(screen.getByRole('button'))

      expect(submitSpy.mock.calls.length).toBe(1)
      expect(submitSpy.mock.results.at(-1)?.value).toBe('off')
    })

    it.skipIf(isJSDOM)('does not submit uncheckedValue when disabled', async () => {
      const submitSpy = createFormDataSpy('test-switch')

      const { user } = await render(() =>
        h('form', { onSubmit: submitSpy }, [
          h(Switch.Root, { name: 'test-switch', uncheckedValue: 'off', disabled: true }),
          h('button', { type: 'submit' }, 'Submit'),
        ]),
      )

      await user.click(screen.getByRole('button', { name: 'Submit' }))

      expect(submitSpy.mock.calls.length).toBe(1)
      expect(submitSpy.mock.results.at(-1)?.value).toBe(null)
    })

    it.skipIf(isJSDOM)('matches native checkbox form submission behavior', async () => {
      const nativeSubmitSpy = vi.fn((event) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        return {
          get: formData.get('native'),
          getAll: formData.getAll('native'),
        }
      })

      const customSubmitSpy = vi.fn((event) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        return {
          get: formData.get('custom'),
          getAll: formData.getAll('custom'),
        }
      })

      const { user: nativeUser } = await render(() =>
        h('form', { onSubmit: nativeSubmitSpy }, [
          h('input', { type: 'checkbox', name: 'native' }),
          h('button', { type: 'submit' }, 'Submit'),
        ]),
      )

      const nativeCheckbox = screen.getByRole('checkbox')
      const nativeSubmitButton = screen.getByRole('button')!

      await nativeUser.click(nativeSubmitButton)
      expect(nativeSubmitSpy.mock.results.at(-1)?.value.get).toBe(null)
      expect(nativeSubmitSpy.mock.results.at(-1)?.value.getAll).toEqual([])

      await nativeUser.click(nativeCheckbox)
      await nativeUser.click(nativeSubmitButton)
      expect(nativeSubmitSpy.mock.results.at(-1)?.value.get).toBe('on')

      const { user: customUser } = await render(() =>
        h(Form, { onSubmit: customSubmitSpy }, () => [
          h(Field.Root, { name: 'custom' }, () => h(Switch.Root)),
          h('button', { type: 'submit' }, 'Submit'),
        ]),
      )

      const customSwitch = screen.getByRole('switch')
      const customSubmitButton = screen.getAllByRole('button')[1]!

      await customUser.click(customSubmitButton)
      expect(customSubmitSpy.mock.results.at(-1)?.value.get).toBe(null)
      expect(customSubmitSpy.mock.results.at(-1)?.value.getAll).toEqual([])

      await customUser.click(customSwitch)
      await customUser.click(customSubmitButton)
      expect(customSubmitSpy.mock.results.at(-1)?.value.get).toBe('on')
    })

    it.skipIf(isJSDOM)(
      'should submit uncheckedValue when switch is off and uncheckedValue is specified',
      async () => {
        const submitSpy = createFormDataSpy('test-switch')

        const { user } = await render(() =>
          h(Form, { onSubmit: submitSpy }, () => [
            h(Field.Root, { name: 'test-switch' }, () => h(Switch.Root, { uncheckedValue: 'off' })),
            h('button', { type: 'submit' }, 'Submit'),
          ]),
        )

        const switchElement = screen.getByRole('switch')
        const submitButton = screen.getByRole('button')!

        await user.click(submitButton)

        expect(submitSpy.mock.calls.length).toBe(1)
        expect(submitSpy.mock.results.at(-1)?.value).toBe('off')

        await user.click(switchElement)
        await user.click(submitButton)

        expect(submitSpy.mock.calls.length).toBe(2)
        expect(submitSpy.mock.results.at(-1)?.value).toBe('on')

        await user.click(switchElement)
        await user.click(submitButton)

        expect(submitSpy.mock.calls.length).toBe(3)
        expect(submitSpy.mock.results.at(-1)?.value).toBe('off')
      },
    )

    it.skipIf(isJSDOM)('should submit custom uncheckedValue when switch is off', async () => {
      const submitSpy = createFormDataSpy('test-switch')

      const { user } = await render(() =>
        h(Form, { onSubmit: submitSpy }, () => [
          h(Field.Root, { name: 'test-switch' }, () => h(Switch.Root, { uncheckedValue: 'false' })),
          h('button', { type: 'submit' }, 'Submit'),
        ]),
      )

      const switchElement = screen.getByRole('switch')
      const submitButton = screen.getByRole('button')!

      await user.click(submitButton)

      expect(submitSpy.mock.calls.length).toBe(1)
      expect(submitSpy.mock.results.at(-1)?.value).toBe('false')

      await user.click(switchElement)
      await user.click(submitButton)

      expect(submitSpy.mock.calls.length).toBe(2)
      expect(submitSpy.mock.results.at(-1)?.value).toBe('on')
    })

    it.skipIf(isJSDOM)(
      'submits custom value and uncheckedValue across an off/on/off cycle',
      async () => {
        const submitSpy = createFormDataSpy('test-switch')

        const { user } = await render(() =>
          h(Form, { onSubmit: submitSpy }, () => [
            h(Field.Root, { name: 'test-switch' }, () =>
              h(Switch.Root, { value: 'yes', uncheckedValue: 'no' }),
            ),
            h('button', { type: 'submit' }, 'Submit'),
          ]),
        )

        const switchElement = screen.getByRole('switch')
        const submitButton = screen.getByRole('button')!

        await user.click(submitButton)
        expect(submitSpy.mock.calls.length).toBe(1)
        expect(submitSpy.mock.results.at(-1)?.value).toBe('no')

        await user.click(switchElement)
        await user.click(submitButton)
        expect(submitSpy.mock.calls.length).toBe(2)
        expect(submitSpy.mock.results.at(-1)?.value).toBe('yes')

        await user.click(switchElement)
        await user.click(submitButton)
        expect(submitSpy.mock.calls.length).toBe(3)
        expect(submitSpy.mock.results.at(-1)?.value).toBe('no')
      },
    )

    it('triggers native HTML validation on submit', async () => {
      const { user } = await render(() =>
        h(Form, () => [
          h(Field.Root, { name: 'test' }, () => [
            h(Switch.Root, { name: 'switch', required: true }),
            h(Field.Error, { match: 'valueMissing', 'data-testid': 'error' }, () => 'required'),
          ]),
          h('button', { type: 'submit' }, 'Submit'),
        ]),
      )

      const submit = screen.getByText('Submit')

      expect(screen.queryByTestId('error')).toBe(null)

      await user.click(submit)

      const error = screen.getByTestId('error')
      expect(error).toHaveTextContent('required')
    })

    it('clears external errors on change', async () => {
      await render(() =>
        h(
          Form,
          {
            errors: {
              test: 'test',
            },
          },
          () => [
            h(Field.Root, { name: 'test', 'data-testid': 'field' }, () => [
              h(Switch.Root, { 'data-testid': 'switch' }),
              h(Field.Error, { 'data-testid': 'error' }),
            ]),
          ],
        ),
      )

      const switchElement = screen.getByTestId('switch')

      expect(switchElement).toHaveAttribute('aria-invalid', 'true')
      expect(screen.queryByTestId('error')).toHaveTextContent('test')

      await fireEvent.click(switchElement)

      expect(switchElement).not.toHaveAttribute('aria-invalid')
      expect(screen.queryByTestId('error')).toBe(null)
    })
  })

  describe('Field', () => {
    it('should receive disabled prop from Field.Root', async () => {
      await render(() => h(Field.Root, { disabled: true }, () => h(Switch.Root)))

      const switchElement = screen.getByRole('switch')
      expect(switchElement).toHaveAttribute('data-disabled')
    })

    it('should receive name prop from Field.Root', async () => {
      await render(() => h(Field.Root, { name: 'field-switch' }, () => h(Switch.Root)))

      const input = screen.getByRole('checkbox', { hidden: true })
      expect(input).toHaveAttribute('name', 'field-switch')
    })

    it('[data-touched]', async () => {
      await render(() => h(Field.Root, () => h(Switch.Root, { 'data-testid': 'button' })))

      const button = screen.getByTestId('button')

      await fireEvent.focus(button)
      await fireEvent.blur(button)

      expect(button).toHaveAttribute('data-touched', '')
    })

    it('[data-dirty]', async () => {
      await render(() => h(Field.Root, () => h(Switch.Root, { 'data-testid': 'button' })))

      const button = screen.getByTestId('button')

      expect(button).not.toHaveAttribute('data-dirty')

      await fireEvent.click(button)

      expect(button).toHaveAttribute('data-dirty', '')
    })

    describe('[data-filled]', () => {
      it('adds [data-filled] attribute when checked after being initially unchecked', async () => {
        await render(() => h(Field.Root, () => h(Switch.Root, { 'data-testid': 'button' })))

        const button = screen.getByTestId('button')

        expect(button).not.toHaveAttribute('data-filled')

        await fireEvent.click(button)

        expect(button).toHaveAttribute('data-filled', '')

        await fireEvent.click(button)

        expect(button).not.toHaveAttribute('data-filled')
      })

      it('clears [data-filled] when a controlled switch remounts unchecked', async () => {
        const App = defineComponent({
          setup() {
            const unchecked = ref(false)
            return () =>
              h(Field.Root, { 'data-testid': 'root' }, () => [
                h(Switch.Root, {
                  key: String(unchecked.value),
                  checked: !unchecked.value,
                  onCheckedChange: () => {},
                }),
                h('button', { type: 'button', onClick: () => (unchecked.value = true) }, 'clear'),
              ])
          },
        })

        await render(() => h(App))

        const root = screen.getByTestId('root')
        expect(root).toHaveAttribute('data-filled', '')

        await fireEvent.click(screen.getByText('clear'))

        expect(root).not.toHaveAttribute('data-filled')
      })

      it('removes [data-filled] attribute when unchecked after being initially checked', async () => {
        await render(() =>
          h(Field.Root, () => h(Switch.Root, { 'data-testid': 'button', defaultChecked: true })),
        )

        const button = screen.getByTestId('button')

        expect(button).toHaveAttribute('data-filled')

        await fireEvent.click(button)

        expect(button).not.toHaveAttribute('data-filled', '')
      })
    })

    it('[data-focused]', async () => {
      await render(() => h(Field.Root, () => h(Switch.Root, { 'data-testid': 'button' })))

      const button = screen.getByTestId('button')

      expect(button).not.toHaveAttribute('data-focused')

      await fireEvent.focus(button)

      expect(button).toHaveAttribute('data-focused', '')

      await fireEvent.blur(button)

      expect(button).not.toHaveAttribute('data-focused')
    })

    it('does not set [data-focused] when disabled', async () => {
      await render(() =>
        h(Field.Root, () => h(Switch.Root, { disabled: true, 'data-testid': 'button' })),
      )

      const button = screen.getByTestId('button')

      await fireEvent.focus(button)

      expect(button).not.toHaveAttribute('data-focused')
    })

    describe('[data-focused] without a blur event', () => {
      function Switches(props: { firstMounted?: boolean; firstDisabled?: boolean }) {
        const { firstMounted = true, firstDisabled = false } = props
        return h(Field.Root, { 'data-testid': 'root' }, () =>
          firstMounted ? h(Switch.Root, { 'data-testid': 'first', disabled: firstDisabled }) : null,
        )
      }

      it('is removed when the focused switch becomes disabled', async () => {
        const { setProps } = await render(Switches, {
          firstMounted: true,
          firstDisabled: false,
        })

        const button = screen.getByTestId('first')
        await act(() => {
          button.focus()
        })

        expect(screen.getByTestId('root')).toHaveAttribute('data-focused', '')
        expect(button).toHaveAttribute('data-focused', '')

        await setProps({ firstDisabled: true })

        expect(screen.getByTestId('root')).not.toHaveAttribute('data-focused')
        expect(button).not.toHaveAttribute('data-focused')
      })

      it('is removed when the focused switch unmounts', async () => {
        const { setProps } = await render(Switches, {
          firstMounted: true,
          firstDisabled: false,
        })

        await act(() => {
          screen.getByTestId('first').focus()
        })

        expect(screen.getByTestId('root')).toHaveAttribute('data-focused', '')

        await setProps({ firstMounted: false })

        expect(screen.getByTestId('root')).not.toHaveAttribute('data-focused')
      })
    })

    it('prop: validationMode=onSubmit', async () => {
      await render(() =>
        h(Form, () => [
          h(Field.Root, () => [
            h(Switch.Root, { required: true }),
            h(Field.Error, { 'data-testid': 'error' }),
          ]),
          h('button', { type: 'submit' }, 'submit'),
        ]),
      )

      const button = screen.getByRole('switch')
      expect(button).not.toHaveAttribute('aria-invalid')

      await fireEvent.click(screen.getByText('submit'))
      expect(button).toHaveAttribute('aria-invalid', 'true')
      expect(screen.queryByTestId('error')).not.toBe(null)

      await fireEvent.click(button)
      expect(button).not.toHaveAttribute('aria-invalid')
      expect(screen.queryByTestId('error')).toBe(null)

      await fireEvent.click(button)
      expect(button).toHaveAttribute('aria-invalid', 'true')
      expect(screen.queryByTestId('error')).not.toBe(null)
    })

    it('prop: validationMode=onChange', async () => {
      await render(() =>
        h(
          Field.Root,
          {
            validationMode: 'onChange',
            validate: (value: unknown) => {
              const checked = value as boolean
              return checked ? 'error' : null
            },
          },
          () => h(Switch.Root, { 'data-testid': 'button' }),
        ),
      )

      const button = screen.getByTestId('button')

      expect(button).not.toHaveAttribute('aria-invalid')

      await fireEvent.click(button)

      expect(button).toHaveAttribute('aria-invalid', 'true')
    })

    it('validates once when changed by the user', async () => {
      const validate = vi.fn()

      const { user } = await render(() =>
        h(Field.Root, { validationMode: 'onChange', validate }, () => h(Switch.Root)),
      )

      await user.click(screen.getByRole('switch'))

      expect(validate).toHaveBeenCalledTimes(1)
      expect(validate.mock.lastCall?.[0]).toBe(true)
    })

    it('revalidates when a controlled value changes externally', async () => {
      const validateSpy = vi.fn((value: unknown) => ((value as boolean) ? 'error' : null))

      const App = defineComponent({
        setup() {
          const checked = ref(false)

          return () =>
            h(Fragment, [
              h(
                Field.Root,
                { validationMode: 'onChange', validate: validateSpy, name: 'newsletters' },
                () =>
                  h(Switch.Root, {
                    'data-testid': 'button',
                    checked: checked.value,
                    onCheckedChange: (value: boolean) => {
                      checked.value = value
                    },
                  }),
              ),
              h(
                'button',
                { type: 'button', onClick: () => (checked.value = !checked.value) },
                'Toggle externally',
              ),
            ])
        },
      })

      await render(() => h(App))

      const button = screen.getByTestId('button')
      const toggle = screen.getByText('Toggle externally')

      expect(button).not.toHaveAttribute('aria-invalid')
      const initialCallCount = validateSpy.mock.calls.length

      await fireEvent.click(toggle)

      expect(validateSpy.mock.calls.length).toBe(initialCallCount + 1)
      expect(validateSpy.mock.lastCall?.[0]).toBe(true)
      expect(button).toHaveAttribute('aria-invalid', 'true')
    })

    it('prop: validationMode=onBlur', async () => {
      await render(() =>
        h(
          Field.Root,
          {
            validationMode: 'onBlur',
            validate: (value: unknown) => {
              const checked = value as boolean
              return checked ? 'error' : null
            },
          },
          () => [
            h(Switch.Root, { 'data-testid': 'button' }),
            h(Field.Error, { 'data-testid': 'error' }),
          ],
        ),
      )

      const button = screen.getByTestId('button')

      expect(button).not.toHaveAttribute('aria-invalid')

      await fireEvent.click(button)
      await fireEvent.blur(button)

      expect(button).toHaveAttribute('aria-invalid', 'true')
    })

    describe('Field.Label', () => {
      describe('implicit', () => {
        it('sets `for` on the label', async () => {
          await render(() =>
            h(Field.Root, () =>
              h(Field.Label, { 'data-testid': 'label' }, () => [h(Switch.Root), 'OK']),
            ),
          )

          const label = screen.getByTestId('label')
          expect(label.getAttribute('for')).not.toBe(null)

          const input = document.querySelector('input[type="checkbox"]')
          expect(label.getAttribute('for')).toBe(input?.getAttribute('id'))

          const switchEl = screen.getByRole('switch')
          expect(switchEl.getAttribute('aria-labelledby')).toBe(label.getAttribute('id'))
          expect(switchEl).toHaveAttribute('aria-checked', 'false')

          await fireEvent.click(label)
          expect(switchEl).toHaveAttribute('aria-checked', 'true')
        })
      })

      describe('explicit association', () => {
        it('when the label is sibling to the switch', async () => {
          await render(() =>
            h(Field.Root, () => [
              h(Field.Label, { 'data-testid': 'label' }, () => 'Label'),
              h(Switch.Root),
            ]),
          )

          const label = screen.getByTestId('label')
          const switchEl = screen.getByRole('switch')
          const input = document.querySelector('input[type="checkbox"]')

          expect(label.getAttribute('for')).not.toBe(null)

          expect(label.getAttribute('for')).toBe(input?.getAttribute('id'))
          expect(switchEl.getAttribute('aria-labelledby')).toBe(label.getAttribute('id'))

          expect(switchEl).toHaveAttribute('aria-checked', 'false')

          await fireEvent.click(label)
          expect(switchEl).toHaveAttribute('aria-checked', 'true')
        })

        it('when rendering a non-native button', async () => {
          await render(() =>
            h(Field.Root, () => [
              h(Field.Label, { 'data-testid': 'label' }, () => 'OK'),
              h(Switch.Root, { render: h('span'), nativeButton: false }),
            ]),
          )

          const label = screen.getByTestId('label')
          expect(label.getAttribute('for')).not.toBe(null)
          const input = document.querySelector('input[type="checkbox"]')
          expect(input?.getAttribute('id')).toBe(label.getAttribute('for'))
          const switchEl = screen.getByRole('switch')
          expect(switchEl.getAttribute('aria-labelledby')).toBe(label.getAttribute('id'))
        })

        it('when rendering a non-native label', async () => {
          await render(() =>
            h(Field.Root, () =>
              h(
                Field.Label,
                { 'data-testid': 'label', render: h('span'), nativeLabel: false },
                () => h(Switch.Root, { 'data-testid': 'button' }),
              ),
            ),
          )

          const label = screen.getByTestId('label')
          const switchEl = screen.getByRole('switch')

          expect(label.getAttribute('for')).toBe(null)
          expect(label.getAttribute('id')).not.toBe(null)

          expect(switchEl.getAttribute('aria-labelledby')).toBe(label.getAttribute('id'))
          expect(switchEl).toHaveAttribute('aria-checked', 'false')

          // non-native labels cannot toggle a non-native-button switch
          await fireEvent.click(label)
          expect(switchEl).not.toHaveAttribute('aria-checked', 'true')
        })
      })
    })

    it('Field.Description', async () => {
      await render(() =>
        h(Field.Root, () => [
          h(Switch.Root, {
            'data-testid': 'button',
            'aria-describedby': 'external-description',
          }),
          h(Field.Description, { 'data-testid': 'description' }),
        ]),
      )

      const internalInput = screen.queryByRole<HTMLInputElement>('checkbox', { hidden: true })
      const description = screen.getByTestId('description')

      expect(internalInput).toHaveAttribute('aria-describedby', description.id)
      expect(screen.getByRole('switch')).toHaveAttribute(
        'aria-describedby',
        `external-description ${description.id}`,
      )
    })
  })

  it('can render a native button', async () => {
    const { container, user } = await render(() =>
      h(Switch.Root, { render: h('button'), nativeButton: true }),
    )

    const switchEl = screen.getByRole('switch')
    expect(switchEl).toHaveAttribute('aria-checked', 'false')
    expect(container.querySelector('button')).toBe(switchEl)

    await user.keyboard('[Tab]')
    expect(switchEl).toHaveFocus()

    await user.keyboard('[Enter]')
    expect(switchEl).toHaveAttribute('aria-checked', 'true')

    await user.keyboard('[Space]')
    expect(switchEl).toHaveAttribute('aria-checked', 'false')

    await user.click(switchEl)
    expect(switchEl).toHaveAttribute('aria-checked', 'true')
  })
})

function getRect(element: HTMLElement) {
  const { top, width, height } = element.getBoundingClientRect()
  return { top, width, height }
}
