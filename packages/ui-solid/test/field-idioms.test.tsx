import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Form } from '../src/form'
import { Checkbox } from '../src/checkbox'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const type = (input: HTMLInputElement, value: string) => {
  input.value = value
  input.dispatchEvent(new InputEvent('input', { bubbles: true }))
  flush()
}
const blur = (input: HTMLElement) => {
  input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  input.dispatchEvent(new FocusEvent('blur'))
  flush()
}
const submit = async (container: HTMLElement) => {
  ;(container.querySelector('button[type="submit"]') as HTMLButtonElement).click()
  await settle()
}

describe('Field idioms', () => {
  it('names the control with the label, and lists the description and the error', async () => {
    const { container } = render(() => (
      <Field.Root name="email" validationMode="onChange">
        <Field.Label>Email</Field.Label>
        <Field.Control required />
        <Field.Description>We never share it.</Field.Description>
        <Field.Error match="valueMissing">Required</Field.Error>
      </Field.Root>
    ))
    await settle()
    const label = container.querySelector('label')!
    const input = container.querySelector('input')!
    const description = container.querySelector('p')!
    expect(label.getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(input.getAttribute('aria-describedby')).toBe(description.id)
    expect(container.querySelector('[data-valid]')).toBe(null)
    type(input, 'a')
    type(input, '')
    await settle()
    expect(container.textContent).toContain('Required')
    const error = container.querySelector('div[id]')!
    expect(input.getAttribute('aria-describedby')).toBe(`${description.id} ${error.id}`)
    expect(input.getAttribute('aria-invalid')).toBe('true')
  })

  it('validates on submit with the native constraint and clears when the value is fixed', async () => {
    const { container } = render(() => (
      <Form>
        <Field.Root name="email">
          <Field.Control required />
          <Field.Error match="valueMissing">Required</Field.Error>
        </Field.Root>
        <button type="submit" />
      </Form>
    ))
    await settle()
    const input = container.querySelector('input')!
    await submit(container)
    expect(container.textContent).toBe('Required')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(input)
    expect(container.querySelector('[data-invalid]')).not.toBe(null)
    type(input, 'a@b.c')
    await settle()
    expect(container.textContent).toBe('')
    expect(container.querySelector('[data-valid]')).not.toBe(null)
  })

  it('shows a custom validate result: one message, and a list for several', async () => {
    const { container } = render(() => (
      <>
        <Field.Root name="a" validate={() => 'bad'} validationMode="onChange">
          <Field.Control data-testid="a" />
          <Field.Error />
        </Field.Root>
        <Field.Root name="b" validate={() => ['one', 'two']} validationMode="onChange">
          <Field.Control data-testid="b" />
          <Field.Error />
        </Field.Root>
      </>
    ))
    await settle()
    type(container.querySelector('[data-testid="a"]') as HTMLInputElement, 'x')
    type(container.querySelector('[data-testid="b"]') as HTMLInputElement, 'x')
    await settle()
    const errors = container.querySelectorAll('div[id]')
    expect(errors[0].textContent).toBe('bad')
    expect(errors[1].querySelectorAll('li').length).toBe(2)
    expect(errors[1].textContent).toBe('onetwo')
  })

  it('is filled from defaultValue, including a replaced control', async () => {
    const [swapped, setSwapped] = createSignal(false)
    const { container } = render(() => (
      <Field.Root>
        {swapped() ? <Field.Control defaultValue="value" /> : <Field.Control defaultValue="" />}
      </Field.Root>
    ))
    await settle()
    const root = container.firstElementChild as HTMLElement
    expect(root.hasAttribute('data-filled')).toBe(false)
    setSwapped(true)
    await settle()
    const input = container.querySelector('input')!
    expect(input.value).toBe('value')
    expect(root.hasAttribute('data-filled')).toBe(true)
  })

  it('validates a cleared prefilled value', async () => {
    const { container } = render(() => (
      <Field.Root validationMode="onChange">
        <Field.Control defaultValue="value" required />
        <Field.Error match="valueMissing">Required</Field.Error>
      </Field.Root>
    ))
    await settle()
    const input = container.querySelector('input')!
    type(input, '')
    await settle()
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(container.textContent).toBe('Required')
  })

  it('validates on blur only in the onBlur mode', async () => {
    const validate = vi.fn(() => 'bad')
    const { container } = render(() => (
      <Field.Root validate={validate} validationMode="onBlur">
        <Field.Control />
        <Field.Error />
      </Field.Root>
    ))
    await settle()
    const input = container.querySelector('input')!
    input.focus()
    type(input, 'x')
    await settle()
    expect(validate).not.toHaveBeenCalled()
    blur(input)
    await settle()
    expect(validate).toHaveBeenCalled()
    expect(container.textContent).toBe('bad')
  })

  it('exposes touched, dirty, filled and focused through data attributes', async () => {
    const { container } = render(() => (
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <Field.Control />
      </Field.Root>
    ))
    await settle()
    const root = container.firstElementChild as HTMLElement
    const input = container.querySelector('input')!
    input.focus()
    flush()
    expect(root.hasAttribute('data-focused')).toBe(true)
    type(input, 'x')
    expect(root.hasAttribute('data-dirty')).toBe(true)
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(container.querySelector('label')!.hasAttribute('data-dirty')).toBe(true)
    blur(input)
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(root.hasAttribute('data-focused')).toBe(false)
  })

  it('follows controlled invalid, dirty, touched and disabled', async () => {
    const [flag, setFlag] = createSignal(false)
    const { container } = render(() => (
      <Field.Root invalid={flag()} dirty={flag()} touched={flag()} disabled={flag()}>
        <Field.Control />
      </Field.Root>
    ))
    await settle()
    const root = container.firstElementChild as HTMLElement
    for (const name of ['invalid', 'dirty', 'touched', 'disabled']) {
      expect(root.hasAttribute(`data-${name}`)).toBe(false)
    }
    setFlag(true)
    await settle()
    for (const name of ['invalid', 'dirty', 'touched', 'disabled']) {
      expect(root.hasAttribute(`data-${name}`)).toBe(true)
    }
    expect(container.querySelector('input')!.disabled).toBe(true)
  })

  it('takes class, className and style as functions of the state, render, and refs', async () => {
    let root: HTMLElement | null = null
    let label: HTMLElement | null = null
    const { container } = render(() => (
      <Field.Root
        ref={(element: HTMLElement) => {
          root = element
        }}
        className={(state) => (state.filled ? 'filled' : 'empty')}
        style={(state) => ({ color: state.filled ? 'red' : 'blue' })}
      >
        <Field.Label
          ref={(element: HTMLElement) => {
            label = element
          }}
          render={(props) => <span {...props} data-custom="" />}
        >
          Name
        </Field.Label>
        <Field.Control />
      </Field.Root>
    ))
    await settle()
    const element = container.firstElementChild as HTMLElement
    expect(root).toBe(element)
    expect(element.className).toBe('empty')
    expect(element.style.color).toBe('blue')
    expect(label).toBe(container.querySelector('[data-custom]'))
    expect(container.querySelector('[data-custom]')!.tagName).toBe('SPAN')
    type(container.querySelector('input')!, 'x')
    expect(element.className).toBe('filled')
    expect(element.style.color).toBe('red')
  })

  it('takes actionsRef.validate and reports through Field.Validity', async () => {
    const actions: { current: { validate: () => void } | null } = { current: null }
    const seen: unknown[] = []
    const { container } = render(() => (
      <Field.Root actionsRef={actions as never}>
        <Field.Control required />
        <Field.Validity>
          {(state) => {
            seen.push(state.validity.valid)
            return <span data-testid="v">{String(state.validity.valueMissing)}</span>
          }}
        </Field.Validity>
        <Field.Error match="valueMissing" />
      </Field.Root>
    ))
    await settle()
    expect(container.querySelector('[data-testid="v"]')!.textContent).toBe('false')
    actions.current!.validate()
    await settle()
    expect(container.querySelector('[data-testid="v"]')!.textContent).toBe('true')
  })

  it('labels a Field.Item control, and disables it with the item', async () => {
    const { container } = render(() => (
      <Field.Root>
        <Field.Item>
          <Checkbox.Root />
          <Field.Label>One</Field.Label>
        </Field.Item>
        <Field.Item disabled>
          <Checkbox.Root />
          <Field.Label>Two</Field.Label>
          <Field.Description>Not available</Field.Description>
        </Field.Item>
      </Field.Root>
    ))
    await settle()
    const labels = container.querySelectorAll('label')
    const inputs = container.querySelectorAll('input')
    expect(labels[0].getAttribute('for')).toBe(inputs[0].id)
    expect(labels[1].getAttribute('for')).toBe(inputs[1].id)
    expect(labels[0].getAttribute('for')).not.toBe(labels[1].getAttribute('for'))
    expect(inputs[0].disabled).toBe(false)
    expect(inputs[1].disabled).toBe(true)
    expect(labels[1].hasAttribute('data-disabled')).toBe(true)
    expect(container.querySelector('p')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('names the control with a non-native label that has no for attribute', async () => {
    const { container } = render(() => (
      <Field.Root>
        <Field.Label nativeLabel={false} render={(props) => <div {...props} />}>
          Name
        </Field.Label>
        <Field.Control />
      </Field.Root>
    ))
    await settle()
    const label = container.firstElementChild!.firstElementChild as HTMLElement
    const input = container.querySelector('input')!
    expect(label.hasAttribute('for')).toBe(false)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
  })

  it('takes the Field name as the control name, and an explicit id on the label and control', async () => {
    const { container } = render(() => (
      <Field.Root name="email">
        <Field.Label id="lbl">Email</Field.Label>
        <Field.Control id="ctl" />
        <Field.Description id="desc">d</Field.Description>
      </Field.Root>
    ))
    await settle()
    const input = container.querySelector('input')!
    expect(input.name).toBe('email')
    expect(input.id).toBe('ctl')
    expect(container.querySelector('label')!.id).toBe('lbl')
    expect(container.querySelector('label')!.getAttribute('for')).toBe('ctl')
    expect(input.getAttribute('aria-labelledby')).toBe('lbl')
    expect(input.getAttribute('aria-describedby')).toBe('desc')
  })

  it('throws outside a Field.Root for a part that needs it', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(() => <Field.Label>Name</Field.Label>)).toThrow(/FieldRootContext/)
    error.mockRestore()
  })
})

describe('Fieldset idioms', () => {
  it('names the fieldset with the legend and disables nested fieldsets and their fields', async () => {
    const [disabled, setDisabled] = createSignal(false)
    const { container } = render(() => (
      <Fieldset.Root disabled={disabled()} className={(state) => (state.disabled ? 'off' : 'on')}>
        <Fieldset.Legend id="legend">Legend</Fieldset.Legend>
        <Fieldset.Root>
          <Field.Root>
            <Field.Control />
          </Field.Root>
        </Fieldset.Root>
      </Fieldset.Root>
    ))
    await settle()
    const fieldsets = container.querySelectorAll('fieldset')
    expect(fieldsets[0].getAttribute('aria-labelledby')).toBe('legend')
    expect(fieldsets[0].className).toBe('on')
    expect(fieldsets[1].hasAttribute('aria-labelledby')).toBe(false)
    expect(container.querySelector('input')!.disabled).toBe(false)
    setDisabled(true)
    await settle()
    expect(fieldsets[0].disabled).toBe(true)
    expect(fieldsets[0].hasAttribute('data-disabled')).toBe(true)
    expect(fieldsets[1].hasAttribute('data-disabled')).toBe(true)
    expect(container.querySelector('#legend')!.hasAttribute('data-disabled')).toBe(true)
    expect(container.querySelector('input')!.disabled).toBe(true)
  })
})

describe('Form idioms', () => {
  it('renders noValidate by default, and an author noValidate wins', async () => {
    const { container } = render(() => (
      <>
        <Form data-testid="a" />
        <Form data-testid="b" {...({ noValidate: false } as object)} />
      </>
    ))
    await settle()
    expect((container.querySelector('[data-testid="a"]') as HTMLFormElement).noValidate).toBe(true)
    expect((container.querySelector('[data-testid="b"]') as HTMLFormElement).noValidate).toBe(false)
  })

  it('stops a submit with an invalid field, and runs onSubmit and onFormSubmit when valid', async () => {
    const onSubmit = vi.fn()
    const onFormSubmit = vi.fn()
    const { container } = render(() => (
      <Form onSubmit={onSubmit} onFormSubmit={onFormSubmit}>
        <Field.Root name="name">
          <Field.Control required />
        </Field.Root>
        <button type="submit" />
      </Form>
    ))
    await settle()
    await submit(container)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(onFormSubmit).not.toHaveBeenCalled()
    type(container.querySelector('input')!, 'ada')
    await submit(container)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect((onSubmit.mock.calls[0][0] as Event).type).toBe('submit')
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ name: 'ada' })
    expect(onFormSubmit.mock.calls[0][1].reason).toBe('none')
  })

  it('shows external errors until the field changes, and again for a new errors object', async () => {
    const [errors, setErrors] = createSignal<Record<string, string>>({ name: 'taken' })
    const { container } = render(() => (
      <Form errors={errors()}>
        <Field.Root name="name">
          <Field.Control />
          <Field.Error />
        </Field.Root>
      </Form>
    ))
    await settle()
    expect(container.textContent).toBe('taken')
    expect(container.querySelector('input')!.getAttribute('aria-invalid')).toBe('true')
    type(container.querySelector('input')!, 'x')
    await settle()
    expect(container.textContent).toBe('')
    setErrors({ name: 'again' })
    await settle()
    expect(container.textContent).toBe('again')
  })

  it('validates through actionsRef, for all fields and for one name', async () => {
    const actions: { current: { validate: (name?: string) => void } | null } = { current: null }
    const { container } = render(() => (
      <Form actionsRef={actions as never}>
        <Field.Root name="a">
          <Field.Control required />
          <Field.Error match="valueMissing">A</Field.Error>
        </Field.Root>
        <Field.Root name="b">
          <Field.Control required />
          <Field.Error match="valueMissing">B</Field.Error>
        </Field.Root>
      </Form>
    ))
    await settle()
    actions.current!.validate('b')
    await settle()
    expect(container.textContent).toBe('B')
    actions.current!.validate()
    await settle()
    expect(container.textContent).toBe('AB')
  })

  it('takes class and style functions, render and ref on the form', async () => {
    let form: HTMLFormElement | null = null
    const { container } = render(() => (
      <Form
        ref={(element: HTMLFormElement) => {
          form = element
        }}
        class="plain"
        style={{ color: 'red' }}
        render={(props) => <form {...props} data-custom="" />}
      />
    ))
    await settle()
    const element = container.querySelector('form')!
    expect(form).toBe(element)
    expect(element.className).toBe('plain')
    expect(element.style.color).toBe('red')
    expect(element.hasAttribute('data-custom')).toBe(true)
  })

  it('submits the control value natively', async () => {
    const submitted: Array<[string, string]> = []
    const { container } = render(() => (
      <Form
        onSubmit={(event: SubmitEvent) => {
          event.preventDefault()
          for (const [key, value] of new FormData(event.currentTarget as HTMLFormElement)) {
            submitted.push([key, String(value)])
          }
        }}
      >
        <Field.Root name="n">
          <Field.Control defaultValue="v" />
        </Field.Root>
        <button type="submit" />
      </Form>
    ))
    await settle()
    await submit(container)
    expect(submitted).toEqual([['n', 'v']])
  })
})
