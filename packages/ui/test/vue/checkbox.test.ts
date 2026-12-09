import { h, nextTick, shallowRef } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { checkboxClassName, checkboxIndicatorClassName } from '../../styles/checkbox.ts'
import { Checkbox } from '../../vue/checkbox'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

describe('Checkbox', () => {
  itRendersParts([
    {
      name: 'Checkbox',
      Component: Checkbox,
      slot: 'checkbox',
      tag: 'span',
      className: checkboxClassName,
    },
  ])

  it('toggles data-checked on the Base UI checkbox and shows the indicator when clicked', async () => {
    await render(() => h(Checkbox, { 'aria-label': 'Accept' }))
    const checkbox = slot('checkbox')!
    expect(checkbox.hasAttribute('data-checked')).toBe(false)
    expect(checkbox.hasAttribute('data-unchecked')).toBe(true)
    expect(slot('checkbox-indicator')).toBe(null)

    checkbox.click()
    await nextTick()
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    const indicator = slot('checkbox-indicator')!
    expect(indicator.getAttribute('class')).toBe(checkboxIndicatorClassName)
    expect(indicator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('sets data-disabled when disabled', async () => {
    await render(() => h(Checkbox, { disabled: true }))
    expect(slot('checkbox')!.hasAttribute('data-disabled')).toBe(true)
  })

  it("follows v-model:checked, the Base UI checkbox's model", async () => {
    const checked = shallowRef(true)
    await render(() =>
      h(Checkbox, {
        checked: checked.value,
        'onUpdate:checked': (next: boolean) => {
          checked.value = next
        },
      }),
    )
    const checkbox = slot('checkbox')!
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    checkbox.click()
    await nextTick()
    expect(checked.value).toBe(false)
    expect(checkbox.hasAttribute('data-checked')).toBe(false)
  })
})
