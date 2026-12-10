import { flush } from 'solid-js'
import { Portal } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'

// Upstream's portal tests use `ReactDOM.createPortal`, which renders React nodes; Solid's `Portal`
// takes its place, with the same assertions on the submitted values.
describe('RadioGroup portals', () => {
  function submit(container: HTMLElement) {
    ;(container.querySelector('button[type="submit"]') as HTMLButtonElement).click()
    flush()
  }

  it('includes a context-portaled radio without native form association in onFormSubmit', () => {
    const onFormSubmit = vi.fn()
    const mount = document.createElement('div')
    document.body.append(mount)
    const { container } = render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="choice">
          <RadioGroup defaultValue="a">
            <Portal mount={mount}>
              <Radio.Root value="a" />
            </Portal>
          </RadioGroup>
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))
    flush()
    submit(container)
    // Field registration is context-driven, so the portaled radio still projects its value into
    // `onFormSubmit`, like other field controls.
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ choice: 'a' })
    mount.remove()
  })

  it('includes a group fully portaled outside the form element in onFormSubmit', () => {
    const onFormSubmit = vi.fn()
    const mount = document.createElement('div')
    document.body.append(mount)
    const { container } = render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Portal mount={mount}>
          <Field.Root name="choice">
            <RadioGroup defaultValue="a">
              <Radio.Root value="a" />
              <Radio.Root value="b" />
            </RadioGroup>
          </Field.Root>
        </Portal>
        <button type="submit">Submit</button>
      </Form>
    ))
    flush()
    submit(container)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ choice: 'a' })
    mount.remove()
  })
})
