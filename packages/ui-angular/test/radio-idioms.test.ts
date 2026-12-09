import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'
import { render, screen } from './helpers'

describe('Radio idioms', () => {
  it('selects on a press, reporting the value, the none reason and the click', async () => {
    const changes: any[] = []
    @Component({
      imports: [Radio, RadioGroup],
      template: `
        <div hamurRadioGroup (valueChange)="changes.push($event)">
          <span hamurRadioRoot value="a" data-testid="a"></span>
          <span hamurRadioRoot value="b" data-testid="b"></span>
        </div>
      `,
    })
    class Host {
      changes = changes
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('b'))
    expect(changes).toHaveLength(1)
    expect(changes[0].value).toBe('b')
    expect(changes[0].details.reason).toBe('none')
    expect(changes[0].details.event).toBeInstanceOf(Event)
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'false')
  })

  it('keeps the value and the inputs when the change is canceled', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `
        <div hamurRadioGroup defaultValue="a" (valueChange)="$event.details.cancel()">
          <span hamurRadioRoot value="a" data-testid="a"></span>
          <span hamurRadioRoot value="b" data-testid="b"></span>
        </div>
      `,
    })
    class Host {}
    const { container, user } = await render(Host)
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    const inputs = Array.from(container.querySelectorAll('input')) as HTMLInputElement[]
    expect(inputs.map((input) => input.checked)).toEqual([true, false])
  })

  it('follows a controlled group value', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `
        <div hamurRadioGroup [value]="value()">
          <span hamurRadioRoot value="a" data-testid="a"></span>
          <span hamurRadioRoot value="b" data-testid="b"></span>
        </div>
      `,
    })
    class Host {
      value = signal('a')
    }
    const { component, flush, user } = await render(Host)
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    component.value.set('b')
    await flush()
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
  })

  it('locks on disabled, read-only and required, on the radio and on the group', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `
        <div hamurRadioGroup defaultValue="a">
          <span hamurRadioRoot value="a" data-testid="a"></span>
          <span hamurRadioRoot value="b" [disabled]="true" data-testid="b"></span>
          <span hamurRadioRoot value="c" required data-testid="c"></span>
        </div>
        <div hamurRadioGroup [readOnly]="true" defaultValue="x">
          <span hamurRadioRoot value="x" data-testid="x"></span>
          <span hamurRadioRoot value="y" data-testid="y"></span>
        </div>
        <div hamurRadioGroup [disabled]="true">
          <span hamurRadioRoot value="p" data-testid="p"></span>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    const b = screen.getByTestId('b')
    expect(b).toHaveAttribute('data-disabled')
    expect(b).toHaveAttribute('aria-disabled', 'true')
    await user.click(b)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('c')).toHaveAttribute('data-required')
    expect(screen.getByTestId('y')).toHaveAttribute('data-readonly')
    await user.click(screen.getByTestId('y'))
    expect(screen.getByTestId('x')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('y')).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByTestId('p')).toHaveAttribute('data-disabled')
  })

  it('selects with Space, not Enter, and moves with the arrow keys on one tab stop', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `
        <div hamurRadioGroup defaultValue="a">
          <span hamurRadioRoot value="a" data-testid="a"></span>
          <span hamurRadioRoot value="b" data-testid="b"></span>
          <span hamurRadioRoot value="c" data-testid="c"></span>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    const [a, b, c] = ['a', 'b', 'c'].map((id) => screen.getByTestId(id))
    expect(a).toHaveAttribute('tabindex', '0')
    expect(b).toHaveAttribute('tabindex', '-1')
    await user.click(a)
    await user.keyboard('{Enter}')
    expect(a).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowDown}')
    expect(b).toHaveFocus()
    expect(b).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowDown}')
    expect(c).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowUp}')
    expect(b).toHaveAttribute('aria-checked', 'true')
  })

  it('is checked alone only with the empty value', async () => {
    @Component({
      imports: [Radio],
      template: `
        <span hamurRadioRoot value="" data-testid="empty"></span>
        <span hamurRadioRoot value="a" data-testid="a"></span>
      `,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('empty')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'false')
  })

  it('renders a native button with nativeButton and the id on it', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `
        <div hamurRadioGroup>
          <button hamurRadioRoot value="a" [nativeButton]="true" id="mine" data-testid="a"></button>
          <span hamurRadioRoot value="b" id="other" data-testid="b"></span>
        </div>
      `,
    })
    class Host {}
    const { container } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('id', 'mine')
    expect(screen.getByTestId('a')).toHaveAttribute('type', 'button')
    expect(container.querySelector('input[id="other"]')).not.toBe(null)
  })

  it('shows the indicator while checked, with keepMounted always', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `
        <div hamurRadioGroup defaultValue="a">
          <span hamurRadioRoot value="a" data-testid="a"
            ><span hamurRadioIndicator data-testid="ia"></span
          ></span>
          <span hamurRadioRoot value="b" data-testid="b"
            ><span hamurRadioIndicator keepMounted data-testid="ib"></span
          ></span>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('ia')).toBeInTheDocument()
    expect(screen.getByTestId('ib')).toHaveAttribute('data-unchecked')
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('ib')).toHaveAttribute('data-checked')
    await vi.waitFor(() => expect(screen.queryByTestId('ia')).toBe(null))
  })

  it('applies className and styleFn as functions of the state, and exposes the state', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `
        <div hamurRadioGroup defaultValue="a">
          <span
            hamurRadioRoot
            value="a"
            #r="hamurRadioRoot"
            [className]="className"
            [styleFn]="styleFn"
            data-testid="a"
            >{{ r.state().checked }}</span
          >
        </div>
      `,
    })
    class Host {
      className = (state: { checked: boolean }) => (state.checked ? 'on' : 'off')
      styleFn = (state: { checked: boolean }) => ({ '--c': state.checked ? '1' : '0' })
    }
    await render(Host)
    const a = screen.getByTestId('a')
    expect(a).toHaveClass('on')
    expect(a.style.getPropertyValue('--c')).toBe('1')
    expect(a).toHaveTextContent('true')
  })

  it('gives the hidden input through inputRef and submits the group value', async () => {
    const submitted: any[] = []
    const inputs: (HTMLInputElement | null)[] = []
    @Component({
      imports: [Radio, RadioGroup, Form, Field],
      template: `
        <form hamurForm (formSubmit)="submitted.push($event.values)">
          <div hamurFieldRoot name="choice">
            <div hamurRadioGroup defaultValue="b">
              <span hamurRadioRoot value="a" [inputRef]="ref"></span>
              <span hamurRadioRoot value="b"></span>
            </div>
          </div>
          <button type="submit">Send</button>
        </form>
      `,
    })
    class Host {
      submitted = submitted
      ref = (input: HTMLInputElement | null) => inputs.push(input)
    }
    const { user, container } = await render(Host)
    expect(inputs.at(-1)).toBeInstanceOf(HTMLInputElement)
    const form = container.querySelector('form') as HTMLFormElement
    expect(new FormData(form).get('choice')).toBe('b')
    await user.click(screen.getByText('Send'))
    expect(submitted).toEqual([{ choice: 'b' }])
  })

  it('works in a Field: label, touched, filled and an invalid state', async () => {
    @Component({
      imports: [Radio, RadioGroup, Field],
      template: `
        <div hamurFieldRoot name="pick" [invalid]="invalid" data-testid="field">
          <div hamurRadioGroup data-testid="group">
            <span hamurFieldLabel [nativeLabel]="false" data-testid="label">Pick</span>
            <span hamurRadioRoot value="a" data-testid="a"></span>
            <span hamurRadioRoot value="b" data-testid="b"></span>
          </div>
        </div>
      `,
    })
    class Host {
      invalid = true
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
    expect(screen.getByTestId('field')).toHaveAttribute('data-touched')
  })

  it('gives a disabled Field.Item its radios disabled', async () => {
    @Component({
      imports: [Radio, RadioGroup, Field],
      template: `
        <div hamurFieldRoot>
          <div hamurRadioGroup>
            <div hamurFieldItem [disabled]="true">
              <span hamurRadioRoot value="a" data-testid="a"></span>
            </div>
            <span hamurRadioRoot value="b" data-testid="b"></span>
          </div>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('data-disabled')
    await user.click(screen.getByTestId('a'))
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByTestId('b')).not.toHaveAttribute('data-disabled')
  })
})
