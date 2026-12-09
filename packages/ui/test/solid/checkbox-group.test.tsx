import { afterEach, describe, expect, it } from 'vitest'
import { Checkbox } from '../../solid/checkbox.tsx'
import { CheckboxGroup } from '../../solid/checkbox-group.tsx'
import { checkboxGroupClassName } from '../../styles/checkbox-group.ts'
import { radioGroupClassName } from '../../styles/radio-group.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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
    await render(() => (
      <CheckboxGroup aria-label="Fruits" defaultValue={['apple']}>
        <Checkbox name="apple" value="apple" />
        <Checkbox name="pear" value="pear" />
      </CheckboxGroup>
    ))
    const [apple, pear] = checkboxes()
    expect(apple.hasAttribute('data-checked')).toBe(true)
    expect(pear.hasAttribute('data-checked')).toBe(false)

    await interact(() => pear.click())
    expect(pear.hasAttribute('data-checked')).toBe(true)
    expect(apple.hasAttribute('data-checked')).toBe(true)
  })

  it('sets data-disabled on the group and its checkboxes when disabled', async () => {
    await render(() => (
      <CheckboxGroup disabled>
        <Checkbox value="apple" />
      </CheckboxGroup>
    ))
    expect(slot('checkbox-group')!.hasAttribute('data-disabled')).toBe(true)
    expect(checkboxes()[0].hasAttribute('data-disabled')).toBe(true)
  })
})
