import { afterEach, describe, expect, it } from 'vitest'
import { checkboxGroupClassName } from '../../styles/checkbox-group.ts'
import { radioGroupClassName } from '../../styles/radio-group.ts'
import { Checkbox } from '../../svelte/checkbox'
import { CheckboxGroup } from '../../svelte/checkbox-group'
import { interact, unmountAll } from './mount.ts'
import { itRendersParts, mountGroup, slot } from './parts.ts'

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
    await mountGroup(CheckboxGroup, { 'aria-label': 'Fruits', defaultValue: ['apple'] }, [
      { Component: Checkbox, props: { name: 'apple', value: 'apple' } },
      { Component: Checkbox, props: { name: 'pear', value: 'pear' } },
    ])
    const [apple, pear] = checkboxes()
    expect(apple.hasAttribute('data-checked')).toBe(true)
    expect(pear.hasAttribute('data-checked')).toBe(false)

    await interact(() => pear.click())
    expect(pear.hasAttribute('data-checked')).toBe(true)
    expect(apple.hasAttribute('data-checked')).toBe(true)
  })

  it('sets data-disabled on the group and its checkboxes when disabled', async () => {
    await mountGroup(CheckboxGroup, { disabled: true }, [
      { Component: Checkbox, props: { value: 'apple' } },
    ])
    expect(slot('checkbox-group')!.hasAttribute('data-disabled')).toBe(true)
    expect(checkboxes()[0].hasAttribute('data-disabled')).toBe(true)
  })
})
