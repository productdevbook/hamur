import { createApp, h, nextTick, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { Field } from '../src/field'
import { Input } from '../src/input'

describe('Field.Control', () => {
  it('keeps typed text through re-renders when uncontrolled', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const label = ref('a')
    const app = createApp(() =>
      h(Field.Root, { name: 'email', 'data-label': label.value }, () =>
        h(Field.Control, { defaultValue: 'start' }),
      ),
    )
    app.mount(container)
    await nextTick()

    const input = container.querySelector('input')!
    expect(input.value).toBe('start')
    input.value = 'typed'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    label.value = 'b'
    await nextTick()

    expect(input.value).toBe('typed')
    app.unmount()
    container.remove()
  })
})

describe('Input', () => {
  it('emits valueChange and updates v-model:value as the user types', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const value = ref('start')
    const changes: Array<[string, string]> = []
    const app = createApp(() =>
      h(Input, {
        value: value.value,
        'onUpdate:value': (next: string) => {
          value.value = next
        },
        onValueChange: (next: string, details: { reason: string }) => {
          changes.push([next, details.reason])
        },
      }),
    )
    app.mount(container)
    await nextTick()

    const input = container.querySelector('input')!
    expect(input.value).toBe('start')
    input.value = 'typed'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()

    expect(changes).toEqual([['typed', 'none']])
    expect(value.value).toBe('typed')
    expect(input.value).toBe('typed')
    app.unmount()
    container.remove()
  })
})
