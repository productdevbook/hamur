import { afterEach, describe, expect, it } from 'vitest'
import { inputClassName } from '../../styles/input.ts'
import { Input } from '../../svelte/input'
import { mount, unmountAll } from './mount.ts'
import { itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

describe('Input', () => {
  itRendersParts([
    { name: 'Input', Component: Input, slot: 'input', tag: 'input', className: inputClassName },
  ])

  it('renders the Base UI Input, which sets data-disabled', async () => {
    await mount(Input, { type: 'email', disabled: true })
    const input = slot('input') as HTMLInputElement
    expect(input.type).toBe('email')
    expect(input.disabled).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
  })
})
