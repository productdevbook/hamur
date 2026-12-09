import { h, nextTick, shallowRef } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { inputClassName } from '../../styles/input.ts'
import { Input } from '../../vue/input'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

describe('Input', () => {
  itRendersParts([
    { name: 'Input', Component: Input, slot: 'input', tag: 'input', className: inputClassName },
  ])

  it('renders the Base UI Input, which sets data-disabled', async () => {
    await render(() => h(Input, { type: 'email', disabled: true }))
    const input = slot('input') as HTMLInputElement
    expect(input.type).toBe('email')
    expect(input.disabled).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
  })

  it("follows v-model:value, the Base UI Input's model", async () => {
    const value = shallowRef('a')
    await render(() =>
      h(Input, {
        value: value.value,
        'onUpdate:value': (next: string) => {
          value.value = next
        },
      }),
    )
    const input = slot('input') as HTMLInputElement
    expect(input.value).toBe('a')
    input.value = 'ab'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(value.value).toBe('ab')
  })
})
