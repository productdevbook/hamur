import { afterEach, describe, expect, it } from 'vitest'
import { Checkbox } from '../../solid/checkbox.tsx'
import { checkboxClassName, checkboxIndicatorClassName } from '../../styles/checkbox.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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
    await render(() => <Checkbox aria-label="Accept" />)
    const checkbox = slot('checkbox')!
    expect(checkbox.hasAttribute('data-checked')).toBe(false)
    expect(checkbox.hasAttribute('data-unchecked')).toBe(true)
    expect(slot('checkbox-indicator')).toBe(null)

    await interact(() => checkbox.click())
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    const indicator = slot('checkbox-indicator')!
    expect(indicator.getAttribute('class')).toBe(checkboxIndicatorClassName)
    expect(indicator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('sets data-disabled when disabled', async () => {
    await render(() => <Checkbox disabled />)
    expect(slot('checkbox')!.hasAttribute('data-disabled')).toBe(true)
  })
})
