import { afterEach, describe, expect, it } from 'vitest'
import { Input } from '../../solid/input.tsx'
import { inputClassName } from '../../styles/input.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

describe('Input', () => {
  itRendersParts([
    { name: 'Input', Component: Input, slot: 'input', tag: 'input', className: inputClassName },
  ])

  it('renders the Base UI Input, which sets data-disabled', async () => {
    await render(() => <Input type="email" disabled />)
    const input = slot('input') as HTMLInputElement
    expect(input.type).toBe('email')
    expect(input.disabled).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
  })
})
