import { Fragment, h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/color-swatch.ts'
import { cn } from '../../styles/utils.ts'
import { ColorSwatch } from '../../vue/color-swatch'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

describe('ColorSwatch', () => {
  it('renders an image named by its color, with its classes and class last', async () => {
    await render(() => h(ColorSwatch, { color: '#3366ff', class: 'mt-7' }))
    const swatch = slot('color-swatch')!
    expect(swatch.tagName).toBe('DIV')
    expect(swatch.getAttribute('role')).toBe('img')
    expect(swatch.getAttribute('aria-label')).toMatch(/blue/i)
    expect(swatch.getAttribute('class')).toBe(cn(styles.colorSwatchClassName, 'mt-7'))
    expect(swatch.style.getPropertyValue('--color')).not.toBe('')
  })

  it('marks a transparent color and an empty one, which the classes dash', async () => {
    await render(() =>
      h(Fragment, [h(ColorSwatch, { color: '#3366ff80' }), h(ColorSwatch, { color: null })]),
    )
    const [transparent, empty] = document.querySelectorAll('[data-slot="color-swatch"]')
    expect(transparent.hasAttribute('data-transparent')).toBe(true)
    expect(transparent.hasAttribute('data-empty')).toBe(false)
    expect(empty.hasAttribute('data-empty')).toBe(true)
    expect(styles.colorSwatchClassName).toContain('data-empty:border-dashed')
  })
})
