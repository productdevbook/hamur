import { afterEach, describe, expect, it } from 'vitest'
import { RadioGroup, RadioGroupItem } from '../../angular/radio-group/radio-group.ts'
import * as styles from '../../styles/radio-group.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="radio-group-item"]')]
}

describe('RadioGroup', () => {
  itRendersParts([
    {
      name: 'RadioGroup',
      imports: [RadioGroup],
      template: `<div uiRadioGroup class="mt-7"></div>`,
      slot: 'radio-group',
      tag: 'div',
      className: styles.radioGroupClassName,
    },
    {
      name: 'RadioGroupItem',
      imports: [RadioGroup, RadioGroupItem],
      template: `<div uiRadioGroup><span uiRadioGroupItem value="a" class="mt-7"></span></div>`,
      slot: 'radio-group-item',
      tag: 'span',
      className: styles.radioGroupItemClassName,
    },
  ])

  it('sets data-checked on the clicked Base UI radio and shows its indicator', async () => {
    await renderTemplate(
      [RadioGroup, RadioGroupItem],
      `<div uiRadioGroup defaultValue="comfortable">
        <span uiRadioGroupItem value="default" aria-label="Default"></span>
        <span uiRadioGroupItem value="comfortable" aria-label="Comfortable"></span>
      </div>`,
    )
    const [first, second] = items()
    expect(second.hasAttribute('data-checked')).toBe(true)
    expect(first.hasAttribute('data-checked')).toBe(false)

    first.click()
    await flush()
    expect(first.hasAttribute('data-checked')).toBe(true)
    expect(first.getAttribute('aria-checked')).toBe('true')
    expect(second.hasAttribute('data-checked')).toBe(false)
    const indicator = first.querySelector<HTMLElement>('[data-slot="radio-group-indicator"]')!
    expect(classes(indicator)).toEqual(classesOf(styles.radioGroupIndicatorClassName))
    expect(classes(indicator.firstElementChild!)).toEqual(
      classesOf(styles.radioGroupIndicatorDotClassName),
    )
  })

  it('sets data-disabled on its radios when disabled', async () => {
    await renderTemplate(
      [RadioGroup, RadioGroupItem],
      `<div uiRadioGroup disabled><span uiRadioGroupItem value="a"></span></div>`,
    )
    expect(slot('radio-group-item')!.hasAttribute('data-disabled')).toBe(true)
  })
})
