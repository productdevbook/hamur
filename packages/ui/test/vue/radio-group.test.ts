import { h, nextTick, shallowRef } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/radio-group.ts'
import { RadioGroup, RadioGroupItem } from '../../vue/radio-group'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="radio-group-item"]')]
}

describe('RadioGroup', () => {
  itRendersParts([
    {
      name: 'RadioGroup',
      Component: RadioGroup,
      slot: 'radio-group',
      tag: 'div',
      className: styles.radioGroupClassName,
    },
    {
      name: 'RadioGroupItem',
      Component: RadioGroupItem,
      props: { value: 'a' },
      wrap: (child) => h(RadioGroup, null, () => child),
      slot: 'radio-group-item',
      tag: 'span',
      className: styles.radioGroupItemClassName,
    },
  ])

  it('sets data-checked on the clicked Base UI radio and shows its indicator', async () => {
    await render(() =>
      h(RadioGroup, { defaultValue: 'comfortable' }, () => [
        h(RadioGroupItem, { value: 'default', 'aria-label': 'Default' }),
        h(RadioGroupItem, { value: 'comfortable', 'aria-label': 'Comfortable' }),
      ]),
    )
    const [first, second] = items()
    expect(second.hasAttribute('data-checked')).toBe(true)
    expect(first.hasAttribute('data-checked')).toBe(false)

    first.click()
    await nextTick()
    expect(first.hasAttribute('data-checked')).toBe(true)
    expect(first.getAttribute('aria-checked')).toBe('true')
    expect(second.hasAttribute('data-checked')).toBe(false)
    const indicator = first.querySelector<HTMLElement>('[data-slot="radio-group-indicator"]')!
    expect(indicator.getAttribute('class')).toBe(styles.radioGroupIndicatorClassName)
    expect(indicator.firstElementChild!.getAttribute('class')).toBe(
      styles.radioGroupIndicatorDotClassName,
    )
  })

  it('sets data-disabled on its radios when disabled', async () => {
    await render(() => h(RadioGroup, { disabled: true }, () => h(RadioGroupItem, { value: 'a' })))
    expect(slot('radio-group-item')!.hasAttribute('data-disabled')).toBe(true)
  })

  it("follows v-model:value, the Base UI group's model", async () => {
    const value = shallowRef('a')
    await render(() =>
      h(
        RadioGroup,
        {
          value: value.value,
          'onUpdate:value': (next: string) => {
            value.value = next
          },
        },
        () => [h(RadioGroupItem, { value: 'a' }), h(RadioGroupItem, { value: 'b' })],
      ),
    )
    items()[1].click()
    await nextTick()
    expect(value.value).toBe('b')
    expect(items()[1].hasAttribute('data-checked')).toBe(true)
  })
})
