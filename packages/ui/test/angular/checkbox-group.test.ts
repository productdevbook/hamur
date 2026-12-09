import { afterEach, describe, expect, it } from 'vitest'
import { Checkbox } from '../../angular/checkbox/checkbox.ts'
import { CheckboxGroup } from '../../angular/checkbox-group/checkbox-group.ts'
import { checkboxGroupClassName } from '../../styles/checkbox-group.ts'
import { radioGroupClassName } from '../../styles/radio-group.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

function checkboxes() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="checkbox"]')]
}

describe('CheckboxGroup', () => {
  itRendersParts([
    {
      name: 'CheckboxGroup',
      imports: [CheckboxGroup],
      template: `<div uiCheckboxGroup class="mt-7"></div>`,
      slot: 'checkbox-group',
      tag: 'div',
      className: checkboxGroupClassName,
    },
  ])

  it("takes Radio Group's classes, its neighbour in base-vega", () => {
    expect(checkboxGroupClassName).toBe(radioGroupClassName)
  })

  it('checks the Base UI group value of its checkboxes', async () => {
    await renderTemplate(
      [CheckboxGroup, Checkbox],
      `<div uiCheckboxGroup aria-label="Fruits" [defaultValue]="['apple']">
        <span uiCheckbox name="apple" value="apple"></span>
        <span uiCheckbox name="pear" value="pear"></span>
      </div>`,
    )
    const [apple, pear] = checkboxes()
    expect(apple.hasAttribute('data-checked')).toBe(true)
    expect(pear.hasAttribute('data-checked')).toBe(false)

    pear.click()
    await flush()
    expect(pear.hasAttribute('data-checked')).toBe(true)
    expect(apple.hasAttribute('data-checked')).toBe(true)
  })

  it('sets data-disabled on the group and its checkboxes when disabled', async () => {
    await renderTemplate(
      [CheckboxGroup, Checkbox],
      `<div uiCheckboxGroup disabled><span uiCheckbox value="apple"></span></div>`,
    )
    expect(slot('checkbox-group')!.hasAttribute('data-disabled')).toBe(true)
    expect(checkboxes()[0].hasAttribute('data-disabled')).toBe(true)
  })
})
