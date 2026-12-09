import { flush } from 'solid-js'
import { Portal } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { Checkbox } from '../src/checkbox'
import { CheckboxGroup } from '../src/checkbox-group'
import { Field } from '../src/field'
import { Form } from '../src/form'

// Upstream's portal tests use `ReactDOM.createPortal`, which renders React nodes; Solid's `Portal`
// takes its place, with the same assertions on the submitted values.
describe('CheckboxGroup portals', () => {
  function submit(container: HTMLElement) {
    ;(container.querySelector('button[type="submit"]') as HTMLButtonElement).click()
    flush()
  }

  it('includes a context-portaled checkbox without native form association', () => {
    const onFormSubmit = vi.fn()
    const mount = document.createElement('div')
    document.body.append(mount)
    const { container } = render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="fruits">
          <CheckboxGroup defaultValue={['apple']}>
            <Portal mount={mount}>
              <Checkbox.Root value="apple" />
            </Portal>
          </CheckboxGroup>
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))
    flush()
    submit(container)
    expect(onFormSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
    mount.remove()
  })

  it('includes a group fully portaled outside the form element', () => {
    const onFormSubmit = vi.fn()
    const mount = document.createElement('div')
    document.body.append(mount)
    const { container } = render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Portal mount={mount}>
          <Field.Root name="fruits">
            <CheckboxGroup defaultValue={['apple', 'banana']}>
              <Checkbox.Root value="apple" />
              <Checkbox.Root value="banana" disabled />
            </CheckboxGroup>
          </Field.Root>
        </Portal>
        <button type="submit">Submit</button>
      </Form>
    ))
    flush()
    submit(container)
    expect(onFormSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
    mount.remove()
  })

  it('includes a portaled checkbox explicitly associated with the Form', () => {
    const onFormSubmit = vi.fn()
    const mount = document.createElement('div')
    document.body.append(mount)
    const { container } = render(() => (
      <Form id="current-form" onFormSubmit={onFormSubmit}>
        <Field.Root name="fruits">
          <CheckboxGroup defaultValue={['apple']}>
            <Portal mount={mount}>
              <Checkbox.Root value="apple" form="current-form" />
            </Portal>
          </CheckboxGroup>
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))
    flush()
    submit(container)
    expect(onFormSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
    mount.remove()
  })
})
