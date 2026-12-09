import { afterEach, describe, expect, it, vi } from 'vitest'
import { Input } from '../../angular/input/input.ts'
import { inputClassName } from '../../styles/input.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Input', () => {
  itRendersParts([
    {
      name: 'Input',
      imports: [Input],
      template: `<input uiInput class="mt-7" />`,
      slot: 'input',
      tag: 'input',
      className: inputClassName,
    },
  ])

  it('renders the Base UI Input, which sets data-disabled', async () => {
    await renderTemplate([Input], `<input uiInput type="email" disabled />`)
    const input = slot('input') as HTMLInputElement
    expect(input.type).toBe('email')
    expect(input.disabled).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
  })

  it('passes the valueChange output of the Base UI Input', async () => {
    const onChange = vi.fn()
    const { component } = await renderTemplate(
      [Input],
      `<input uiInput (valueChange)="onChange($event.value)" />`,
    )
    Object.assign(component, { onChange })
    const input = slot('input') as HTMLInputElement
    input.value = 'hello'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    expect(onChange).toHaveBeenCalledWith('hello')
  })
})
