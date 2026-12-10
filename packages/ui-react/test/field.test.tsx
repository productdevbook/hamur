import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Form } from '../src/form'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function render(element: React.ReactElement, strict = false) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const wrap = (node: React.ReactElement) =>
    strict ? <React.StrictMode>{node}</React.StrictMode> : node
  await act(async () => root.render(wrap(element)))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return {
    container,
    rerender: (next: React.ReactElement) => act(async () => root.render(wrap(next))),
  }
}

const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const input = (container: Element) => container.querySelector('input') as HTMLInputElement
const type = (element: HTMLInputElement, value: string) =>
  act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
const submit = (form: HTMLFormElement) =>
  act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })

function Email(props: Field.Root.Props & { required?: boolean }) {
  const { required = true, ...rootProps } = props
  return (
    <Field.Root name="email" data-testid="root" {...rootProps}>
      <Field.Label data-testid="label">Email</Field.Label>
      <Field.Control required={required} data-testid="control" />
      <Field.Description data-testid="description">We never share it</Field.Description>
      <Field.Error data-testid="error" />
    </Field.Root>
  )
}

describe('Field, Fieldset and Form: the idioms before the primitive', () => {
  it('labels and describes the control, and names the error once it shows', async () => {
    const { container } = await render(<Email validationMode="onChange" />)
    const control = input(container)
    expect(byId(container, 'label')!.getAttribute('for')).toBe(control.id)
    expect(control.getAttribute('aria-describedby')).toBe(byId(container, 'description')!.id)
    expect(byId(container, 'error')).toBe(null)
    await type(control, 'a')
    await type(control, '')
    const error = byId(container, 'error')!
    expect(error.textContent).toBe(control.validationMessage)
    expect(control.getAttribute('aria-describedby')!.split(' ')).toContain(error.id)
    expect(byId(container, 'root')!.hasAttribute('data-invalid')).toBe(true)
    expect(control.getAttribute('aria-invalid')).toBe('true')
  })

  it('runs `validate`, shows each message, and validates from `actionsRef`', async () => {
    const actionsRef =
      React.createRef<Field.Root.Actions>() as React.RefObject<Field.Root.Actions | null>
    const { container } = await render(
      <Email required={false} actionsRef={actionsRef} validate={() => ['Too short', 'No digit']} />,
    )
    expect(byId(container, 'error')).toBe(null)
    await act(async () => actionsRef.current!.validate())
    const items = [...byId(container, 'error')!.querySelectorAll('li')].map((li) => li.textContent)
    expect(items).toEqual(['Too short', 'No digit'])
  })

  it('takes `invalid`, `dirty` and `touched` as controlled props', async () => {
    const { container, rerender } = await render(<Email invalid dirty touched />)
    const root = byId(container, 'root')!
    expect(root.hasAttribute('data-invalid')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(true)
    expect(root.hasAttribute('data-touched')).toBe(true)
    await rerender(<Email invalid={false} dirty={false} touched={false} />)
    expect(root.hasAttribute('data-invalid')).toBe(false)
    expect(root.hasAttribute('data-dirty')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(false)
  })

  it('calls `className`, `style` and `render` with the state, and sets object and callback refs', async () => {
    const objectRef = React.createRef<HTMLDivElement>()
    let label: HTMLElement | null = null
    const { container } = await render(
      <Field.Root
        disabled
        ref={objectRef}
        className={(state) => (state.disabled ? 'off' : 'on')}
        style={(state) => ({ opacity: state.disabled ? 0.5 : 1 })}
      >
        <Field.Label
          ref={(node: HTMLElement | null) => {
            label = node
          }}
          render={(props, state) => <label {...props} data-state={String(state.disabled)} />}
        >
          Email
        </Field.Label>
        <Field.Control />
      </Field.Root>,
    )
    const root = container.firstElementChild as HTMLElement
    expect(objectRef.current).toBe(root)
    expect(root.className).toBe('off')
    expect(root.style.opacity).toBe('0.5')
    expect(label).toBe(container.querySelector('label'))
    expect(label!.getAttribute('data-state')).toBe('true')
    expect(input(container).disabled).toBe(true)
  })

  it('gives `Field.Validity` the validity and an `Item` its own label and disabled state', async () => {
    const { container } = await render(
      <Field.Root invalid>
        <Field.Item disabled data-testid="item">
          <Field.Label data-testid="label">Item</Field.Label>
        </Field.Item>
        <Field.Validity>
          {(validity) => <span data-testid="validity">{String(validity.validity.valid)}</span>}
        </Field.Validity>
      </Field.Root>,
    )
    expect(byId(container, 'validity')!.textContent).toBe('false')
    expect(byId(container, 'item')!.hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'label')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('names the fieldset by its legend and disables its fields, nested ones too', async () => {
    const { container } = await render(
      <Fieldset.Root disabled data-testid="outer">
        <Fieldset.Root data-testid="inner">
          <Fieldset.Legend data-testid="legend">Billing</Fieldset.Legend>
          <Field.Root data-testid="field">
            <Field.Control />
          </Field.Root>
        </Fieldset.Root>
      </Fieldset.Root>,
    )
    const inner = byId(container, 'inner')!
    expect(inner.getAttribute('aria-labelledby')).toBe(byId(container, 'legend')!.id)
    expect(inner.hasAttribute('disabled')).toBe(true)
    expect(byId(container, 'legend')!.hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'field')!.hasAttribute('data-disabled')).toBe(true)
    expect(input(container).disabled).toBe(true)
  })

  it('stops a submit with an invalid field and focuses it, then submits the values', async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      expect(event.currentTarget).toBe(container.querySelector('form'))
    })
    const onFormSubmit = vi.fn()
    const { container } = await render(
      <Form onSubmit={onSubmit} onFormSubmit={onFormSubmit}>
        <Email />
      </Form>,
    )
    const form = container.querySelector('form')!
    expect(form.noValidate).toBe(true)
    await submit(form)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(input(container))
    await type(input(container), 'a@b.c')
    await submit(form)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ email: 'a@b.c' })
    expect(onFormSubmit.mock.calls[0][1].reason).toBe('none')
  })

  it('shows external `errors` until the field changes, and validates from `actionsRef`', async () => {
    const actionsRef = React.createRef<Form.Actions>() as React.RefObject<Form.Actions | null>
    const { container } = await render(
      <Form errors={{ email: 'Taken' }} actionsRef={actionsRef}>
        <Email validationMode="onChange" />
      </Form>,
      true,
    )
    expect(byId(container, 'error')!.textContent).toBe('Taken')
    await type(input(container), 'b@c.d')
    expect(byId(container, 'error')).toBe(null)
    await type(input(container), '')
    await act(async () => actionsRef.current!.validate('email'))
    expect(byId(container, 'error')!.textContent).toBe(input(container).validationMessage)
  })

  it('keeps an author `noValidate={false}`', async () => {
    const { container } = await render(<Form noValidate={false} />)
    expect(container.querySelector('form')!.noValidate).toBe(false)
  })

  it('renders on the server, and hydrates with no warning', async () => {
    const element = (
      <Form errors={{ email: 'Taken' }}>
        <Fieldset.Root>
          <Fieldset.Legend>Account</Fieldset.Legend>
          <Email />
        </Fieldset.Root>
      </Form>
    )
    const html = renderToString(element)
    expect(html).toContain('data-invalid=""')
    expect(html).toContain('Taken')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    error.mockRestore()
    warn.mockRestore()
    expect(container.querySelector('fieldset')!.getAttribute('aria-labelledby')).toBe(
      container.querySelector('fieldset > div')!.id,
    )
    act(() => root!.unmount())
    container.remove()
  })
})
