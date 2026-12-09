// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import {
  ColorSwatchPicker,
  ColorSwatchPickerItem,
} from '../../angular/color-swatch-picker/color-swatch-picker.ts'
import * as styles from '../../styles/color-swatch-picker.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const colors = ['#ef4444', '#22c55e', '#3366ff']

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="color-swatch-picker-item"]')]
}

function example() {
  return renderTemplate(
    [ColorSwatchPicker, ColorSwatchPickerItem],
    `<div uiColorSwatchPicker aria-label="Palette" defaultValue="#22c55e" [class]="'mt-7'">
      ${colors.map((color) => `<span uiColorSwatchPickerItem value="${color}"></span>`).join('')}
    </div>`,
  )
}

describe('ColorSwatchPicker', () => {
  it('renders a radiogroup of named swatches with the classes of every part', async () => {
    await example()
    const root = slot('color-swatch-picker')!
    expect(root.getAttribute('role')).toBe('radiogroup')
    expect(classes(root)).toEqual(classesOf(cn(styles.colorSwatchPickerClassName, 'mt-7')))
    expect(items().map((item) => item.getAttribute('role'))).toEqual(colors.map(() => 'radio'))
    expect(classes(items()[0])).toEqual(classesOf(styles.colorSwatchPickerItemClassName))
    expect(items()[0].style.getPropertyValue('--color')).toBe('rgb(239 68 68)')
    expect(items().map((item) => item.hasAttribute('data-checked'))).toEqual([false, true, false])
  })

  it('checks the pressed swatch', async () => {
    await example()
    items()[2].click()
    await flush()
    expect(items().map((item) => item.hasAttribute('data-checked'))).toEqual([false, false, true])
  })
})
