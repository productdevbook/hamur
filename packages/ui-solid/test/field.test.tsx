import { createSignal, flush, Show } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Form } from '../src/form'

describe('Field', () => {
  it('associates a label with the control', () => {
    const { container } = render(() => (
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <Field.Control />
      </Field.Root>
    ))
    flush()
    const label = container.querySelector('label')!
    const input = container.querySelector('input')!
    expect(label.getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
  })
})

describe('Fieldset', () => {
  it('labels the fieldset with its legend', () => {
    const { container } = render(() => (
      <Fieldset.Root>
        <Fieldset.Legend>Legend</Fieldset.Legend>
      </Fieldset.Root>
    ))
    flush()
    const legend = container.querySelector('div')!
    expect(container.querySelector('fieldset')!.getAttribute('aria-labelledby')).toBe(legend.id)
  })
})

describe('Form', () => {
  it('passes the server errors to the field', () => {
    const [errors] = createSignal({ name: 'taken' })
    const { container } = render(() => (
      <Form errors={errors()}>
        <Field.Root name="name">
          <Field.Control />
          <Field.Error />
        </Field.Root>
      </Form>
    ))
    flush()
    expect(container.textContent).toBe('taken')
  })
})

describe('Form unmount', () => {
  it('removes unmounted fields from the form', () => {
    const [shown, setShown] = createSignal(true)
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const { container } = render(() => (
      <Form onSubmit={onSubmit}>
        <Show when={shown()}>
          <Field.Root name="email">
            <Field.Control defaultValue="" required />
          </Field.Root>
        </Show>
        <button>Submit</button>
      </Form>
    ))
    flush()
    const button = container.querySelector('button')!
    button.click()
    flush()
    expect(onSubmit).toHaveBeenCalledTimes(0)
    setShown(false)
    flush()
    button.click()
    flush()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

describe.skipIf(!isBrowser)('Field.Error animations', () => {
  afterEach(() => {
    ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
  })

  it('transitions in from data-starting-style and out through data-ending-style', async () => {
    ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
    const [show, setShow] = createSignal(false)
    const ended = vi.fn()
    const { container } = render(() => (
      <div>
        <style>{`
          .error { transition: opacity 1ms; }
          .error[data-starting-style], .error[data-ending-style] { opacity: 0; }
        `}</style>
        <Field.Root>
          <Field.Control />
          <Field.Error class="error" match={show()} onTransitionEnd={ended}>
            Message
          </Field.Error>
        </Field.Root>
      </div>
    ))
    flush()
    expect(container.querySelector('.error')).toBe(null)

    setShow(true)
    flush()
    const error = container.querySelector('.error')!
    expect(error.hasAttribute('data-starting-style')).toBe(true)
    await vi.waitFor(() => expect(ended).toHaveBeenCalled())
    expect(error.hasAttribute('data-starting-style')).toBe(false)

    setShow(false)
    flush()
    expect(container.querySelector('.error')!.hasAttribute('data-ending-style')).toBe(true)
    await vi.waitFor(() => expect(container.querySelector('.error')).toBe(null))
  })
})
