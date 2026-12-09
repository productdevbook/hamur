import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { checkboxGroupClassName } from '../../styles/checkbox-group.ts'
import { radioGroupClassName } from '../../styles/radio-group.ts'
import { Checkbox } from '../../vue/checkbox'
import { CheckboxGroup } from '../../vue/checkbox-group'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

function checkboxes() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="checkbox"]')]
}

describe('CheckboxGroup', () => {
  itRendersParts([
    {
      name: 'CheckboxGroup',
      Component: CheckboxGroup,
      slot: 'checkbox-group',
      tag: 'div',
      className: checkboxGroupClassName,
    },
  ])

  it("takes Radio Group's classes, its neighbour in base-vega", () => {
    expect(checkboxGroupClassName).toBe(radioGroupClassName)
  })

  it('checks the Base UI group value of its checkboxes', async () => {
    await render(() =>
      h(CheckboxGroup, { 'aria-label': 'Fruits', defaultValue: ['apple'] }, () => [
        h(Checkbox, { name: 'apple', value: 'apple' }),
        h(Checkbox, { name: 'pear', value: 'pear' }),
      ]),
    )
    const [apple, pear] = checkboxes()
    expect(apple.hasAttribute('data-checked')).toBe(true)
    expect(pear.hasAttribute('data-checked')).toBe(false)

    pear.click()
    await nextTick()
    expect(pear.hasAttribute('data-checked')).toBe(true)
    expect(apple.hasAttribute('data-checked')).toBe(true)
  })

  it('sets data-disabled on the group and its checkboxes when disabled', async () => {
    await render(() => h(CheckboxGroup, { disabled: true }, () => h(Checkbox, { value: 'apple' })))
    expect(slot('checkbox-group')!.hasAttribute('data-disabled')).toBe(true)
    expect(checkboxes()[0].hasAttribute('data-disabled')).toBe(true)
  })
})
