import { afterEach, describe, expect, it } from 'vitest'
import { ColorSwatchPicker, ColorSwatchPickerItem } from '../../react/color-swatch-picker.tsx'
import * as styles from '../../styles/color-swatch-picker.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const colors = ['#ef4444', '#22c55e', '#3366ff']

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="color-swatch-picker-item"]')]
}

describe('ColorSwatchPicker', () => {
  it('renders a radiogroup of named swatches with the classes of every part', async () => {
    await render(
      <ColorSwatchPicker aria-label="Palette" defaultValue="#22c55e" className="mt-7">
        {colors.map((color) => (
          <ColorSwatchPickerItem key={color} value={color} />
        ))}
      </ColorSwatchPicker>,
    )
    const root = slot('color-swatch-picker')!
    expect(root.getAttribute('role')).toBe('radiogroup')
    expect(root.getAttribute('class')).toBe(cn(styles.colorSwatchPickerClassName, 'mt-7'))
    expect(items().map((item) => item.getAttribute('role'))).toEqual(colors.map(() => 'radio'))
    expect(items()[0].getAttribute('class')).toBe(styles.colorSwatchPickerItemClassName)
    expect(items()[0].style.getPropertyValue('--color')).toBe('rgb(239 68 68)')
    expect(items().map((item) => item.hasAttribute('data-checked'))).toEqual([false, true, false])
  })

  it('checks the pressed swatch', async () => {
    await render(
      <ColorSwatchPicker aria-label="Palette" defaultValue="#22c55e">
        {colors.map((color) => (
          <ColorSwatchPickerItem key={color} value={color} />
        ))}
      </ColorSwatchPicker>,
    )
    await interact(() => items()[2].click())
    expect(items().map((item) => item.hasAttribute('data-checked'))).toEqual([false, false, true])
  })
})
