// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import { ColorSwatch } from '../../angular/color-swatch/color-swatch.ts'
import * as styles from '../../styles/color-swatch.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('ColorSwatch', () => {
  it('renders an image named by its color, with its classes and class last', async () => {
    await renderTemplate(
      [ColorSwatch],
      `<div uiColorSwatch color="#3366ff" [class]="'mt-7'"></div>`,
    )
    const swatch = slot('color-swatch')!
    expect(swatch.tagName).toBe('DIV')
    expect(swatch.getAttribute('role')).toBe('img')
    expect(swatch.getAttribute('aria-label')).toMatch(/blue/i)
    expect(classes(swatch)).toEqual(classesOf(cn(styles.colorSwatchClassName, 'mt-7')))
    expect(swatch.style.getPropertyValue('--color')).not.toBe('')
  })

  it('marks a transparent color and an empty one, which the classes dash', async () => {
    await renderTemplate(
      [ColorSwatch],
      `<div uiColorSwatch color="#3366ff80"></div><div uiColorSwatch [color]="null"></div>`,
    )
    const [transparent, empty] = document.querySelectorAll('[data-slot="color-swatch"]')
    expect(transparent.hasAttribute('data-transparent')).toBe(true)
    expect(transparent.hasAttribute('data-empty')).toBe(false)
    expect(empty.hasAttribute('data-empty')).toBe(true)
    expect(styles.colorSwatchClassName).toContain('data-empty:border-dashed')
  })
})
