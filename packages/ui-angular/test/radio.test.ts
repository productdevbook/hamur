import { Component } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { Field } from '../src/field'
import { Radio } from '../src/radio'
import { render, screen } from './helpers'

describe('Radio smoke', () => {
  it('renders the role, the state attributes and the hidden input after the root', async () => {
    @Component({
      imports: [Radio],
      template: `
        <span hamurRadioRoot value="" data-testid="checked"
          ><span hamurRadioIndicator data-testid="indicator"></span
        ></span>
        <span hamurRadioRoot value="a" data-testid="unchecked"
          ><span hamurRadioIndicator data-testid="indicator-a"></span
        ></span>
      `,
    })
    class Host {}
    const { container } = await render(Host)
    // Outside a group, only the radio with the empty value counts as checked.
    const checked = screen.getByTestId('checked')
    const unchecked = screen.getByTestId('unchecked')
    expect(checked).toHaveAttribute('role', 'radio')
    expect(checked).toHaveAttribute('aria-checked', 'true')
    expect(checked).toHaveAttribute('data-checked')
    expect(unchecked).toHaveAttribute('aria-checked', 'false')
    expect(unchecked).toHaveAttribute('data-unchecked')
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-checked')
    expect(screen.queryByTestId('indicator-a')).toBe(null)
    const inputs = Array.from(container.querySelectorAll('input'))
    expect(inputs.map((input) => input.type)).toEqual(['radio', 'radio'])
    expect(inputs[0].previousElementSibling).toBe(checked)
    expect(inputs[1].value).toBe('a')
  })

  it('keeps the indicator with keepMounted', async () => {
    @Component({
      imports: [Radio],
      template: `<span hamurRadioRoot value="a"
        ><span hamurRadioIndicator keepMounted data-testid="indicator"></span
      ></span>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-unchecked')
  })

  it('throws outside a root, with upstream text', async () => {
    @Component({ imports: [Radio], template: `<span hamurRadioIndicator></span>` })
    class Host {}
    await expect(render(Host)).rejects.toThrow(
      'Base UI: RadioRootContext is missing. Radio parts must be placed within <Radio.Root>.',
    )
  })

  it('puts the id on the button with nativeButton and on the input otherwise', async () => {
    @Component({
      imports: [Radio],
      template: `
        <span hamurRadioRoot id="x" value="a" data-testid="a"></span>
        <button hamurRadioRoot nativeButton id="y" value="b" data-testid="b"></button>
      `,
    })
    class Host {}
    const { container } = await render(Host)
    const [a, b] = [screen.getByTestId('a'), screen.getByTestId('b')]
    expect(a.id).not.toBe('x')
    expect(b.id).toBe('y')
    const inputs = container.querySelectorAll('input')
    expect(inputs[0].id).toBe('x')
    expect(inputs[1].id).toBe('')
  })

  it('does not toggle on Enter and ignores a disabled radio', async () => {
    @Component({
      imports: [Radio],
      template: `
        <span hamurRadioRoot value="" tabindex="0" data-testid="a"></span>
        <span hamurRadioRoot value="b" disabled data-testid="b"></span>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    const a = screen.getByTestId('a')
    a.focus()
    await user.keyboard('{Enter}')
    expect(a).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByTestId('b')).toHaveAttribute('data-disabled')
  })

  it('reports itself filled to the field', async () => {
    @Component({
      imports: [Radio, Field],
      template: `<div hamurFieldRoot name="x" data-testid="field">
        <span hamurRadioRoot value="" data-testid="root"></span>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('role', 'radio')
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
  })
})
