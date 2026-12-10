import { afterEach, describe, expect, it } from 'vitest'
import { Checkbox } from '../../angular/checkbox/checkbox.ts'
import { checkboxClassName, checkboxIndicatorClassName } from '../../styles/checkbox.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Checkbox', () => {
  itRendersParts([
    {
      name: 'Checkbox',
      imports: [Checkbox],
      template: `<span uiCheckbox class="mt-7"></span>`,
      slot: 'checkbox',
      tag: 'span',
      className: checkboxClassName,
    },
  ])

  it('toggles data-checked on the Base UI checkbox and shows the indicator when clicked', async () => {
    await renderTemplate([Checkbox], `<span uiCheckbox aria-label="Accept"></span>`)
    const checkbox = slot('checkbox')!
    expect(checkbox.hasAttribute('data-checked')).toBe(false)
    expect(checkbox.hasAttribute('data-unchecked')).toBe(true)
    expect(slot('checkbox-indicator')).toBe(null)

    checkbox.click()
    await flush()
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    const indicator = slot('checkbox-indicator')!
    expect(classes(indicator)).toEqual(classesOf(checkboxIndicatorClassName))
    expect(indicator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('sets data-disabled when disabled', async () => {
    await renderTemplate([Checkbox], `<span uiCheckbox disabled></span>`)
    expect(slot('checkbox')!.hasAttribute('data-disabled')).toBe(true)
  })
})
