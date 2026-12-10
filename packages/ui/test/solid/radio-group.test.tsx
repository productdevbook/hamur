import { afterEach, describe, expect, it } from 'vitest'
import { RadioGroup, RadioGroupItem } from '../../solid/radio-group.tsx'
import * as styles from '../../styles/radio-group.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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
      wrap: (child) => <RadioGroup>{child()}</RadioGroup>,
      slot: 'radio-group-item',
      tag: 'span',
      className: styles.radioGroupItemClassName,
    },
  ])

  it('sets data-checked on the clicked Base UI radio and shows its indicator', async () => {
    await render(() => (
      <RadioGroup defaultValue="comfortable">
        <RadioGroupItem value="default" aria-label="Default" />
        <RadioGroupItem value="comfortable" aria-label="Comfortable" />
      </RadioGroup>
    ))
    const [first, second] = items()
    expect(second.hasAttribute('data-checked')).toBe(true)
    expect(first.hasAttribute('data-checked')).toBe(false)

    await interact(() => first.click())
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
    await render(() => (
      <RadioGroup disabled>
        <RadioGroupItem value="a" />
      </RadioGroup>
    ))
    expect(slot('radio-group-item')!.hasAttribute('data-disabled')).toBe(true)
  })
})
