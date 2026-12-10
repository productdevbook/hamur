import { Component, Directive, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import {
  Field,
  FieldDescription,
  unstable_provideOptionalFieldRoot,
  unstable_useHasFieldRoot,
} from '../src/field'
import { render, screen } from './helpers'

describe('Field smoke', () => {
  it('wires label, control, description and error', async () => {
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot data-testid="root" name="email" [validate]="validate">
          <label hamurFieldLabel>Email</label>
          <input hamurFieldControl required />
          <p hamurFieldDescription data-testid="description">Hint</p>
          <div hamurFieldError data-testid="error"></div>
          <ng-template hamurFieldValidity let-state
            ><span data-testid="validity">{{ state.validity.valid }}</span></ng-template
          >
        </div>
      `,
    })
    class Host {
      validate = (value: unknown) => (value === 'bad' ? 'Not allowed' : null)
    }
    const { user } = await render(Host)
    const input = screen.getByRole('textbox')
    const label = screen.getByText('Email')
    expect(label).toHaveAttribute('for', input.id)
    expect(input).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    await user.type(input, 'bad')
    await user.tab()
    expect(screen.getByTestId('root')).toHaveAttribute('data-touched')
  })

  it('shows the error only when there is one', async () => {
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot [validate]="validate" validationMode="onChange">
          <input hamurFieldControl />
          <div hamurFieldError data-testid="error"></div>
        </div>
      `,
    })
    class Host {
      validate = (value: unknown) => (value === 'bad' ? 'Not allowed' : null)
    }
    const { user } = await render(Host)
    expect(screen.queryByTestId('error')).toBe(null)
    await user.type(screen.getByRole('textbox'), 'bad')
    expect(screen.getByTestId('error')).toHaveTextContent('Not allowed')
    await user.clear(screen.getByRole('textbox'))
    expect(screen.queryByTestId('error')).toBe(null)
  })

  it('takes the error element out of the document and puts it back at the same place', async () => {
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot data-testid="root">
          <span>before</span>
          <div hamurFieldError [match]="match()" data-testid="error">Message</div>
          <span>after</span>
        </div>
      `,
    })
    class Host {
      match = signal(false)
    }
    const { component, flush } = await render(Host)
    const root = screen.getByTestId('root')
    expect(screen.queryByTestId('error')).toBe(null)
    component.match.set(true)
    await flush()
    expect(Array.from(root.children).map((child) => child.textContent)).toEqual([
      'before',
      'Message',
      'after',
    ])
    component.match.set(false)
    await flush()
    expect(screen.queryByTestId('error')).toBe(null)
    expect(Array.from(root.children).map((child) => child.textContent)).toEqual(['before', 'after'])
  })

  it('renders the validation message when the error has no content', async () => {
    @Component({
      imports: [Field],
      template: `
        <div hamurFieldRoot [validate]="validate" validationMode="onChange">
          <input hamurFieldControl />
          <div hamurFieldError data-testid="error"></div>
        </div>
      `,
    })
    class Host {
      validate = () => ['first', 'second']
    }
    const { user } = await render(Host)
    await user.type(screen.getByRole('textbox'), 'a')
    expect(screen.getByTestId('error').querySelectorAll('li').length).toBe(2)
  })

  it('unstable_useHasFieldRoot is true only under a Field.Root', async () => {
    @Directive({ selector: '[probe]', host: { '[attr.data-in-field]': 'inField' } })
    class Probe {
      readonly inField = unstable_useHasFieldRoot()
    }
    @Component({
      imports: [Field, Probe],
      template: `
        <div hamurFieldRoot><span probe data-testid="inside"></span></div>
        <span probe data-testid="outside"></span>
      `,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('inside')).toHaveAttribute('data-in-field', 'true')
    expect(screen.getByTestId('outside')).toHaveAttribute('data-in-field', 'false')
  })

  it('FieldDescription outside a Field renders as a plain element', async () => {
    @Directive({
      selector: '[describe]',
      hostDirectives: [FieldDescription],
      providers: unstable_provideOptionalFieldRoot,
    })
    class Describe {}
    @Component({
      imports: [Describe],
      template: `<p describe data-testid="description">Hint</p>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('description')).toHaveTextContent('Hint')
  })
})
