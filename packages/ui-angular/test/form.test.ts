import { Component, viewChild, viewChildren } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form, FormRoot } from '../src/form'
import { render, screen } from './helpers'

describe('Form smoke', () => {
  it('validates on submit and emits values', async () => {
    const onSubmit = vi.fn()
    @Component({
      imports: [Form, Field],
      template: `
        <form hamurForm (formSubmit)="onSubmit($event.values)">
          <div hamurFieldRoot name="a"><input hamurFieldControl required /></div>
          <button type="submit">Send</button>
        </form>
      `,
    })
    class Host {
      onSubmit = onSubmit
    }
    const { user } = await render(Host)
    await user.click(screen.getByText('Send'))
    expect(onSubmit).not.toHaveBeenCalled()
    await user.type(screen.getByRole('textbox'), 'x')
    await user.click(screen.getByText('Send'))
    expect(onSubmit).toHaveBeenCalledWith({ a: 'x' })
  })

  // `injectFormRoot` asks an output whether a template listens to it through the private
  // `OutputEmitterRef.listeners`: a native submit must go on when none does.
  it('finds the template listeners of formSubmit where Angular keeps them', async () => {
    @Component({
      imports: [Form],
      template: `
        <form hamurForm (formSubmit)="noop()" data-testid="with"></form>
        <form hamurForm data-testid="without"></form>
      `,
    })
    class Host {
      readonly forms = viewChildren(FormRoot)
      noop() {}
    }
    const { component } = await render(Host)
    const [withListener, without] = component.forms() as unknown as { formSubmit: object }[]
    expect((withListener.formSubmit as { listeners?: unknown[] }).listeners).toHaveLength(1)
    expect((without.formSubmit as { listeners?: unknown[] | null }).listeners ?? null).toBe(null)
  })

  it('runs submitAction when nothing listens to formSubmit', async () => {
    const send = vi.fn()
    @Component({
      imports: [Form],
      template: `<form hamurForm [submitAction]="send" data-testid="form"></form>`,
    })
    class Host {
      send = send
    }
    await render(Host)
    const event = new Event('submit', { cancelable: true, bubbles: true })
    screen.getByTestId('form').dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('submits natively when nothing listens to formSubmit', async () => {
    @Component({
      imports: [Form],
      template: `<form hamurForm data-testid="form"></form>`,
    })
    class Host {
      readonly form = viewChild.required(FormRoot)
    }
    await render(Host)
    const event = new Event('submit', { cancelable: true, bubbles: true })
    screen.getByTestId('form').dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })
})
