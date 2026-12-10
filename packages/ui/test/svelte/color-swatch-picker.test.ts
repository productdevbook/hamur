import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/color-swatch-picker.ts'
import { cn } from '../../styles/utils.ts'
import ColorSwatchPickerFixture from './fixtures/ColorSwatchPickerFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="color-swatch-picker-item"]')]
}

describe('ColorSwatchPicker', () => {
  it('renders a radiogroup of named swatches with the classes of every part', async () => {
    await mount(ColorSwatchPickerFixture, { class: 'mt-7' })
    const root = slot('color-swatch-picker')!
    expect(root.getAttribute('role')).toBe('radiogroup')
    expect(root.getAttribute('class')).toBe(cn(styles.colorSwatchPickerClassName, 'mt-7'))
    expect(items().map((item) => item.getAttribute('role'))).toEqual(['radio', 'radio', 'radio'])
    expect(items()[0].getAttribute('class')).toBe(styles.colorSwatchPickerItemClassName)
    expect(items()[0].style.getPropertyValue('--color')).toBe('rgb(239 68 68)')
    expect(items().map((item) => item.hasAttribute('data-checked'))).toEqual([false, true, false])
  })

  it('checks the pressed swatch', async () => {
    await mount(ColorSwatchPickerFixture)
    await interact(() => items()[2].click())
    expect(items().map((item) => item.hasAttribute('data-checked'))).toEqual([false, false, true])
  })
})
