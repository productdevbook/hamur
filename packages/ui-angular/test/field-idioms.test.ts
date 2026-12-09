import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Form } from '../src/form'
import { render, screen } from './helpers'

describe('Field idioms', () => {
  it('names the control with the label and describes it with the description and the error', async () => {
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot name="email" [invalid]="true">
          <label hamurFieldLabel>Email</label>
          <input hamurFieldControl />
          <p hamurFieldDescription data-testid="description">Hint</p>
          <div hamurFieldError [match]="true" data-testid="error">Bad</div>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    const input = screen.getByRole('textbox')
    expect(screen.getByText('Email')).toHaveAttribute('for', input.id)
    const description = screen.getByTestId('description')
    const error = screen.getByTestId('error')
    expect(input.getAttribute('aria-describedby')?.split(' ')).toEqual([description.id, error.id])
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAttribute('data-invalid')
  })

  it('validates with a list of messages, an async validator and a single message', async () => {
    const results: Record<string, any> = {
      list: ['first', 'second'],
      async: Promise.resolve('Taken'),
      single: 'Only one',
    }
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot [validate]="validate()" validationMode="onChange">
          <input hamurFieldControl />
          <div hamurFieldError data-testid="error"></div>
        </div>
      `,
    })
    class Host {
      validate = signal<() => string | string[] | null | Promise<string | string[] | null>>(
        () => results.list,
      )
    }
    const { user, component } = await render(Host)
    const input = screen.getByRole('textbox')
    await user.type(input, 'a')
    expect(screen.getByTestId('error').querySelectorAll('li')).toHaveLength(2)
    component.validate.set(() => results.single)
    await user.type(input, 'b')
    expect(screen.getByTestId('error')).toHaveTextContent('Only one')
    expect(screen.getByTestId('error').querySelector('li')).toBe(null)
    component.validate.set(() => results.async)
    await user.type(input, 'c')
    await vi.waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent('Taken'))
  })

  it('runs validation through actionsRef', async () => {
    const actions: { current: { validate(): void } | null } = { current: null }
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot [actionsRef]="actions" [validate]="validate">
          <input hamurFieldControl />
          <div hamurFieldError data-testid="error"></div>
        </div>
      `,
    })
    class Host {
      actions = actions
      validate = () => 'Nope'
    }
    const { flush } = await render(Host)
    expect(screen.queryByTestId('error')).toBe(null)
    actions.current!.validate()
    await flush()
    expect(screen.getByTestId('error')).toHaveTextContent('Nope')
  })

  it('follows controlled invalid, dirty and touched', async () => {
    @Component({
      imports: [Field],
      template: `
        <div
          hamurFieldRoot
          data-testid="root"
          [invalid]="invalid()"
          [dirty]="dirty()"
          [touched]="touched()"
        >
          <input hamurFieldControl />
        </div>
      `,
    })
    class Host {
      invalid = signal(false)
      dirty = signal(false)
      touched = signal(false)
    }
    const { component, flush, user } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root).not.toHaveAttribute('data-invalid')
    component.invalid.set(true)
    component.dirty.set(true)
    component.touched.set(true)
    await flush()
    expect(root).toHaveAttribute('data-invalid')
    expect(root).toHaveAttribute('data-dirty')
    expect(root).toHaveAttribute('data-touched')
    await user.type(screen.getByRole('textbox'), 'x')
    component.dirty.set(false)
    await flush()
    expect(root).not.toHaveAttribute('data-dirty')
  })

  it('reports focused, filled, dirty and touched on every part', async () => {
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot data-testid="root">
          <label hamurFieldLabel data-testid="label">Name</label>
          <input hamurFieldControl />
          <p hamurFieldDescription data-testid="description">Hint</p>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    const input = screen.getByRole('textbox')
    await user.click(input)
    for (const id of ['root', 'label', 'description']) {
      expect(screen.getByTestId(id)).toHaveAttribute('data-focused')
    }
    await user.type(input, 'x')
    await user.tab()
    for (const id of ['root', 'label', 'description']) {
      expect(screen.getByTestId(id)).not.toHaveAttribute('data-focused')
      expect(screen.getByTestId(id)).toHaveAttribute('data-filled')
      expect(screen.getByTestId(id)).toHaveAttribute('data-dirty')
      expect(screen.getByTestId(id)).toHaveAttribute('data-touched')
    }
  })

  it('applies className and styleFn as functions of the state', async () => {
    @Component({
      imports: [Field],
      template: `
        <div
          hamurFieldRoot
          data-testid="root"
          [disabled]="true"
          [className]="className"
          [styleFn]="styleFn"
        >
          <label hamurFieldLabel data-testid="label" [className]="className">Name</label>
        </div>
      `,
    })
    class Host {
      className = (state: { disabled: boolean }) => (state.disabled ? 'is-disabled' : 'enabled')
      styleFn = (state: { disabled: boolean }) => ({ '--x': state.disabled ? '1' : '0' })
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('is-disabled')
    expect(screen.getByTestId('root').style.getPropertyValue('--x')).toBe('1')
    expect(screen.getByTestId('label')).toHaveClass('is-disabled')
  })

  it('focuses the control when a non-native label is clicked', async () => {
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot>
          <span hamurFieldLabel [nativeLabel]="false" data-testid="label">Name</span>
          <input hamurFieldControl />
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('label'))
    expect(screen.getByRole('textbox')).toHaveFocus()
  })

  it('disables the label, description and control of an Item', async () => {
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot>
          <div hamurFieldItem [disabled]="true" data-testid="item">
            <label hamurFieldLabel data-testid="label">A</label>
            <p hamurFieldDescription data-testid="description">B</p>
            <input hamurFieldControl />
          </div>
          <label hamurFieldLabel data-testid="outside">C</label>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    for (const id of ['item', 'label', 'description']) {
      expect(screen.getByTestId(id)).toHaveAttribute('data-disabled')
    }
    expect(screen.getByTestId('outside')).not.toHaveAttribute('data-disabled')
  })

  it('shows an Error for match true and for a ValidityState key', async () => {
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot validationMode="onBlur">
          <input hamurFieldControl required />
          <div hamurFieldError [match]="true" data-testid="always">A</div>
          <div hamurFieldError match="valueMissing" data-testid="missing">B</div>
          <div hamurFieldError match="typeMismatch" data-testid="mismatch">C</div>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('always')).toBeInTheDocument()
    expect(screen.queryByTestId('missing')).toBe(null)
    await user.type(screen.getByRole('textbox'), 'x')
    await user.clear(screen.getByRole('textbox'))
    await user.tab()
    expect(screen.getByTestId('missing')).toBeInTheDocument()
    expect(screen.queryByTestId('mismatch')).toBe(null)
  })

  it('renders Field.Validity with the validity of the field', async () => {
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot validationMode="onBlur">
          <input hamurFieldControl required />
          <ng-template hamurFieldValidity let-state>
            <span data-testid="validity">{{ state.validity.valueMissing }}</span>
          </ng-template>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    await user.type(screen.getByRole('textbox'), 'x')
    await user.clear(screen.getByRole('textbox'))
    await user.tab()
    expect(screen.getByTestId('validity')).toHaveTextContent('true')
  })

  it('uses Field.Control as an input with value, valueChange, defaultValue, id, name and disabled', async () => {
    const changes: any[] = []
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot>
          <input
            hamurFieldControl
            id="mine"
            name="mine"
            [value]="value()"
            (valueChange)="changes.push($event)"
          />
          <input hamurFieldControl data-testid="second" [defaultValue]="'d'" [disabled]="true" />
        </div>
      `,
    })
    class Host {
      value = signal('a')
      changes = changes
    }
    const { user, component, flush } = await render(Host)
    const [first] = screen.getAllByRole('textbox') as HTMLInputElement[]
    expect(first).toHaveAttribute('id', 'mine')
    await user.type(first, 'b')
    expect(changes.at(-1).value).toBe('ab')
    expect(first.value).toBe('a')
    component.value.set('z')
    await flush()
    expect(first.value).toBe('z')
    expect(screen.getByTestId('second')).toBeDisabled()
  })

  it('has no field outside a Field.Root', async () => {
    @Component({
      imports: [Field],
      template: `<label hamurFieldLabel>x</label>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/FieldRootContext is missing/)
  })
})

describe('Fieldset idioms', () => {
  it('is named by its legend, disabled and nested', async () => {
    @Component({
      imports: [Fieldset, Field],
      template: `
        <fieldset hamurFieldsetRoot [disabled]="true" data-testid="outer">
          <div hamurFieldsetLegend data-testid="legend">Legend</div>
          <fieldset hamurFieldsetRoot data-testid="inner">
            <div hamurFieldRoot data-testid="field"><input hamurFieldControl /></div>
          </fieldset>
        </fieldset>
      `,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('outer')).toHaveAttribute(
      'aria-labelledby',
      screen.getByTestId('legend').id,
    )
    expect(screen.getByTestId('outer')).toBeDisabled()
    expect(screen.getByTestId('inner')).toBeDisabled()
    expect(screen.getByTestId('legend')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('field')).toHaveAttribute('data-disabled')
  })
})

describe('Form idioms', () => {
  it('stops an invalid submit, focuses the field and hands over values and details', async () => {
    const submitted: any[] = []
    const native = vi.fn()
    @Component({
      imports: [Form, Field],
      template: `
        <form hamurForm (submit)="native($event)" (formSubmit)="submitted.push($event)">
          <div hamurFieldRoot name="a"><input hamurFieldControl required /></div>
          <div hamurFieldRoot name="b"><input hamurFieldControl required data-testid="b" /></div>
          <button type="submit">Send</button>
        </form>
      `,
    })
    class Host {
      submitted = submitted
      native = native
    }
    const { user } = await render(Host)
    const [a, b] = screen.getAllByRole('textbox')
    await user.type(a, 'x')
    await user.click(screen.getByText('Send'))
    expect(native).not.toHaveBeenCalled()
    expect(submitted).toHaveLength(0)
    expect(b).toHaveFocus()
    await user.type(b, 'y')
    await user.click(screen.getByText('Send'))
    expect(native).toHaveBeenCalledTimes(1)
    expect(submitted).toHaveLength(1)
    expect(submitted[0].values).toEqual({ a: 'x', b: 'y' })
    expect(submitted[0].details.reason).toBe('none')
  })

  it('clears an external error when its field changes and replaces it with a new errors input', async () => {
    @Component({
      imports: [Form, Field],
      template: `
        <form hamurForm [errors]="errors()">
          <div hamurFieldRoot name="a">
            <input hamurFieldControl />
            <div hamurFieldError data-testid="error"></div>
          </div>
        </form>
      `,
    })
    class Host {
      errors = signal<Record<string, string>>({ a: 'Server says no' })
    }
    const { user, component, flush } = await render(Host)
    expect(screen.getByTestId('error')).toHaveTextContent('Server says no')
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true')
    await user.type(screen.getByRole('textbox'), 'x')
    expect(screen.queryByTestId('error')).toBe(null)
    component.errors.set({ a: 'Again' })
    await flush()
    expect(screen.getByTestId('error')).toHaveTextContent('Again')
  })

  it('validates one field or all through actionsRef and the directive', async () => {
    const actions: { current: { validate(name?: string): void } | null } = { current: null }
    @Component({
      imports: [Form, Field],
      template: `
        <form hamurForm [actionsRef]="actions" #form="hamurForm">
          <div hamurFieldRoot name="a">
            <input hamurFieldControl required />
            <div hamurFieldError data-testid="a"></div>
          </div>
          <div hamurFieldRoot name="b">
            <input hamurFieldControl required />
            <div hamurFieldError data-testid="b"></div>
          </div>
        </form>
      `,
    })
    class Host {
      actions = actions
    }
    const { flush } = await render(Host)
    actions.current!.validate('a')
    await flush()
    expect(screen.getByTestId('a')).toBeInTheDocument()
    expect(screen.queryByTestId('b')).toBe(null)
    actions.current!.validate()
    await flush()
    expect(screen.getByTestId('b')).toBeInTheDocument()
  })

  it('renders noValidate by default and lets the author turn it off', async () => {
    @Component({
      imports: [Form],
      template: `
        <form hamurForm data-testid="default"></form>
        <form hamurForm [noValidate]="false" data-testid="off"></form>
      `,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('default')).toHaveAttribute('novalidate')
    expect(screen.getByTestId('off')).not.toHaveAttribute('novalidate')
  })

  it('submits natively with the name of the field when no handler is given', async () => {
    @Component({
      imports: [Form, Field],
      template: `
        <form hamurForm data-testid="form">
          <div hamurFieldRoot name="a"><input hamurFieldControl /></div>
        </form>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    await user.type(screen.getByRole('textbox'), 'hello')
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(new FormData(form).get('a')).toBe('hello')
  })
})
