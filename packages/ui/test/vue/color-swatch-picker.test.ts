import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/color-swatch-picker.ts'
import { cn } from '../../styles/utils.ts'
import { ColorSwatchPicker, ColorSwatchPickerItem } from '../../vue/color-swatch-picker'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

const colors = ['#ef4444', '#22c55e', '#3366ff']

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="color-swatch-picker-item"]')]
}

function example(props: Record<string, unknown> = {}) {
  return render(() =>
    h(ColorSwatchPicker, { 'aria-label': 'Palette', defaultValue: '#22c55e', ...props }, () =>
      colors.map((value) => h(ColorSwatchPickerItem, { value })),
    ),
  )
}

describe('ColorSwatchPicker', () => {
  it('renders a radiogroup of named swatches with the classes of every part', async () => {
    await example({ class: 'mt-7' })
    const root = slot('color-swatch-picker')!
    expect(root.getAttribute('role')).toBe('radiogroup')
    expect(root.getAttribute('class')).toBe(cn(styles.colorSwatchPickerClassName, 'mt-7'))
    expect(items().map((item) => item.getAttribute('role'))).toEqual(colors.map(() => 'radio'))
    expect(items()[0].getAttribute('class')).toBe(styles.colorSwatchPickerItemClassName)
    expect(items()[0].style.getPropertyValue('--color')).toBe('rgb(239 68 68)')
    expect(items().map((item) => item.hasAttribute('data-checked'))).toEqual([false, true, false])
  })

  it('checks the pressed swatch', async () => {
    await example()
    items()[2].click()
    await nextTick()
    expect(items().map((item) => item.hasAttribute('data-checked'))).toEqual([false, false, true])
  })
})
