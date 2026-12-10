import { Component, signal } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Editable } from '../src/editable'
import { Field } from '../src/field'
import { flush, render, screen } from './helpers'

describe('Editable smoke', () => {
  it('edits, commits and cancels from a template', async () => {
    @Component({
      imports: [Editable, Field],
      template: `<div hamurFieldRoot name="displayName">
        <label hamurFieldLabel>Display name</label>
        <div hamurEditableRoot [value]="name()" (valueChange)="name.set($event.value)">
          <span hamurEditablePreview data-testid="preview"></span>
          <input hamurEditableInput data-testid="input" />
          <button hamurEditableSubmitTrigger>✓</button>
          <button hamurEditableCancelTrigger>×</button>
        </div>
      </div>`,
    })
    class Host {
      name = signal('Jane Doe')
    }
    const { user, component } = await render(Host)
    const preview = screen.getByRole('button', { name: 'Display name Jane Doe' })
    expect(preview).toBe(screen.getByTestId('preview'))
    expect(preview).toHaveAttribute('tabindex', '0')
    expect(screen.queryByTestId('input')).toBe(null)
    expect(screen.queryByRole('button', { name: 'Save Display name' })).toBe(null)
    expect(document.querySelector('input[type="hidden"][name="displayName"]')).toHaveAttribute(
      'value',
      'Jane Doe',
    )

    await user.click(preview)
    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input).toHaveFocus()
    expect(input.value).toBe('Jane Doe')
    expect(input.selectionStart).toBe(0)
    expect(input.selectionEnd).toBe('Jane Doe'.length)
    expect(screen.getByRole('textbox', { name: 'Display name' })).toBe(input)
    expect(screen.queryByTestId('preview')).toBe(null)

    await user.keyboard('Ada{Enter}')
    await flush()
    expect(component.name()).toBe('Ada')
    expect(screen.queryByTestId('input')).toBe(null)
    expect(screen.getByTestId('preview')).toHaveFocus()
    expect(screen.getByTestId('preview').textContent).toBe('Ada')

    await user.click(screen.getByTestId('preview'))
    await user.keyboard('Grace')
    await user.click(screen.getByRole('button', { name: 'Cancel Display name' }))
    await flush()
    expect(component.name()).toBe('Ada')
    expect(screen.getByTestId('preview').textContent).toBe('Ada')
  })

  it.each([
    { name: 'uncontrolled draft', controlled: false },
    { name: 'controlled draft', controlled: true },
  ])('keeps every key typed without a pause with a $name', async ({ controlled }) => {
    @Component({
      imports: [Editable],
      template: `@if (controlled) {
          <div
            hamurEditableRoot
            [value]="name()"
            (valueChange)="name.set($event.value)"
            [inputValue]="draft()"
            (inputValueChange)="draft.set($event.value)"
          >
            <span hamurEditablePreview data-testid="preview"></span>
            <input hamurEditableInput aria-label="Name" data-testid="input" />
          </div>
        } @else {
          <div hamurEditableRoot [value]="name()" (valueChange)="name.set($event.value)">
            <span hamurEditablePreview data-testid="preview"></span>
            <input hamurEditableInput aria-label="Name" data-testid="input" />
          </div>
        }`,
    })
    class Host {
      controlled = controlled
      name = signal('')
      draft = signal('')
    }
    const { component } = await render(Host)
    screen.getByTestId('preview').focus()
    await userEvent.setup({ delay: null }).keyboard('{Enter}Ada Lovelace{Enter}')
    await flush()
    expect(component.name()).toBe('Ada Lovelace')
  })

  it('commits a textarea with Ctrl+Enter and types a line break with Enter', async () => {
    @Component({
      imports: [Editable],
      template: `<div hamurEditableRoot [value]="bio()" (valueChange)="bio.set($event.value)">
        <span hamurEditablePreview data-testid="preview"></span>
        <textarea hamurEditableInput aria-label="Bio" data-testid="input"></textarea>
        <button hamurEditableEditTrigger data-testid="edit">✎</button>
      </div>`,
    })
    class Host {
      bio = signal('Hi')
    }
    const { user, component } = await render(Host)
    expect(screen.getByTestId('preview')).toHaveAttribute('tabindex', '-1')
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const input = screen.getByTestId('input') as HTMLTextAreaElement
    expect(input).toHaveFocus()
    expect(input).not.toHaveAttribute('type')
    await user.keyboard('{End}{Enter}there{Control>}{Enter}{/Control}')
    await flush()
    expect(component.bio()).toBe('Hi\nthere')
    expect(screen.getByTestId('edit')).toHaveFocus()
  })
})
